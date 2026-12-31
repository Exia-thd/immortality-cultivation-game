import * as THREE from 'three';
import { OpenWorldRegionId, WATER_LEVEL } from '../core/openWorldGenerator';
import { grassAt } from '../core/grassClumps';
import { hash2 } from '../core/landNoise';
import { atmosphereUniforms } from './atmosphere';
import { perFarZone } from '../data/zones/far';
import { ZONE_PALETTES } from '../data/zones/palettes';
import { sharedStyleUniforms } from './stylizedShaders';
import { GraphicsQualityPreset } from './worldTypes';

export interface GrassPalette {
  baseHex: number;
  tipHex: number;
  accentHex: number;
  bladeHeight: number;
}

const BLADE_HEIGHT: Record<OpenWorldRegionId, number> = {
  sanctuary: 0.5,
  bamboo_forest: 0.58,
  peach_valley: 0.52,
  snow_peaks: 0.32,
  volcanic_basin: 0.34,
  thunder_ruins: 0.44,
  ...perFarZone((z) => z.bladeHeight),
};

export function getZoneGrassPalette(zoneId: OpenWorldRegionId): GrassPalette {
  const g = ZONE_PALETTES[zoneId].grass;
  return { baseHex: g.base, tipHex: g.tip, accentHex: g.accent, bladeHeight: BLADE_HEIGHT[zoneId] };
}

/**
 * Grass tuft: seven thin blades leaning outward from one root (49 vertices, 35 triangles).
 */
