import * as THREE from 'three';
import type { ElementType, UltimateKind } from '../core/types';
import { LMB_FINISHER_WIDE_CONFIG, RMB_HEAVY_CLEAVE_CONFIG } from '../core/genshinMechanics';
import { COMBO_SWINGS } from '../data/attackSwings';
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
  { id: 'burst', group: 'Chung', seconds: 0.7, play: (app, t) => app.vfx.spawnBurst(chest(t), 0xfbbf24, 16) },
  { id: 'shockwave', group: 'Chung', seconds: 0.6, area: () => ({ kind: 'circle', radius: 4.2 }), play: (app) => app.vfx.spawnShockwave(app.playerPos, 4.2, 0x38bdf8, 0.6) },
  ...(Object.keys(ULTIMATE_SPECS) as UltimateKind[]).map((kind): EffectEntry => ({
    id: `ult-${kind}`,
    group: 'Tuyệt kỹ (chưa làm lại)',
    seconds: 2.4,
    area: () => ({ kind: 'circle', radius: 7 }),
    play: (app, t) => app.vfx.spawnUniqueUltimateVfx(kind, t, 7, 0xc084fc),
  })),
];
