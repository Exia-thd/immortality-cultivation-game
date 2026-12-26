import * as THREE from 'three';
import { OpenWorldRegionId, WATER_LEVEL } from '../core/openWorldGenerator';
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
    return { ox: Math.cos(a) * r, oz: Math.sin(a) * r, rot: a - Math.PI / 2, hMul: 0.55 + ((i * 37) % 45) / 100, curve: 0.12 + (i % 4) * 0.05, w0: 0.02 };
  });
  const positions: number[] = [];
  const uvs: number[] = [];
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

/**
 * Sliding-window GPU-animated 3D Grass Field (Opaque + Hardware MSAA Anti-Aliased):
 * - Covers a 108m x 108m ring around the player with zero pop-in (smooth vertex shrink at outer edge)
 * - Zero alpha-discard shimmer & zero transparent overdraw -> crisp edges at locked 60 FPS!
 * - Waves dynamically in rolling gusts & bends radially away from the player's footsteps!
 */
export function createInstancedGrassField(params: {
  zoneId: OpenWorldRegionId;
  hasWater: boolean;
  getGroundHeight: (x: number, z: number) => number;
  isBlockedForGrass: (x: number, z: number) => boolean;
  initialCount?: number;
}): InstancedGrassField {
  const ultraInstances = 12000;
  const balancedInstances = 8000;
  const fastInstances = 2200;
  const maxInstances = ultraInstances;
  const radius = 48;
  const palette = getZoneGrassPalette(params.zoneId);
  const geo = createGrassBladeGeometry(palette.bladeHeight);

  // Pre-generate deterministic local offset distribution (polar spiral + jitter)
  const offsetsX = new Float32Array(maxInstances);
  const offsetsZ = new Float32Array(maxInstances);
  const scales = new Float32Array(maxInstances);
  const rotY = new Float32Array(maxInstances);
  const colorMix = new Float32Array(maxInstances);

  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < maxInstances; i++) {
    const r = Math.sqrt(rand()) * radius;
    const a = rand() * Math.PI * 2;
    offsetsX[i] = Math.cos(a) * r;
    offsetsZ[i] = Math.sin(a) * r;
    scales[i] = 0.72 + rand() * 0.78;
    rotY[i] = rand() * Math.PI * 2;
    colorMix[i] = rand();
  }

  geo.setAttribute('aColorMix', new THREE.InstancedBufferAttribute(colorMix, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedStyleUniforms.uTime,
      uLight: atmosphereUniforms.toonAmbient,
      uPlayerPos: sharedStyleUniforms.uPlayerPos,
      uSunDir: sharedStyleUniforms.uSunDir,
      uRimColor: sharedStyleUniforms.uRimColor,
      uBaseColor: { value: new THREE.Color(palette.baseHex) },
      uTipColor: { value: new THREE.Color(palette.tipHex) },
      uAccentColor: { value: new THREE.Color(palette.accentHex) },
      uFadeRadius: { value: radius - 4.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aColorMix;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform float uFadeRadius;

      varying float vHeightT;
      varying float vMix;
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
        vMix = aColorMix;

        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float distToPlayer = length(worldBase.xz - uPlayerPos.xz);
        vEdgeFade = 1.0 - smoothstep(uFadeRadius * 0.68, uFadeRadius, distToPlayer);

        // Same large-scale noise as the terrain paint, so grass and ground change tone together.
        vPatch = gNoise(worldBase.xz * 0.018) * 0.55 + gNoise(worldBase.xz * 0.075 + vec2(17.3, 9.1)) * 0.45;
        vec3 pos = position;
        pos.y *= mix(0.7, 1.25, vPatch);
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
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uTipColor;
      uniform vec3 uAccentColor;
      uniform vec3 uSunDir;
      uniform vec3 uLight;
      uniform vec3 uRimColor;

      varying float vHeightT;
      varying float vMix;
      varying float vEdgeFade;
      varying float vWindWave;
      varying vec3 vWorldPosG;
      varying float vPatch;

      void main() {
        vec3 tip = mix(uTipColor, uAccentColor, smoothstep(0.72, 0.99, vMix));
        float rootAo = 0.72 + 0.28 * smoothstep(0.0, 0.5, vHeightT);
        vec3 col = mix(uBaseColor, tip, pow(vHeightT, 0.85)) * rootAo;

        // Directional sunlit translucency when looking toward the sun (Ghost of Tsushima grass glow)
        col *= mix(vec3(0.72, 0.8, 0.78), vec3(1.1, 1.05, 0.92), smoothstep(0.25, 0.75, vPatch));
        vec3 viewDir = normalize(cameraPosition - vWorldPosG);
        float backSun = pow(clamp(dot(-viewDir, normalize(uSunDir)), 0.0, 1.0), 3.0);
        float sunHeight = clamp(uSunDir.y * 1.4, 0.25, 1.0);
        col *= (0.68 + 0.48 * sunHeight);
        col += uRimColor * ((0.12 * vWindWave + 0.26 * backSun) * vHeightT);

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

  const mesh = new THREE.InstancedMesh(geo, mat, maxInstances);
  mesh.userData.noAo = true;
  mesh.count = params.initialCount ?? balancedInstances;
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  mesh.castShadow = false;

  const dummy = new THREE.Object3D();
  let lastCenterX = 99999;
  let lastCenterZ = 99999;
  let activeCount = mesh.count;
  let pendingRebuild = false;
  let rebuildCursor = 0;
  const BLADES_PER_FRAME = 700;

  const updateRange = (startIdx: number, endIdx: number, cx: number, cz: number): void => {
    const minGrassY = params.hasWater ? WATER_LEVEL + 0.55 : -999;
    const limit = Math.min(endIdx, activeCount);

    for (let i = startIdx; i < limit; i++) {
      // Snap local blade world coords to a stable 0.5m grid so blades stay rooted in place as the window slides!
      const rawX = cx + offsetsX[i];
      const rawZ = cz + offsetsZ[i];
      const gx = Math.floor(rawX * 2) * 0.5 + (offsetsX[i] - Math.floor(offsetsX[i])) * 0.45;
      const gz = Math.floor(rawZ * 2) * 0.5 + (offsetsZ[i] - Math.floor(offsetsZ[i])) * 0.45;

      const gy = params.getGroundHeight(gx, gz);
      if (gy < minGrassY || params.isBlockedForGrass(gx, gz)) {
        dummy.position.set(gx, -500, gz);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const slopeSample = Math.abs(params.getGroundHeight(gx + 1.2, gz) - gy) + Math.abs(params.getGroundHeight(gx, gz + 1.2) - gy);
      if (slopeSample > 1.35) {
        dummy.position.set(gx, -500, gz);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set(0, rotY[i], 0);
      dummy.scale.setScalar(scales[i]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const rebuildWindowFull = (cx: number, cz: number): void => {
    lastCenterX = cx;
    lastCenterZ = cz;
    pendingRebuild = false;
    rebuildCursor = 0;
    updateRange(0, activeCount, cx, cz);
  };

  rebuildWindowFull(0, 0);

  return {
    mesh,
    update: (playerPos: THREE.Vector3) => {
      const dx = playerPos.x - lastCenterX;
      const dz = playerPos.z - lastCenterZ;
      if (dx * dx + dz * dz > 64) {
        // Queue time-sliced re-center every 8m of travel (zero single-frame CPU hitch!)
        lastCenterX = Math.round(playerPos.x / 8) * 8;
        lastCenterZ = Math.round(playerPos.z / 8) * 8;
        pendingRebuild = true;
        rebuildCursor = 0;
      }
      if (pendingRebuild) {
        const nextEnd = Math.min(activeCount, rebuildCursor + BLADES_PER_FRAME);
        updateRange(rebuildCursor, nextEnd, lastCenterX, lastCenterZ);
        rebuildCursor = nextEnd;
        if (rebuildCursor >= activeCount) {
          pendingRebuild = false;
        }
      }
    },
    setQuality: (quality: GraphicsQualityPreset) => {
      activeCount = quality === 'ultra' ? ultraInstances : quality === 'balanced' ? balancedInstances : fastInstances;
      mesh.count = activeCount;
      rebuildWindowFull(lastCenterX, lastCenterZ);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
