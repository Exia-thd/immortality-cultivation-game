import * as THREE from 'three';
import { healActiveSquad } from '../../core/genshinMechanics';
import { gainBladeSpirit } from '../../core/combatMath';
import {
  getActiveExtraSkillInfo,
  getHeroSkillLevel,
  getScaledSkillStats,
  ImmortalScrollDef,
} from '../../core/skillForge';
import { HERO_CLASSES } from '../../data/heroes/index';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import { ULTIMATE_SPECS, UltimateSpec } from '../../data/ultimates';
import { ULTIMATE_LOOKS } from '../../data/vfx/ultimateVfx';
import type { ElementType, UltimateKind } from '../../core/types';
import type { GameApp } from '../../game/gameApp';

type ScrollStyle = ImmortalScrollDef['vfxStyle'];

const STYLE_ULTIMATES: Record<Exclude<ScrollStyle, 'sword_rain' | 'thunder_storm'>, UltimateKind> = {
  phoenix_fire: 'phoenix_flame',
  frost_nova: 'frost_domain',
  water_surge: 'tropical_wave',
  nature_heal: 'lotus_bloom',
  earth_shield: 'golden_meteor',
  blood_slash: 'blood_moon',
};

/** Seconds from the button until the effect of a scroll lands. */
export function styleBeat(style: ScrollStyle): number {
  if (style === 'thunder_storm') return 0;
  return style === 'sword_rain' ? 0.2 : ULTIMATE_LOOKS[STYLE_ULTIMATES[style]].beat;
}

/** Hero ultimates and the extra skill slot (scrolls and fused skills). */
export class UltimateSystem {
  /** Blows that wait for the moment their effect lands. */
  private readonly pending: Array<{ left: number; land: () => void }> = [];

  constructor(private readonly app: GameApp) {}

  /** Forgets everything that has not landed yet, e.g. when the map changes. */
  cancel(): void {
    this.pending.length = 0;
    this.app.activeThunderStorms.length = 0;
  }

