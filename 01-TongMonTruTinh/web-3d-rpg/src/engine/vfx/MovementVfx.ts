import * as THREE from 'three';
import type { VfxSystem } from '../vfxSystem';
import { strokeRandom } from './stroke/palette';

const UP = new THREE.Vector3(0, 1, 0);

/** Air steps, wind streaks and water effects. */
export class MovementVfx {
  constructor(private readonly vfx: VfxSystem) {}

  /** Ring of wind under the feet of a jump in the air. */
  spawnAirStepRing(at: THREE.Vector3, color = 0x5eead4, maxRadius = 2.6): void {
    const p = this.vfx.particles;
    const foot = at.clone().setY(at.y + 0.12);
    p.emit({ cell: 'brushRing', count: 1, at: foot, plane: UP, color, life: [0.42, 0.42], size: [maxRadius * 0.4, maxRadius * 0.4], growth: 2.7, spin: 5, glow: 0.7, hold: 0.25 });
    p.emit({ cell: 'lotus', count: 1, at: foot, plane: UP, color, life: [0.3, 0.3], size: [maxRadius * 0.3, maxRadius * 0.3], growth: 1.5, spin: 2, glow: 0.8, hold: 0.3 });
    p.emit({ cell: 'needle', count: 7, at: foot, color, dir: UP, spread: 1.6, speed: [2, 4.5], life: [0.2, 0.36], size: [0.1, 0.18], drag: 3, stretch: 0.2 });
  }

  /** Streak of wind that passes the hero in flight. */
  spawnWindStreak(origin: THREE.Vector3, forward: THREE.Vector3, color = 0x67e8f9): void {
    const at = origin.clone().add(new THREE.Vector3((strokeRandom() - 0.5) * 1.6, 0.35 + strokeRandom() * 1.05, (strokeRandom() - 0.5) * 1.6));
    this.vfx.particles.emit({ cell: 'needle', count: 1, at, color, dir: forward.clone().negate(), spread: 0, speed: [5.5, 5.5], life: [0.28, 0.28], size: [0.42, 0.62], stretch: 0.08, glow: 0.7, hold: 0.3 });
  }

  /** The wind that shows the way: bright strands with petals carried along. */
  spawnGuideWind(at: THREE.Vector3, dir: THREE.Vector3): void {
    const p = this.vfx.particles;
    p.emit({ cell: 'needle', count: 3, at, color: 0xd9fff4, dir, spread: 0.06, speed: [11, 15], life: [0.6, 0.9], size: [0.5, 0.8], stretch: 0.1, glow: 0.8, hold: 0.5, jitter: 0.7 });
    p.emit({ cell: 'petal', count: 2, at, color: 0xffb4d0, dir, spread: 0.25, speed: [7, 11], life: [1.1, 1.7], size: [0.16, 0.26], sway: 0.6, spin: 5, glow: 0.45, hold: 0.7, jitter: 0.9 });
  }

  /** Ring on a water surface. */
  spawnWaterRipple(x: number, waterY: number, z: number, maxRadius = 2.1, color = 0xe0f2fe, duration = 0.72): void {
    const size = maxRadius * 0.24;
    this.vfx.particles.emit({ cell: 'brushRing', count: 1, at: new THREE.Vector3(x, waterY + 0.05, z), plane: UP, color, life: [duration, duration], size: [size, size], growth: 3.6, glow: 0.35, hold: 0.1 });
  }

  /** Crown of drops and foam; lava throws embers instead. */
  spawnWaterSplash(x: number, waterY: number, z: number, strength = 0.7, isLava = false): void {
    const s = THREE.MathUtils.clamp(strength, 0.25, 1.25);
    const p = this.vfx.particles;
    this.spawnWaterRipple(x, waterY, z, 2.2 + s * 2.8, isLava ? 0xfb923c : 0xbae6fd, 0.65 + s * 0.25);
    const at = new THREE.Vector3(x, waterY + 0.1, z);
    const color = isLava ? 0xff8a2a : 0x9fdcff;
    p.emit({ cell: isLava ? 'ember' : 'droplet', count: Math.round(9 + s * 12), at, color, dir: UP, spread: 0.75, speed: [2.4 + s * 1.6, 4.5 + s * 3.5], life: [0.4, 0.6 + s * 0.2], size: [0.09 + s * 0.03, 0.15 + s * 0.08], gravity: 14, stretch: 0.08, glow: 0.7, hold: 0.7, jitter: 0.15, floor: waterY });
    p.emit({ cell: 'puff', count: Math.round(2 + s * 3), at, color: isLava ? 0x6b3a2a : 0xe4f6ff, dir: UP, spread: 0.9, speed: [0.8, 2.2], life: [0.35, 0.6], size: [0.2 + s * 0.1, 0.3 + s * 0.2], drag: 2.5, growth: 1.5, glow: 0, hold: 0.15 });
  }

  /** Lotus under each step of a run on water. */
  spawnWaterStepLotus(x: number, waterY: number, z: number, isLava = false): void {
    const at = new THREE.Vector3(x, waterY + 0.06, z);
    this.vfx.particles.emit({ cell: 'lotus', count: 1, at, plane: UP, color: isLava ? 0xfbbf24 : 0x5eead4, life: [0.55, 0.55], size: [0.5, 0.5], growth: 1.7, spin: 1.5, glow: 0.7, hold: 0.35 });
    this.spawnWaterRipple(x, waterY, z, 1.6, isLava ? 0xf97316 : 0xe0f2fe, 0.5);
  }
}
