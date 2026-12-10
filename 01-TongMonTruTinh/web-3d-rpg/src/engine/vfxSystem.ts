import * as THREE from 'three';
import { ElementType, UltimateKind } from '../core/types';
import { AssetLibrary } from './assetLoader';
import {
  createAbyssArmorBreakerUltimate,
  createAbyssalEmpressDomainUltimate,
  createAmethystBladeSanctumUltimate,
  createBikiniTidalBloomUltimate,
  createBloodMoonUltimate,
  createCatFlashDanceUltimate,
  createDragonEmperorSealUltimate,
  createDreamButterflyStormUltimate,
  createFrostDomainUltimate,
  createGoldenMeteorUltimate,
  createKimonoIaidoUltimate,
  createLotusBloomUltimate,
  createMidnightCatInfernoUltimate,
  createNineTailFoxFireUltimate,
  createOceanBreezeVortexUltimate,
  createPhoenixEmpressAscensionUltimate,
  createPhoenixFlameUltimate,
  createSakuraCharmTempestUltimate,
  createShaderImpactSphere,
  createShaderShockwave,
  createShaderSlashArc,
  createShadowVelvetStormUltimate,
  createStarlightRainUltimate,
  createSunflowerRadianceUltimate,
  createTropicalWaveUltimate,
  createWaterDragonUltimate,
} from './shaderVfx';
import {
  createChainLightning,
  createLightningTrail,
  createSkyThunderStrike,
  createThunderAuraBurst,
  createThunderDomain,
  ThunderVfxTextures,
} from './thunderVfx';

export interface Projectile {
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  speed: number;
  homingStrength: number;
  fromPlayer: boolean;
  damage: number;
  element: ElementType;
  radius: number;
  splashRadius: number;
  life: number;
  color: number;
}

export interface TelegraphZone {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  kind: 'circle' | 'line' | 'cone';
  position: THREE.Vector3;
  radius: number;
  elapsed: number;
  duration: number;
  damage: number;
  color: number;
  onTrigger?: (pos: THREE.Vector3, radius: number, damage: number) => void;
}

export interface HazardPool {
  group: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  elapsed: number;
  duration: number;
  tickTimer: number;
  tickDamage: number;
  element: ElementType;
  color: number;
}

export interface LootDrop {
  id: string;
  kind: 'stone' | 'pill' | 'key';
  amount: number;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  age: number;
}

export interface ElementalEnergyOrb {
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  energyValue: number;
  mpValue: number;
}

interface TransientEffect {
  obj: THREE.Object3D;
  elapsed: number;
  duration: number;
  update: (t: number, dt: number) => void;
}

function disposeVfxObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const anyObj = obj as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (anyObj.geometry) {
      anyObj.geometry.dispose();
    }
    if (anyObj.material) {
      if (Array.isArray(anyObj.material)) {
        for (const m of anyObj.material) m?.dispose();
      } else {
        anyObj.material.dispose();
      }
    }
  });
}

export class VfxSystem {
  readonly projectiles: Projectile[] = [];
  readonly telegraphs: TelegraphZone[] = [];
  readonly hazardPools: HazardPool[] = [];
  readonly lootDrops: LootDrop[] = [];
  private readonly energyOrbs: ElementalEnergyOrb[] = [];
  private readonly effects: TransientEffect[] = [];
  private groundHeightFn: (x: number, z: number) => number = () => 0;

  constructor(private readonly scene: THREE.Scene, private readonly assets: AssetLibrary) {}

  setGroundHeightFn(fn: (x: number, z: number) => number): void {
    this.groundHeightFn = fn;
  }

  private groundY(x: number, z: number): number {
    return this.groundHeightFn(x, z);
  }

  clearTransientForMapChange(): void {
    while (this.projectiles.length > 0) this.removeProjectile(0);
    while (this.lootDrops.length > 0) this.removeLoot(0);
    for (const z of this.telegraphs) {
      this.scene.remove(z.group);
      disposeVfxObject(z.group);
    }
    this.telegraphs.length = 0;
    for (const hp of this.hazardPools) {
      this.scene.remove(hp.group);
      disposeVfxObject(hp.group);
    }
    this.hazardPools.length = 0;
    for (const fx of this.effects) {
      this.scene.remove(fx.obj);
      disposeVfxObject(fx.obj);
    }
    this.effects.length = 0;
    for (const orb of this.energyOrbs) {
      this.scene.remove(orb.mesh);
      disposeVfxObject(orb.mesh);
    }
    this.energyOrbs.length = 0;
  }