  update(dt: number): void {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const blow = this.pending[i];
      blow.left -= dt;
      if (blow.left > 0) continue;
      this.pending.splice(i, 1);
      blow.land();
    }
    this.updateThunderStorms(dt);
  }

  /** The hero's own ultimate. The hit, its sound and the shake come when the effect lands. */
  castHeroUltimate(): void {
    if (this.app.player.hp <= 0 || !this.app.world || !this.app.quests.requireInput('ultimate')) return;
    if (this.app.cds.ult > 0) {
      this.app.hud.pulseSkillError('4');
      return;
    }
    const cls = HERO_CLASSES[this.app.player.classId];
    const baseUlt = cls.ultimate;
    const ultLv = getHeroSkillLevel(this.app.skillForge, this.app.player.classId, 'ult');
    const ultScaled = getScaledSkillStats(baseUlt.damageMultiplier, baseUlt.cooldown, baseUlt.radius, ultLv);
    const ult = {
      ...baseUlt,
      damageMultiplier: ultScaled.damageMultiplier,
      cooldown: ultScaled.cooldown,
      radius: ultScaled.radius,
    };
    if (this.app.player.mp < ult.mpCost) {
      this.app.hud.pulseSkillError('4');
      return;
    }

    this.app.player.mp -= ult.mpCost;
    this.app.cds.ult = ult.cooldown;
    this.app.avatar.drawWeaponToHand(3.6);
    this.app.hengdao?.triggerSlashTrail(1.0);
    this.app.playerAnimator?.playOnce('castRaise', 0.55, 1.35);
    gainBladeSpirit(this.app.player, 32);

    const nearest = this.app.combat.findCombatTarget(15);
    const fwd = this.app.cameraRig.getForwardFlat();
    const center = nearest ? nearest.position.clone() : this.app.playerPos.clone().addScaledVector(fwd, 5.2);
    if (nearest) {
      this.app.playerYaw = Math.atan2(nearest.position.x - this.app.playerPos.x, nearest.position.z - this.app.playerPos.z);
    }

    this.app.audio.playCast();
    this.app.vfx.spawnUltimate(ult.kind, center, ult.radius, ult.colorHex, this.app.playerYaw);
    this.app.hud.spawnFloatingNumber(
      this.app.playerPos.clone().add(new THREE.Vector3(0, 2.6, 0)),
      `${ult.icon} ${ult.name.toUpperCase()}!`,
      ult.colorCss,
      22
    );

    this.pending.push({
      left: ULTIMATE_LOOKS[ult.kind].beat,
      land: () => {
        this.app.hitStop(0.055);
        sharedStyleUniforms.uImpactPulse.value = 0.95;
        this.app.cameraRig.addShake(0.46);
        this.applyUltimateSpec(ULTIMATE_SPECS[ult.kind], ult, center);
        this.app.vfx.spawnElementalOrbs(center, 4, ult.colorHex, 8, 5);
      },
    });
    if (this.app.partyRoster[this.app.player.classId]) {
      this.app.partyRoster[this.app.player.classId].burstEnergy = 0;
    }
  }

  applyUltimateSpec(
    spec: UltimateSpec,
    ult: { damageMultiplier: number; radius: number; colorHex: number },
    center: THREE.Vector3
  ): void {
    for (const [cue, ...args] of spec.sounds) (this.app.audio[cue] as (...a: unknown[]) => void)(...args);
    if (spec.thunderAura) this.app.vfx.spawnThunderAuraBurst(this.app.playerPos, ult.colorHex);
    if (spec.stormStrikes) {
      this.app.activeThunderStorms.push({ center, radius: ult.radius, strikesLeft: spec.stormStrikes, timer: 0 });
    }
    if (spec.shieldSeconds) this.app.player.shieldTimer = Math.max(this.app.player.shieldTimer, spec.shieldSeconds);
    if (spec.hasteSeconds) this.app.player.hasteTimer = Math.max(this.app.player.hasteTimer, spec.hasteSeconds);
    if (spec.healSquad) healActiveSquad(this.app.partyRoster, this.app.activeSquad, this.app.player, spec.healSquad);

    let hits = 0;
    const hit = spec.hit;
    if (hit) {
      for (const e of this.app.enemies.enemies) {
        if (e.state === 'dead' || e.position.distanceTo(center) > ult.radius + hit.pad) continue;
        hits += 1;
        if (hit.stun && !e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, hit.stun);
        if (hit.shred) e.defShredTimer = Math.max(e.defShredTimer, hit.shred);
        if (hit.burn) {
          e.burningTimer = Math.max(e.burningTimer, hit.burn);
          e.burningTickTimer = 0.45;
        }
        this.app.damage.dealDamageToEnemy(e, ult.damageMultiplier, hit.element, hit.critBonus);
      }
    }
    if (spec.area) this.app.damage.applyRadiusDamage(center, ult.radius, ult.damageMultiplier, spec.area.element);

    const healPct = (spec.healSelf ?? 0) + (spec.lifesteal ? Math.min(spec.lifesteal.max, hits * spec.lifesteal.perHit) : 0);
    if (healPct > 0) {
      this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + Math.round(this.app.player.maxHp * healPct));
    }
    if (spec.toast) this.app.hud.showToast(spec.toast);
  }

  spawnExtraVfxStyle(style: ScrollStyle, center: THREE.Vector3, radius: number, colorHex: number): void {
    if (style === 'sword_rain') this.app.vfx.spawnSwordRain(center, radius, colorHex);
    else if (style === 'thunder_storm') {
      this.app.vfx.spawnThunderDomain(center, radius * 0.95, 1.5, colorHex);
      this.app.vfx.spawnLightningBolt(center, colorHex, 1.35);
    } else this.app.vfx.spawnUltimate(STYLE_ULTIMATES[style], center, radius * 0.92, colorHex);
  }

  /** The sound comes with the blow; only lightning thunders. */
  private burstSound(element: ElementType, thunder: () => void): void {
    if (element === 'Loi') thunder();
    else this.app.audio.playUltimateBurst(element);
  }

  /** [X] Casts either the equipped Immortal Scroll (Bí Kíp) or a Player-Forged Fused Skill (Hợp Kích)! */
  castExtraSkill(): void {
    if (this.app.player.hp <= 0 || !this.app.world || !this.app.quests.requireInput('ultimate')) return;
    if (this.app.cds.extraSkill > 0) {
      this.app.hud.pulseSkillError('x');
      return;
    }
    const info = getActiveExtraSkillInfo(this.app.skillForge);
    if (this.app.player.mp < info.mpCost) {
      this.app.hud.pulseSkillError('x');
      return;
    }

    this.app.player.mp -= info.mpCost;
    this.app.cds.extraSkill = info.cooldown;
    this.app.avatar.drawWeaponToHand(3.2);
    this.app.hengdao?.triggerSlashTrail(0.95);
    this.app.playerAnimator?.playOnce('castRaise', 0.48, 1.45);
    gainBladeSpirit(this.app.player, 26);

    const nearest = this.app.combat.findCombatTarget(13);
    const fwd = this.app.cameraRig.getForwardFlat();
    const center = nearest ? nearest.position.clone() : this.app.playerPos.clone().addScaledVector(fwd, 5.0);
    if (nearest) {
      this.app.playerYaw = Math.atan2(nearest.position.x - this.app.playerPos.x, nearest.position.z - this.app.playerPos.z);
    }

    this.app.audio.playBreakthrough();
    this.app.hud.spawnFloatingNumber(
      this.app.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
      `${info.icon} ${info.name.toUpperCase()}!`,
      info.colorCss,
      20
    );

    const land = (left: number, blow: () => void): void => {
      this.pending.push({
        left,
        land: () => {
          this.app.cameraRig.addShake(0.36);
          blow();
          this.app.vfx.spawnElementalOrbs(center, 3, 0xfbbf24, 8, 5);
        },
      });
    };
    if (info.isFused && info.fused) {
      const f = info.fused;
      this.spawnExtraVfxStyle(f.vfxPrimary, center, f.radius, f.colorHex);
      this.spawnExtraVfxStyle(f.vfxSecondary, center, f.radius * 0.82, f.secondaryColorHex);
      this.app.vfx.spawnShockwave(center, f.radius, f.colorHex, 0.65);

      land(styleBeat(f.vfxPrimary), () => {
        this.burstSound(f.primaryElement, () => this.app.audio.playThunderAncestorUlt());
        if (f.healRatio) {
          healActiveSquad(this.app.partyRoster, this.app.activeSquad, this.app.player, f.healRatio);
        }
        if (f.shieldSec) {
          this.app.player.shieldTimer = Math.max(this.app.player.shieldTimer, f.shieldSec);
        }

        let hitCount = 0;
        for (const e of this.app.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= f.radius + 1.0) {
            hitCount++;
            if (!e.archetype.isBoss && f.freezeSec) e.stunTimer = Math.max(e.stunTimer, f.freezeSec);
            if (!e.archetype.isBoss && f.stunSec) e.stunTimer = Math.max(e.stunTimer, f.stunSec);
            this.app.damage.dealDamageToEnemy(e, f.damageMultiplier * 0.55, f.primaryElement, 0.35);
            if (e.hp > 0) {
              this.app.damage.dealDamageToEnemy(e, f.damageMultiplier * 0.58, f.secondaryElement, 0.45);
            }
          }
        }
        if (f.lifestealRatio && hitCount > 0) {
          const heal = Math.round(this.app.player.maxHp * Math.min(0.4, f.lifestealRatio * Math.min(3, hitCount)));
          this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + heal);
        }
      });
    } else if (info.scroll) {
      const s = info.scroll;
      this.spawnExtraVfxStyle(s.vfxStyle, center, s.radius, s.colorHex);
      this.app.vfx.spawnShockwave(center, s.radius, s.colorHex, 0.58);
      land(styleBeat(s.vfxStyle), () => {
        this.burstSound(s.element, () => this.app.audio.playLightning(true));
        if (s.healRatio) healActiveSquad(this.app.partyRoster, this.app.activeSquad, this.app.player, s.healRatio);
        if (s.shieldSec) this.app.player.shieldTimer = Math.max(this.app.player.shieldTimer, s.shieldSec);
        let hitCount = 0;
        for (const e of this.app.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= s.radius + 0.9) {
            hitCount++;
            if (!e.archetype.isBoss && s.freezeSec) e.stunTimer = Math.max(e.stunTimer, s.freezeSec);
            if (!e.archetype.isBoss && s.stunSec) e.stunTimer = Math.max(e.stunTimer, s.stunSec);
            this.app.damage.dealDamageToEnemy(e, s.damageMultiplier, s.element, 0.35);
          }
        }
        if (s.lifestealRatio && hitCount > 0) {
          const heal = Math.round(this.app.player.maxHp * Math.min(0.35, s.lifestealRatio));
          this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + heal);
        }
      });
    }
  }

  private updateThunderStorms(dt: number): void {
    for (let i = this.app.activeThunderStorms.length - 1; i >= 0; i--) {
      const storm = this.app.activeThunderStorms[i];
      storm.timer -= dt;
      if (storm.timer > 0) continue;

      storm.strikesLeft -= 1;
      storm.timer = 0.32;

      const aliveInZone = this.app.enemies.enemies
        .filter((e) => e.state !== 'dead' && Math.hypot(e.position.x - storm.center.x, e.position.z - storm.center.z) <= storm.radius + 1.5)
        .sort((a, b) => a.position.distanceTo(storm.center) - b.position.distanceTo(storm.center));

      const strikePos =
        aliveInZone.length > 0 && storm.strikesLeft % 2 === 0
          ? aliveInZone[storm.strikesLeft % aliveInZone.length].position.clone()
          : new THREE.Vector3(
            storm.center.x + (Math.random() - 0.5) * storm.radius * 1.45,
            storm.center.y,
            storm.center.z + (Math.random() - 0.5) * storm.radius * 1.45
          );

      const isFinal = storm.strikesLeft === 0;
      const col = storm.strikesLeft % 2 === 0 ? 0xa855f7 : 0x38bdf8;
      this.app.vfx.spawnLightningBolt(strikePos, col, isFinal ? 1.55 : 1.15);
      if (isFinal) {
        this.app.audio.playLightning(true);
        this.app.cameraRig.addShake(0.38);
      } else {
        this.app.audio.playElectricCrack();
        this.app.cameraRig.addShake(0.16);
      }

      if (aliveInZone.length >= 2) {
        const pts = aliveInZone.slice(0, 4).map((e) => e.position.clone().add(new THREE.Vector3(0, 1.25, 0)));
        this.app.vfx.spawnChainLightning(pts, 0x38bdf8);
      }

      this.app.damage.applyRadiusDamage(strikePos, isFinal ? 5.8 : 4.2, isFinal ? 1.55 : 0.85, 'Loi');

      if (storm.strikesLeft <= 0) {
        this.app.activeThunderStorms.splice(i, 1);
      }
    }
  }
}
