import * as THREE from 'three';

export interface ThunderVfxHandle {
  group: THREE.Group;
  duration: number;
  update: (t: number, dt: number) => void;
}

export interface ThunderVfxTextures {
  spark01?: THREE.Texture | null;
  spark04?: THREE.Texture | null;
  spark05?: THREE.Texture | null;
  spark06?: THREE.Texture | null;
  scorch01?: THREE.Texture | null;
  scorch02?: THREE.Texture | null;
  scorch03?: THREE.Texture | null;
  magic04?: THREE.Texture | null;
  magic05?: THREE.Texture | null;
  smoke07?: THREE.Texture | null;
  flare01?: THREE.Texture | null;
  light02?: THREE.Texture | null;
}

/**
 * Pure, testable 3D jagged lightning path generator using midpoint-style perpendicular displacement.
 * Guarantees exact start & end anchors while creating sharp organic zig-zag kinks in 3D space!
 */
export function buildJaggedLightningPoints(
  start: THREE.Vector3,
  end: THREE.Vector3,
  segments = 16,
  jitter = 0.85,
  rng: () => number = Math.random
): THREE.Vector3[] {
  const count = Math.max(2, Math.floor(segments));
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = Math.max(0.01, dir.length());
  const fwd = dir.clone().divideScalar(len);

  const refUp = Math.abs(fwd.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const right = new THREE.Vector3().crossVectors(fwd, refUp).normalize();
  const ortho = new THREE.Vector3().crossVectors(right, fwd).normalize();

  const pts: THREE.Vector3[] = [start.clone()];
  let walkX = 0;
  let walkZ = 0;
  for (let i = 1; i < count; i++) {
    const frac = i / count;
    const envelope = Math.sin(frac * Math.PI);
    // Correlated random walk + sharp high-frequency kinks -> authentic fractal lightning silhouette!
    walkX = walkX * 0.45 + (rng() - 0.5) * 2.0 * jitter;
    walkZ = walkZ * 0.45 + (rng() - 0.5) * 2.0 * jitter;
    const p = new THREE.Vector3().lerpVectors(start, end, frac);
    p.addScaledVector(right, walkX * envelope);
    p.addScaledVector(ortho, walkZ * envelope);
    pts.push(p);
  }
  pts.push(end.clone());
  return pts;
}

/**
 * Custom GLSL Electric Plasma Bolt Shader (100% D3D11/ANGLE-clean!):
 * - High-frequency electric UV ripple distorting the real Kenney CC0 spark lightning texture
 * - White-hot incandescent plasma core transitioning into saturated violet/cyan electric corona
 * - Rapid flickering energy pulse & soft tip fade so bolts never look like stiff plastic tubes!
 */
function createElectricBoltShaderMaterial(
  colorHex: number,
  tex: THREE.Texture | null | undefined,
  seed: number
): THREE.ShaderMaterial {
  const hasTex = Boolean(tex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 1.0 },
      uSeed: { value: seed },
      uColor: { value: new THREE.Color(colorHex) },
      uTex: { value: tex ?? null },
      uHasTex: { value: hasTex ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uSeed;
      uniform vec3 uColor;
      uniform sampler2D uTex;
      uniform float uHasTex;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float noise1(float x) {
        float i = floor(x);
        float f = fract(x);
        float u = f * f * (3.0 - 2.0 * f);
        return mix(hash12(vec2(i, uSeed)), hash12(vec2(i + 1.0, uSeed)), u);
      }

      void main() {
        // High-frequency jagged electric lateral jitter along the bolt length
        float snapT = floor(uTime * 26.0 + uSeed * 7.0);
        float zig = (noise1(vUv.y * 14.0 + snapT * 1.7) - 0.5) * 0.16
                  + (noise1(vUv.y * 32.0 - snapT * 3.1) - 0.5) * 0.06;
        vec2 uv = vec2(clamp(vUv.x + zig, 0.0, 1.0), vUv.y);

        float alpha = 0.0;
        float core = 0.0;
        if (uHasTex > 0.5) {
          vec4 sampleTex = texture2D(uTex, uv);
          float lum = max(sampleTex.r, max(sampleTex.g, sampleTex.b)) * sampleTex.a;
          // Boost sharp electric filaments while keeping soft bloom halo
          alpha = smoothstep(0.06, 0.72, lum);
          core = smoothstep(0.45, 0.92, lum);
        } else {
          // Procedural jagged plasma fallback (used cleanly in headless unit tests)
          float d = abs(uv.x - 0.5) * 2.0;
          alpha = exp(-d * d * 7.5);
          core = exp(-d * d * 28.0);
        }

        // Travelling surge wave shooting downward from sky to ground on strike!
        float surge = smoothstep(0.0, 0.28, 1.0 - vUv.y + uProgress * 2.2);
        float endFade = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float intensity = alpha * endFade * surge * uOpacity;
        if (intensity < 0.02) discard;

        vec3 col = mix(uColor * 1.45, vec3(1.0, 0.98, 1.0), core * 0.92);
        gl_FragColor = vec4(col * (1.25 + core * 0.9), intensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Builds a 3-plane 3D Crossed Volumetric Lightning Column (0° / 60° / 120° around bolt axis)
 * using real Kenney CC0 lightning textures + GLSL electric distortion shader -> looks crisp & 3D from EVERY angle!
 */
function buildVolumetricTexturedBolt(
  start: THREE.Vector3,
  end: THREE.Vector3,
  width: number,
  colorHex: number,
  tex: THREE.Texture | null | undefined,
  seed: number
): { group: THREE.Group; material: THREE.ShaderMaterial } {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = Math.max(0.2, dir.length());
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);

  const mat = createElectricBoltShaderMaterial(colorHex, tex, seed);
  const geo = new THREE.PlaneGeometry(width, len, 1, 1);

  const holder = new THREE.Group();
  holder.position.copy(mid);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().divideScalar(len));
  holder.quaternion.copy(quat);

  for (let i = 0; i < 3; i++) {
    const plane = new THREE.Mesh(geo, mat);
    plane.rotation.y = (i / 3) * Math.PI;
    holder.add(plane);
  }
  return { group: holder, material: mat };
}

/**
 * Builds a smooth tapered organic 3D lightning ribbon (crossed perpendicular strips along the 3D jagged path)
 * that tapers sharply from root to tip — ZERO blocky cylinder seams!
 */
function buildTaperedRibbonBolt(
  points: readonly THREE.Vector3[],
  baseWidth: number,
  colorHex: number,
  opacity: number
): { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial } {
  const segCount = points.length - 1;
  // Build 2 orthogonal crossed ribbons along the polyline (4 verts per point -> 2 crossed ribbons in 1 draw call!)
  const positions: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3();
  const refAxis = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i === 0) tangent.subVectors(points[1], points[0]);
    else if (i === points.length - 1) tangent.subVectors(points[i], points[i - 1]);
    else tangent.subVectors(points[i + 1], points[i - 1]);
    if (tangent.lengthSq() < 1e-6) tangent.set(0, -1, 0);
    tangent.normalize();

    refAxis.set(Math.abs(tangent.z) < 0.9 ? 0 : 1, 0, Math.abs(tangent.z) < 0.9 ? 1 : 0);
    sideA.crossVectors(tangent, refAxis).normalize();
    sideB.crossVectors(tangent, sideA).normalize();

    const frac = i / Math.max(1, segCount);
    // Taper subtly toward impact & branch tips
    const w = baseWidth * (1.0 - frac * 0.52);

    positions.push(
      p.x - sideA.x * w, p.y - sideA.y * w, p.z - sideA.z * w,
      p.x + sideA.x * w, p.y + sideA.y * w, p.z + sideA.z * w,
      p.x - sideB.x * w, p.y - sideB.y * w, p.z - sideB.z * w,
      p.x + sideB.x * w, p.y + sideB.y * w, p.z + sideB.z * w
    );
  }

  for (let i = 0; i < segCount; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    // Ribbon A
    indices.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1);
    // Ribbon B
    indices.push(r0 + 2, r0 + 3, r1 + 2, r0 + 3, r1 + 3, r1 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);

  const material = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return { mesh: new THREE.Mesh(geo, material), material };
}

function buildFractalForkedArcs(
  start: THREE.Vector3,
  end: THREE.Vector3,
  opts: {
    color: number;
    coreWidth: number;
    glowWidth: number;
    segments: number;
    jitter: number;
    branchCount: number;
  }
): { group: THREE.Group; materials: THREE.MeshBasicMaterial[] } {
  const group = new THREE.Group();
  const materials: THREE.MeshBasicMaterial[] = [];

  const mainPts = buildJaggedLightningPoints(start, end, opts.segments, opts.jitter);
  const core = buildTaperedRibbonBolt(mainPts, opts.coreWidth, 0xffffff, 0.98);
  const glow = buildTaperedRibbonBolt(mainPts, opts.glowWidth, opts.color, 0.62);
  group.add(glow.mesh, core.mesh);
  materials.push(core.material, glow.material);

  for (let b = 0; b < opts.branchCount; b++) {
    const idx = Math.max(1, Math.min(mainPts.length - 3, Math.floor((0.18 + (b / Math.max(1, opts.branchCount)) * 0.6) * mainPts.length)));
    const bStart = mainPts[idx];
    const spread = 2.2 + Math.random() * 4.2;
    const ang = Math.random() * Math.PI * 2;
    const bEnd = new THREE.Vector3(
      bStart.x + Math.cos(ang) * spread,
      Math.max(end.y + 0.2, bStart.y - (3.0 + Math.random() * 5.2)),
      bStart.z + Math.sin(ang) * spread
    );
    const bPts = buildJaggedLightningPoints(bStart, bEnd, 8, opts.jitter * 0.52);
    const bCore = buildTaperedRibbonBolt(bPts, opts.coreWidth * 0.55, 0xe0f2fe, 0.9);
    const bGlow = buildTaperedRibbonBolt(bPts, opts.glowWidth * 0.58, opts.color, 0.5);
    group.add(bGlow.mesh, bCore.mesh);
    materials.push(bCore.material, bGlow.material);

    // Secondary micro-fork off major branches!
    if (b < 2 && bPts.length > 4) {
      const mStart = bPts[Math.floor(bPts.length * 0.5)];
      const mAng = ang + (Math.random() - 0.5) * 1.4;
      const mEnd = new THREE.Vector3(
        mStart.x + Math.cos(mAng) * 2.1,
        Math.max(end.y + 0.15, mStart.y - 2.4),
        mStart.z + Math.sin(mAng) * 2.1
      );
      const mPts = buildJaggedLightningPoints(mStart, mEnd, 5, opts.jitter * 0.28);
      const mCore = buildTaperedRibbonBolt(mPts, opts.coreWidth * 0.35, 0xffffff, 0.8);
      group.add(mCore.mesh);
      materials.push(mCore.material);
    }
  }

  return { group, materials };
}

/**
 * 1. Cửu Tiêu Thần Lôi (5-Layer Realistic AAA Lightning Strike):
 *  - Layer 1: Crossed 3D Volumetric Textured Lightning Column (Kenney CC0 spark_05/06 + GLSL Electric Shader, 3-pulse re-jitter!)
 *  - Layer 2: Fractal Tapered Ribbon Core + Forked Branches + Micro-Arcs (ZERO stiff cylinders!)
 *  - Layer 3: Swirling Volumetric Smoke Thundercloud (smoke_07 + light_02)
 *  - Layer 4: Ground Scorch Crack Decal (scorch_02/03) + Arcane Thunder Seal (magic_04/05) + Blinding Flare (flare_01)
 *  - Layer 5: Parabolic Electric Spark Shower + Dynamic PointLight Flash
 */
export function createSkyThunderStrike(
  target: THREE.Vector3,
  groundY: number,
  color = 0xa855f7,
  scale = 1.0,
  withFlashLight = true,
  textures?: ThunderVfxTextures
): ThunderVfxHandle {
  const group = new THREE.Group();
  const skyHeight = 23 * Math.max(0.85, Math.min(1.4, scale));
  const impact = new THREE.Vector3(target.x, groundY + 0.14, target.z);
  const skyTop = new THREE.Vector3(
    target.x + (Math.random() - 0.5) * 3.0,
    groundY + skyHeight,
    target.z + (Math.random() - 0.5) * 3.0
  );

  // Layer 1: Crossed 3D Volumetric Textured Lightning Column (real CC0 lightning sprite + GLSL electric distortion!)
  const boltTexA = textures?.spark05 ?? textures?.spark06 ?? null;
  const boltTexB = textures?.spark06 ?? textures?.spark05 ?? null;
  const volBolt = buildVolumetricTexturedBolt(skyTop, impact, 5.2 * scale, color, boltTexA, Math.random() * 100);
  group.add(volBolt.group);

  // Layer 2: Two alternating fractal branching ribbon sets that snap-swap on strike pulses for hyper-real lightning flicker!
  const arcSetA = buildFractalForkedArcs(skyTop, impact, {
    color,
    coreWidth: 0.085 * scale,
    glowWidth: 0.24 * scale,
    segments: 18,
    jitter: 1.45 * scale,
    branchCount: 4,
  });
  const arcSetB = buildFractalForkedArcs(skyTop, impact, {
    color,
    coreWidth: 0.075 * scale,
    glowWidth: 0.22 * scale,
    segments: 18,
    jitter: 1.55 * scale,
    branchCount: 4,
  });
  arcSetB.group.visible = false;
  group.add(arcSetA.group, arcSetB.group);

  // Layer 3: Swirling Dark-Violet Volumetric Thundercloud (smoke_07 + electric heart light_02!)
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0x4c1d95,
    map: textures?.smoke07 ?? null,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.5 * scale, 11.5 * scale), cloudMat);
  cloudMesh.rotation.x = -Math.PI / 2;
  cloudMesh.position.set(skyTop.x, skyTop.y - 0.5, skyTop.z);
  group.add(cloudMesh);

  const cloudHeartMat = new THREE.MeshBasicMaterial({
    color,
    map: textures?.light02 ?? textures?.flare01 ?? null,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cloudHeart = new THREE.Mesh(new THREE.PlaneGeometry(7.2 * scale, 7.2 * scale), cloudHeartMat);
  cloudHeart.rotation.x = -Math.PI / 2;
  cloudHeart.position.set(skyTop.x, skyTop.y - 0.65, skyTop.z);
  group.add(cloudHeart);

  // Layer 4A: Scorched Ground Lightning Cracks (lingers briefly after strike!)
  const scorchTex = textures?.scorch02 ?? textures?.scorch03 ?? textures?.scorch01 ?? null;
  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x0f071a,
    map: scorchTex,
    transparent: true,
    opacity: scorchTex ? 0.78 : 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scorchPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.6 * scale, 5.6 * scale), scorchMat);
  scorchPlane.rotation.x = -Math.PI / 2;
  scorchPlane.rotation.z = Math.random() * Math.PI * 2;
  scorchPlane.position.set(target.x, groundY + 0.11, target.z);
  group.add(scorchPlane);

  // Layer 4B: Intricate Glowing Arcane Thunder Seal (magic_04 / magic_05)
  const sealTex = textures?.magic04 ?? textures?.magic05 ?? null;
  const sealMat = new THREE.MeshBasicMaterial({
    color,
    map: sealTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerSeal = new THREE.Mesh(
    sealTex ? new THREE.PlaneGeometry(5.2 * scale, 5.2 * scale) : new THREE.RingGeometry(1.5 * scale, 2.2 * scale, 8),
    sealMat
  );
  outerSeal.rotation.x = -Math.PI / 2;
  outerSeal.position.set(target.x, groundY + 0.16, target.z);
  group.add(outerSeal);

  // Layer 4C: Blinding White-Electric Impact Flare (crossed billboard at strike point)
  const flareMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    map: textures?.flare01 ?? textures?.light02 ?? null,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flareGroup = new THREE.Group();
  flareGroup.position.set(target.x, groundY + 1.15 * scale, target.z);
  const flareGeo = new THREE.PlaneGeometry(5.4 * scale, 5.4 * scale);
  for (let i = 0; i < 2; i++) {
    const fm = new THREE.Mesh(flareGeo, flareMat);
    fm.rotation.y = i * (Math.PI * 0.5);
    flareGroup.add(fm);
  }
  group.add(flareGroup);

  // Layer 5: Parabolic Electric Spark Shower flying out from impact!
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    map: textures?.spark04 ?? textures?.flare01 ?? null,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkGeo = new THREE.PlaneGeometry(0.65 * scale, 0.65 * scale);
  const sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
  for (let i = 0; i < 16; i++) {
    const sm = new THREE.Mesh(sparkGeo, sparkMat);
    sm.position.set(target.x, groundY + 0.35, target.z);
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const spd = (3.8 + Math.random() * 5.8) * scale;
    sparks.push({
      mesh: sm,
      vel: new THREE.Vector3(Math.cos(a) * spd, (4.2 + Math.random() * 5.2) * scale, Math.sin(a) * spd),
    });
    group.add(sm);
  }

  let flashLight: THREE.PointLight | null = null;
  if (withFlashLight) {
    flashLight = new THREE.PointLight(color, 22 * scale, 30 * scale, 1.5);
    flashLight.position.set(target.x, groundY + 3.4, target.z);
    group.add(flashLight);
  }

  let elapsedSec = 0;
  return {
    group,
    duration: 0.68,
    update: (t, dt) => {
      elapsedSec += dt;
      // 3-pulse rapid strike flicker (snap-swaps fractal bolt silhouette + volumetric texture!)
      const boltLife = Math.min(1, t / 0.62);
      const pulsePhase = Math.floor(t * 20) % 2;
      arcSetA.group.visible = boltLife < 1 && pulsePhase === 0;
      arcSetB.group.visible = boltLife < 1 && pulsePhase === 1;
      if (boltTexA && boltTexB) {
        volBolt.material.uniforms.uTex.value = pulsePhase === 0 ? boltTexA : boltTexB;
      }

      const flicker = boltLife < 0.65 ? (Math.sin(t * 115) > -0.35 ? 1.0 : 0.42) : Math.max(0, 1 - (boltLife - 0.65) / 0.35);
      volBolt.material.uniforms.uTime.value = elapsedSec;
      volBolt.material.uniforms.uProgress.value = boltLife;
      volBolt.material.uniforms.uOpacity.value = flicker;
      volBolt.group.rotation.y += dt * 4.5;

      for (const m of arcSetA.materials) {
        m.opacity = flicker * (m.color.getHex() === 0xffffff ? 0.98 : 0.65);
      }
      for (const m of arcSetB.materials) {
        m.opacity = flicker * (m.color.getHex() === 0xffffff ? 0.98 : 0.65);
      }

      cloudMesh.rotation.z += dt * 2.8;
      cloudMat.opacity = 0.85 * Math.max(0, 1 - t * 1.25);
      cloudHeartMat.opacity = 0.95 * Math.exp(-5.5 * t);

      // Ground burn crack lingers longer than the bolt itself for visceral impact weight!
      scorchMat.opacity = (scorchTex ? 0.78 : 0.35) * Math.max(0, 1 - Math.max(0, t - 0.35) / 0.65);
      outerSeal.rotation.z += dt * 2.6;
      const sealScale = 0.75 + Math.min(1, t * 2.4) * 0.65;
      outerSeal.scale.setScalar(sealScale);
      sealMat.opacity = 0.92 * (1 - t);

      const flareFade = Math.exp(-7.5 * t);
      flareMat.opacity = flareFade;
      flareGroup.scale.setScalar(0.65 + t * 2.2);
      flareGroup.rotation.y += dt * 8;

      sparkMat.opacity = 0.95 * Math.max(0, 1 - t * 1.15);
      for (const sp of sparks) {
        sp.vel.y -= 16 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        if (sp.mesh.position.y < groundY + 0.1) {
          sp.mesh.position.y = groundY + 0.1;
          sp.vel.y *= -0.35;
        }
        sp.mesh.rotation.z += dt * 12;
        sp.mesh.scale.setScalar(Math.max(0.1, 1 - t * 0.9));
      }

      if (flashLight) {
        flashLight.intensity = 22 * scale * Math.exp(-10 * t);
      }
    },
  };
}

/**
 * 2. Lôi Xích Liên Hoàn — Crackling Textured 3D Chain Lightning arcing between targets!
 */
export function createChainLightning(
  points: readonly THREE.Vector3[],
  color = 0x38bdf8,
  textures?: ThunderVfxTextures
): ThunderVfxHandle {
  const group = new THREE.Group();
  const mats: THREE.MeshBasicMaterial[] = [];
  const shaderMats: THREE.ShaderMaterial[] = [];
  const boltTex = textures?.spark05 ?? textures?.spark06 ?? null;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segGroup = new THREE.Group();
    const vol = buildVolumetricTexturedBolt(a, b, 1.85, color, boltTex, i * 19.3 + Math.random() * 10);
    const arc = buildFractalForkedArcs(a, b, {
      color,
      coreWidth: 0.055,
      glowWidth: 0.14,
      segments: 10,
      jitter: 0.55,
      branchCount: 2,
    });
    segGroup.add(vol.group, arc.group);
    group.add(segGroup);
    shaderMats.push(vol.material);
    mats.push(...arc.materials);
  }

  let elapsedSec = 0;
  return {
    group,
    duration: 0.36,
    update: (t, dt) => {
      elapsedSec += dt;
      const flicker = t < 0.65 ? (Math.sin(t * 120) > -0.3 ? 1 : 0.38) : Math.max(0, 1 - (t - 0.65) / 0.35);
      for (const sm of shaderMats) {
        sm.uniforms.uTime.value = elapsedSec;
        sm.uniforms.uProgress.value = t;
        sm.uniforms.uOpacity.value = flicker;
      }
      for (const m of mats) {
        m.opacity = flicker * (m.color.getHex() === 0xffffff ? 0.96 : 0.65);
      }
    },
  };
}

