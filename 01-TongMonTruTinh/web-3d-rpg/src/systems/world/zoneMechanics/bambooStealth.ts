import * as THREE from 'three';
import { tr } from '../../../core/i18n';
import { AMBUSH_MULT, canSentrySee, THICKET_RADIUS } from '../../../core/zoneMechanics';
import type { EnemyEntity } from '../../../game/enemyController';
import { flatDist, MechanicContext, MechanicWidget, nodePosition, ZoneMechanic } from './types';

const STALKS = 46;
/** How long the calm of a thicket stays with whoever hid in it: enough to walk back to a sealed gate. */
const CALM_TIME = 120;

/** Ẩn Thân Trúc Lâm: thickets hide the player, sentries see in cones, unnoticed strikes hit 2.5 times as hard. */
export class BambooStealthMechanic implements ZoneMechanic {
  private readonly thickets: THREE.Vector3[] = [];
  private readonly meshes: THREE.InstancedMesh[] = [];
  private exposed = 0;
  private hidden = false;
  private calm = 0;

  constructor(private readonly ctx: MechanicContext) {
    this.thickets = ctx.nodes.map((n) => nodePosition(ctx, n));
    const proto = ctx.app.assets.cloneNature('Bamboo_2', false);
    proto.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const placements: THREE.Matrix4[] = [];
    this.thickets.forEach((c, t) => {
      for (let i = 0; i < STALKS; i++) {
        const r = THICKET_RADIUS * Math.sqrt((i + 0.6) / STALKS);
        const a = i * 2.399 + t;
        const x = c.x + Math.cos(a) * r;
        const z = c.z + Math.sin(a) * r;
        const s = 1.1 + ((i * 7) % 5) * 0.16;
        placements.push(new THREE.Matrix4().compose(new THREE.Vector3(x, ctx.world.getGroundHeight(x, z) - 0.15, z), q.setFromAxisAngle(up, a * 3).clone(), new THREE.Vector3(s, s, s)));
      }
    });
    proto.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, placements.length);
      placements.forEach((p, i) => inst.setMatrixAt(i, m.multiplyMatrices(p, mesh.matrixWorld)));
      inst.frustumCulled = false;
      ctx.group.add(inst);
      this.meshes.push(inst);
    });
  }

  update(dt: number): void {
    this.exposed = Math.max(0, this.exposed - dt);
    const pos = this.ctx.app.playerPos;
    const inside = this.thickets.some((t) => flatDist(pos, t) < THICKET_RADIUS && Math.abs(pos.y - t.y) < 4);
    this.hidden = inside && this.exposed <= 0;
    this.calm = this.hidden ? CALM_TIME : Math.max(0, this.calm - dt);
  }

  isHidden(): boolean {
    return this.hidden;
  }

  attuned(): boolean {
    return this.calm > 0;
  }

  detect(enemy: EnemyEntity, dist: number): boolean {
    const p = this.ctx.app.playerPos;
    const angleOff = Math.atan2(p.x - enemy.position.x, p.z - enemy.position.z) - enemy.yaw;
    return canSentrySee({ dist, aggroRange: enemy.archetype.aggroRange, angleOff, hidden: this.hidden });
  }

  outgoingMult(enemy: EnemyEntity): number {
    const ambush = enemy.state === 'patrol';
    this.exposed = 4;
    if (!ambush) return 1;
    const { app } = this.ctx;
    app.hud.spawnFloatingNumber(
      enemy.position.clone().setY(enemy.position.y + enemy.archetype.targetHeight + 0.9),
      tr('🗡️ ĐÁNH LÉN ×2.5', '🗡️ AMBUSH ×2.5'),
      '#86efac',
      21
    );
    app.bus.emit({ type: 'signal', key: 'mechanic:danh_len', count: 1 });
    return AMBUSH_MULT;
  }

  widget(): MechanicWidget | null {
    const pos = this.ctx.app.playerPos;
    const hunted = this.ctx.app.enemies.enemies.some((e) => e.state !== 'dead' && e.state !== 'patrol' && flatDist(pos, e.position) < 30);
    if (this.hidden) return { icon: '🎋', label: tr('Ẩn Thân', 'Hidden'), value: 1, color: '#4ade80', hint: tr('Quái đã mất dấu. Đánh lén ×2.5', 'Out of sight. Ambush ×2.5') };
    if (this.exposed > 0) return { icon: '🎋', label: tr('Lộ Diện', 'Exposed'), value: 1 - this.exposed / 4, color: '#fbbf24', hint: tr('Ngừng đánh để ẩn thân lại', 'Stop attacking to hide again') };
    if (hunted) return { icon: '👁️', label: tr('Bị Phát Hiện', 'Spotted'), value: 1, color: '#f87171', hint: tr('Lẩn vào bụi trúc dày để cắt đuôi', 'Slip into a thicket to lose them'), alert: true };
    return this.thickets.some((t) => flatDist(pos, t) < 35)
      ? { icon: '🎋', label: tr('Trúc Lâm', 'Bamboo'), value: 0, color: '#4ade80', hint: tr('Bụi trúc dày ở gần, vào đó để ẩn thân', 'A thicket nearby can hide you') }
      : null;
  }

  dispose(): void {
    for (const m of this.meshes) m.dispose();
  }
}
