import * as THREE from 'three';

export interface ThunderVfxHandle {
  group: THREE.Group;
  duration: number;
  update: (t: number, dt: number) => void;
}

/**
 * Pure, testable 3D jagged lightning path generator using midpoint-style perpendicular displacement.
 * Guarantees exact start & end anchors while creating organic zig-zag kinks in 3D space!
 */
export function buildJaggedLightningPoints(
  start: THREE.Vector3,
  end: THREE.Vector3,
  segments = 10,
  jitter = 0.85,
  rng: () => number = Math.random
): THREE.Vector3[] {
  const count = Math.max(2, Math.floor(segments));
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = Math.max(0.01, dir.length());
  const fwd = dir.clone().divideScalar(len);

  // Build two orthogonal axes perpendicular to the bolt direction
  const refUp = Math.abs(fwd.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const right = new THREE.Vector3().crossVectors(fwd, refUp).normalize();
  const ortho = new THREE.Vector3().crossVectors(right, fwd).normalize();

  const pts: THREE.Vector3[] = [start.clone()];
  for (let i = 1; i < count; i++) {
    const frac = i / count;
    // Taper displacement near endpoints so bolt anchors cleanly at sky & impact target
    const envelope = Math.sin(frac * Math.PI);
    const p = new THREE.Vector3().lerpVectors(start, end, frac);
    const ox = (rng() - 0.5) * 2 * jitter * envelope;
    const oz = (rng() - 0.5) * 2 * jitter * envelope;
    p.addScaledVector(right, ox);
    p.addScaledVector(ortho, oz);
    pts.push(p);
  }
  pts.push(end.clone());
  return pts;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Builds a thick, crisp 3D lightning polyline mesh using connected 5-sided cylinder segments
 * (avoids WebGL 1px line limitations on Windows & ignites UnrealBloomPass brightly!).
 */
function buildBoltMeshGroup(
  points: readonly THREE.Vector3[],
  radius: number,
  colorHex: number,
  opacity: number
): { group: THREE.Group; material: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const segDir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    segDir.subVectors(b, a);
    const segLen = segDir.length();
    if (segLen < 0.001) continue;

    // Slight overlap (+8%) seals corners seamlessly at sharp bends
    const geo = new THREE.CylinderGeometry(radius * 0.88, radius, segLen * 1.08, 5, 1, true);
    const mesh = new THREE.Mesh(geo, material);
    mid.addVectors(a, b).multiplyScalar(0.5);
    mesh.position.copy(mid);
    quat.setFromUnitVectors(UP_AXIS, segDir.divideScalar(segLen));
    mesh.quaternion.copy(quat);
    group.add(mesh);
  }

  return { group, material };
}

/**
 * Creates a full 2-layer HDR jagged bolt (blinding white core + electric violet/cyan sheath)
 * plus optional forked secondary lightning branches shooting off mid-air!
 */
function buildBranchingBolt(
  start: THREE.Vector3,
  end: THREE.Vector3,
  opts: {
    color: number;
    coreRadius: number;
    glowRadius: number;
    segments: number;
    jitter: number;
    branchCount: number;
  }
): { group: THREE.Group; materials: THREE.MeshBasicMaterial[] } {
  const group = new THREE.Group();
  const materials: THREE.MeshBasicMaterial[] = [];

  const mainPts = buildJaggedLightningPoints(start, end, opts.segments, opts.jitter);
  const core = buildBoltMeshGroup(mainPts, opts.coreRadius, 0xffffff, 0.98);
  const glow = buildBoltMeshGroup(mainPts, opts.glowRadius, opts.color, 0.72);
  group.add(glow.group, core.group);
  materials.push(core.material, glow.material);

  for (let b = 0; b < opts.branchCount; b++) {
    const idx = Math.max(1, Math.min(mainPts.length - 2, Math.floor((0.25 + b * 0.22) * mainPts.length)));
    const bStart = mainPts[idx];
    const spread = 2.6 + Math.random() * 3.4;
    const ang = Math.random() * Math.PI * 2;
    const bEnd = new THREE.Vector3(
      bStart.x + Math.cos(ang) * spread,
      Math.max(end.y + 0.3, bStart.y - (3.2 + Math.random() * 4.5)),
      bStart.z + Math.sin(ang) * spread
    );
    const bPts = buildJaggedLightningPoints(bStart, bEnd, 5, opts.jitter * 0.55);
    const bCore = buildBoltMeshGroup(bPts, opts.coreRadius * 0.52, 0xe0f2fe, 0.92);
    const bGlow = buildBoltMeshGroup(bPts, opts.glowRadius * 0.56, opts.color, 0.58);
    group.add(bGlow.group, bCore.group);
    materials.push(bCore.material, bGlow.material);
  }

  return { group, materials };
}

/**
 * 1. Cửu Tiêu Thần Lôi — Sky-to-Ground Multi-Branch Pillar + Swirling Thundercloud + Bagua Seal + PointLight Flash!
 */
export function createSkyThunderStrike(
  target: THREE.Vector3,
  groundY: number,
  color = 0xa855f7,
  scale = 1.0,
  withFlashLight = true
): ThunderVfxHandle {
  const group = new THREE.Group();
  const skyHeight = 22 * Math.max(0.85, Math.min(1.4, scale));
  const impact = new THREE.Vector3(target.x, groundY + 0.15, target.z);
  const skyTop = new THREE.Vector3(
    target.x + (Math.random() - 0.5) * 3.2,
    groundY + skyHeight,
    target.z + (Math.random() - 0.5) * 3.2
  );

  // Main jagged branching bolt (white HDR core + electric sheath + 3 forked branches!)
  const bolt = buildBranchingBolt(skyTop, impact, {
    color,
    coreRadius: 0.11 * scale,
    glowRadius: 0.28 * scale,
    segments: 11,
    jitter: 1.35 * scale,
    branchCount: 3,
  });
  group.add(bolt.group);

  // Swirling Dark-Violet Thundercloud Ring (Lôi Vân) high above the strike
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0x3b0764,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cloudRing = new THREE.Mesh(new THREE.RingGeometry(1.4 * scale, 4.4 * scale, 24), cloudMat);
  cloudRing.rotation.x = -Math.PI / 2;
  cloudRing.position.set(skyTop.x, skyTop.y - 0.5, skyTop.z);
  group.add(cloudRing);

  const cloudGlowMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cloudCore = new THREE.Mesh(new THREE.CircleGeometry(1.7 * scale, 18), cloudGlowMat);
  cloudCore.rotation.x = -Math.PI / 2;
  cloudCore.position.set(skyTop.x, skyTop.y - 0.6, skyTop.z);
  group.add(cloudCore);

  // Ancient Octagonal Thunder Seal (Lôi Trận Bát Quái) scorched onto the impact ground!
  const sealMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerSeal = new THREE.Mesh(new THREE.RingGeometry(1.5 * scale, 2.2 * scale, 8), sealMat);
  outerSeal.rotation.x = -Math.PI / 2;
  outerSeal.position.set(target.x, groundY + 0.16, target.z);
  group.add(outerSeal);

  const innerSealMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerSeal = new THREE.Mesh(new THREE.RingGeometry(0.65 * scale, 1.15 * scale, 8), innerSealMat);
  innerSeal.rotation.x = -Math.PI / 2;
  innerSeal.position.set(target.x, groundY + 0.19, target.z);
  group.add(innerSeal);

  // Real-time Thunder Flash PointLight illuminating surrounding terrain, trees & hero!
  let flashLight: THREE.PointLight | null = null;
  if (withFlashLight) {
    flashLight = new THREE.PointLight(color, 18 * scale, 28 * scale, 1.6);
    flashLight.position.set(target.x, groundY + 3.2, target.z);
    group.add(flashLight);
  }

  return {
    group,
    duration: 0.44,
    update: (t, dt) => {
      // Rapid electric flicker on the main bolt
      const flicker = t < 0.55 ? (Math.sin(t * 95) > -0.35 ? 1.0 : 0.45) : Math.max(0, 1 - (t - 0.55) / 0.45);
      for (const m of bolt.materials) {
        m.opacity = flicker * (m.color.getHex() === 0xffffff ? 0.98 : 0.72);
      }
      bolt.group.scale.x = 1 - t * 0.35;
      bolt.group.scale.z = 1 - t * 0.35;

      cloudRing.rotation.z += dt * 4.5;
      cloudMat.opacity = 0.78 * (1 - t);
      cloudGlowMat.opacity = 0.85 * Math.exp(-4.5 * t);

      outerSeal.rotation.z += dt * 3.2;
      innerSeal.rotation.z -= dt * 5.0;
      const sealScale = 0.72 + Math.min(1, t * 2.2) * 0.75;
      outerSeal.scale.setScalar(sealScale);
      innerSeal.scale.setScalar(sealScale);
      sealMat.opacity = 0.92 * (1 - t);
      innerSealMat.opacity = 0.9 * (1 - t);

      if (flashLight) {
        flashLight.intensity = 18 * scale * Math.exp(-11 * t);
      }
    },
  };
}

/**
 * 2. Lôi Xích Liên Hoàn — Crackling Chain Lightning jumping across an ordered list of 3D points!
 */
export function createChainLightning(
  points: readonly THREE.Vector3[],
  color = 0x38bdf8
): ThunderVfxHandle {
  const group = new THREE.Group();
  const mats: THREE.MeshBasicMaterial[] = [];

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const bolt = buildBranchingBolt(a, b, {
      color,
      coreRadius: 0.065,
      glowRadius: 0.16,
      segments: 7,
      jitter: 0.55,
      branchCount: 1,
    });
    group.add(bolt.group);
    mats.push(...bolt.materials);
  }

  return {
    group,
    duration: 0.32,
    update: (t) => {
      const flicker = t < 0.6 ? (Math.sin(t * 110) > -0.3 ? 1 : 0.35) : Math.max(0, 1 - (t - 0.6) / 0.4);
      for (const m of mats) {
        m.opacity = flicker * (m.color.getHex() === 0xffffff ? 0.95 : 0.68);
      }
    },
  };
}