/**
 * 3. Lôi Tổ Lôi Vực — Grand Rotating Textured Arcane Thunder Domain with Rising Fractal Arcs!
 */
export function createThunderDomain(
  center: THREE.Vector3,
  groundY: number,
  radius = 8.5,
  duration = 2.6,
  color = 0xa855f7,
  textures?: ThunderVfxTextures
): ThunderVfxHandle {
  const group = new THREE.Group();
  group.position.set(center.x, groundY + 0.16, center.z);

  const magicTexA = textures?.magic05 ?? textures?.magic04 ?? null;
  const magicTexB = textures?.magic04 ?? textures?.magic05 ?? null;

  const outerMat = new THREE.MeshBasicMaterial({
    color,
    map: magicTexA,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerRing = new THREE.Mesh(
    magicTexA ? new THREE.PlaneGeometry(radius * 2.15, radius * 2.15) : new THREE.RingGeometry(radius * 0.88, radius, 8),
    outerMat
  );
  outerRing.rotation.x = -Math.PI / 2;
  group.add(outerRing);

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    map: magicTexB,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerRing = new THREE.Mesh(
    magicTexB ? new THREE.PlaneGeometry(radius * 1.4, radius * 1.4) : new THREE.RingGeometry(radius * 0.56, radius * 0.66, 8),
    innerMat
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.03;
  group.add(innerRing);

  // Dark electrified scorch halo under the storm domain
  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x1e1036,
    map: textures?.scorch03 ?? textures?.smoke07 ?? null,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.0, radius * 2.0), scorchMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.02;
  group.add(disc);

  // 6 Rising volumetric fractal electric tendrils dancing around the perimeter!
  const arcGroup = new THREE.Group();
  const arcMats: THREE.MeshBasicMaterial[] = [];
  const volMats: THREE.ShaderMaterial[] = [];
  const boltTex = textures?.spark06 ?? textures?.spark05 ?? null;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const base = new THREE.Vector3(Math.cos(a) * radius * 0.84, 0, Math.sin(a) * radius * 0.84);
    const tip = new THREE.Vector3(Math.cos(a + 0.35) * radius * 0.68, 5.2 + (i % 2) * 2.4, Math.sin(a + 0.35) * radius * 0.68);
    const vol = buildVolumetricTexturedBolt(base, tip, 1.9, i % 2 === 0 ? color : 0x38bdf8, boltTex, i * 11.7);
    const arc = buildFractalForkedArcs(base, tip, {
      color: i % 2 === 0 ? color : 0x38bdf8,
      coreWidth: 0.045,
      glowWidth: 0.12,
      segments: 9,
      jitter: 0.5,
      branchCount: 1,
    });
    arcGroup.add(vol.group, arc.group);
    volMats.push(vol.material);
    arcMats.push(...arc.materials);
  }
  group.add(arcGroup);

  let elapsedSec = 0;
  return {
    group,
    duration,
    update: (t, dt) => {
      elapsedSec += dt;
      const fadeIn = Math.min(1, t / 0.12);
      const fadeOut = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1;
      const env = fadeIn * fadeOut;

      outerRing.rotation.z += dt * 0.95;
      innerRing.rotation.z -= dt * 1.7;
      arcGroup.rotation.y += dt * 1.45;
      outerRing.scale.setScalar(0.84 + fadeIn * 0.18 + Math.sin(t * 16) * 0.02);
      innerRing.scale.setScalar(0.84 + fadeIn * 0.18);

      outerMat.opacity = 0.88 * env;
      innerMat.opacity = 0.78 * env;
      scorchMat.opacity = 0.55 * env;

      const flicker = Math.sin(t * 72) > -0.25 ? 1.0 : 0.32;
      for (const vm of volMats) {
        vm.uniforms.uTime.value = elapsedSec;
        vm.uniforms.uProgress.value = t;
        vm.uniforms.uOpacity.value = env * flicker;
      }
      for (const m of arcMats) {
        m.opacity = env * flicker * (m.color.getHex() === 0xffffff ? 0.94 : 0.62);
      }
    },
  };
}

/**
 * 4. Lôi Quang Hộ Thể — Crackling Electric Aura Burst encircling the hero!
 */
export function createThunderAuraBurst(
  origin: THREE.Vector3,
  color = 0x38bdf8,
  textures?: ThunderVfxTextures
): ThunderVfxHandle {
  const group = new THREE.Group();
  group.position.copy(origin);
  const mats: THREE.MeshBasicMaterial[] = [];
  const volMats: THREE.ShaderMaterial[] = [];
  const boltTex = textures?.spark05 ?? textures?.spark06 ?? null;

  for (let i = 0; i < 6; i++) {
    const a1 = (i / 6) * Math.PI * 2;
    const a2 = a1 + 1.05;
    const p1 = new THREE.Vector3(Math.cos(a1) * 1.15, 0.25 + (i % 3) * 0.48, Math.sin(a1) * 1.15);
    const p2 = new THREE.Vector3(Math.cos(a2) * 1.45, 0.65 + ((i + 1) % 3) * 0.55, Math.sin(a2) * 1.45);
    const vol = buildVolumetricTexturedBolt(p1, p2, 0.95, color, boltTex, i * 7.3);
    const arc = buildFractalForkedArcs(p1, p2, {
      color,
      coreWidth: 0.036,
      glowWidth: 0.095,
      segments: 7,
      jitter: 0.26,
      branchCount: 0,
    });
    group.add(vol.group, arc.group);
    volMats.push(vol.material);
    mats.push(...arc.materials);
  }

  let elapsedSec = 0;
  return {
    group,
    duration: 0.42,
    update: (t, dt) => {
      elapsedSec += dt;
      group.rotation.y += dt * 7.2;
      group.scale.setScalar(0.85 + t * 0.95);
      const fade = 1 - t;
      for (const vm of volMats) {
        vm.uniforms.uTime.value = elapsedSec;
        vm.uniforms.uProgress.value = t;
        vm.uniforms.uOpacity.value = fade;
      }
      for (const m of mats) {
        m.opacity = fade * (m.color.getHex() === 0xffffff ? 0.95 : 0.65);
      }
    },
  };
}

/**
 * 5. Lôi Ảnh Thuấn Bộ — Jagged Textured Electric Trail left behind after a dash!
 */
export function createLightningTrail(
  from: THREE.Vector3,
  to: THREE.Vector3,
  color = 0x38bdf8,
  textures?: ThunderVfxTextures
): ThunderVfxHandle {
  const group = new THREE.Group();
  const s = from.clone().add(new THREE.Vector3(0, 1.0, 0));
  const e = to.clone().add(new THREE.Vector3(0, 1.0, 0));
  const vol = buildVolumetricTexturedBolt(s, e, 1.9, color, textures?.spark06 ?? textures?.spark05 ?? null, Math.random() * 50);
  const bolt = buildFractalForkedArcs(s, e, {
    color,
    coreWidth: 0.055,
    glowWidth: 0.15,
    segments: 12,
    jitter: 0.6,
    branchCount: 2,
  });
  group.add(vol.group, bolt.group);

  let elapsedSec = 0;
  return {
    group,
    duration: 0.36,
    update: (t, dt) => {
      elapsedSec += dt;
      const flicker = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      vol.material.uniforms.uTime.value = elapsedSec;
      vol.material.uniforms.uProgress.value = t;
      vol.material.uniforms.uOpacity.value = flicker;
      for (const m of bolt.materials) {
        m.opacity = flicker * (m.color.getHex() === 0xffffff ? 0.95 : 0.65);
      }
    },
  };
}
