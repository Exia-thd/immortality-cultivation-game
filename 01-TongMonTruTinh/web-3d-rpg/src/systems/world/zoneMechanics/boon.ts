import * as THREE from 'three';
import { computePlayerAttack } from '../../../core/combatMath';
import { L, tr } from '../../../core/i18n';
import type { L10n } from '../../../core/quest/questTypes';
import { BLOOD_PRICE, BOON_COOLDOWN, canOfferBlood, extendBoon } from '../../../core/zoneMechanics';
import { createNode, type NodeLook, type ZoneNode } from './nodeLooks';
import { flatDist, type MechanicContext, type MechanicWidget, type ZoneMechanic } from './types';

export interface BoonSpec {
  signal: string;
  look: NodeLook;
  color: number;
  barColor: string;
  icon: string;
  node: L10n;
  boon: L10n;
  prompt: L10n;
  effect: L10n;
  /** Seconds of stillness before the boon is granted. */
  channel: number;
  duration: number;
  outgoing?: number;
  incoming?: number;
  /** Share of max HP restored at once. */
  heal?: number;
  /** The altar takes blood first. */
  blood?: boolean;
  onKill?: { extend?: number; heal?: number };
  /** Waves of sound that strike nearby enemies. */
  waves?: { every: number; radius: number; power: number };
}

type Shrine = ZoneNode & { cooldown: number };

/** Places that lend their power for a while to whoever touches them. */
export class BoonMechanic implements ZoneMechanic {
  private readonly shrines: Shrine[];
  private channel: { shrine: Shrine; t: number } | null = null;
  private left = 0;
  private waveTimer = 0;

  constructor(private readonly ctx: MechanicContext, private readonly spec: BoonSpec) {
    this.shrines = ctx.nodes.map((n) => Object.assign(createNode(ctx, n, spec.look), { cooldown: 0 }));
  }

  update(dt: number): void {
    const { app } = this.ctx;
    for (const s of this.shrines) {
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.shine(s.cooldown > 0 ? 0 : 0.8 + Math.sin(app.elapsed * 2.4 + s.pos.x) * 0.2);
    }
    if (app.player.hp <= 0) {
      this.left = 0;
      this.channel = null;
      return;
    }
    if (this.channel) this.stepChannel(dt);
    if (this.left <= 0) return;
    this.left = Math.max(0, this.left - dt);
    if (Math.floor(this.left * 2) !== Math.floor((this.left + dt) * 2)) {
      app.vfx.spawnBurst(app.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), this.spec.color, 3);
    }
    if (this.spec.waves) this.stepWaves(dt, this.spec.waves);
    if (this.left <= 0) app.hud.showToast(tr(`${this.spec.boon.vi} đã tan.`, `${this.spec.boon.en} has faded.`));
  }

  private stepChannel(dt: number): void {
    const { app } = this.ctx;
    const c = this.channel!;
    if (flatDist(app.playerPos, c.shrine.pos) > 5.5) {
      this.channel = null;
      app.hud.showToast(tr('Rời đi quá sớm: hãy đứng yên một lát.', 'You left too soon: stay still a moment.'));
      return;
    }
    c.t += dt;
    if (c.t < this.spec.channel) return;
    this.channel = null;
    this.grant(c.shrine);
  }

  private grant(shrine: Shrine): void {
    const { app } = this.ctx;
    const { spec } = this;
    if (spec.blood) {
      if (!canOfferBlood(app.player.hp, app.player.maxHp)) {
        app.hud.showToast(tr('Máu còn quá ít để tế.', 'You have too little blood left to offer.'));
        return;
      }
      app.player.hp = Math.max(1, Math.round(app.player.hp - app.player.maxHp * BLOOD_PRICE));
      app.cameraRig.addShake(0.25);
    }
    if (spec.heal) app.player.hp = Math.min(app.player.maxHp, Math.round(app.player.hp + app.player.maxHp * spec.heal));
    shrine.cooldown = BOON_COOLDOWN;
    this.left = spec.duration;
    this.waveTimer = 0;
    app.vfx.spawnShockwave(shrine.pos, 6, spec.color, 0.7);
    app.audio.playBreakthrough();
    app.hud.showToast(`${spec.icon} ${L(spec.boon)}: ${L(spec.effect)}`);
    app.bus.emit({ type: 'signal', key: spec.signal, count: 1 });
  }

  private stepWaves(dt: number, w: NonNullable<BoonSpec['waves']>): void {
    const { app } = this.ctx;
    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;
    const near = app.enemies.enemies.filter((e) => e.state !== 'dead' && e.position.distanceTo(app.playerPos) < w.radius);
    if (near.length === 0) return;
    this.waveTimer = w.every;
    app.vfx.spawnShockwave(app.playerPos, w.radius, this.spec.color, 0.5);
    for (const e of near) {
      const { killed } = app.enemies.damageEnemy(e, Math.round(computePlayerAttack(app.player) * w.power));
      if (killed) app.damage.onEnemyKilled(e);
    }
  }

  onEnemyKilled(): void {
    if (this.left <= 0 || !this.spec.onKill) return;
    const { extend = 0, heal = 0 } = this.spec.onKill;
    const { player } = this.ctx.app;
    this.left = extendBoon(this.left, extend, this.spec.duration);
    if (player.hp > 0) player.hp = Math.min(player.maxHp, Math.round(player.hp + player.maxHp * heal));
  }

  outgoingMult(): number {
    return this.left > 0 ? this.spec.outgoing ?? 1 : 1;
  }

  incomingMult(): number {
    return this.left > 0 ? this.spec.incoming ?? 1 : 1;
  }

  findInteraction(pos: THREE.Vector3) {
    if (this.channel) return null;
    for (const shrine of this.shrines) {
      const distance = flatDist(pos, shrine.pos);
      if (shrine.cooldown > 0 || distance > 4.5) continue;
      return {
        label: L(this.spec.prompt),
        distance,
        action: () => {
          this.ctx.app.playerAnimator?.playOnce('interact', 0.4, 0.8);
          if (this.spec.channel > 0) this.channel = { shrine, t: 0 };
          else this.grant(shrine);
        },
      };
    }
    return null;
  }

  widget(): MechanicWidget | null {
    const { spec } = this;
    const base = { icon: spec.icon, color: spec.barColor };
    if (this.channel) return { ...base, label: L(spec.node), value: this.channel.t / spec.channel, hint: tr('Đứng yên...', 'Stay still...') };
    if (this.left > 0) return { ...base, label: `${L(spec.boon)} · ${Math.ceil(this.left)}s`, value: this.left / spec.duration, hint: L(spec.effect) };
    const near = this.shrines.find((s) => flatDist(this.ctx.app.playerPos, s.pos) < 40);
    if (!near) return null;
    return {
      ...base,
      label: L(spec.node),
      value: 1 - near.cooldown / BOON_COOLDOWN,
      hint: near.cooldown > 0 ? tr(`Hồi sau ${Math.ceil(near.cooldown)} giây`, `Ready in ${Math.ceil(near.cooldown)}s`) : L(spec.effect),
    };
  }

  dispose(): void {
    this.shrines.forEach((s) => s.dispose());
  }
}
