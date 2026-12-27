import * as THREE from 'three';
import { tr } from '../../../core/i18n';
import { DIFFICULTIES } from '../../../data/difficulties';
import type { EnemyEntity } from '../../../game/enemyController';
import { createNode, type ZoneNode } from './nodeLooks';
import { flatDist, type MechanicContext, type MechanicWidget, type ZoneMechanic } from './types';

const WAVES = [['minion', 'archer', 'minion'], ['rogue', 'mage', 'rogue', 'warrior']] as const;
const COOLDOWN = 240;
/** Walking this far away gives the trial up. */
const LEASH = 70;

type Altar = ZoneNode & { cooldown: number; wave: number; guards: EnemyEntity[] };

/** Edict altars: read the order, beat both watches, and the guard may finally rest. */
export class GuardTrialMechanic implements ZoneMechanic {
  private readonly altars: Altar[];

  constructor(private readonly ctx: MechanicContext) {
    this.altars = ctx.nodes.map((n) => Object.assign(createNode(ctx, n, 'edict'), { cooldown: 0, wave: 0, guards: [] }));
  }

  private get running(): Altar | undefined {
    return this.altars.find((a) => a.wave > 0);
  }

  update(dt: number): void {
    const { app } = this.ctx;
    for (const a of this.altars) {
      a.cooldown = Math.max(0, a.cooldown - dt);
      a.shine(a.cooldown > 0 ? 0 : 0.85 + Math.sin(app.elapsed * 2) * 0.15);
    }
    const a = this.running;
    if (!a) return;
    if (app.player.hp <= 0 || flatDist(app.playerPos, a.pos) > LEASH) {
      a.wave = 0;
      a.guards = [];
      a.cooldown = 20;
      app.hud.showToast(tr('Thiên Binh Khảo bị bỏ dở.', 'The Trial of the Guard was abandoned.'));
      return;
    }
    if (a.guards.some((g) => g.state !== 'dead')) return;
    if (a.wave < WAVES.length) {
      this.summon(a);
      return;
    }
    a.wave = 0;
    a.guards = [];
    a.cooldown = COOLDOWN;
    app.vfx.spawnShockwave(a.pos, 8, 0xffd76a, 0.9);
    app.audio.playBreakthrough();
    app.vfx.spawnLootDrop('stone', Math.round(160 + app.player.level * 16), a.pos.clone().add(new THREE.Vector3(3, 0, 3)));
    app.vfx.spawnLootDrop('pill', 2, a.pos.clone().add(new THREE.Vector3(-3, 0, 3)));
    app.progression.grantPlayerXp(80 + app.player.level * 18);
    app.bus.emit({ type: 'signal', key: 'mechanic:thien_binh', count: 1 });
    app.hud.showToast(tr('🏵️ Tổ gác hạ kiếm cúi chào. Họ được nghỉ rồi.', '🏵️ The watch lowers its swords and bows. They may rest.'));
  }

  private summon(a: Altar): void {
    const { app } = this.ctx;
    const d = DIFFICULTIES[app.player.difficulty];
    const lv = 1 + app.player.level * 0.12;
    const kinds = WAVES[a.wave];
    a.wave += 1;
    a.guards = kinds.map((kind, i) => {
      const t = (i / kinds.length) * Math.PI * 2;
      const g = app.enemies.spawnQuickSummon(`guard-${Math.round(app.elapsed * 1000)}-${i}`, kind, a.pos.x + Math.cos(t) * 8, a.pos.z + Math.sin(t) * 8, d.hpMult * lv, d.atkMult * lv * 0.8);
      g.displayName = tr('Thiên Binh', 'Heavenly Guard');
      return g;
    });
    app.vfx.spawnShockwave(a.pos, 9, 0xffd76a, 0.8);
    app.audio.playGateOpen();
  }

  findInteraction(pos: THREE.Vector3) {
    if (this.running) return null;
    for (const a of this.altars) {
      const distance = flatDist(pos, a.pos);
      if (a.cooldown > 0 || distance > 4.6) continue;
      return { label: tr('[E] Đọc Thiên Lệnh', '[E] Read the edict'), distance, action: () => this.summon(a) };
    }
    return null;
  }

  widget(): MechanicWidget | null {
    const base = { icon: '🏵️', color: '#fcd34d', label: tr('Thiên Binh Khảo', 'Trial of the Guard') };
    const a = this.running;
    if (a) {
      const left = a.guards.filter((g) => g.state !== 'dead').length;
      return { ...base, value: 1 - left / a.guards.length, hint: tr(`Tổ gác ${a.wave}/${WAVES.length} · còn ${left}`, `Watch ${a.wave}/${WAVES.length} · ${left} left`) };
    }
    const near = this.altars.find((x) => flatDist(this.ctx.app.playerPos, x.pos) < 40);
    if (!near) return null;
    return { ...base, value: 1 - near.cooldown / COOLDOWN, hint: near.cooldown > 0 ? tr(`Tổ gác đang nghỉ, còn ${Math.ceil(near.cooldown)} giây`, `The watch rests for ${Math.ceil(near.cooldown)}s`) : tr('Đọc lệnh để gọi tổ gác', 'Read the edict to call the watch') };
  }

  dispose(): void {
    this.altars.forEach((a) => a.dispose());
  }
}
