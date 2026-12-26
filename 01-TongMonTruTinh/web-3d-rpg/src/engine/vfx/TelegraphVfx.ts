import * as THREE from 'three';
import type { ElementType } from '../../core/types';
import type { VfxSystem } from '../vfxSystem';
import type { WarningShape } from './stroke/SpiritPool';

/** What the player can do about a blow. Red: dodge, striped area. Blue: block, dotted area. */
export type AttackSignal = 'red' | 'blue';
export const SIGNAL_COLORS: Record<AttackSignal, number> = { red: 0xff2d2d, blue: 0x1f9dff };

export interface WarningLook {
  signal: AttackSignal;
  /** Element of the blow that follows; gives the impact its shapes. */
  element?: ElementType;
}

/** Enemy attack telegraphs, hazard pools and loot drops. */
export class TelegraphVfx {
  constructor(private readonly vfx: VfxSystem) {}

  private warn(shape: WarningShape, origin: THREE.Vector3, yaw: number, radius: number, duration: number, damage: number, look: WarningLook, onTrigger: (pos: THREE.Vector3, radius: number, damage: number) => void): void {
    this.vfx.telegraphs.push({
      mark: this.vfx.spirits.warning({ shape, center: origin, yaw, color: SIGNAL_COLORS[look.signal], stripes: look.signal === 'red' }),
      shape,
      yaw,
      position: origin.clone(),
      radius,
      elapsed: 0,
      duration,
      damage,
      look,
      onTrigger,
    });
  }

  /** Circle: slams, falling strikes, blinks. */
  spawnTelegraph(position: THREE.Vector3, radius: number, duration: number, damage: number, onTrigger: (pos: THREE.Vector3, radius: number, damage: number) => void, look: WarningLook = { signal: 'red' }): void {
    this.warn({ kind: 'circle', radius }, position, 0, radius, duration, damage, look, onTrigger);
  }

  /** Lane: lunges and charges. */
  spawnLineTelegraph(origin: THREE.Vector3, yaw: number, length: number, width: number, duration: number, damage: number, onTrigger: () => void, look: WarningLook = { signal: 'red' }): void {
    this.warn({ kind: 'line', length, width }, origin, yaw, Math.max(width, length * 0.35), duration, damage, look, onTrigger);
  }

  /** Fan in front of an enemy: sweeps and breath. */
  spawnConeTelegraph(origin: THREE.Vector3, yaw: number, radius: number, angle: number, duration: number, damage: number, onTrigger: () => void, look: WarningLook = { signal: 'red' }): void {
    this.warn({ kind: 'cone', radius, angle }, origin, yaw, radius, duration, damage, look, onTrigger);
  }

  /** Ground that hurts while the hero stands on it. */
  spawnHazardPool(position: THREE.Vector3, radius: number, duration: number, tickDamage: number, element: ElementType): void {
    // More than this could not be avoided any more, and each one costs a draw.
    if (this.vfx.hazardPools.length >= 12) this.vfx.removeHazard(0);
    this.vfx.hazardPools.push({
      mark: this.vfx.spirits.warning({ shape: { kind: 'pool', radius }, center: position, color: this.vfx.skills.poolColor(element) }),
      position: position.clone(),
      radius,
      elapsed: 0,
      duration,
      tickTimer: 0.25,
      tickDamage,
      element,
      puff: 0,
    });
  }

  /** Over the head of an enemy that starts a blow; the ring closes when the blow lands. */
  spawnAttackSignalFlash(position: THREE.Vector3, signal: AttackSignal, duration = 0.45): void {
    const { particles } = this.vfx;
    const color = SIGNAL_COLORS[signal];
    const at = position.clone().setY(position.y + 1.45);
    const life: [number, number] = [Math.max(0.24, duration), Math.max(0.24, duration)];
    particles.emit({ cell: 'brushRing', count: 1, at, color, life, size: [1.5, 1.5], growth: 0.3, spin: 3, glow: 0.7, hold: 0.92 });
    particles.emit({ cell: signal === 'red' ? 'dodgeSign' : 'guardSign', count: 1, at: position.clone().setY(position.y + 2.55), color, life, size: [0.42, 0.42], angle: 0, growth: 1.15, glow: 1, hold: 0.85 });
    if (signal === 'blue') particles.emit({ cell: 'star', count: 1, at, color, life: [0.22, 0.22], size: [0.95, 0.95], angle: 0, growth: 1.3, hold: 0.4 });
    else for (const angle of [Math.PI / 4, -Math.PI / 4]) particles.emit({ cell: 'needle', count: 1, at, color, life: [0.3, 0.3], size: [1.6, 1.6], angle, growth: 1.25, hold: 0.4 });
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
