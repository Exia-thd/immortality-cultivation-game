import { getLanguage, setLanguage, toggleLanguage, tr } from '../../core/i18n';
import { getOutfitById, isOutfitUnlocked, unlockOutfit } from '../../core/outfitCatalog';
import {
  fuseSkills,
  FusionIngredientRef,
  ImmortalScrollId,
  SkillSlotKey,
  unlockImmortalScroll,
  upgradeHeroSkill,
} from '../../core/skillForge';
import { HeroClassId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import type { GameApp } from '../../game/gameApp';

/** Skill forge, wardrobe, squad and language menus. */
export class MetaSystem {
  constructor(private readonly app: GameApp) {}

  openSquadModal(): void {
    if (this.app.mode !== 'playing') return;
    this.app.cameraRig.exitLock(true);
    this.app.hud.openSquadModal(this.app.activeSquad, this.app.partyRoster, this.app.player.classId);
  }

  openSkillForgeModal(): void {
    if (this.app.mode !== 'playing') return;
    this.app.cameraRig.exitLock(true);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad);
  }

  openWardrobeModal(): void {
    if (this.app.mode !== 'playing') return;
    this.app.cameraRig.exitLock(true);
    this.app.hud.openWardrobeModal(this.app.player, this.app.wardrobe);
  }

  async handleEquipOutfit(outfitId: string | null): Promise<void> {
    const hid = this.app.player.classId;
    if (!outfitId) {
      delete this.app.wardrobe.equippedByHero[hid];
      await this.app.avatar.spawnPlayerAvatar(hid);
      this.app.audio.playPartySwap();
      this.app.session.persistProgress();
      this.app.hud.refreshWardrobeModal(this.app.player, this.app.wardrobe);
      this.app.hud.showToast(tr(`↺ Đã khôi phục trang phục gốc cho ${HERO_CLASSES[hid].heroName}`, `↺ Restored default look for ${HERO_CLASSES[hid].heroName}`));
      return;
    }
    const def = getOutfitById(outfitId);
    if (!def) return;
    if (!isOutfitUnlocked(this.app.wardrobe, outfitId)) {
      const res = unlockOutfit(this.app.wardrobe, this.app.player.spiritStones, outfitId);
      if (!res.ok) {
        this.app.hud.showToast(`⚠️ ${getLanguage() === 'en' ? res.reasonEn : res.reasonVi}`);
        return;
      }
      this.app.player.spiritStones = res.remainingStones;
    }
    this.app.wardrobe.equippedByHero[hid] = outfitId;
    await this.app.avatar.spawnPlayerAvatar(hid);
    this.app.audio.playBreakthrough();
    this.app.vfx.spawnShockwave(this.app.playerPos, 3.6, def.primaryHex, 0.52);
    this.app.session.persistProgress();
    this.app.hud.refreshWardrobeModal(this.app.player, this.app.wardrobe);
    this.app.hud.showToast(
      tr(`👗 Đã mặc [${def.nameVi}] cho ${HERO_CLASSES[hid].heroName}!`, `👗 Equipped [${def.nameEn}] on ${HERO_CLASSES[hid].heroName}!`)
    );
  }

  handleUnlockAllOutfits(): void {
    this.app.wardrobe.allUnlocked = true;
    this.app.audio.playBreakthrough();
    this.app.vfx.spawnShockwave(this.app.playerPos, 4.5, 0xf472b6, 0.6);
    this.app.session.persistProgress();
    this.app.hud.refreshWardrobeModal(this.app.player, this.app.wardrobe);
    this.app.hud.showToast(tr('🎁 Đã mở khóa toàn bộ 200 bộ Outfit miễn phí!', '🎁 Unlocked all 200 Outfits for free!'));
  }

  handleToggleLanguage(): void {
    const next = toggleLanguage();
    this.app.hud.refreshLanguage(this.app.mode === 'playing' ? this.app.player.classId : undefined, this.app.skillForge, this.app.cameraRig.sensitivity, this.app.cameraRig.controlMode, this.app.graphicsQuality);
    this.app.hud.showToast(next === 'en' ? '🌐 Switched language to English' : '🌐 Đã chuyển ngôn ngữ sang Tiếng Việt');
  }

  handleSetLanguage(lang: 'vi' | 'en'): void {
    setLanguage(lang);
    this.app.hud.refreshLanguage(this.app.mode === 'playing' ? this.app.player.classId : undefined, this.app.skillForge, this.app.cameraRig.sensitivity, this.app.cameraRig.controlMode, this.app.graphicsQuality);
    this.app.hud.showToast(lang === 'en' ? '🌐 Switched language to English' : '🌐 Đã chuyển ngôn ngữ sang Tiếng Việt');
  }

  handleUpgradeHeroSkill(heroId: HeroClassId, slot: SkillSlotKey): void {
    const res = upgradeHeroSkill(this.app.skillForge, this.app.player.spiritStones, heroId, slot);
    if (!res.ok) {
      this.app.hud.showToast(`⚠️ ${res.reason}`);
      return;
    }
    this.app.player.spiritStones = res.remainingStones;
    this.app.audio.playBreakthrough();
    this.app.vfx.spawnShockwave(this.app.playerPos, 3.8, 0xfbbf24, 0.55);
    this.app.session.persistProgress();
    this.app.hud.rebuildHotbar(this.app.player.classId, this.app.skillForge);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad, 'upgrade');
    this.app.hud.showToast(`⬆️ Đã nâng kỹ năng lên Lv.${res.newLevel}! (${res.reason})`);
  }

  handleUnlockScroll(scrollId: ImmortalScrollId): void {
    const res = unlockImmortalScroll(this.app.skillForge, this.app.player.spiritStones, scrollId);
    if (!res.ok) {
      this.app.hud.showToast(`⚠️ ${res.reason}`);
      return;
    }
    this.app.player.spiritStones = res.remainingStones;
    this.app.skillForge.equippedExtra = { kind: 'scroll', scrollId };
    this.app.audio.playBreakthrough();
    this.app.session.persistProgress();
    this.app.hud.rebuildHotbar(this.app.player.classId, this.app.skillForge);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad, 'scrolls');
    this.app.hud.showToast(`📜 ${res.reason} — Đã gắn vào phím [X]!`);
  }

  handleEquipScroll(scrollId: ImmortalScrollId): void {
    if (!this.app.skillForge.unlockedScrolls.includes(scrollId)) return;
    this.app.skillForge.equippedExtra = { kind: 'scroll', scrollId };
    this.app.audio.playPartySwap();
    this.app.session.persistProgress();
    this.app.hud.rebuildHotbar(this.app.player.classId, this.app.skillForge);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad, 'scrolls');
    this.app.hud.showToast(`✨ Đã trang bị Bí Kíp lên phím [X]!`);
  }

  handleFuseSkills(sourceA: FusionIngredientRef, sourceB: FusionIngredientRef): void {
    const fused = fuseSkills(sourceA, sourceB, this.app.skillForge);
    this.app.skillForge.fusedSkills.unshift(fused);
    if (this.app.skillForge.fusedSkills.length > 3) {
      this.app.skillForge.fusedSkills.pop();
    }
    this.app.skillForge.equippedExtra = { kind: 'fused', fusedId: fused.id };
    this.app.audio.playBreakthrough();
    this.app.vfx.spawnShockwave(this.app.playerPos, 4.6, fused.colorHex, 0.65);
    this.app.session.persistProgress();
    this.app.hud.rebuildHotbar(this.app.player.classId, this.app.skillForge);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad, 'fusion');
    this.app.hud.showToast(`🔥 Luyện thành công Hợp Kích [${fused.name}] — Đã gắn lên phím [X]!`);
  }

  handleEquipFusedSkill(fusedId: string): void {
    const f = this.app.skillForge.fusedSkills.find((x) => x.id === fusedId);
    if (!f) return;
    this.app.skillForge.equippedExtra = { kind: 'fused', fusedId };
    this.app.audio.playPartySwap();
    this.app.session.persistProgress();
    this.app.hud.rebuildHotbar(this.app.player.classId, this.app.skillForge);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad, 'fusion');
    this.app.hud.showToast(`✨ Đã gắn Hợp Kích [${f.name}] lên phím [X]!`);
  }

  handleDeleteFusedSkill(fusedId: string): void {
    this.app.skillForge.fusedSkills = this.app.skillForge.fusedSkills.filter((x) => x.id !== fusedId);
    if (this.app.skillForge.equippedExtra.kind === 'fused' && this.app.skillForge.equippedExtra.fusedId === fusedId) {
      this.app.skillForge.equippedExtra = { kind: 'scroll', scrollId: 'van_kiem_quy_tong' };
    }
    this.app.session.persistProgress();
    this.app.hud.rebuildHotbar(this.app.player.classId, this.app.skillForge);
    this.app.hud.openSkillForgeModal(this.app.player, this.app.skillForge, this.app.activeSquad, 'fusion');
  }

  async setSquadSlot(slotIdx: number, heroId: HeroClassId): Promise<void> {
    if (slotIdx < 0 || slotIdx > 3 || !this.app.quests.requireHero(heroId)) return;
    const existingIdx = this.app.activeSquad.indexOf(heroId);
    if (existingIdx >= 0 && existingIdx !== slotIdx) {
      const tmp = this.app.activeSquad[slotIdx];
      this.app.activeSquad[slotIdx] = heroId;
      this.app.activeSquad[existingIdx] = tmp;
    } else {
      this.app.activeSquad[slotIdx] = heroId;
    }
    if (!this.app.activeSquad.includes(this.app.player.classId)) {
      await this.app.party.quickSwapParty(this.app.activeSquad[0]);
    }
    await this.app.warmup.prepareSquad();
    this.app.audio.playPartySwap();
    this.app.session.persistProgress();
    this.app.hud.openSquadModal(this.app.activeSquad, this.app.partyRoster, this.app.player.classId);
    this.app.hud.showToast(`👥 Đã xếp ${HERO_CLASSES[heroId].heroName} vào vị trí [F${slotIdx + 1}]!`);
  }
}