/**
 * 3. Lôi Tổ Lôi Vực — Grand Rotating Octagonal Thunder Ancestor Storm Domain on the ground!
 */
export function createThunderDomain(
  center: THREE.Vector3,
  groundY: number,
  radius = 8.5,
  duration = 2.6,
  color = 0xa855f7
): ThunderVfxHandle {
  const group = new THREE.Group();
  group.position.set(center.x, groundY + 0.16, center.z);

  const outerMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.88, radius, 8), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  group.add(outerRing);

  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.52, radius * 0.6, 8), innerMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.04;
  group.add(innerRing);

  const fillMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fillDisk = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 24), fillMat);
  fillDisk.rotation.x = -Math.PI / 2;
  fillDisk.position.y = -0.02;
  group.add(fillDisk);

  // 6 Rising Perimeter Electric Arcs crackling around the edge of the Lôi Vực!
  const arcGroup = new THREE.Group();
  const arcMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const base = new THREE.Vector3(Math.cos(a) * radius * 0.9, 0, Math.sin(a) * radius * 0.9);
    const top = new THREE.Vector3(Math.cos(a) * radius * 0.75, 4.8 + (i % 2) * 1.4, Math.sin(a) * radius * 0.75);
    const bolt = buildBranchingBolt(base, top, {
      color: i % 2 === 0 ? color : 0x38bdf8,
      coreRadius: 0.045,
      glowRadius: 0.12,
      segments: 6,
      jitter: 0.45,
      branchCount: 0,
    });
    arcGroup.add(bolt.group);
    arcMats.push(...bolt.materials);
  }
  group.add(arcGroup);

  return {
    group,
    duration,
    update: (t, dt) => {
      outerRing.rotation.z += dt * 1.1;
      innerRing.rotation.z -= dt * 1.85;
      arcGroup.rotation.y += dt * 1.3;

      const fade = t < 0.12 ? t / 0.12 : t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 1;
      const pulse = 0.78 + Math.sin(t * 28) * 0.22;
      outerMat.opacity = 0.85 * fade;
      innerMat.opacity = 0.78 * fade * pulse;
      fillMat.opacity = 0.14 * fade;
      for (const m of arcMats) {
        m.opacity = fade * (Math.sin(t * 70 + m.id) > -0.2 ? 0.85 : 0.25);
      }
    },
  };
}

