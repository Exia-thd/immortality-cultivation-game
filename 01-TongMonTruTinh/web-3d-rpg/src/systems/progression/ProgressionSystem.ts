import * as THREE from 'three';
import {
  createTribulationTrial,
  DaoFruitDef,
  rollDaoFruitChoices,
  tickTribulationTrial,
} from '../../core/xianxiaBreakthrough';
import { syncPartyStatsToProgression } from '../../core/genshinMechanics';
import {
  buyPillFromElder,
  computePlayerAttack,
  computePlayerDefense,
  grantXp,
  performBreakthrough,
  switchHeroClass,
  useHealingPill,
} from '../../core/combatMath';
import { tr } from '../../core/i18n';
import { onTalkToElder } from '../../core/questSystem';
import { HeroClassId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { REALMS } from '../../data/realms';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import { ElderInstance } from '../../engine/worldTypes';
import type { GameApp } from '../../game/gameApp';

/** XP, breakthrough tribulation, Dao fruits, elders and pills. */
export class ProgressionSystem {
  /** Dao fruits earned while another window was open; offered as soon as it closes. */
  private readonly fruitsOwed: string[] = [];

  constructor(private readonly app: GameApp) {}

  grantPlayerXp(amount: number): void {
    if (!grantXp(this.app.player, amount).leveledUp) return;
    syncPartyStatsToProgression(this.app.partyRoster, this.app.player, true);
    this.app.skillForge.skillPoints += 2;
    this.app.audio.playBreakthrough();
    this.app.vfx.spawnShockwave(this.app.playerPos, 4.2, 0xfbbf24, 0.65);
    this.app.hud.showToast(tr(`Thăng cấp ${this.app.player.level}! +3 điểm thuộc tính [Tab] · +2 điểm tu luyện [K]`, `Level ${this.app.player.level}! +3 attribute points [Tab] · +2 skill points [K]`));
  }

  getPillPrice(): number {
    return this.app.quests.hasFlag('herbalist_discount') ? 22 : 25;
  }

  openElderDialog(spokenElder?: ElderInstance): void {
    this.app.cameraRig.exitLock();
    const res: { toast?: string } = this.app.world?.isOpenWorld ? {} : onTalkToElder(this.app.quest);
    const activeElder = spokenElder ?? this.app.world?.elders?.[0];
    if (res.toast) {
      this.app.hud.showToast(res.toast);
      (activeElder?.animator ?? this.app.world?.elder.animator)?.playOnce('cheer', 0.8, 1.15);
      this.app.session.persistProgress();
    }
    this.app.hud.openElderModal(
      this.app.player,
      this.app.quest,
      activeElder
        ? {
          name: activeElder.name,
          title: activeElder.title,
          gender: activeElder.gender,
          greeting: activeElder.greeting,
        }
        : undefined,
      this.getPillPrice()
    );
  }

  handleBreakthrough(): void {
    // Phase 3: Launch playable Heavenly Tribulation (Độ Kiếp Thiên Lôi + Tâm Ma) instead of instant menu click!
    if (this.app.tribulation?.active) {
      this.app.hud.showToast('⚡ Đang độ kiếp!');
      return;
    }
    const trialRes = createTribulationTrial(this.app.player, this.app.playerPos.x, this.app.playerPos.z);
    if (!trialRes.ok || !trialRes.trial) {
      this.app.hud.showToast(trialRes.reason);
      this.app.hud.openElderModal(this.app.player, this.app.quest, undefined, this.getPillPrice());
      return;
    }
    this.app.tribulation = trialRes.trial;
    this.app.combatFocusTimer = Math.max(this.app.combatFocusTimer, 15);
    this.app.cameraControl.closeModalAndResume(true);
    this.app.audio.playBreakthrough();
    this.app.cameraRig.addShake(0.35);
    this.app.vfx.spawnShockwave(this.app.playerPos, 6.0, 0xa855f7, 0.85);
    this.app.hud.showToast(trialRes.reason);
    this.app.hud.updateTribulationBanner(this.app.tribulation);
  }

  completeBreakthroughNow(): void {
    const outcome = performBreakthrough(this.app.player);
    this.app.hud.showToast(outcome.message);
    this.app.hud.updateTribulationBanner(null);
    if (outcome.success) {
      this.app.audio.playBreakthrough();
      const realm = REALMS[this.app.player.realmIndex];
      this.app.vfx.spawnShockwave(this.app.playerPos, 7.5, realm.auraColor, 0.9);
      this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)), realm.auraColor, 32);
      this.app.playerAnimator?.playOnce('cheer', 0.85, 1.15);
      this.app.cameraRig.addShake(0.38);
      sharedStyleUniforms.uImpactPulse.value = 0.9;
      syncPartyStatsToProgression(this.app.partyRoster, this.app.player, true);
      this.app.skillForge.skillPoints += 3;
      this.app.bus.emit({ type: 'realm:reached', realmIndex: this.app.player.realmIndex });
      this.app.session.persistProgress();
      this.app.hud.showToast(`🌟 Đột phá ${realm.name}! +3 điểm tu luyện`);
      setTimeout(() => {
        if (this.app.mode === 'playing' && this.app.player.hp > 0) {
          this.promptDaoFruitChoice(`Độ Kiếp Thành Công · ${realm.name}`);
        }
      }, 950);
    }
  }

  /** Opens Hades-II style 3-Card Roguelite Dao Fruit Selection Modal & applies chosen build perk! */
  promptDaoFruitChoice(sourceTitle: string): void {
    if (this.app.mode !== 'playing') return;
    if (this.app.player.hp <= 0 || this.app.isZoneLoading || this.app.hud.isModalOpen()) {
      this.fruitsOwed.push(sourceTitle);
      return;
    }
    const choices = rollDaoFruitChoices(this.app.ownedDaoFruits, 3);
    if (choices.length === 0) return;
    this.app.cameraRig.exitLock();
    this.app.hud.openDaoFruitModal(choices, sourceTitle, (picked: DaoFruitDef) => {
      this.app.ownedDaoFruits.push(picked.id);
      this.app.hud.updateDaoFruitStrip(this.app.ownedDaoFruits);
      this.app.audio.playBreakthrough();
      this.app.vfx.spawnShockwave(this.app.playerPos, 4.2, 0xfbbf24, 0.6);
      this.app.hud.showToast(`🍑 Đã lĩnh ngộ Đạo Quả: ${picked.icon} ${picked.name}!`);
      this.app.cameraControl.closeModalAndResume(true);
    });
  }

  forgetOwedFruits(): void {
    this.fruitsOwed.length = 0;
  }

  payOwedFruits(): void {
    const { hud, player, isZoneLoading, combatFocusTimer } = this.app;
    if (this.fruitsOwed.length === 0 || player.hp <= 0 || isZoneLoading || combatFocusTimer > 0 || hud.isModalOpen()) return;
    this.promptDaoFruitChoice(this.fruitsOwed.shift()!);
  }

  handleBuyPill(): void {
    const price = this.getPillPrice();
    if (buyPillFromElder(this.app.player, price)) {
      this.app.audio.playChestOpen();
      this.app.hud.showToast(`+1 Trúc Cơ Đan (-${price} Linh Thạch)`);
      this.app.session.persistProgress();
    } else {
      this.app.hud.showToast(`Không đủ ${price} Linh Thạch để mua Đan Dược!`);
    }
    this.app.hud.openElderModal(this.app.player, this.app.quest, undefined, this.getPillPrice());
  }

  async handleSwitchClass(next: HeroClassId): Promise<void> {
    if (this.app.player.classId === next || !this.app.quests.requireHero(next)) return;
    switchHeroClass(this.app.player, next);
    syncPartyStatsToProgression(this.app.partyRoster, this.app.player, false);
    await this.app.avatar.spawnPlayerAvatar(next);
    this.app.hud.rebuildHotbar(next, this.app.skillForge);
    this.app.vfx.spawnShockwave(this.app.playerPos, 3.0, 0x38bdf8, 0.45);
    this.app.audio.playCast();
    this.app.hud.showToast(`Đã chuyển tu luyện sang ${HERO_CLASSES[next].heroName} — ${HERO_CLASSES[next].title}!`);
    this.app.session.persistProgress();
    this.app.hud.openElderModal(this.app.player, this.app.quest, undefined, this.getPillPrice());
  }

  tryUsePill(): void {
    if (this.app.player.hp <= 0) return;
    if (this.app.dungeon.has('phong_linh')) {
      this.app.hud.showToast(tr('🚫 Phong Linh: đan dược vô hiệu ở tầng này.', '🚫 Sealed Spirit: pills do not work on this floor.'));
      return;
    }
    const res = useHealingPill(this.app.player);
    if (!res.used) {
      this.app.hud.showToast(this.app.player.pills <= 0 ? 'Hết Đan Dược! Hãy mua thêm từ Trưởng Lão (B).' : 'Sinh lực & Linh lực đã đầy!');
      return;
    }
    this.app.audio.playHeal();
    this.app.vfx.spawnShockwave(this.app.playerPos, 2.8, 0x34d399, 0.5);
    this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x34d399, 12);
    this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.2, 0)), `+${res.hpHealed} HP`, '#34d399', 18);
  }

  tickTribulation(dt: number, simDt: number): void {
    if (!this.app.world) return;
    // Phase 3: Tick Playable Heavenly Tribulation (Độ Kiếp Thiên Lôi & Tâm Ma)
    const targetTribDark = this.app.tribulation?.active ? 1.0 : 0.0;
    sharedStyleUniforms.uTribulationDarkness.value = THREE.MathUtils.lerp(
      sharedStyleUniforms.uTribulationDarkness.value,
      targetTribDark,
      1 - Math.exp(-2.8 * dt)
    );
    if (this.app.tribulation?.active && this.app.player.hp > 0) {
      const tribRes = tickTribulationTrial(this.app.tribulation, simDt, { x: this.app.playerPos.x, z: this.app.playerPos.z });
      if (tribRes.spawnHeartDemon) {
        const sx = this.app.playerPos.x + Math.sin(this.app.playerYaw) * 6.5;
        const sz = this.app.playerPos.z + Math.cos(this.app.playerYaw) * 6.5;
        this.app.enemies.spawnHeartDemon(
          sx,
          sz,
          HERO_CLASSES[this.app.player.classId].modelKey,
          this.app.player.maxHp,
          computePlayerAttack(this.app.player),
          computePlayerDefense(this.app.player),
          this.app.tribulation.targetRealmName
        );
        this.app.hud.showToast('👁️ Tâm Ma xuất hiện!');
      }
      if (tribRes.spawnWarningAt) {
        const wPos = new THREE.Vector3(
          tribRes.spawnWarningAt.x,
          this.app.world.getGroundHeight(tribRes.spawnWarningAt.x, tribRes.spawnWarningAt.z),
          tribRes.spawnWarningAt.z
        );
        this.app.vfx.spawnTelegraph(wPos, tribRes.spawnWarningAt.radius, 1.15, 0, () => { }, { signal: 'blue' });
        this.app.audio.playElectricCrack();
      }
      if (tribRes.strikeNowAt) {
        const sPos = new THREE.Vector3(
          tribRes.strikeNowAt.x,
          this.app.world.getGroundHeight(tribRes.strikeNowAt.x, tribRes.strikeNowAt.z),
          tribRes.strikeNowAt.z
        );
        this.app.vfx.spawnLightningBolt(sPos, 0xc084fc);
        this.app.vfx.spawnShockwave(sPos, tribRes.strikeNowAt.radius * 1.25, 0xa855f7, 0.55);
        this.app.cameraRig.addShake(0.42);
        this.app.audio.playBreakthrough();
        const pDist = Math.hypot(this.app.playerPos.x - sPos.x, this.app.playerPos.z - sPos.z);
        if (pDist <= tribRes.strikeNowAt.radius + 0.35) {
          this.app.damage.damagePlayer(tribRes.strikeNowAt.damage, 'Loi', 'blue');
        } else {
          this.app.hud.spawnFloatingNumber(
            this.app.playerPos.clone().add(new THREE.Vector3(0, 2.4, 0)),
            `⚡ ĐỘ KIẾP ĐỢT ${tribRes.strikeNowAt.waveNumber}/${this.app.tribulation.totalWaves}!`,
            '#fde047',
            18
          );
        }
      }
      this.app.hud.updateTribulationBanner(this.app.tribulation);
      if (tribRes.completed) {
        this.app.tribulation = null;
        this.completeBreakthroughNow();
      }
    } else if (this.app.tribulation?.active && this.app.player.hp <= 0) {
      this.app.tribulation = null;
      this.app.hud.updateTribulationBanner(null);
    }
  }
}
