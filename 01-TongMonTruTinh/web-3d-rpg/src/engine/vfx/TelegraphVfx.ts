import * as THREE from 'three';
import { ElementType } from '../../core/types';
import type { VfxSystem } from '../vfxSystem';
import { disposeVfxObject } from '../vfxSystem';

/** Enemy attack telegraphs, hazard pools and loot drops. */
export class TelegraphVfx {
  constructor(private readonly vfx: VfxSystem) {}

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
    group.position.set(position.x, this.vfx.groundY(position.x, position.z) + 0.18, position.z);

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
    this.vfx.scene.add(group);

    this.vfx.telegraphs.push({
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
    group.position.set(origin.x, this.vfx.groundY(origin.x, origin.z) + 0.18, origin.z);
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
    this.vfx.scene.add(group);

    this.vfx.telegraphs.push({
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
    group.position.set(origin.x, this.vfx.groundY(origin.x, origin.z) + 0.18, origin.z);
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
    this.vfx.scene.add(group);

    this.vfx.telegraphs.push({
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
    if (this.vfx.hazardPools.length >= 12) {
      const oldest = this.vfx.hazardPools.shift();
      if (oldest) {
        this.vfx.scene.remove(oldest.group);
        disposeVfxObject(oldest.group);
      }
    }

    const group = new THREE.Group();
    group.position.set(position.x, this.vfx.groundY(position.x, position.z) + 0.16, position.z);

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
    this.vfx.scene.add(group);

    this.vfx.hazardPools.push({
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
    const prop = this.vfx.assets.cloneProp(keyMap[kind]);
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

    const lootGroundY = this.vfx.groundY(pos.x, pos.z);
    holder.position.set(pos.x, Math.max(lootGroundY, -0.95) + 0.12, pos.z);
    this.vfx.scene.add(holder);

    this.vfx.lootDrops.push({
      id: `loot-${Date.now()}-${Math.random()}`,
      kind,
      amount,
      mesh: holder,
      position: holder.position.clone(),
      age: 0,
    });
  }
}