function createGrassBladeGeometry(height: number): THREE.BufferGeometry {
  const specs = Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.4;
    const r = 0.03 + (i % 3) * 0.045;
    return { ox: Math.cos(a) * r, oz: Math.sin(a) * r, rot: a - Math.PI / 2, hMul: 0.55 + ((i * 37) % 45) / 100, curve: 0.12 + (i % 4) * 0.05, w0: 0.018 };
  });
  const positions: number[] = [];
  const uvs: number[] = [];
  /** Sideways direction of the blade, so that flower heads can widen it. */
  const sides: number[] = [];
  const indices: number[] = [];

  for (let b = 0; b < specs.length; b++) {
    const s = specs[b];
    const base = b * 7;
    const c = Math.cos(s.rot);
    const sn = Math.sin(s.rot);
    const h = height * s.hMul;
    const w0 = s.w0;
    const w1 = s.w0 * 0.72;
    const w2 = s.w0 * 0.38;
    const pts: Array<[number, number, number]> = [
      [-w0, 0, 0],
      [ w0, 0, 0],
      [-w1, h * 0.36, s.curve * 0.22],
      [ w1, h * 0.36, s.curve * 0.22],
      [-w2, h * 0.72, s.curve * 0.58],
      [ w2, h * 0.72, s.curve * 0.58],
      [  0, h,        s.curve],
    ];
    for (const [lx, ly, lz] of pts) {
      positions.push(s.ox + lx * c - lz * sn, ly, s.oz + lx * sn + lz * c);
      const side = Math.sign(lx) * (ly > h * 0.5 ? 1 : 0);
      sides.push(c * side, sn * side);
    }
    uvs.push(0, 0.0, 1, 0.0, 0, 0.36, 1, 0.36, 0, 0.72, 1, 0.72, 0.5, 1.0);
    indices.push(
      base + 0, base + 1, base + 2,
      base + 1, base + 3, base + 2,
      base + 2, base + 3, base + 4,
      base + 3, base + 5, base + 4,
      base + 4, base + 5, base + 6
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geo.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(sides), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface InstancedGrassField {
  mesh: THREE.InstancedMesh;
  update: (playerPos: THREE.Vector3) => void;
  setQuality: (quality: GraphicsQualityPreset) => void;
  dispose: () => void;
}

/** The field is a square of tiles; a tile is planted when it comes into reach and stays as it is until it leaves. */
const TILE = 8;
const ACROSS = 14;
const TILES = ACROSS * ACROSS;
const RADIUS = (ACROSS * TILE) / 2 - TILE;
/** Tufts per tile. */
const DENSITY: Record<GraphicsQualityPreset, number> = { fast: 14, balanced: 120, ultra: 240 };
const MAX_TUFTS = TILES * DENSITY.ultra;
const PLANT_BUDGET_MS = 1.2;
/** Steepest ground that still carries grass; beyond it the ground shows rock. */
export const GRASS_MAX_SLOPE = 0.6;

/** Grass in clumps, tall and short, with flower patches, around the player. One draw call. */
export function createInstancedGrassField(params: {
  zoneId: OpenWorldRegionId;
  hasWater: boolean;
  getGroundHeight: (x: number, z: number) => number;
  isBlockedForGrass: (x: number, z: number) => boolean;
  quality?: GraphicsQualityPreset;
}): InstancedGrassField {
  const palette = getZoneGrassPalette(params.zoneId);
  const geo = createGrassBladeGeometry(palette.bladeHeight);
  const seed = 900 + [...params.zoneId].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 100000;
  /** x: tone of the clump, y: 1 for flowers. */
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TUFTS * 2), 2);
  looks.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aLook', looks);

  const mat = new THREE.ShaderMaterial({
    lights: true, // Only for the sun's shadow; the blades keep their own painted light.
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uTime: sharedStyleUniforms.uTime,
      uLight: atmosphereUniforms.toonAmbient,
      uPlayerPos: sharedStyleUniforms.uPlayerPos,
      uSunDir: sharedStyleUniforms.uSunDir,
      uRimColor: sharedStyleUniforms.uRimColor,
      uBaseColor: { value: new THREE.Color(palette.baseHex) },
      uTipColor: { value: new THREE.Color(palette.tipHex) },
      uAccentColor: { value: new THREE.Color(palette.accentHex) },
      uFadeRadius: { value: RADIUS },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      attribute vec2 aLook;
      attribute vec2 aSide;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform float uFadeRadius;

      varying float vHeightT;
      varying float vMix;
      varying float vFlower;
      varying float vEdgeFade;
      varying float vWindWave;
      varying vec3 vWorldPosG;
      varying float vPatch;

      float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        vHeightT = uv.y;
        vMix = aLook.x;
        vFlower = aLook.y;

        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float distToPlayer = length(worldBase.xz - uPlayerPos.xz);
        vEdgeFade = 1.0 - smoothstep(uFadeRadius * 0.68, uFadeRadius, distToPlayer);

        // Same large-scale noise as the terrain paint, so grass and ground change tone together.
        vPatch = gNoise(worldBase.xz * 0.018) * 0.55 + gNoise(worldBase.xz * 0.075 + vec2(17.3, 9.1)) * 0.45;
        vec3 pos = position;
        pos.y *= mix(0.8, 1.2, vPatch);
        // Flower heads: the top of the blade opens into a petal.
        pos.xz += aSide * vFlower * (vHeightT > 0.5 ? 0.03 : 0.0);
        // Smoothly shrink blades down to 0 at the outer ring -> zero pop-in AND full hardware MSAA (no discard!)
        pos *= vEdgeFade;

        // Rolling wind gusts sweeping realistically across the meadow
        float wavePhase = worldBase.x * 0.11 + worldBase.z * 0.08 - uTime * 2.15;
        float wind = sin(wavePhase) * 0.65 + sin(wavePhase * 1.9 + worldBase.z * 0.17) * 0.35;
        vWindWave = wind * 0.5 + 0.5;

        float bend = vHeightT * vHeightT;
        vec4 worldPos = instanceMatrix * vec4(pos, 1.0);
        worldPos.x += wind * 0.24 * bend;
        worldPos.z += cos(wavePhase * 0.85) * 0.16 * bend;

        // Interactive parting when the heroine runs, dashes, or fights through the grass!
        vec2 away = worldBase.xz - uPlayerPos.xz;
        float pDist = length(away);
        if (pDist < 2.25 && pDist > 0.001) {
          float push = (1.0 - pDist / 2.25) * bend;
          vec2 pushDir = away / pDist;
          worldPos.xz += pushDir * push * 0.58;
          worldPos.y -= push * 0.22;
        }
        vWorldPosG = worldPos.xyz;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
        vec4 worldPosition = worldPos;
        vec3 transformedNormal = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
        #include <shadowmap_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      uniform vec3 uBaseColor;
      uniform vec3 uTipColor;
      uniform vec3 uAccentColor;
      uniform vec3 uSunDir;
      uniform vec3 uLight;
      uniform vec3 uRimColor;

      varying float vHeightT;
      varying float vMix;
      varying float vFlower;
      varying float vEdgeFade;
      varying float vWindWave;
      varying vec3 vWorldPosG;
      varying float vPatch;

      void main() {
        vec3 tip = mix(uTipColor, uAccentColor, smoothstep(0.7, 1.0, vMix) * 0.8);
        float rootAo = 0.72 + 0.28 * smoothstep(0.0, 0.5, vHeightT);
        vec3 col = mix(uBaseColor, tip * 1.16, pow(vHeightT, 0.75)) * rootAo;

        // Directional sunlit translucency when looking toward the sun (Ghost of Tsushima grass glow)
        col *= mix(vec3(0.72, 0.8, 0.78), vec3(1.1, 1.05, 0.92), smoothstep(0.25, 0.75, vPatch));
        vec3 viewDir = normalize(cameraPosition - vWorldPosG);
        float backSun = pow(clamp(dot(-viewDir, normalize(uSunDir)), 0.0, 1.0), 3.0);
        float sunHeight = clamp(uSunDir.y * 1.4, 0.25, 1.0);
        col *= (0.68 + 0.48 * sunHeight);
        float lit = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
          lit = sunCascadeShadow();
        #endif
        if (vFlower > 0.5) col = mix(col, mix(uAccentColor * 1.15, vec3(1.0, 0.97, 0.92), step(0.5, fract(vMix * 7.0))), smoothstep(0.62, 0.74, vHeightT));
        col *= mix(vec3(0.42, 0.47, 0.56), vec3(1.0), lit);
        col += uRimColor * ((0.12 * vWindWave + 0.26 * backSun) * vHeightT * lit);

        // The blades are unlit, so follow the ambient level that also lights the characters.
        col *= uLight * 1.95;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, MAX_TUFTS);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.noAo = true;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const dummy = new THREE.Object3D();
  const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);
  let perTile = DENSITY[params.quality ?? 'balanced'];
  /** World tile shown by each slot. The slot follows from the tile, so walking replants only what is new. */
  const shown = new Map<number, string>();
  const slotOf = (tx: number, tz: number): number => {
    const wrap = (n: number): number => ((n % ACROSS) + ACROSS) % ACROSS;
    return wrap(tx) * ACROSS + wrap(tz);
  };

  const plant = (tx: number, tz: number, slot: number): void => {
    const minY = params.hasWater ? WATER_LEVEL + 0.9 : -Infinity;
    for (let n = 0; n < perTile; n++) {
      const at = slot * perTile + n;
      const x = (tx + hash2(tx * 512 + n, tz, seed + 11)) * TILE;
      const z = (tz + hash2(tx, tz * 512 + n, seed + 12)) * TILE;
      const roll = hash2(tx * 512 + n, tz * 512 - n, seed + 13);
      mesh.setMatrixAt(at, nowhere);
      const blade = grassAt(x, z, roll, seed);
      if (!blade) continue;
      const y = params.getGroundHeight(x, z);
      // Grass ends raggedly above the gravel of the shore.
      if (y < minY + roll * 0.9 || params.isBlockedForGrass(x, z)) continue;
      if (Math.hypot(params.getGroundHeight(x + 0.8, z) - y, params.getGroundHeight(x, z + 0.8) - y) / 0.8 > GRASS_MAX_SLOPE) continue;
      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set(Math.sin(blade.lean) * 0.16, roll * 40, -Math.cos(blade.lean) * 0.16);
      dummy.scale.set(0.9 + blade.scale * 0.35, blade.scale, 0.9 + blade.scale * 0.35);
      dummy.updateMatrix();
      mesh.setMatrixAt(at, dummy.matrix);
      looks.setXY(at, blade.tone, blade.kind === 'flower' ? 1 : 0);
    }
    mesh.instanceMatrix.addUpdateRange(slot * perTile * 16, perTile * 16);
    looks.addUpdateRange(slot * perTile * 2, perTile * 2);
    mesh.instanceMatrix.needsUpdate = true;
    looks.needsUpdate = true;
  };

  /** Plants missing tiles, nearest first, for at most `budgetMs`. */
  const grow = (x: number, z: number, budgetMs: number): void => {
    const cx = Math.floor(x / TILE);
    const cz = Math.floor(z / TILE);
    const missing: Array<{ tx: number; tz: number; d: number }> = [];
    for (let i = -ACROSS / 2; i < ACROSS / 2; i++) {
      for (let j = -ACROSS / 2; j < ACROSS / 2; j++) {
        const tx = cx + i;
        const tz = cz + j;
        if (shown.get(slotOf(tx, tz)) !== `${tx}|${tz}`) missing.push({ tx, tz, d: i * i + j * j });
      }
    }
    if (missing.length === 0) return;
    missing.sort((a, b) => a.d - b.d);
    const until = performance.now() + budgetMs;
    for (const { tx, tz } of missing) {
      const slot = slotOf(tx, tz);
      plant(tx, tz, slot);
      shown.set(slot, `${tx}|${tz}`);
      if (performance.now() >= until) return;
    }
  };

  const at = { x: 0, z: 0 };
  const reset = (): void => {
    shown.clear();
    for (let i = 0; i < MAX_TUFTS; i++) mesh.setMatrixAt(i, nowhere);
    mesh.count = TILES * perTile;
    mesh.instanceMatrix.clearUpdateRanges();
    looks.clearUpdateRanges();
    grow(at.x, at.z, Infinity);
    // The whole buffer changed: no ranges.
    mesh.instanceMatrix.clearUpdateRanges();
    looks.clearUpdateRanges();
  };
  reset();

  return {
    mesh,
    update: (playerPos) => {
      const jumped = Math.hypot(playerPos.x - at.x, playerPos.z - at.z) > RADIUS;
      at.x = playerPos.x;
      at.z = playerPos.z;
      grow(at.x, at.z, jumped ? Infinity : PLANT_BUDGET_MS);
    },
    setQuality: (quality) => {
      if (perTile === DENSITY[quality]) return;
      perTile = DENSITY[quality];
      reset();
    },
    dispose: () => {
      mesh.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}
