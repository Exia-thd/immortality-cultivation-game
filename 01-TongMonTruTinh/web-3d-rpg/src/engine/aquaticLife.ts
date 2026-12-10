import * as THREE from 'three';
import { mulberry32 } from '../core/dungeonGenerator';
import { BridgeSpec, OPEN_ZONE_PLAYABLE_RADIUS, WATER_LEVEL } from '../core/openWorldGenerator';

export interface AquaticLifeSystem {
  group: THREE.Group;
  fishCount: number;
  update: (dt: number, elapsed: number, playerPos?: THREE.Vector3) => void;
  dispose: () => void;
}

interface FishAgent {
  root: THREE.Group;
  tailPivot: THREE.Group;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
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
 * deep-water rivers & ponds (`getGroundHeight < WATER_LEVEL - 0.95`), reacting playfully when
 * the player swims or skims across the water with Lăng Ba Vi Bộ!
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

  // Shared lightweight sculpted Koi geometries (reused across all fish -> minimal VRAM)
  const bodyGeo = new THREE.SphereGeometry(0.46, 10, 8);
  bodyGeo.scale(0.36, 0.34, 1.0); // Sleek spindle fish body (~0.92m long at scale 1.0)

  const dorsalGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
  dorsalGeo.rotateX(-0.55);

  const pecGeo = new THREE.ConeGeometry(0.1, 0.28, 4);
  pecGeo.rotateZ(Math.PI * 0.5);

  const tailGeo = new THREE.ConeGeometry(0.22, 0.44, 4);
  tailGeo.rotateX(Math.PI * 0.5);
  tailGeo.scale(0.32, 1.0, 1.0);

  const eyeGeo = new THREE.SphereGeometry(0.032, 6, 5);

  const bodyMats = KOI_PALETTES.map(
    (p) =>
      new THREE.MeshStandardMaterial({
        color: p.body,
        emissive: p.body,
        emissiveIntensity: 0.24,
        roughness: 0.28,
        metalness: 0.12,
      })
  );
  const finMats = KOI_PALETTES.map(
    (p) =>
      new THREE.MeshStandardMaterial({
        color: p.fin,
        emissive: p.fin,
        emissiveIntensity: 0.18,
        roughness: 0.35,
        side: THREE.DoubleSide,
      })
  );
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const isDeepWater = (x: number, z: number): boolean => getGroundHeight(x, z) < waterY - 0.85;

  // Gather natural deep-water school anchor points (prioritize areas around bridges & river channels!)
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

  // Also discover additional deep-water river & natural pond spots across the playable zone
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

    const palIdx = Math.floor(rng() * KOI_PALETTES.length);
    const scale = 0.72 + rng() * 0.56;
    const fishRoot = new THREE.Group();
    fishRoot.scale.setScalar(scale);

    const body = new THREE.Mesh(bodyGeo, bodyMats[palIdx]);
    fishRoot.add(body);

    const dorsal = new THREE.Mesh(dorsalGeo, finMats[palIdx]);
    dorsal.position.set(0, 0.16, -0.02);
    fishRoot.add(dorsal);

    const leftFin = new THREE.Mesh(pecGeo, finMats[palIdx]);
    leftFin.position.set(0.18, -0.04, 0.08);
    leftFin.rotation.y = -0.45;
    fishRoot.add(leftFin);

    const rightFin = new THREE.Mesh(pecGeo, finMats[palIdx]);
    rightFin.position.set(-0.18, -0.04, 0.08);
    rightFin.rotation.y = Math.PI + 0.45;
    fishRoot.add(rightFin);

    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.1, 0.04, 0.34);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(-0.1, 0.04, 0.34);
    fishRoot.add(eyeL, eyeR);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.42);
    const tail = new THREE.Mesh(tailGeo, finMats[palIdx]);
    tail.position.set(0, 0, -0.18);
    tailPivot.add(tail);
    fishRoot.add(tailPivot);

    const depthOffset = 0.24 + rng() * 0.36;
    const bedY = getGroundHeight(fx, fz);
    const fy = Math.max(bedY + 0.26, waterY - depthOffset);
    const yaw = rng() * Math.PI * 2;
    fishRoot.position.set(fx, fy, fz);
    fishRoot.rotation.y = yaw;
    group.add(fishRoot);

    agents.push({
      root: fishRoot,
      tailPivot,
      homeX: center.x,
      homeZ: center.z,
      x: fx,
      y: fy,
      z: fz,
      yaw,
      baseDepthOffset: depthOffset,
      baseSpeed: 1.55 + rng() * 1.45,
      boostTimer: 0,
      turnTimer: 0.8 + rng() * 2.4,
      turnRate: (rng() - 0.5) * 0.9,
      phase: rng() * Math.PI * 2,
    });
  }

  const VISIBLE_DIST_SQ = 115 * 115;

  const update = (dt: number, elapsed: number, playerPos?: THREE.Vector3): void => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const px = playerPos?.x ?? 0;
    const pz = playerPos?.z ?? 0;
    const playerNearWater = playerPos ? playerPos.y <= waterY + 1.6 : false;

    for (let i = 0; i < agents.length; i++) {
      const f = agents[i];
      if (playerPos) {
        const dSq = (f.x - px) * (f.x - px) + (f.z - pz) * (f.z - pz);
        const vis = dSq <= VISIBLE_DIST_SQ;
        if (f.root.visible !== vis) f.root.visible = vis;
        if (!vis) continue;

        // Playfully dart away when player swims, wades, or runs Lăng Ba Vi Bộ nearby!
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

      // Stay strictly inside deep water — smoothly turn back into channel if approaching a bank!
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

      f.root.position.set(f.x, f.y, f.z);
      f.root.rotation.y = f.yaw + wag * 0.16;
      f.tailPivot.rotation.y = -wag;
    }
  };

  const dispose = (): void => {
    bodyGeo.dispose();
    dorsalGeo.dispose();
    pecGeo.dispose();
    tailGeo.dispose();
    eyeGeo.dispose();
    eyeMat.dispose();
    for (const m of bodyMats) m.dispose();
    for (const m of finMats) m.dispose();
  };

  return {
    group,
    fishCount: agents.length,
    update,
    dispose,
  };
}
