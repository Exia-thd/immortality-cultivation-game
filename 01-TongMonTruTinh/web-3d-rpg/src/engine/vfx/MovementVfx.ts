import * as THREE from 'three';
import type { VfxSystem } from '../vfxSystem';

/** Air steps, wind streaks and water effects. */
export class MovementVfx {
  constructor(private readonly vfx: VfxSystem) {}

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
    this.vfx.scene.add(group);

    this.vfx.effects.push({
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
    this.vfx.scene.add(mesh);

    const drift = forwardDir.clone().multiplyScalar(-5.5);
    this.vfx.effects.push({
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
    this.vfx.scene.add(group);

    this.vfx.effects.push({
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
    this.vfx.scene.add(group);

    this.vfx.effects.push({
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
    this.vfx.scene.add(group);

    this.vfx.effects.push({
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
}
