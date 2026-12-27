import * as THREE from 'three';
import { tr } from '../../../core/i18n';
import type { ElementType } from '../../../core/types';
import { COLD_MAX, COLD_SLOW_AT, coldDamageRate, stepCold } from '../../../core/zoneMechanics';
import type { OpenZoneBlueprint } from '../../../core/openWorldGenerator';
import { HERO_CLASSES } from '../../../data/heroes';
import type { EnemyEntity } from '../../../game/enemyController';
import { flatDist, MechanicContext, MechanicWidget, nodePosition, ZoneMechanic } from './types';

const BIG_FIRE_RADIUS = 11;
const CAMP_FIRE_RADIUS = 6;

/** Hàn Khí: the cold builds up outdoors; fires, fire heroes and fire skills push it back. */
export class ColdAirMechanic implements ZoneMechanic {
  private readonly fires: Array<{ pos: THREE.Vector3; radius: number }> = [];
  private readonly owned: THREE.Mesh[] = [];
  private cold = 0;
  private peak = 0;
  private hurtTimer = 0;
  private warm = false;

  constructor(private readonly ctx: MechanicContext) {
    this.fires.push({ pos: new THREE.Vector3(0, 0, 10), radius: 24 });
    for (const n of ctx.nodes) {
      const pos = nodePosition(ctx, n);
      const fire = ctx.app.assets.cloneNature('Bonfire_Lit', false);
      fire.scale.multiplyScalar(2);
      fire.position.copy(pos);
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(BIG_FIRE_RADIUS - 0.35, BIG_FIRE_RADIUS, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffa04d, transparent: true, opacity: 0.35, depthWrite: false })
      );
      glow.position.copy(pos).y += 0.25;
      ctx.group.add(fire, glow);
      this.owned.push(glow);
      this.fires.push({ pos, radius: BIG_FIRE_RADIUS });
    }
    for (const c of ctx.world.blueprint.chests) {
      if (!c.hidden) this.fires.push({ pos: new THREE.Vector3(c.x, 0, c.z), radius: CAMP_FIRE_RADIUS });
    }
    // Every village keeps its hearths lit.
    for (const v of (ctx.world.blueprint as OpenZoneBlueprint).villages) {
      this.fires.push({ pos: new THREE.Vector3(v.x, 0, v.z), radius: 48 });
    }
  }

  update(dt: number): void {
    const { app } = this.ctx;
    this.warm = this.fires.some((f) => flatDist(app.playerPos, f.pos) < f.radius);
    this.cold = stepCold(this.cold, dt, {
      nearFire: this.warm,
      fireHero: HERO_CLASSES[app.player.classId].element === 'Hoa',
      difficulty: app.player.difficulty,
    });
    this.peak = Math.max(this.peak, this.cold);
    if (this.warm && this.cold <= 0) {
      if (this.peak >= 15) app.bus.emit({ type: 'signal', key: 'mechanic:suoi_am', count: 1 });
      this.peak = 0;
    }
    if (this.cold >= COLD_SLOW_AT) app.frostSlowTimer = Math.max(app.frostSlowTimer, 0.2);
    const rate = coldDamageRate(this.cold, app.player.difficulty);
    if (rate <= 0) return;
    this.hurtTimer += dt;
    if (this.hurtTimer < 1) return;
    this.hurtTimer = 0;
    // The cold alone never lands the killing blow.
    const loss = Math.min(app.player.hp - 1, Math.round(app.player.maxHp * rate));
    if (loss <= 0) return;
    app.player.hp -= loss;
    app.hud.spawnFloatingNumber(app.playerPos.clone().setY(app.playerPos.y + 2.3), `❄️ -${loss}`, '#7dd3fc', 16);
  }

  outgoingMult(_enemy: EnemyEntity, element: ElementType): number {
    if (element === 'Hoa') this.cold = Math.max(0, this.cold - 3);
    return 1;
  }

  widget(): MechanicWidget {
    const v = this.cold / COLD_MAX;
    const hint = this.warm
      ? tr('Đang sưởi ấm', 'Warming up')
      : v >= 1
        ? tr('Đông cứng! Tìm lửa ngay', 'Freezing! Find a fire now')
        : v >= 0.7
          ? tr('Tay chân tê cóng: tìm lửa trại', 'Numb limbs: find a campfire')
          : tr('Lửa trại và chiêu Hỏa xua hàn khí', 'Campfires and Fire skills hold it back');
    return { icon: this.warm ? '🔥' : '❄️', label: tr('Hàn Khí', 'Cold'), value: v, color: v >= 0.7 ? '#38bdf8' : '#bae6fd', hint, alert: v >= 0.7 && !this.warm };
  }

  dispose(): void {
    for (const m of this.owned) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
