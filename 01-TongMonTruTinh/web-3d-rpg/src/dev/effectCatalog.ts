import * as THREE from 'three';
import type { ElementType, UltimateKind } from '../core/types';
import { LMB_FINISHER_WIDE_CONFIG, RMB_HEAVY_CLEAVE_CONFIG } from '../core/genshinMechanics';
import { COMBO_SWINGS } from '../data/attackSwings';
import { REACTION_ELEMENTS, SKILL_RECIPES, type SkillKind } from '../data/vfx/skillVfx';
import { ELEMENT_COLORS } from '../engine/vfx/stroke/palette';
import { HERO_CLASSES } from '../data/heroes/index';
import { ULTIMATE_SPECS } from '../data/ultimates';
import type { GameApp } from '../game/gameApp';

/** Area that really takes damage, drawn over the effect. */
export type HitArea = { kind: 'cone'; radius: number; angle: number } | { kind: 'line'; length: number; half: number } | { kind: 'circle'; radius: number };

export interface EffectEntry {
  id: string;
  group: string;
  seconds: number;
  area?: (app: GameApp) => HitArea;
  play: (app: GameApp, target: THREE.Vector3) => void;
}

const ELEMENTS: readonly ElementType[] = ['Kim', 'Moc', 'Thuy', 'Hoa', 'Tho', 'Loi', 'Ma'];

const forward = (app: GameApp): THREE.Vector3 => new THREE.Vector3(Math.sin(app.playerYaw), 0, Math.cos(app.playerYaw));
const chest = (p: THREE.Vector3): THREE.Vector3 => p.clone().setY(p.y + 1.05);
const reach = (app: GameApp): number => HERO_CLASSES[app.player.classId].basicAttackRange;

/** Same calls as CombatSystem.castSkill, with two enemies standing at the target. */
function playSkill(app: GameApp, target: THREE.Vector3, kind: SkillKind, element: ElementType): void {
  const { skills } = app.vfx;
  const dir = forward(app);
  const origin = app.playerPos.clone();
  const beside = target.clone().add(new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(2.2)).add(dir);
  const end = kind === 'dash_slash' ? origin.clone().addScaledVector(dir, 5) : undefined;
  skills.cast({ kind, element, accent: 0x7dd3fc, origin, yaw: app.playerYaw, radius: 4.5, target, victims: [target, beside], end });
  const shot = { origin: chest(origin), speed: 16, damage: 0, element };
  if (kind === 'fan_projectiles') {
    for (const a of [-0.36, -0.18, 0, 0.18, 0.36]) skills.missile({ ...shot, direction: dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a), scale: 0.72 });
  }
  if (kind === 'projectile_aoe' || kind === 'water_surge') app.vfx.spawnBladeWave({ ...shot, direction: dir, color: ELEMENT_COLORS[element], accent: 0x7dd3fc, scale: 1.6 });
}

