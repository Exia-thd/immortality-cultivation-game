import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/dungeonGenerator';
import { BridgeSpec, OPEN_ZONE_PLAYABLE_RADIUS, WATER_LEVEL } from '../core/openWorldGenerator';

export interface AquaticLifeSystem {
  group: THREE.Group;
  fishCount: number;
  update: (dt: number, elapsed: number, playerPos?: THREE.Vector3) => void;
  dispose: () => void;
}

interface FishAgent {
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  bodyColor: THREE.Color;
  finColor: THREE.Color;
  baseDepthOffset: number;
  baseSpeed: number;
  boostTimer: number;
  turnTimer: number;
  turnRate: number;
  phase: number;
}

const KOI_PALETTES: ReadonlyArray<{ body: number; fin: number }> = [
  { body: 0xf97316, fin: 0xfef3c7 }, // Vermilion Koi
  { body: 0xfbbf24, fin: 0xfef9c3 }, // Imperial Gold Carp
  { body: 0xf8fafc, fin: 0xef4444 }, // Kohaku Red-White Koi
  { body: 0x2dd4bf, fin: 0xa5f3fc }, // Jade Spirit Fish
  { body: 0xfb7185, fin: 0xfde68a }, // Lotus Coral Koi
];

/**
 * Spawns lively schools of 3D Xianxia Koi & Jade Spirit Fish swimming strictly inside verified
 * deep-water rivers & ponds (`getGroundHeight < WATER_LEVEL - 0.85`), reacting playfully when
 * the player swims or skims across the water with Lăng Ba Vi Bộ!
 *
 * GPU-Instanced Architecture: collapses 58 fish × 7 meshes (~406 draw calls) into ONLY 4 InstancedMeshes!
 */