/**
 * 4. Lôi Quang Hộ Thể — Crackling Electric Body Aura Burst around the heroine!
 */
export function createThunderAuraBurst(origin: THREE.Vector3, color = 0x38bdf8): ThunderVfxHandle {
  const group = new THREE.Group();
  group.position.set(origin.x, origin.y + 1.05, origin.z);
  const mats: THREE.MeshBasicMaterial[] = [];

  for (let i = 0; i < 4; i++) {
    const a1 = (i / 4) * Math.PI * 2;
    const a2 = a1 + Math.PI * 0.65;
    const r = 1.25;
    const p1 = new THREE.Vector3(Math.cos(a1) * r, -0.75 + (i % 2) * 0.4, Math.sin(a1) * r);
    const p2 = new THREE.Vector3(Math.cos(a2) * r, 0.95 - (i % 2) * 0.3, Math.sin(a2) * r);
    const bolt = buildBranchingBolt(p1, p2, {
      color: i % 2 === 0 ? color : 0xa855f7,
      coreRadius: 0.04,
      glowRadius: 0.11,
      segments: 5,
      jitter: 0.32,
      branchCount: 0,
    });
    group.add(bolt.group);
    mats.push(...bolt.materials);
  }

  return {
    group,
    duration: 0.42,
    update: (t, dt) => {
      group.rotation.y += dt * 7.5;
      group.scale.setScalar(0.85 + t * 0.9);
      const fade = 1 - t;
      for (const m of mats) m.opacity = fade * 0.9;
    },
  };
}

/**
 * 5. Lôi Ảnh Thuấn Bộ — Jagged Lightning Trail left behind across a dash-slash path!
 */
export function createLightningTrail(
  from: THREE.Vector3,
  to: THREE.Vector3,
  color = 0x38bdf8
): ThunderVfxHandle {
  const a = from.clone().add(new THREE.Vector3(0, 1.05, 0));
  const b = to.clone().add(new THREE.Vector3(0, 1.05, 0));
  const bolt = buildBranchingBolt(a, b, {
    color,
    coreRadius: 0.075,
    glowRadius: 0.2,
    segments: 9,
    jitter: 0.65,
    branchCount: 2,
  });

  return {
    group: bolt.group,
    duration: 0.38,
    update: (t) => {
      const fade = 1 - t;
      for (const m of bolt.materials) {
        m.opacity = fade * (m.color.getHex() === 0xffffff ? 0.96 : 0.72);
      }
    },
  };
}
