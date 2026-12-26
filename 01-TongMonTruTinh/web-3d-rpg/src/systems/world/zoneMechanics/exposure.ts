import * as THREE from 'three';
import { L, tr } from '../../../core/i18n';
import type { OpenZoneBlueprint } from '../../../core/openWorldGenerator';
import type { L10n } from '../../../core/quest/questTypes';
import type { ElementType } from '../../../core/types';
import { EXPOSURE_MAX, exposureDamageRate, HEART_RADIUS, stepExposure } from '../../../core/zoneMechanics';
import { HERO_CLASSES } from '../../../data/heroes';
import type { GameApp } from '../../../game/gameApp';
import { createNode, type NodeLook, type ZoneNode } from './nodeLooks';
import { flatDist, type MechanicContext, type MechanicWidget, type ZoneMechanic } from './types';

const NODE_RADIUS = 9;
const CAMP_RADIUS = 24;
const VILLAGE_RADIUS = 48;

export interface ExposureSpec {
  signal: string;
  look: NodeLook;
  color: number;
  label: L10n;
  icon: string;
  safeIcon: string;
  /** What the bar shows: how bad it is, or how much is left. */
  counts: 'up' | 'down';
  barColor: string;
  gainPerS: number;
  /** Heroes at home here. */
  hero: { element: ElementType; resist: number };
  /** Factor on the gain by time of day; 0 = the danger sleeps. */
  strength?: (app: GameApp) => number;
  /** Tired limbs once the gauge is high. */
  slows?: boolean;
  gravityScale?: number;
  hints: { safe: L10n; low: L10n; high: L10n; full: L10n; asleep?: L10n };
}

/** A zone whose very air wears you down, and the places in it where you may recover. Never lands the killing blow. */
export class ExposureMechanic implements ZoneMechanic {
  readonly gravityScale: number;
  private readonly nodes: ZoneNode[];
  private readonly shelters: Array<{ x: number; z: number; radius: number }>;
  private value = 0;
  private peak = 0;
  private hurtTimer = 0;
  private safe = false;
  private strength = 1;
  /** Only the zone's own springs, lamps or bubbles count for the guide's lesson. */
  private atNode = false;

  constructor(private readonly ctx: MechanicContext, private readonly spec: ExposureSpec) {
    this.gravityScale = spec.gravityScale ?? 1;
    this.nodes = ctx.nodes.map((n) => createNode(ctx, n, spec.look, NODE_RADIUS, spec.color));
    this.shelters = [
      { x: 0, z: 10, radius: CAMP_RADIUS },
      ...(ctx.world.blueprint as OpenZoneBlueprint).villages.map((v) => ({ x: v.x, z: v.z, radius: VILLAGE_RADIUS })),
    ];
  }

  update(dt: number): void {
    const { app } = this.ctx;
    const { spec } = this;
    this.nodes.forEach((n, i) => n.shine(0.75 + Math.sin(app.elapsed * 2 + i) * 0.25));
    this.atNode = this.nodes.some((n) => flatDist(app.playerPos, n.pos) < NODE_RADIUS);
    this.safe = this.atNode || this.shelters.some((s) => flatDist(app.playerPos, s) < s.radius);
    this.strength = spec.strength?.(app) ?? 1;
    this.value = stepExposure(this.value, dt, {
      safe: this.safe,
      active: this.strength > 0,
      gainPerS: spec.gainPerS * this.strength,
      resist: HERO_CLASSES[app.player.classId].element === spec.hero.element ? spec.hero.resist : 1,
      inHeart: Math.hypot(app.playerPos.x, app.playerPos.z) < HEART_RADIUS,
      difficulty: app.player.difficulty,
    });
    this.peak = Math.max(this.peak, this.value);
    if (this.value <= 0) {
      if (this.atNode && this.peak >= 15) {
        app.bus.emit({ type: 'signal', key: spec.signal, count: 1 });
        app.vfx.spawnShockwave(app.playerPos, 4, spec.color, 0.6);
        app.audio.playHeal();
      }
      this.peak = 0;
    }
    if (spec.slows && this.value >= EXPOSURE_MAX * 0.7) app.frostSlowTimer = Math.max(app.frostSlowTimer, 0.2);
    const rate = exposureDamageRate(this.value, app.player.difficulty);
    if (rate <= 0) return;
    this.hurtTimer += dt;
    if (this.hurtTimer < 1) return;
    this.hurtTimer = 0;
    const loss = Math.min(app.player.hp - 1, Math.round(app.player.maxHp * rate));
    if (loss <= 0) return;
    app.player.hp -= loss;
    app.hud.spawnFloatingNumber(app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `${spec.icon} -${loss}`, spec.barColor, 16);
  }

  widget(): MechanicWidget {
    const { hints, counts, icon, safeIcon, label, barColor } = this.spec;
    const v = this.value / EXPOSURE_MAX;
    const hint = this.safe ? hints.safe : v >= 1 ? hints.full : v >= 0.7 ? hints.high : this.strength <= 0 && hints.asleep ? hints.asleep : hints.low;
    return {
      icon: this.safe ? safeIcon : icon,
      label: L(label),
      value: counts === 'up' ? v : 1 - v,
      color: barColor,
      hint: v >= 1 && !this.safe ? `${tr('Đang mất máu!', 'Losing health!')} ${L(hint)}` : L(hint),
      alert: v >= 0.7 && !this.safe,
    };
  }

  dispose(): void {
    this.nodes.forEach((n) => n.dispose());
  }
}