export function createAquaticFishSchools(opts: {
  seed: number;
  bridges: readonly BridgeSpec[];
  getGroundHeight: (x: number, z: number) => number;
  waterLevel?: number;
  targetCount?: number;
}): AquaticLifeSystem {
  const { seed, bridges, getGroundHeight } = opts;
  const waterY = opts.waterLevel ?? WATER_LEVEL;
  const targetCount = opts.targetCount ?? 58;
  const rng = mulberry32(seed + 99173);

  const group = new THREE.Group();
  group.name = 'AquaticFishSchools';

  // Shared lightweight sculpted Koi geometries (merged per material -> 4 GPU InstancedMeshes total!)
  const bodyGeo = new THREE.SphereGeometry(0.46, 10, 8);
  bodyGeo.scale(0.36, 0.34, 1.0);

  const dorsalRaw = new THREE.ConeGeometry(0.14, 0.34, 4);
  dorsalRaw.rotateX(-0.55);
  dorsalRaw.translate(0, 0.16, -0.02);

  const leftFinRaw = new THREE.ConeGeometry(0.1, 0.28, 4);
  leftFinRaw.rotateZ(Math.PI * 0.5);
  leftFinRaw.rotateY(-0.45);
  leftFinRaw.translate(0.18, -0.04, 0.08);

  const rightFinRaw = new THREE.ConeGeometry(0.1, 0.28, 4);
  rightFinRaw.rotateZ(Math.PI * 0.5);
  rightFinRaw.rotateY(Math.PI + 0.45);
  rightFinRaw.translate(-0.18, -0.04, 0.08);

  const finsGeo = mergeGeometries([dorsalRaw, leftFinRaw, rightFinRaw], false)!;
  dorsalRaw.dispose();
  leftFinRaw.dispose();
  rightFinRaw.dispose();

  const eyeLRaw = new THREE.SphereGeometry(0.032, 6, 5);
  eyeLRaw.translate(0.1, 0.04, 0.34);
  const eyeRRaw = new THREE.SphereGeometry(0.032, 6, 5);
  eyeRRaw.translate(-0.1, 0.04, 0.34);
  const eyesGeo = mergeGeometries([eyeLRaw, eyeRRaw], false)!;
  eyeLRaw.dispose();
  eyeRRaw.dispose();

  const tailGeo = new THREE.ConeGeometry(0.22, 0.44, 4);
  tailGeo.rotateX(Math.PI * 0.5);
  tailGeo.scale(0.32, 1.0, 1.0);
  tailGeo.translate(0, 0, -0.18);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x332211,
    emissiveIntensity: 0.22,
    roughness: 0.28,
    metalness: 0.12,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x222222,
    emissiveIntensity: 0.16,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const isDeepWater = (x: number, z: number): boolean => getGroundHeight(x, z) < waterY - 0.85;

  const schoolCenters: Array<{ x: number; z: number }> = [];
  for (const br of bridges) {
    const dirX = -Math.sin(br.rotY);
    const dirZ = Math.cos(br.rotY);
    for (const offset of [-48, -26, -12, 12, 26, 48]) {
      const sx = br.x + dirX * offset + (rng() - 0.5) * 8;
      const sz = br.z + dirZ * offset + (rng() - 0.5) * 8;
      if (isDeepWater(sx, sz)) {
        schoolCenters.push({ x: sx, z: sz });
      }
    }
  }

  for (let i = 0; i < 420 && schoolCenters.length < 22; i++) {
    const a = rng() * Math.PI * 2;
    const r = 46 + rng() * Math.min(390, OPEN_ZONE_PLAYABLE_RADIUS - 60);
    const sx = Math.cos(a) * r;
    const sz = Math.sin(a) * r;
    if (!isDeepWater(sx, sz)) continue;
    if (schoolCenters.some((c) => Math.hypot(c.x - sx, c.z - sz) < 20)) continue;
    schoolCenters.push({ x: sx, z: sz });
  }

  const agents: FishAgent[] = [];

  for (let i = 0; i < targetCount && schoolCenters.length > 0; i++) {
    const center = schoolCenters[i % schoolCenters.length];
    let fx = center.x;
    let fz = center.z;
    for (let attempt = 0; attempt < 8; attempt++) {
      const candX = center.x + (rng() - 0.5) * 14;
      const candZ = center.z + (rng() - 0.5) * 14;
      if (isDeepWater(candX, candZ)) {
        fx = candX;
        fz = candZ;
        break;
      }
    }
    if (!isDeepWater(fx, fz)) continue;

    const pal = KOI_PALETTES[Math.floor(rng() * KOI_PALETTES.length)];
    const scale = 0.72 + rng() * 0.56;
    const depthOffset = 0.24 + rng() * 0.36;
    const bedY = getGroundHeight(fx, fz);
    const fy = Math.max(bedY + 0.26, waterY - depthOffset);

    agents.push({
      homeX: center.x,
      homeZ: center.z,
      x: fx,
      y: fy,
      z: fz,
      yaw: rng() * Math.PI * 2,
      scale,
      bodyColor: new THREE.Color(pal.body),
      finColor: new THREE.Color(pal.fin),
      baseDepthOffset: depthOffset,
      baseSpeed: 1.55 + rng() * 1.45,
      boostTimer: 0,
      turnTimer: 0.8 + rng() * 2.4,
      turnRate: (rng() - 0.5) * 0.9,
      phase: rng() * Math.PI * 2,
    });
  }

  const maxCount = Math.max(1, agents.length);
  const originX = agents[0]?.x ?? 0;
  const originY = agents[0]?.y ?? waterY - 0.4;
  const originZ = agents[0]?.z ?? 0;

  const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, maxCount);
  const finsInst = new THREE.InstancedMesh(finsGeo, finMat, maxCount);
  const eyesInst = new THREE.InstancedMesh(eyesGeo, eyeMat, maxCount);
  const tailInst = new THREE.InstancedMesh(tailGeo, finMat, maxCount);

  for (const inst of [bodyInst, finsInst, eyesInst, tailInst]) {
    inst.position.set(originX, originY, originZ);
    inst.frustumCulled = false;
    inst.count = 0;
    if (agents.length > 0) group.add(inst);
  }

  const VISIBLE_DIST_SQ = 115 * 115;
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpBodyMat = new THREE.Matrix4();
  const tmpTailLocal = new THREE.Matrix4();
  const tmpTailMat = new THREE.Matrix4();
  const tmpTailPos = new THREE.Vector3(0, 0, -0.42);
  const tmpTailQuat = new THREE.Quaternion();
  const tmpUnitScale = new THREE.Vector3(1, 1, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);

  const writeInstances = (dt: number, elapsed: number, playerPos?: THREE.Vector3): void => {
    if (agents.length === 0) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const px = playerPos?.x ?? originX;
    const pz = playerPos?.z ?? originZ;
    const playerNearWater = playerPos ? playerPos.y <= waterY + 1.6 : false;

    let visIdx = 0;

    for (let i = 0; i < agents.length; i++) {
      const f = agents[i];
      if (playerPos) {
        const dSq = (f.x - px) * (f.x - px) + (f.z - pz) * (f.z - pz);
        if (dSq > VISIBLE_DIST_SQ) continue;

        if (playerNearWater && dSq < 7.0 * 7.0 && dSq > 0.04) {
          const fleeYaw = Math.atan2(f.x - px, f.z - pz);
          let diff = fleeYaw - f.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          f.yaw += diff * Math.min(1, safeDt * 6.5);
          f.boostTimer = Math.max(f.boostTimer, 0.75);
        }
      }

      f.boostTimer = Math.max(0, f.boostTimer - safeDt);
      f.turnTimer -= safeDt;
      if (f.turnTimer <= 0) {
        f.turnTimer = 1.2 + ((i * 37 + Math.floor(elapsed * 10)) % 17) * 0.14;
        const distHome = Math.hypot(f.x - f.homeX, f.z - f.homeZ);
        if (distHome > 16) {
          const homeYaw = Math.atan2(f.homeX - f.x, f.homeZ - f.z);
          let diff = homeYaw - f.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          f.turnRate = THREE.MathUtils.clamp(diff * 1.4, -1.8, 1.8);
        } else {
          f.turnRate = Math.sin(elapsed * 0.7 + f.phase) * 0.85;
        }
      }

      f.yaw += f.turnRate * safeDt;
      const spd = f.baseSpeed * (f.boostTimer > 0 ? 2.5 : 1.0);
      const nx = f.x + Math.sin(f.yaw) * spd * safeDt;
      const nz = f.z + Math.cos(f.yaw) * spd * safeDt;

      const nextBedY = getGroundHeight(nx, nz);
      if (nextBedY < waterY - 0.7) {
        f.x = nx;
        f.z = nz;
        const bob = Math.sin(elapsed * 2.2 + f.phase) * 0.05;
        f.y = Math.max(nextBedY + 0.24, Math.min(waterY - 0.2, waterY - f.baseDepthOffset + bob));
      } else {
        const homeYaw = Math.atan2(f.homeX - f.x, f.homeZ - f.z);
        f.yaw = homeYaw + Math.sin(f.phase) * 0.35;
      }

      const wagFreq = f.boostTimer > 0 ? 18.0 : 8.5;
      const wagAmp = f.boostTimer > 0 ? 0.56 : 0.36;
      const wag = Math.sin(elapsed * wagFreq + f.phase) * wagAmp;

      tmpPos.set(f.x - originX, f.y - originY, f.z - originZ);
      tmpQuat.setFromAxisAngle(yAxis, f.yaw + wag * 0.16);
      tmpScale.setScalar(f.scale);
      tmpBodyMat.compose(tmpPos, tmpQuat, tmpScale);

      bodyInst.setMatrixAt(visIdx, tmpBodyMat);
      finsInst.setMatrixAt(visIdx, tmpBodyMat);
      eyesInst.setMatrixAt(visIdx, tmpBodyMat);

      tmpTailQuat.setFromAxisAngle(yAxis, -wag);
      tmpTailLocal.compose(tmpTailPos, tmpTailQuat, tmpUnitScale);
      tmpTailMat.multiplyMatrices(tmpBodyMat, tmpTailLocal);
      tailInst.setMatrixAt(visIdx, tmpTailMat);

      bodyInst.setColorAt(visIdx, f.bodyColor);
      finsInst.setColorAt(visIdx, f.finColor);
      tailInst.setColorAt(visIdx, f.finColor);
      visIdx++;
    }

    bodyInst.count = visIdx;
    finsInst.count = visIdx;
    eyesInst.count = visIdx;
    tailInst.count = visIdx;

    if (visIdx > 0) {
      bodyInst.instanceMatrix.needsUpdate = true;
      finsInst.instanceMatrix.needsUpdate = true;
      eyesInst.instanceMatrix.needsUpdate = true;
      tailInst.instanceMatrix.needsUpdate = true;
      if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;
      if (finsInst.instanceColor) finsInst.instanceColor.needsUpdate = true;
      if (tailInst.instanceColor) tailInst.instanceColor.needsUpdate = true;
    }
  };

  // Seed initial matrices once so fish are visible immediately on frame 0
  writeInstances(0.016, 0);

  const dispose = (): void => {
    bodyInst.dispose();
    finsInst.dispose();
    eyesInst.dispose();
    tailInst.dispose();
    bodyGeo.dispose();
    finsGeo.dispose();
    eyesGeo.dispose();
    tailGeo.dispose();
    bodyMat.dispose();
    finMat.dispose();
    eyeMat.dispose();
  };

  return {
    group,
    fishCount: agents.length,
    update: writeInstances,
    dispose,
  };
}