export const EFFECT_CATALOG: readonly EffectEntry[] = [
  ...COMBO_SWINGS.map((swing, i): EffectEntry => {
    const last = i === COMBO_SWINGS.length - 1;
    return {
      id: `combo${i + 1}`,
      group: `Chém thường · ${swing}`,
      seconds: last ? 0.8 : 0.45,
      area: (app) => ({ kind: 'cone', radius: reach(app) + (last ? LMB_FINISHER_WIDE_CONFIG.rangeBonus : 0), angle: last ? LMB_FINISHER_WIDE_CONFIG.coneAngleRad : Math.PI * 0.84 }),
      play: (app) => {
        app.combat.comboStep = i;
        app.combat.tryBasicAttack();
      },
    };
  }),
  {
    id: 'cleave',
    group: 'Chém nặng',
    seconds: 1.3,
    area: (app) => ({ kind: 'line', length: reach(app) + RMB_HEAVY_CLEAVE_CONFIG.lineLengthBonus, half: RMB_HEAVY_CLEAVE_CONFIG.lineHalfWidth }),
    play: (app) => app.combat.tryVerticalAttack(),
  },
  {
    id: 'wave',
    group: 'Chém nặng',
    seconds: 0.6,
    play: (app) => app.vfx.spawnBladeWave({ origin: chest(app.playerPos), direction: forward(app), speed: 12, damage: 0, element: 'Kim', color: 0x38bdf8, scale: 1.2 }),
  },
  ...ELEMENTS.map((element): EffectEntry => ({
    id: `hit-${element}`,
    group: 'Trúng đòn',
    seconds: 0.7,
    play: (app, t) => app.vfx.hits.hit({ at: chest(t), dir: forward(app), element }),
  })),
  ...ELEMENTS.map((element): EffectEntry => ({
    id: `crit-${element}`,
    group: 'Chí mạng',
    seconds: 0.7,
    play: (app, t) => app.vfx.hits.hit({ at: chest(t), dir: forward(app), element, strength: 'crit' }),
  })),
  { id: 'guard', group: 'Phòng thủ', seconds: 0.4, play: (app) => app.vfx.hits.guard(app.playerPos, app.playerYaw, 0.4) },
  { id: 'parry', group: 'Phòng thủ', seconds: 0.6, play: (app) => app.vfx.hits.parry(app.playerPos, app.playerYaw) },
  { id: 'dodge', group: 'Phòng thủ', seconds: 0.7, play: (app) => app.vfx.hits.dodge(app.playerPos, app.playerYaw) },
  { id: 'guard-break', group: 'Phòng thủ', seconds: 0.8, play: (app) => app.vfx.hits.guardBreak(app.playerPos, app.playerYaw) },
  { id: 'posture-break', group: 'Phá thế', seconds: 1.0, play: (app, t) => app.vfx.hits.postureBreak(t, 1.8) },
  { id: 'execution', group: 'Phá thế', seconds: 0.9, play: (app, t) => app.vfx.hits.execution(t, app.playerPos, 1.8) },
  ...(Object.keys(SKILL_RECIPES) as SkillKind[]).flatMap((kind) =>
    ELEMENTS.map((element): EffectEntry => ({
      id: `${kind}-${element}`,
      group: `Kỹ năng · ${kind}`,
      seconds: 1.8,
      area: () => ({ kind: 'circle', radius: 4.5 }),
      play: (app, t) => playSkill(app, t, kind, element),
    }))
  ),
  ...Object.keys(REACTION_ELEMENTS).map((id): EffectEntry => ({
    id: `rx-${id}`,
    group: 'Phản ứng nguyên tố',
    seconds: 1.2,
    play: (app, t) => app.vfx.spawnElementalReactionVfx(t, id, 0xfbbf24),
  })),
  { id: 'bolt', group: 'Lôi', seconds: 0.9, play: (app, t) => app.vfx.spawnLightningBolt(t) },
  { id: 'storm', group: 'Lôi', seconds: 2.6, play: (app, t) => app.vfx.spawnThunderDomain(t, 7) },
  { id: 'beam', group: 'Lôi', seconds: 1.1, area: () => ({ kind: 'line', length: 14, half: 1.5 }), play: (app) => app.vfx.spawnChargedThunderBeam(app.playerPos, app.playerYaw, 14, 2.6, 0xfacc15, 3) },
  { id: 'gather', group: 'Lôi', seconds: 0.4, play: (app) => app.vfx.spawnChargeInwardBurst(app.playerPos, 0xc084fc, 2) },
  { id: 'orbs', group: 'Chung', seconds: 1.4, play: (app, t) => app.vfx.spawnElementalOrbs(t, 5, 0x4fce5d) },
  { id: 'burst', group: 'Chung', seconds: 0.7, play: (app, t) => app.vfx.spawnBurst(chest(t), 0xfbbf24, 16) },
  { id: 'shockwave', group: 'Chung', seconds: 0.6, area: () => ({ kind: 'circle', radius: 4.2 }), play: (app) => app.vfx.spawnShockwave(app.playerPos, 4.2, 0x38bdf8, 0.6) },
  ...(['red', 'blue'] as const).flatMap((signal): EffectEntry[] => [
    { id: `warn-circle-${signal}`, group: 'Cảnh báo', seconds: 1.6, play: (app, t) => app.vfx.spawnTelegraph(t, 3.2, 1, 0, () => undefined, { signal, element: 'Tho' }) },
    { id: `warn-line-${signal}`, group: 'Cảnh báo', seconds: 1.6, play: (app) => app.vfx.spawnLineTelegraph(app.playerPos, app.playerYaw + 0.4, 8.5, 2.1, 1, 0, () => undefined, { signal }) },
    { id: `warn-cone-${signal}`, group: 'Cảnh báo', seconds: 1.6, play: (app) => app.vfx.spawnConeTelegraph(app.playerPos, app.playerYaw, 6.2, 1.66, 1, 0, () => undefined, { signal, element: 'Moc' }) },
    { id: `signal-${signal}`, group: 'Cảnh báo', seconds: 0.8, play: (app, t) => app.vfx.spawnAttackSignalFlash(t, signal, 0.8) },
  ]),
  ...ELEMENTS.map((element): EffectEntry => ({ id: `pool-${element}`, group: 'Vũng độc', seconds: 3, play: (app, t) => app.vfx.spawnHazardPool(t, 2.6, 2.6, 0, element) })),
  ...ELEMENTS.map((element): EffectEntry => ({ id: `shot-${element}`, group: 'Đạn của địch', seconds: 1.4, play: (app, t) => app.vfx.spawnProjectile({ origin: chest(t).addScaledVector(forward(app), 6), direction: forward(app).negate(), speed: 5, damage: 0, element, radius: 0.3, life: 1.3 }) })),
  { id: 'splash', group: 'Di chuyển', seconds: 0.9, play: (app, t) => app.vfx.spawnWaterSplash(t.x, t.y + 0.1, t.z, 1) },
  { id: 'air-step', group: 'Di chuyển', seconds: 0.5, play: (app, t) => app.vfx.spawnAirStepRing(chest(t)) },
  { id: 'water-step', group: 'Di chuyển', seconds: 0.6, play: (app, t) => app.vfx.spawnWaterStepLotus(t.x, t.y + 0.1, t.z) },
  ...(Object.keys(ULTIMATE_SPECS) as UltimateKind[]).map((kind): EffectEntry => ({
    id: `ult-${kind}`,
    group: 'Tuyệt kỹ',
    seconds: 2.7,
    area: () => ({ kind: 'circle', radius: 9.5 }),
    play: (app, t) => app.vfx.spawnUltimate(kind, t.clone().addScaledVector(forward(app), 3), 9.5, 0xc084fc, app.playerYaw),
  })),
];