  spawnProjectile(opts: {
    origin: THREE.Vector3;
    direction: THREE.Vector3;
    speed: number;
    fromPlayer: boolean;
    damage: number;
    element: ElementType;
    color: number;
    radius?: number;
    splashRadius?: number;
    life?: number;
    homingStrength?: number;
  }): void {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(opts.radius ?? 0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: opts.color })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry((opts.radius ?? 0.28) * 1.65, 10, 10),
      new THREE.MeshBasicMaterial({ color: opts.color, transparent: true, opacity: 0.34 })
    );
    group.add(core, halo);
    group.position.copy(opts.origin);
    this.scene.add(group);

    this.projectiles.push({
      mesh: group,
      position: opts.origin.clone(),
      velocity: opts.direction.clone().normalize().multiplyScalar(opts.speed),
      speed: opts.speed,
      homingStrength: opts.homingStrength ?? 0,
      fromPlayer: opts.fromPlayer,
      damage: opts.damage,
      element: opts.element,
      radius: opts.radius ?? 0.35,
      splashRadius: opts.splashRadius ?? 0,
      life: opts.life ?? 2.4,
      color: opts.color,
    });
  }

  /**
   * Launches a glowing 3D Crescent Blade Wave (Lưỡi Liềm Đao Khí / Sóng Trảm Yêu)
   * usable by both transformed Hengdao (player) and Boss / Mini-Boss crimson waves.
   */
  spawnBladeWave(opts: {
    origin: THREE.Vector3;
    direction: THREE.Vector3;
    speed: number;
    damage: number;
    element: ElementType;
    color: number;
    scale?: number;
    fromPlayer?: boolean;
  }): void {
    const s = opts.scale ?? 1.0;
    const fromPlayer = opts.fromPlayer ?? true;
    const group = new THREE.Group();
    const arcGeo = new THREE.TorusGeometry(1.15 * s, 0.12 * s, 8, 20, Math.PI * 0.85);
    const arcMat = new THREE.MeshBasicMaterial({
      color: opts.color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.425;

    const innerGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.65 * s, 1.2 * s, 18, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    innerGlow.rotation.x = -Math.PI / 2;
    group.add(arc, innerGlow);

    const dir = opts.direction.clone().setY(0).normalize();
    group.position.copy(opts.origin);
    group.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(group);

    this.projectiles.push({
      mesh: group,
      position: opts.origin.clone(),
      velocity: dir.multiplyScalar(opts.speed),
      speed: opts.speed,
      homingStrength: 0,
      fromPlayer,
      damage: opts.damage,
      element: opts.element,
      radius: 1.05 * s,
      splashRadius: fromPlayer ? 1.45 * s : 0,
      life: fromPlayer ? 0.72 : 1.45,
      color: opts.color,
    });
  }

  spawnSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 2.5): void {
    const fx = createShaderSlashArc(origin, yaw, color, radius, (Math.random() - 0.5) * 0.32);
    this.scene.add(fx.group);
    this.effects.push({
      obj: fx.group,
      elapsed: 0,
      duration: fx.duration,
      update: fx.update,
    });
  }

  /** Giant Slow Vertical Long-Line Cleave (Phá Không Trường Trảm — 1 thick, tall, ~13m long vertical beam splitting the ground forward!) */
  spawnVerticalLongCleave(
    origin: THREE.Vector3,
    yaw: number,
    color: number,
    length = 13.0,
    halfWidth = 2.1,
    duration = 0.82
  ): void {
    // 1. Giant standing overhead vertical crescent slicing straight down from sky to earth
    const overhead = createShaderSlashArc(origin, yaw, color, Math.min(5.2, length * 0.42), Math.PI * 0.49, Math.PI * 1.05, 0.54, 0.32);
    this.scene.add(overhead.group);
    this.effects.push({
      obj: overhead.group,
      elapsed: 0,
      duration: overhead.duration,
      update: overhead.update,
    });

    const gy = this.groundY(origin.x, origin.z);
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);

    // Master container aligned cleanly to forward direction (+Z local = forward along yaw)
    const root = new THREE.Group();
    root.position.set(origin.x, gy, origin.z);
    root.rotation.y = yaw;

    // 2. Wide glowing outer ground fissure corridor (thick lane along ground!)
    const outerWidth = halfWidth * 1.45;
    const outerGeo = new THREE.PlaneGeometry(outerWidth, length);
    outerGeo.rotateX(-Math.PI / 2);
    outerGeo.translate(0, 0.14, length * 0.52);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    root.add(outerMesh);

    // 3. Blazing white-hot inner razor fissure core right down the center
    const coreGeo = new THREE.PlaneGeometry(halfWidth * 0.48, length * 1.02);
    coreGeo.rotateX(-Math.PI / 2);
    coreGeo.translate(0, 0.18, length * 0.52);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // 4. Tall standing vertical sword-ki energy wall slicing vertically through the air along the entire ~13m forward line!
    const wallHeight = 3.2;
    const wallGeo = new THREE.PlaneGeometry(length, wallHeight);
    wallGeo.rotateY(Math.PI / 2);
    wallGeo.translate(0, wallHeight * 0.48, length * 0.52);
    const wallMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    root.add(wallMesh);

    // 5. Inner bright white vertical spine curtain for crisp readability from 3rd-person camera
    const spineGeo = new THREE.PlaneGeometry(length * 0.98, wallHeight * 0.62);
    spineGeo.rotateY(Math.PI / 2);
    spineGeo.translate(0, wallHeight * 0.34, length * 0.52);
    const spineMat = new THREE.MeshBasicMaterial({
      color: 0xfff7d6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spineMesh = new THREE.Mesh(spineGeo, spineMat);
    root.add(spineMesh);

    this.scene.add(root);
    this.effects.push({
      obj: root,
      elapsed: 0,
      duration,
      update: (t) => {
        // Fast forward tear (0 -> 0.24) then hold & fade out cleanly!
        const tear = Math.min(1, t / 0.24);
        const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
        const widthPulse = 1.0 + Math.sin(t * Math.PI) * 0.28;
        outerMesh.scale.set(widthPulse, 1, 0.15 + tear * 0.85);
        coreMesh.scale.set(1.0 - t * 0.42, 1, 0.15 + tear * 0.85);
        wallMesh.scale.set(1, 0.45 + Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.75) * 0.75, 0.15 + tear * 0.85);
        spineMesh.scale.set(1, 0.35 + (1 - t * 0.5) * 0.85, 0.15 + tear * 0.85);
        outerMat.opacity = 0.88 * Math.max(0, fade);
        coreMat.opacity = 0.96 * Math.max(0, fade);
        wallMat.opacity = 0.72 * Math.max(0, fade);
        spineMat.opacity = 0.85 * Math.max(0, fade);
      },
    });

    // 6. Staggered ground shockwave eruptions tearing straight forward along the 13m line!
    const eruptCount = 5;
    for (let i = 1; i <= eruptCount; i++) {
      const dist = (length * i) / eruptCount;
      const pt = new THREE.Vector3(origin.x + dirX * dist, gy, origin.z + dirZ * dist);
      const localGy = this.groundY(pt.x, pt.z);
      const ring = createShaderShockwave(pt, localGy, halfWidth * 1.25, color, 0.48 + i * 0.05);
      ring.group.visible = false;
      this.scene.add(ring.group);
      this.effects.push({
        obj: ring.group,
        elapsed: -i * 0.035,
        duration: ring.duration,
        update: (t) => {
          if (t < 0) {
            ring.group.visible = false;
            return;
          }
          ring.group.visible = true;
          ring.update(t, 0.016);
        },
      });
    }
  }

  /** Slow, wide, long-reach Horizontal Heavy Cleave (LMB 3rd-hit Combo Finisher!) */
  spawnHeavyWideSlashArc(
    origin: THREE.Vector3,
    yaw: number,
    color: number,
    radius = 6.2,
    arcSpan = Math.PI * 1.32,
    duration = 0.58
  ): void {
    // 1. Primary wide sweeping crescent blade arc
    const primary = createShaderSlashArc(origin, yaw, color, radius * 1.04, 0.06, arcSpan, duration, 0.34);
    this.scene.add(primary.group);
    this.effects.push({
      obj: primary.group,
      elapsed: 0,
      duration: primary.duration,
      update: primary.update,
    });

    // 2. Outer luminous shock crescent extending the long reach visually
    const outerOrigin = origin.clone().add(new THREE.Vector3(0, 0.16, 0));
    const outer = createShaderSlashArc(
      outerOrigin,
      yaw,
      0xfff3c4,
      radius * 1.14,
      -0.05,
      arcSpan * 0.94,
      duration * 1.08,
      0.66
    );
    this.scene.add(outer.group);
    this.effects.push({
      obj: outer.group,
      elapsed: 0,
      duration: outer.duration,
      update: outer.update,
    });

    // 3. Expanding ground sweep shockwave matching the long cleave reach
    const gy = this.groundY(origin.x, origin.z);
    const wave = createShaderShockwave(origin, gy, radius * 0.96, color, duration * 0.92);
    this.scene.add(wave.group);
    this.effects.push({
      obj: wave.group,
      elapsed: 0,
      duration: wave.duration,
      update: wave.update,
    });
  }

  /** Naraka-style Vertical Overhead Cleave (Chém Dọc / Phá Không Trảm!) slicing straight down into the ground */
  spawnVerticalSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 3.2): void {
    const fx = createShaderSlashArc(origin, yaw, color, radius * 1.05, Math.PI * 0.48);
    this.scene.add(fx.group);
    this.effects.push({
      obj: fx.group,
      elapsed: 0,
      duration: fx.duration,
      update: fx.update,
    });

    // Crisp ground fissure streak extending forward along the vertical blade cut!
    const len = radius * 1.15;
    const gy = this.groundY(origin.x, origin.z);
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    const streakGeo = new THREE.PlaneGeometry(0.42, len);
    const streakMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const streak = new THREE.Mesh(streakGeo, streakMat);
    streak.rotation.x = -Math.PI / 2;
    streak.rotation.z = -yaw;
    streak.position.set(origin.x + dirX * (len * 0.52), gy + 0.12, origin.z + dirZ * (len * 0.52));
    this.scene.add(streak);
    this.effects.push({
      obj: streak,
      elapsed: 0,
      duration: 0.34,
      update: (t) => {
        streak.scale.set(1 - t * 0.65, 0.4 + Math.min(1, t * 3.5) * 0.6, 1);
        streakMat.opacity = 0.9 * (1 - t);
      },
    });
  }

  /** Where Winds Meet Qinggong Jade Wind Ring expanding cleanly right beneath her feet in mid-air! */
  spawnAirStepRing(worldPos: THREE.Vector3, color = 0x5eead4, maxRadius = 2.6): void {
    const group = new THREE.Group();
    group.position.set(worldPos.x, worldPos.y + 0.12, worldPos.z);

    const outerGeo = new THREE.RingGeometry(0.42, 0.92, 28);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;

    const innerGeo = new THREE.RingGeometry(0.18, 0.42, 24);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    group.add(outer, inner);
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.42,
      update: (t) => {
        const ease = 1 - (1 - t) * (1 - t);
        group.scale.setScalar(0.55 + ease * maxRadius);
        group.rotation.y += 0.12;
        outerMat.opacity = 0.88 * (1 - t);
        innerMat.opacity = 0.72 * (1 - t);
      },
    });
  }

  /** Trailing aerial spirit-wind streaks emitted while soaring in Qinggong flight! */
  spawnWindStreak(origin: THREE.Vector3, forwardDir: THREE.Vector3, color = 0x67e8f9): void {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 1.35);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const jitterX = (Math.random() - 0.5) * 1.1;
    const jitterY = 0.35 + Math.random() * 1.05;
    const jitterZ = (Math.random() - 0.5) * 1.1;
    mesh.position.set(origin.x + jitterX, origin.y + jitterY, origin.z + jitterZ);
    mesh.rotation.y = Math.atan2(forwardDir.x, forwardDir.z);
    this.scene.add(mesh);

    const drift = forwardDir.clone().multiplyScalar(-5.5);
    this.effects.push({
      obj: mesh,
      elapsed: 0,
      duration: 0.28,
      update: (t, dt) => {
        mesh.position.addScaledVector(drift, dt);
        mat.opacity = 0.72 * (1 - t);
        mesh.scale.z = 1.0 + t * 0.6;
      },
    });
  }

  /** Concentric expanding water surface ripple (wading, treading, swimming wake) */
  spawnWaterRipple(
    x: number,
    waterY: number,
    z: number,
    maxRadius = 2.1,
    color = 0xe0f2fe,
    duration = 0.72
  ): void {
    const group = new THREE.Group();
    group.position.set(x, waterY + 0.04, z);

    const outerGeo = new THREE.RingGeometry(0.47, 0.515, 36);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;

    const innerGeo = new THREE.RingGeometry(0.24, 0.275, 28);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;

    group.add(outer, inner);
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration,
      update: (t) => {
        const ease = 1 - (1 - t) * (1 - t);
        group.scale.setScalar(0.45 + ease * maxRadius);
        outerMat.opacity = 0.44 * (1 - t);
        innerMat.opacity = 0.34 * Math.max(0, 1 - t * 1.25);
      },
    });
  }

  /** Dramatic 3D water/magma splash crown with gravity-arcing foam droplets + concentric waves */
  spawnWaterSplash(x: number, waterY: number, z: number, strength = 0.7, isLava = false): void {
    const s = Math.max(0.25, Math.min(1.25, strength));
    const waveCol = isLava ? 0xfb923c : 0xbae6fd;
    const dropCol = isLava ? 0xfef08a : 0xf0f9ff;
    this.spawnWaterRipple(x, waterY, z, 2.2 + s * 2.8, waveCol, 0.65 + s * 0.25);
    this.spawnWaterRipple(x, waterY + 0.01, z, 1.3 + s * 1.6, 0xffffff, 0.45 + s * 0.2);

    const group = new THREE.Group();
    group.position.set(x, waterY + 0.06, z);
    const count = Math.round(9 + s * 11);
    const dropGeo = new THREE.SphereGeometry(0.08 + s * 0.05, 6, 5);
    const dropMat = new THREE.MeshBasicMaterial({
      color: dropCol,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });

    const drops: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = (1.6 + Math.random() * 2.8) * (0.6 + s * 0.75);
      const vy = (3.4 + Math.random() * 4.4) * (0.55 + s * 0.75);
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.position.set(Math.cos(a) * 0.25, 0.05, Math.sin(a) * 0.25);
      group.add(m);
      drops.push({ mesh: m, vx: Math.cos(a) * spd, vy, vz: Math.sin(a) * spd });
    }
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.56 + s * 0.22,
      update: (t, dt) => {
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          d.vy -= 14.5 * dt;
          d.mesh.position.x += d.vx * dt;
          d.mesh.position.y = Math.max(-0.08, d.mesh.position.y + d.vy * dt);
          d.mesh.position.z += d.vz * dt;
          const sc = Math.max(0.1, 1 - t * 0.75);
          d.mesh.scale.setScalar(sc);
        }
        dropMat.opacity = 0.92 * (1 - t);
      },
    });
  }

  /** Iconic Wuxia Lăng Ba Vi Bộ (Thủy Thượng Phiêu) glowing Jade-Gold Water-Step Ring beneath feet! */
  spawnWaterStepLotus(x: number, waterY: number, z: number, isLava = false): void {
    const group = new THREE.Group();
    group.position.set(x, waterY + 0.05, z);

    const outerGeo = new THREE.RingGeometry(0.36, 0.44, 8);
    const outerMat = new THREE.MeshBasicMaterial({
      color: isLava ? 0xfbbf24 : 0x5eead4,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;

    const rippleGeo = new THREE.RingGeometry(0.58, 0.625, 32);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: isLava ? 0xf97316 : 0xe0f2fe,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ripple = new THREE.Mesh(rippleGeo, rippleMat);
    ripple.rotation.x = -Math.PI / 2;

    group.add(outer, ripple);
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.5,
      update: (t) => {
        const ease = 1 - (1 - t) * (1 - t);
        outer.scale.setScalar(0.55 + ease * 1.35);
        outer.rotation.z = t * 1.5;
        ripple.scale.setScalar(0.5 + ease * 2.1);
        outerMat.opacity = 0.68 * (1 - t);
        rippleMat.opacity = 0.48 * (1 - t);
      },
    });
  }

  spawnShockwave(center: THREE.Vector3, maxRadius: number, color: number, duration = 0.48): void {
    const fx = createShaderShockwave(center, this.groundY(center.x, center.z), maxRadius, color, duration);
    this.scene.add(fx.group);
    this.effects.push({
      obj: fx.group,
      elapsed: 0,
      duration: fx.duration,
      update: fx.update,
    });
  }

  /** Unique Signature Ultimate VFX for all 22 Playable Heroes (19 Female + 3 Male)! */
  spawnUniqueUltimateVfx(kind: UltimateKind, center: THREE.Vector3, radius: number, colorHex: number): void {
    const gy = this.groundY(center.x, center.z);
    if (kind === 'thunder_ancestor') {
      this.spawnThunderDomain(center, radius, 2.75, colorHex);
      return;
    }
    const handle =
      kind === 'frost_domain'
        ? createFrostDomainUltimate(center, gy, radius)
        : kind === 'phoenix_flame'
          ? createPhoenixFlameUltimate(center, gy, radius)
          : kind === 'lotus_bloom'
            ? createLotusBloomUltimate(center, gy, radius)
            : kind === 'water_dragon'
              ? createWaterDragonUltimate(center, gy, radius)
              : kind === 'blood_moon'
                ? createBloodMoonUltimate(center, gy, radius)
                : kind === 'golden_meteor'
                  ? createGoldenMeteorUltimate(center, gy, radius)
                  : kind === 'cat_flash_dance'
                    ? createCatFlashDanceUltimate(center, gy, radius)
                    : kind === 'tropical_wave'
                      ? createTropicalWaveUltimate(center, gy, radius)
                      : kind === 'ocean_breeze_vortex'
                        ? createOceanBreezeVortexUltimate(center, gy, radius)
                        : kind === 'nine_tail_fox_fire'
                          ? createNineTailFoxFireUltimate(center, gy, radius)
                          : kind === 'dream_butterfly_storm'
                            ? createDreamButterflyStormUltimate(center, gy, radius)
                            : kind === 'sunflower_radiance'
                              ? createSunflowerRadianceUltimate(center, gy, radius)
                              : kind === 'shadow_velvet_storm'
                                ? createShadowVelvetStormUltimate(center, gy, radius)
                                : kind === 'bikini_tidal_bloom'
                                  ? createBikiniTidalBloomUltimate(center, gy, radius)
                                  : kind === 'midnight_cat_inferno'
                                    ? createMidnightCatInfernoUltimate(center, gy, radius)
                                    : kind === 'sakura_charm_tempest'
                                      ? createSakuraCharmTempestUltimate(center, gy, radius)
                                      : kind === 'amethyst_blade_sanctum'
                                        ? createAmethystBladeSanctumUltimate(center, gy, radius)
                                        : kind === 'phoenix_empress_ascension'
                                          ? createPhoenixEmpressAscensionUltimate(center, gy, radius)
                                          : kind === 'abyssal_empress_domain'
                                            ? createAbyssalEmpressDomainUltimate(center, gy, radius)
                                            : kind === 'kimono_iaido'
                                          ? createKimonoIaidoUltimate(center, gy, radius)
                                          : kind === 'dragon_emperor_seal'
                                            ? createDragonEmperorSealUltimate(center, gy, radius)
                                            : kind === 'abyss_armor_breaker'
                                              ? createAbyssArmorBreakerUltimate(center, gy, radius)
                                              : kind === 'wind_blade_storm'
                                                ? createOceanBreezeVortexUltimate(center, gy, radius)
                                                : kind === 'school_sakura_barrage'
                                                  ? createSakuraCharmTempestUltimate(center, gy, radius)
                                                  : kind === 'bushido_thunder_fang'
                                                    ? createKimonoIaidoUltimate(center, gy, radius)
                                                    : kind === 'summer_spike_tsunami'
                                                      ? createTropicalWaveUltimate(center, gy, radius)
                                                      : kind === 'neon_punk_shockwave'
                                                        ? createAmethystBladeSanctumUltimate(center, gy, radius)
                                                        : kind === 'crimson_velvet_burst'
                                                          ? createBloodMoonUltimate(center, gy, radius)
                                                          : kind === 'violet_acrobat_nova'
                                                            ? createShadowVelvetStormUltimate(center, gy, radius)
                                                            : kind === 'candy_dream_vortex'
                                                              ? createDreamButterflyStormUltimate(center, gy, radius)
                                                              : kind === 'ninefold_wraith_eclipse'
                                                                ? createNineTailFoxFireUltimate(center, gy, radius)
                                                                : kind === 'snowberry_frost_bloom'
                                                                  ? createFrostDomainUltimate(center, gy, radius)
                                                                  : kind === 'vampire_crimson_domain'
                                                                    ? createAbyssalEmpressDomainUltimate(center, gy, radius)
                                                                    : kind === 'hoodie_azure_pulse'
                                                                      ? createWaterDragonUltimate(center, gy, radius)
                                                                      : createStarlightRainUltimate(center, gy, radius);
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: handle.update,
    });
    const sphere = createShaderImpactSphere(center, radius * 0.55, colorHex, 0.55);
    this.scene.add(sphere.group);
    this.effects.push({
      obj: sphere.group,
      elapsed: 0,
      duration: sphere.duration,
      update: sphere.update,
    });
  }

  private getThunderTextures(): ThunderVfxTextures {
    return {
      spark01: this.assets.getVfxTexture('spark_01'),
      spark04: this.assets.getVfxTexture('spark_04'),
      spark05: this.assets.getVfxTexture('spark_05'),
      spark06: this.assets.getVfxTexture('spark_06'),
      scorch01: this.assets.getVfxTexture('scorch_01'),
      scorch02: this.assets.getVfxTexture('scorch_02'),
      scorch03: this.assets.getVfxTexture('scorch_03'),
      magic04: this.assets.getVfxTexture('magic_04'),
      magic05: this.assets.getVfxTexture('magic_05'),
      smoke07: this.assets.getVfxTexture('smoke_07'),
      flare01: this.assets.getVfxTexture('flare_01'),
      light02: this.assets.getVfxTexture('light_02'),
    };
  }

  /**
   * 3D Sekiro/Naraka Attack Signal Glint:
   * - 'blue' (Đòn Xanh): Crisp Electric-Cyan 4-point star glint + ring -> Parryable with [F]!
   * - 'red'  (Đòn Đỏ):   Ominous Crimson-Red danger X-glint + pulsing ring -> Unblockable, MUST Dodge [Shift]!
   */
  spawnAttackSignalFlash(position: THREE.Vector3, signal: 'blue' | 'red', duration = 0.45): void {
    const color = signal === 'blue' ? 0x38bdf8 : 0xef4444;
    const coreColor = signal === 'blue' ? 0xe0f2fe : 0xfecaca;
    const group = new THREE.Group();
    group.position.set(position.x, position.y + 1.55, position.z);

    const beamGeoA = new THREE.PlaneGeometry(signal === 'red' ? 2.1 : 1.75, 0.18);
    const beamMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamA = new THREE.Mesh(beamGeoA, beamMat);
    const beamB = new THREE.Mesh(beamGeoA.clone(), beamMat.clone());
    beamB.rotation.z = Math.PI * 0.5;
    if (signal === 'red') {
      beamA.rotation.z = Math.PI * 0.25;
      beamB.rotation.z = -Math.PI * 0.25;
    }

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(signal === 'red' ? 0.3 : 0.24, 0),
      new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, signal === 'red' ? 0.68 : 0.58, 20),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    group.add(beamA, beamB, core, ring);
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: Math.max(0.22, duration),
      update: (t, dt) => {
        const pulse = t < 0.25 ? 0.45 + (t / 0.25) * 0.85 : 1.3 - (t - 0.25) * 0.55;
        group.scale.setScalar(Math.max(0.15, pulse));
        group.rotation.y += dt * (signal === 'red' ? 6.5 : 4.5);
        ring.scale.setScalar(0.85 + t * 1.15);
        const alpha = Math.max(0, 1 - Math.pow(t, 1.8));
        (beamA.material as THREE.MeshBasicMaterial).opacity = 0.96 * alpha;
        (beamB.material as THREE.MeshBasicMaterial).opacity = 0.96 * alpha;
        (core.material as THREE.MeshBasicMaterial).opacity = 0.98 * alpha;
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * alpha;
      },
    });
  }

  /** Shimmering Cyan Jade defensive parry arc raised in front of the heroine when pressing [F] */
  spawnParryBarrier(position: THREE.Vector3, yaw: number, duration = 0.45): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y + 1.1, position.z);
    group.rotation.y = yaw;

    const arcGeo = new THREE.CylinderGeometry(1.15, 1.15, 1.45, 18, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    group.add(arcMesh);

    const rimGeo = new THREE.TorusGeometry(1.16, 0.045, 6, 20, Math.PI * 0.76);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.rotation.z = Math.PI * 0.12;
    group.add(rim);

    this.scene.add(group);
    this.effects.push({
      obj: group,
      elapsed: 0,
      duration,
      update: (t) => {
        const s = 0.85 + Math.min(1, t * 5) * 0.2;
        group.scale.setScalar(s);
        const fade = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
        arcMat.opacity = 0.52 * fade;
        rimMat.opacity = 0.92 * fade;
      },
    });
  }

  /** Explosive Gold + Cyan spark burst & concentric ring on Perfect Parry! */
  spawnParryClashBurst(position: THREE.Vector3): void {
    const center = position.clone().add(new THREE.Vector3(0, 1.18, 0));
    this.spawnShockwave(position, 4.4, 0x38bdf8, 0.38);
    this.spawnShockwave(position, 3.0, 0xfbbf24, 0.3);
    this.spawnBurst(center, 0xfef08a, 18);
    this.spawnBurst(center, 0x38bdf8, 14);
  }

  /** Crimson guard-shatter burst when an Unblockable Red Attack breaks through a Parry attempt! */
  spawnGuardBreakShatter(position: THREE.Vector3): void {
    const center = position.clone().add(new THREE.Vector3(0, 1.15, 0));
    this.spawnShockwave(position, 3.8, 0xef4444, 0.42);
    this.spawnBurst(center, 0xef4444, 20);
    this.spawnBurst(center, 0xf97316, 10);
  }

  spawnLightningBolt(target: THREE.Vector3, color = 0xa855f7, scale = 1.0, withFlashLight = true): void {
    const gy = this.groundY(target.x, target.z);
    const handle = createSkyThunderStrike(target, gy, color, scale, withFlashLight, this.getThunderTextures());
    this.scene.add(handle.group);
    this.spawnShockwave(target, 3.6 * scale, color, 0.48);

    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Xích Liên Hoàn: Jagged Chain Lightning jumping across multiple 3D points! */
  spawnChainLightning(points: readonly THREE.Vector3[], color = 0x38bdf8): void {
    if (points.length < 2) return;
    const handle = createChainLightning(points, color, this.getThunderTextures());
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Tổ Lôi Vực: Rotating Textured Arcane Thunder Storm Domain with rising electric arcs! */
  spawnThunderDomain(center: THREE.Vector3, radius = 8.5, duration = 2.6, color = 0xa855f7): void {
    const gy = this.groundY(center.x, center.z);
    const handle = createThunderDomain(center, gy, radius, duration, color, this.getThunderTextures());
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Quang Hộ Thể: Crackling electric aura bursting around the hero! */
  spawnThunderAuraBurst(origin: THREE.Vector3, color = 0x38bdf8): void {
    const handle = createThunderAuraBurst(origin, color, this.getThunderTextures());
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Ảnh Thuấn Bộ: Jagged electric trail connecting dash start & end! */
  spawnLightningTrail(from: THREE.Vector3, to: THREE.Vector3, color = 0x38bdf8): void {
    const handle = createLightningTrail(from, to, color, this.getThunderTextures());
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  spawnSwordRain(center: THREE.Vector3, radius: number, color = 0x60a5fa): void {
    this.spawnShockwave(center, radius, color, 0.65);
    this.spawnThunderDomain(center, radius * 1.05, 1.15, color);
    // Strike 3 dramatic sky lightning bolts into the sword rain zone!
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + Math.random() * 0.6;
      const br = radius * 0.45;
      this.spawnLightningBolt(
        new THREE.Vector3(center.x + Math.cos(ba) * br, center.y, center.z + Math.sin(ba) * br),
        b === 0 ? 0xa855f7 : color,
        0.9,
        b === 0
      );
    }
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const r = (0.3 + Math.random() * 0.7) * radius;
      const sx = center.x + Math.cos(angle) * r;
      const sz = center.z + Math.sin(angle) * r;
      const gy = this.groundY(sx, sz);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.2, 4), mat);
      blade.rotation.x = Math.PI;
      blade.position.set(sx, gy + 8.5 + Math.random() * 3, sz);
      this.scene.add(blade);

      this.effects.push({
        obj: blade,
        elapsed: 0,
        duration: 0.55,
        update: (t) => {
          blade.position.y = THREE.MathUtils.lerp(gy + 9.5, gy + 0.8, Math.min(1, t * 1.6));
          if (t > 0.65) mat.opacity = Math.max(0, 1 - (t - 0.65) / 0.35);
        },
      });
    }
  }

  spawnBurst(origin: THREE.Vector3, color: number, count = 10): void {
    const group = new THREE.Group();
    const particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    const geo = new THREE.OctahedronGeometry(0.14, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 3.8, Math.sin(a) * spd),
      });
      group.add(m);
    }
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.55,
      update: (t, dt) => {
        for (const p of particles) {
          p.vel.y -= 11 * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.scale.setScalar(1 - t * 0.85);
        }
        mat.opacity = 0.95 * (1 - t);
      },
    });
  }

  /** Circular ground warning telegraph (Boss rings, Seismic Slam, Cursed Pools, Shadow Blink) */
  spawnTelegraph(
    position: THREE.Vector3,
    radius: number,
    duration: number,
    damage: number,
    onTrigger: (pos: THREE.Vector3, radius: number, damage: number) => void,
    color = 0xf43f5e
  ): void {
    const group = new THREE.Group();
    group.position.set(position.x, this.groundY(position.x, position.z) + 0.18, position.z);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.1, radius - 0.16), radius, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    ring.rotation.x = -Math.PI / 2;

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.3 })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = -0.01;
    fill.scale.setScalar(0.05);

    group.add(ring, fill);
    this.scene.add(group);

    this.telegraphs.push({
      group,
      fillMesh: fill,
      kind: 'circle',
      position: position.clone(),
      radius,
      elapsed: 0,
      duration,
      damage,
      color,
      onTrigger,
    });
  }

  /** Rectangular lane warning telegraph (Skeleton Lunge, Warrior/Mini-Boss Juggernaut Charge) */
  spawnLineTelegraph(
    origin: THREE.Vector3,
    yaw: number,
    length: number,
    width: number,
    duration: number,
    damage: number,
    onTrigger: () => void,
    color = 0xf97316
  ): void {
    const group = new THREE.Group();
    group.position.set(origin.x, this.groundY(origin.x, origin.z) + 0.18, origin.z);
    group.rotation.y = yaw;

    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    border.rotation.x = -Math.PI / 2;
    border.position.z = length * 0.5;

    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.92, length),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(0, 0.01, length * 0.5);
    fill.scale.set(1, 0.05, 1);

    group.add(border, fill);
    this.scene.add(group);

    this.telegraphs.push({
      group,
      fillMesh: fill,
      kind: 'line',
      position: origin.clone(),
      radius: Math.max(width, length * 0.35),
      elapsed: 0,
      duration,
      damage,
      color,
      onTrigger: () => onTrigger(),
    });
  }

  /** Frontal Fan/Cone warning telegraph (Boss Sweeping Ma Quang Cleave) */
  spawnConeTelegraph(
    origin: THREE.Vector3,
    yaw: number,
    radius: number,
    angleRad: number,
    duration: number,
    damage: number,
    onTrigger: () => void,
    color = 0xf43f5e
  ): void {
    const group = new THREE.Group();
    group.position.set(origin.x, this.groundY(origin.x, origin.z) + 0.18, origin.z);
    group.rotation.y = yaw;

    // Three.js CircleGeometry starts at +X (angle 0) counter-clockwise; after -PI/2 X-rot, +Z is -PI/2 in XY plane
    const startAngle = -Math.PI / 2 - angleRad * 0.5;
    const outline = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.18, radius, 28, 1, startAngle, angleRad),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    outline.rotation.x = -Math.PI / 2;

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28, startAngle, angleRad),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = -0.01;
    fill.scale.setScalar(0.05);

    group.add(outline, fill);
    this.scene.add(group);

    this.telegraphs.push({
      group,
      fillMesh: fill,
      kind: 'cone',
      position: origin.clone(),
      radius,
      elapsed: 0,
      duration,
      damage,
      color,
      onTrigger: () => onTrigger(),
    });
  }

  /** Persistent Ground Hazard Pool (Mage Cursed Venom Pool, Boss Demon Fire Pool) */
  spawnHazardPool(
    position: THREE.Vector3,
    radius: number,
    duration: number,
    tickDamage: number,
    color: number,
    element: ElementType
  ): void {
    // Cap simultaneous pools so framerate stays locked at 60 FPS even in Địa Ngục mode
    if (this.hazardPools.length >= 12) {
      const oldest = this.hazardPools.shift();
      if (oldest) {
        this.scene.remove(oldest.group);
        disposeVfxObject(oldest.group);
      }
    }

    const group = new THREE.Group();
    group.position.set(position.x, this.groundY(position.x, position.z) + 0.16, position.z);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
    );
    disc.rotation.x = -Math.PI / 2;

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.16, radius, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.02;

    group.add(disc, rim);
    this.scene.add(group);

    this.hazardPools.push({
      group,
      position: position.clone(),
      radius,
      elapsed: 0,
      duration,
      tickTimer: 0.25,
      tickDamage,
      element,
      color,
    });
  }

  spawnLootDrop(kind: 'stone' | 'pill' | 'key', amount: number, pos: THREE.Vector3): void {
    const keyMap = {
      stone: 'coin_stack_large',
      pill: 'bottle_A_green',
      key: 'key',
    } as const;
    const holder = new THREE.Group();
    const prop = this.assets.cloneProp(keyMap[kind]);
    prop.scale.setScalar(kind === 'key' ? 1.5 : 1.15);
    holder.add(prop);

    const glowColor = kind === 'key' ? 0xfbbf24 : kind === 'pill' ? 0x34d399 : 0x38bdf8;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.62, 18),
      new THREE.MeshBasicMaterial({ color: glowColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    holder.add(ring);

    const lootGroundY = this.groundY(pos.x, pos.z);
    holder.position.set(pos.x, Math.max(lootGroundY, -0.95) + 0.12, pos.z);
    this.scene.add(holder);

    this.lootDrops.push({
      id: `loot-${Date.now()}-${Math.random()}`,
      kind,
      amount,
      mesh: holder,
      position: holder.position.clone(),
      age: 0,
    });
  }

  removeProjectile(index: number): void {
    const p = this.projectiles[index];
    if (!p) return;
    this.scene.remove(p.mesh);
    disposeVfxObject(p.mesh);
    this.projectiles.splice(index, 1);
  }

  removeLoot(index: number): void {
    const l = this.lootDrops[index];
    if (!l) return;
    this.scene.remove(l.mesh);
    // Dispose only the glow ring (child[1]); child[0] is a cached AssetLibrary prop clone!
    const ring = l.mesh.children[1];
    if (ring) disposeVfxObject(ring);
    this.lootDrops.splice(index, 1);
  }

  /** Genshin-style Elemental Particles / Orbs bursting out of enemies and homing gracefully into the heroine! */
  spawnElementalOrbs(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    energyEach = 7,
    mpEach = 4
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.energyOrbs.length >= 24) break;
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      g.add(glow, core);
      const startPos = origin.clone().add(new THREE.Vector3(0, 1.15, 0));
      g.position.copy(startPos);
      this.scene.add(g);

      const angle = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * 2.8;
      this.energyOrbs.push({
        mesh: g,
        position: startPos,
        velocity: new THREE.Vector3(Math.cos(angle) * speed, 3.8 + Math.random() * 2.4, Math.sin(angle) * speed),
        age: 0,
        energyValue: energyEach,
        mpValue: mpEach,
      });
    }
  }

  /** Inward energy vortex motes pulled into the heroine during 3-Tier Charged Skill buildup! */
  spawnChargeInwardBurst(center: THREE.Vector3, colorHex: number, tier: number): void {
    const group = new THREE.Group();
    const count = 8 + tier * 5;
    const radius = 2.6 + tier * 1.1;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.OctahedronGeometry(0.1 + tier * 0.025, 0);
    const motes: Array<{ mesh: THREE.Mesh; start: THREE.Vector3; angle: number }> = [];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.65 + Math.random() * 0.5);
      const h = 0.25 + Math.random() * 2.2;
      const start = new THREE.Vector3(center.x + Math.cos(a) * r, center.y + h, center.z + Math.sin(a) * r);
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(start);
      group.add(m);
      motes.push({ mesh: m, start, angle: a });
    }
    this.scene.add(group);
    const target = center.clone().add(new THREE.Vector3(0, 1.25, 0));

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.36,
      update: (t) => {
        const ease = t * t;
        for (const p of motes) {
          p.mesh.position.lerpVectors(p.start, target, ease);
          p.mesh.scale.setScalar(1.1 - t * 0.7);
        }
        mat.opacity = 0.9 * (1 - t * 0.6);
      },
    });
  }

  /** Colossal piercing Thunder Emperor Beam + Ground Cleave for Released Charged Skill! */
  spawnChargedThunderBeam(
    origin: THREE.Vector3,
    yaw: number,
    length: number,
    width: number,
    colorHex: number,
    tier: number
  ): void {
    const group = new THREE.Group();
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    group.position.set(origin.x, origin.y + 1.15, origin.z);
    group.rotation.y = yaw;

    // Inner brilliant white plasma core
    const coreGeo = new THREE.CylinderGeometry(width * 0.14, width * 0.24, length, 10, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.z = length * 0.5;
    group.add(core);

    // Outer electric aura sheath
    const outerGeo = new THREE.CylinderGeometry(width * 0.34, width * 0.52, length, 12, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.z = length * 0.5;
    group.add(outer);

    // Sweeping horizontal crescent wave riding down the beam
    const waveGeo = new THREE.TorusGeometry(width * 0.55, 0.14 + tier * 0.04, 8, 20, Math.PI);
    const waveMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wave = new THREE.Mesh(waveGeo, waveMat);
    wave.rotation.x = Math.PI / 2;
    wave.rotation.z = -Math.PI / 2;
    group.add(wave);

    this.scene.add(group);
    const duration = 0.42 + tier * 0.1;

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration,
      update: (t) => {
        const shrink = 1 - t * 0.72;
        core.scale.set(shrink, shrink, 1);
        outer.scale.set(1 + t * 0.4, 1 + t * 0.4, 1);
        wave.position.z = length * Math.min(1, t * 1.45);
        wave.scale.setScalar(1 + t * 0.55);
        coreMat.opacity = 0.96 * (1 - t);
        outerMat.opacity = 0.68 * (1 - t);
        waveMat.opacity = 0.92 * (1 - t);
      },
    });

    // Sequential sky lightning strikes along the cleave lane!
    const bolts = Math.max(1, tier === 3 ? 5 : tier === 2 ? 3 : 1);
    for (let i = 0; i < bolts; i++) {
      const dist = (length / (bolts + 0.5)) * (i + 0.85);
      const p = origin.clone().addScaledVector(dir, dist);
      this.spawnLightningBolt(p, i % 2 === 0 ? colorHex : 0xa855f7, 0.95 + tier * 0.22, i === 0 || i === bolts - 1);
    }
    this.spawnShockwave(origin, 3.2 + tier * 1.4, colorHex, 0.55);
  }

  /** Spectacular Elemental Reaction visual burst (all 9 Genshin Reactions with GLSL Fresnel Spheres!) */
  spawnElementalReactionVfx(position: THREE.Vector3, reactionId: string, colorHex: number): void {
    this.spawnShockwave(position, reactionId === 'overload' || reactionId === 'bloom' ? 6.0 : 4.6, colorHex, 0.52);
    const sphere = createShaderImpactSphere(position, reactionId === 'overload' ? 3.4 : 2.5, colorHex, 0.42);
    this.scene.add(sphere.group);
    this.effects.push({ obj: sphere.group, elapsed: 0, duration: sphere.duration, update: sphere.update });
    this.spawnBurst(position.clone().add(new THREE.Vector3(0, 1.1, 0)), colorHex, 20);
    if (reactionId === 'overload') {
      this.spawnShockwave(position, 4.2, 0xf97316, 0.38);
      this.spawnThunderAuraBurst(position, 0xfb7185);
    } else if (reactionId === 'aggravate' || reactionId === 'superconduct' || reactionId === 'electro_charged') {
      this.spawnThunderAuraBurst(position, colorHex);
    } else if (reactionId === 'melt' || reactionId === 'vaporize') {
      this.spawnShockwave(position, 3.8, 0x38bdf8, 0.4);
    } else if (reactionId === 'freeze') {
      this.spawnShockwave(position, 4.4, 0xa5f3fc, 0.65);
    }
  }

  update(
    dt: number,
    playerTargetPos?: THREE.Vector3,
    onOrbCollected?: (energyGain: number, mpGain: number) => void
  ): void {
    // Update Genshin Homing Elemental Energy Orbs
    for (let i = this.energyOrbs.length - 1; i >= 0; i--) {
      const orb = this.energyOrbs[i];
      orb.age += dt;
      if (playerTargetPos && orb.age > 0.24) {
        const destX = playerTargetPos.x;
        const destY = playerTargetPos.y + 1.15;
        const destZ = playerTargetPos.z;
        const dx = destX - orb.position.x;
        const dy = destY - orb.position.y;
        const dz = destZ - orb.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.85 || orb.age > 3.6) {
          this.scene.remove(orb.mesh);
          disposeVfxObject(orb.mesh);
          this.energyOrbs.splice(i, 1);
          onOrbCollected?.(orb.energyValue, orb.mpValue);
          continue;
        }
        const pullSpeed = Math.min(26, 11 + orb.age * 16);
        orb.velocity.lerp(new THREE.Vector3(dx / dist, dy / dist, dz / dist).multiplyScalar(pullSpeed), Math.min(1, dt * 8.5));
      } else {
        orb.velocity.y -= 9.5 * dt;
      }
      orb.position.addScaledVector(orb.velocity, dt);
      orb.mesh.position.copy(orb.position);
      orb.mesh.rotation.y += dt * 6;
      orb.mesh.rotation.x += dt * 4;
    }
    // Update transient effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.elapsed += dt;
      const t = Math.min(1, fx.elapsed / fx.duration);
      fx.update(t, dt);
      if (fx.elapsed >= fx.duration) {
        this.scene.remove(fx.obj);
        disposeVfxObject(fx.obj);
        this.effects.splice(i, 1);
      }
    }

    // Update Boss/Enemy telegraphs (circle, line, cone)
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const z = this.telegraphs[i];
      z.elapsed += dt;
      const ratio = Math.min(1, z.elapsed / z.duration);
      if (z.kind === 'line') {
        z.fillMesh.scale.set(1, Math.max(0.05, ratio), 1);
      } else {
        z.fillMesh.scale.setScalar(Math.max(0.05, ratio));
      }
      if (z.elapsed >= z.duration) {
        this.scene.remove(z.group);
        disposeVfxObject(z.group);
        this.telegraphs.splice(i, 1);
        if (z.kind === 'circle') {
          this.spawnShockwave(z.position, z.radius * 1.15, z.color, 0.45);
          this.spawnBurst(z.position.clone().add(new THREE.Vector3(0, 0.5, 0)), z.color, 12);
        }
        z.onTrigger?.(z.position, z.radius, z.damage);
      }
    }

    // Update persistent ground Hazard Pools
    for (let i = this.hazardPools.length - 1; i >= 0; i--) {
      const pool = this.hazardPools[i];
      pool.elapsed += dt;
      pool.tickTimer -= dt;
      const fade = pool.elapsed > pool.duration - 0.6 ? Math.max(0, (pool.duration - pool.elapsed) / 0.6) : 1;
      pool.group.scale.setScalar(0.96 + Math.sin(pool.elapsed * 6) * 0.04);
      pool.group.children.forEach((child, idx) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = (idx === 0 ? 0.34 : 0.85) * fade;
      });
      if (pool.elapsed >= pool.duration) {
        this.scene.remove(pool.group);
        disposeVfxObject(pool.group);
        this.hazardPools.splice(i, 1);
      }
    }

    // Animate ground loot drops conforming cleanly to 3D hill elevation!
    for (const drop of this.lootDrops) {
      drop.age += dt;
      drop.mesh.position.x = drop.position.x;
      drop.mesh.position.z = drop.position.z;
      const gy = this.groundY(drop.position.x, drop.position.z);
      drop.mesh.position.y = gy + 0.24 + Math.sin(drop.age * 3.5) * 0.14;
      drop.mesh.children[0].rotation.y = drop.age * 2.2;
    }
  }
}
