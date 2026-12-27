import { DungeonBlueprint } from '../../core/worldTypes';
import { ALL_HERO_IDS, ELEMENT_BADGES } from '../../core/genshinMechanics';
import { QinggongMode } from '../../core/qinggongPhysics';
import { getDifficultyLabel, getRealmLabel, getRegionLabel, tr } from '../../core/i18n';
import {
  getActiveExtraSkillInfo,
  getHeroSkillLevel,
  SkillForgeState,
  SkillSlotKey,
} from '../../core/skillForge';
import { ChargeTier, HeroClassId, PartyMemberState, PlayerState } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { BLADE_FORMS } from '../../data/bladeForms';
import { DIFFICULTIES } from '../../data/difficulties';
import { REALMS } from '../../data/realms';
import { getHeroCombatArchetype } from '../../core/combatDepth';
import { DAO_FRUITS, TribulationTrialState } from '../../core/xianxiaBreakthrough';
import { EnemyEntity } from '../../game/enemyController';
import { TimeOfDayMode } from '../../engine/worldTypes';
import { skillIcon } from '../skillIcons';
import { boundName, relabelKeys } from '../../core/keybinds';
import type { HudManager } from '../hudManager';
import { escapeHtml, safeCssColor } from '../hudManager';

/** Bars, hotbar, party rail, boss bar and tribulation banner. */
export class CombatHud {
  constructor(private readonly hud: HudManager) {}

  pulseSkillError(slotKey: string): void {
    const slotEl = this.hud.root.querySelector(`#hotbar .skill-slot[data-slot="${slotKey}"]`) as HTMLElement | null;
    if (!slotEl) return;
    slotEl.classList.remove('skill-error-pulse');
    void slotEl.offsetWidth;
    slotEl.classList.add('skill-error-pulse');
    window.setTimeout(() => {
      slotEl.classList.remove('skill-error-pulse');
    }, 320);
  }

  rebuildHotbar(classId: HeroClassId, skillForge?: SkillForgeState): void {
    const cls = HERO_CLASSES[classId];
    const bar = this.hud.root.querySelector('#hotbar')!;
    const lvBadge = (slotKey: SkillSlotKey) => {
      if (!skillForge) return '';
      const lv = getHeroSkillLevel(skillForge, classId, slotKey);
      return lv > 1 ? `<span class="skill-lv-badge">Lv${lv}</span>` : '';
    };
    const key = (code: string): string => escapeHtml(boundName(code));
    const extraInfo = skillForge ? getActiveExtraSkillInfo(skillForge) : null;
    const extraIcon = skillIcon(extraInfo?.icon ?? '⚔️');
    const extraShort = escapeHtml(extraInfo?.shortName ?? 'Vạn Kiếm');
    const extraBorder = safeCssColor(extraInfo?.colorCss ?? '#38bdf8');
    const extraTitle = escapeHtml(
      extraInfo
        ? `${extraInfo.icon} ${extraInfo.name} (Phím X · ${extraInfo.mpCost} MP · ${extraInfo.cooldown}s CD): ${extraInfo.description}`
        : 'Bí Kíp / Hợp Kích (Phím X · Mở [K] để Nâng Cấp & Ghép Skill)'
    );

    bar.innerHTML = `
      <div class="skill-slot" data-slot="basic" title="Combo 5 Đòn Chuột Trái — Nhát thứ 5 kết liễu chém ngang cực rộng (~220°)!">
        <span class="skill-key">LMB</span>
        <span class="skill-icon">${skillIcon('⚔️')}</span>
        <span class="skill-cost">Combo 5</span>
      </div>
      <div class="skill-slot" data-slot="rmb" style="border-color:#f59e0b" title="⚡ Phá Không Trường Trảm (Chuột Phải · CD 3.5s) — Chém chậm 1 phát bổ dọc xẻ 1 đường kiếm khí dài to (~13m) thẳng về trước, sát thương 1.95x!">
        <span class="skill-key">RMB</span>
        <span class="skill-icon">${skillIcon('🗡️')}</span>
        <span class="skill-cost">Chém Dọc</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-rmb"></div>
      </div>
      ${cls.skills
        .map((s) => {
          const sk: SkillSlotKey = s.slot === 1 ? 's1' : s.slot === 2 ? 's2' : 's3';
          return `
        <div class="skill-slot" data-slot="${s.slot}" title="${s.name}: ${s.description}">
          <span class="skill-key">${key(`Digit${s.slot}`)}</span>
          ${lvBadge(sk)}
          <span class="skill-icon" style="color:${ELEMENT_BADGES[s.element].colorCss}">${skillIcon(s.icon)}</span>
          <span class="skill-cost">${s.mpCost} MP</span>
          <div class="skill-cd-overlay hidden" id="cd-slot-${s.slot}"></div>
        </div>
      `;
        })
        .join('')}
      <div class="skill-slot skill-ult-thunder" data-slot="4" style="border-color:${cls.ultimate.colorCss}" title="${cls.ultimate.icon} ${cls.ultimate.name} (Phím 4 · ${cls.ultimate.mpCost} MP · ${cls.ultimate.cooldown}s CD): ${cls.ultimate.description}">
        <span class="skill-key">${key('Digit4')}</span>
        ${lvBadge('ult')}
        <span class="skill-icon" style="color:${cls.ultimate.colorCss}">${skillIcon(cls.ultimate.icon)}</span>
        <span class="skill-cost">${cls.ultimate.shortName}</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-4"></div>
      </div>
      <div class="skill-slot skill-charge-thunder" data-slot="5" title="⚡ Thái Cổ Lôi Hoàng Trảm · TÍCH LỰC 3 TẦNG (Giữ Phím 5 hoặc Giữ Chuột Trái >0.28s)">
        <span class="skill-key">${key('Digit5')}</span>
        <span class="skill-icon">${skillIcon('🔱')}</span>
        <span class="skill-cost">Tụ Lực</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-5"></div>
      </div>
      <div class="skill-slot skill-extra-fused" data-slot="x" style="border-color:${extraBorder}" title="${extraTitle}">
        <span class="skill-key">${key('KeyX')}</span>
        ${extraInfo?.isFused ? '<span class="skill-lv-badge">HỢP</span>' : ''}
        <span class="skill-icon" style="color:${extraBorder}">${extraIcon}</span>
        <span class="skill-cost">${extraShort}</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-x"></div>
      </div>
      <div class="skill-slot" id="slot-blade-morph" data-slot="morph" title="Hóa Hình Trảm Yêu Hoành Đao (Phím R · Nhị Giải ≥35 · Chung Giải ≥80)">
        <span class="skill-key">${key('KeyR')}</span>
        <span class="skill-icon">${skillIcon('🔥')}</span>
        <span class="skill-cost" id="hotbar-blade-txt">Hóa Hình</span>
      </div>
      <div class="skill-slot" id="slot-parry" data-slot="parry" style="border-color:#38bdf8" title="🛡️ Đỡ Đòn Xanh / Phản Tiễn (Phím F) · Choáng địch 1.85s + Phản Trảm! Lưu ý: Đòn Đỏ không đỡ được — phải né [Shift]!">
        <span class="skill-key">${key('KeyF')}</span>
        <span class="skill-icon">${skillIcon('🛡️')}</span>
        <span class="skill-cost">Đỡ Xanh</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-parry"></div>
      </div>
      <div class="skill-slot" data-slot="dash" title="💨 Lướt né tức thì — Né Đòn Đỏ & Dodge-Cancel mọi đòn (Phím Shift)">
        <span class="skill-key">${key('ShiftLeft')}</span>
        <span class="skill-icon">${skillIcon('💨')}</span>
        <span class="skill-cost">Né</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-dash"></div>
      </div>
      <div class="skill-slot" data-slot="pill" title="Uống Đan Dược hồi HP & MP (Q)">
        <span class="skill-key">${key('KeyQ')}</span>
        <span class="skill-icon">${skillIcon('🧪')}</span>
        <span class="skill-cost" id="hotbar-pill-cnt">3</span>
      </div>
    `;

    bar.querySelectorAll('.skill-slot').forEach((el) => {
      const slot = el.getAttribute('data-slot');
      if (slot === '5') {
        el.addEventListener('mousedown', (ev) => {
          ev.stopPropagation();
          this.hud.cb.onStartChargeSkill();
        });
        el.addEventListener('mouseup', (ev) => {
          ev.stopPropagation();
          this.hud.cb.onReleaseChargeSkill();
        });
        return;
      }
      el.addEventListener('click', () => {
        if (slot === 'rmb') {
          this.hud.cb.onTriggerRmbSlash?.();
        } else if (slot === '1' || slot === '2' || slot === '3') {
          this.hud.cb.onTriggerSkill(Number(slot) as 1 | 2 | 3);
        } else if (slot === '4') {
          this.hud.cb.onTriggerUltimate();
        } else if (slot === 'x') {
          this.hud.cb.onTriggerExtraSkill();
        } else if (slot === 'morph') {
          this.hud.cb.onTransformBlade();
        } else if (slot === 'parry') {
          this.hud.cb.onTriggerParry();
        } else if (slot === 'pill') {
          this.hud.cb.onTriggerPill();
        }
      });
    });
  }

  updateHud(
    player: PlayerState,
    blueprint: DungeonBlueprint,
    cooldowns: { rmb?: number; s1: number; s2: number; s3: number; ult: number; charge: number; extra?: number; parry?: number; parryActive?: boolean; dash: number },
    interactLabel: string | null,
    boss: EnemyEntity | undefined,
    playerInBossZone: boolean,
    openWorldRegionName?: string,
    timeOfDay: TimeOfDayMode = 'day',
    qinggongInfo?: {
      stamina: number;
      maxStamina: number;
      mode: QinggongMode;
      altitude: number;
      isWading?: boolean;
      gliding?: boolean;
      liquidStyle?: 'water' | 'ice' | 'lava' | 'none';
    },
    chargeInfo?: { active: boolean; progress: number; tier: ChargeTier; inPerfectWindow: boolean },
    partyRoster?: Record<HeroClassId, PartyMemberState>,
    activeSquad?: readonly HeroClassId[]
  ): void {
    const cls = HERO_CLASSES[player.classId];
    const realm = REALMS[player.realmIndex];
    const bladeCfg = BLADE_FORMS[player.bladeForm];
    const diffCfg = DIFFICULTIES[player.difficulty];
    const isOpenWorld = blueprint.mapId === 0;

    const todIcon = timeOfDay === 'night' ? '🌙' : timeOfDay === 'sunset' ? '🌅' : '☀️';
    const timeBtn = this.hud.root.querySelector('#btn-time-cycle');
    if (timeBtn) timeBtn.textContent = `${todIcon} Bầu Trời (T)`;

    if (isOpenWorld) {
      const regLabel = getRegionLabel(player.currentZoneId ?? 'sanctuary', openWorldRegionName ?? 'Thanh Vân Sơn Môn');
      this.hud.root.querySelector('#map-banner-text')!.textContent = `${regLabel} · ${todIcon}`;
      this.hud.root.querySelector('#minimap-title')!.textContent = regLabel;
    } else {
      const envIcon = blueprint.biome.environment === 'outdoor' ? '🏔️' : '🏛️';
      this.hud.root.querySelector('#map-banner-text')!.textContent = `${envIcon} ${tr('Tầng', 'Floor')} #${blueprint.mapId.toLocaleString()} · ${blueprint.biome.name}`;
      this.hud.root.querySelector('#minimap-title')!.textContent = `${tr('Tầng', 'Floor')} #${blueprint.mapId}`;
    }
    const diffBadge = this.hud.root.querySelector('#map-diff-badge') as HTMLElement;
    diffBadge.textContent = getDifficultyLabel(player.difficulty, diffCfg.label);
    diffBadge.style.color = diffCfg.colorCss;

    this.hud.root.querySelector('#hud-hero-name')!.textContent = `${cls.heroName}`;
    this.hud.root.querySelector('#hud-realm')!.textContent = `${getRealmLabel(player.realmIndex, realm.name)} · ${tr('C', 'Lv')}${player.level}`;

    this.hud.root.querySelector('#hud-hp-txt')!.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    (this.hud.root.querySelector('#hud-hp-fill') as HTMLElement).style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;

    this.hud.root.querySelector('#hud-mp-txt')!.textContent = `${Math.floor(player.mp)} / ${player.maxMp}`;
    (this.hud.root.querySelector('#hud-mp-fill') as HTMLElement).style.width = `${Math.max(0, (player.mp / player.maxMp) * 100)}%`;

    this.hud.root.querySelector('#hud-xp-txt')!.textContent = `${player.xp} / ${player.xpToNext}`;
    (this.hud.root.querySelector('#hud-xp-fill') as HTMLElement).style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;

    const formLabel = this.hud.root.querySelector('#hud-blade-form') as HTMLElement;
    formLabel.textContent = `⚔️ ${bladeCfg.shortTitle}`;
    formLabel.style.color = bladeCfg.colorCss;
    this.hud.root.querySelector('#hud-spirit-txt')!.textContent = `${Math.floor(player.bladeSpirit)} / 100`;
    (this.hud.root.querySelector('#hud-spirit-fill') as HTMLElement).style.width = `${Math.min(100, player.bladeSpirit)}%`;

    if (qinggongInfo) {
      const pct = Math.max(0, Math.min(100, (qinggongInfo.stamina / Math.max(1, qinggongInfo.maxStamina)) * 100));
      this.hud.root.querySelector('#hud-qinggong-txt')!.textContent = `${Math.floor(qinggongInfo.stamina)} / ${qinggongInfo.maxStamina}`;
      (this.hud.root.querySelector('#hud-qinggong-fill') as HTMLElement).style.width = `${pct}%`;
      const isIdleGround =
        qinggongInfo.mode === 'ground' &&
        !qinggongInfo.isWading &&
        qinggongInfo.stamina >= qinggongInfo.maxStamina - 0.5;
      this.hud.qinggongRowEl.classList.toggle('qg-idle', isIdleGround);
      const flightBadge = this.hud.root.querySelector('#flight-badge');
      if (flightBadge) {
        if (qinggongInfo.mode === 'soar') {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent = `☁️ NGỰ PHONG (${qinggongInfo.altitude.toFixed(0)}m) · [Shift] Xung Phong · [LMB] Không Trung Trảm · [G] Hạ`;
        } else if (qinggongInfo.mode === 'plunge') {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent = '⚔️ KHÔNG TRUNG TRẢM';
        } else if (qinggongInfo.mode === 'water_run') {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent =
            qinggongInfo.liquidStyle === 'lava'
              ? '🔥 LĂNG BA VI BỘ · ĐẠP HỎA PHI HÀNH · [Space] Đằng Không · [G] Ngự Phong'
              : '🪷 LĂNG BA VI BỘ · THỦY THƯỢNG PHIÊU · [Space] Đằng Không · [G] Ngự Phong';
        } else if (qinggongInfo.mode === 'swim') {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent =
            '🌊 BƠI LỘI · Giữ [Shift] Lăng Ba Vi Bộ · [Space] Nhảy Khỏi Nước · [G] Ngự Phong';
        } else if (qinggongInfo.mode === 'air' && qinggongInfo.gliding) {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent = `🪶 KHINH CÔNG LƯỚT HẠ (${qinggongInfo.altitude.toFixed(0)}m) · [Space] Đạp Không · [Ctrl] Rơi Nhanh · [G] Ngự Phong`;
        } else if (qinggongInfo.mode === 'ground' && qinggongInfo.isWading) {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent = '💧 LỘI NƯỚC · Giữ [Shift] + Di Chuyển để Lăng Ba Vi Bộ trên mặt nước';
        } else {
          flightBadge.classList.add('hidden');
        }
      }
    }

    const morphSlot = this.hud.root.querySelector('#slot-blade-morph');
    const morphTxt = this.hud.root.querySelector('#hotbar-blade-txt');
    if (morphSlot && morphTxt) {
      morphSlot.classList.toggle('blade-ready', player.bladeSpirit >= 35 && player.bladeSpirit < 80);
      morphSlot.classList.toggle('blade-ultimate', player.bladeSpirit >= 80 || player.bladeForm === 2);
      morphTxt.textContent =
        player.bladeForm === 2
          ? 'Cự Đao!'
          : player.bladeForm === 1
            ? player.bladeSpirit >= 80
              ? 'Chung Giải'
              : 'Trảm Yêu'
            : player.bladeSpirit >= 80
              ? 'Chung Giải'
              : player.bladeSpirit >= 35
                ? 'Hóa Hình!'
                : 'Tích Ý';
    }

    this.hud.root.querySelector('#hud-stones')!.textContent = `💎 ${player.spiritStones}`;
    this.hud.root.querySelector('#hud-pills')!.textContent = `🧪 ${player.pills}`;
    this.hud.root.querySelector('#hud-key')!.textContent = isOpenWorld
      ? `⚔️ ${player.defeatedEnemies}`
      : player.hasBossKey
        ? '🗝️ Chìa'
        : '🔒 Chưa';

    const pillCnt = this.hud.root.querySelector('#hotbar-pill-cnt');
    if (pillCnt) pillCnt.textContent = String(player.pills);


    const setCd = (id: string, val: number) => {
      const el = this.hud.root.querySelector(`#${id}`);
      if (!el) return;
      if (val > 0.05) {
        el.classList.remove('hidden');
        el.textContent = val.toFixed(1);
      } else {
        el.classList.add('hidden');
      }
    };
    setCd('cd-slot-rmb', cooldowns.rmb ?? 0);
    setCd('cd-slot-1', cooldowns.s1);
    setCd('cd-slot-2', cooldowns.s2);
    setCd('cd-slot-3', cooldowns.s3);
    setCd('cd-slot-4', cooldowns.ult);
    setCd('cd-slot-5', cooldowns.charge);
    setCd('cd-slot-x', cooldowns.extra ?? 0);
    setCd('cd-slot-parry', cooldowns.parry ?? 0);
    setCd('cd-slot-dash', cooldowns.dash);
    const parrySlotEl = this.hud.root.querySelector('#slot-parry');
    if (parrySlotEl) parrySlotEl.classList.toggle('parry-active', Boolean(cooldowns.parryActive));

    // Update 3-Tier Charged Skill Curved/Segmented Gauge
    if (chargeInfo?.active) {
      this.hud.chargeGaugeEl.classList.remove('hidden');
      this.hud.chargeGaugeEl.classList.toggle('tier-2', chargeInfo.tier === 2);
      this.hud.chargeGaugeEl.classList.toggle('tier-3', chargeInfo.tier === 3);
      const fill = this.hud.chargeGaugeEl.querySelector('#charge-gauge-fill') as HTMLElement;
      const lbl = this.hud.chargeGaugeEl.querySelector('#charge-gauge-label') as HTMLElement;
      fill.style.width = `${Math.min(100, Math.round(chargeInfo.progress * 100))}%`;
      lbl.textContent = chargeInfo.inPerfectWindow
        ? '🔱 THẢ NGAY · HOÀN MỸ LÔI HOÀNG TRẢM (×5.6)!'
        : chargeInfo.tier === 3
          ? '⚡ TẦNG III MAX · LÔI TỔ PHÁ THIÊN TRẢM!'
          : chargeInfo.tier === 2
            ? '⚡ TẦNG II · CỬU TIÊU CUỒNG LÔI TRẢM'
            : '⚡ TỤ LÔI HOÀNG TRẢM · Đang tích lực...';
    } else {
      this.hud.chargeGaugeEl.classList.add('hidden');
    }

    // Update Genshin-style Right-Side 4-Slot Quick-Swap Party Rail (customizable from 8 Female Heroines!)
    if (partyRoster) {
      const squad = activeSquad && activeSquad.length > 0 ? activeSquad : (['KiemTu', 'PhapTu', 'AnhTu', 'LoiCo'] as HeroClassId[]);
      const squadKey = squad.join(',');
      if (this.hud.lastPartyKey !== squadKey) {
        this.hud.lastPartyKey = squadKey;
        this.hud.partyRailEl.innerHTML = '';
        squad.forEach((cid, idx) => {
          const hero = HERO_CLASSES[cid];
          const badge = ELEMENT_BADGES[hero.element];
          const btn = document.createElement('button');
          btn.className = 'party-card';
          btn.dataset.classId = cid;
          btn.title = `Bấm F${idx + 1} hoặc click chuyển sang ${hero.heroName} (${badge.label} · [4] ${hero.ultimate.name})`;
          btn.innerHTML = `
            <span class="party-key">${escapeHtml(boundName(`F${idx + 1}`))}</span>
            <span class="party-elem">${badge.icon}</span>
            <div class="party-info">
              <div class="party-name">${hero.heroName}</div>
              <div class="party-hp-track"><div class="party-hp-fill" id="party-hp-${cid}" style="width:100%"></div></div>
            </div>
            <span class="party-burst-dot" id="party-burst-${cid}" title="Tuyệt Kỹ [4] ${hero.ultimate.name}"></span>
          `;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.hud.cb.onSwapPartyMember(cid);
          });
          this.hud.partyRailEl.appendChild(btn);
        });
        const editBtn = document.createElement('button');
        editBtn.className = 'party-edit-btn';
        editBtn.textContent = tr(`👥 ${ALL_HERO_IDS.length} Nhân Vật (U)`, `👥 ${ALL_HERO_IDS.length} Heroes (U)`);
        editBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.hud.cb.onOpenSquadModal();
        });
        this.hud.partyRailEl.appendChild(editBtn);
      }
      squad.forEach((cid) => {
        const m = partyRoster[cid];
        const card = this.hud.partyRailEl.querySelector(`.party-card[data-class-id="${cid}"]`);
        if (!card || !m) return;
        const isActive = cid === player.classId;
        const curHp = isActive ? player.hp : m.hp;
        const curMaxHp = isActive ? player.maxHp : m.maxHp;
        card.classList.toggle('active', isActive);
        card.classList.toggle('fainted', curHp <= 0);
        const hpEl = card.querySelector(`#party-hp-${cid}`) as HTMLElement | null;
        if (hpEl) hpEl.style.width = `${Math.max(0, Math.min(100, (curHp / Math.max(1, curMaxHp)) * 100))}%`;
        const burstEl = card.querySelector(`#party-burst-${cid}`);
        if (burstEl) burstEl.classList.toggle('ready', m.burstEnergy >= 100 && (isActive ? cooldowns.ult <= 0.05 : m.ultCd <= 0.05));
      });
    }

    if (interactLabel) {
      this.hud.interactEl.textContent = relabelKeys(interactLabel);
      this.hud.interactEl.classList.remove('hidden');
    } else {
      this.hud.interactEl.classList.add('hidden');
    }

    if (boss && boss.state !== 'dead' && playerInBossZone) {
      this.hud.bossWrap.classList.remove('hidden');
      const broken = boss.posture.brokenTimer > 0;
      this.hud.root.querySelector('#boss-title')!.textContent = broken
        ? `⚡ PHÁ THẾ! [E] TRẢM SÁT · ${boss.displayName.toUpperCase()}`
        : `BOSS · ${boss.displayName.toUpperCase()}`;
      this.hud.root.querySelector('#boss-hp-txt')!.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      (this.hud.root.querySelector('#boss-hp-fill') as HTMLElement).style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      const bossPostureEl = this.hud.root.querySelector('#boss-posture-fill') as HTMLElement | null;
      if (bossPostureEl) {
        const pPct = Math.min(100, (boss.posture.posture / Math.max(1, boss.posture.maxPosture)) * 100);
        bossPostureEl.style.width = `${pPct.toFixed(1)}%`;
        bossPostureEl.classList.toggle('broken', broken);
      }
    } else {
      this.hud.bossWrap.classList.add('hidden');
    }

    const archEl = this.hud.root.querySelector('#hud-archetype-tag');
    if (archEl) {
      const cls = HERO_CLASSES[player.classId];
      const arch = getHeroCombatArchetype(player.classId, cls.element);
      archEl.textContent = `⚔️ ${arch.shortTag}`;
      archEl.setAttribute('title', `${arch.label}: ${arch.summary}`);
    }
  }

  /** Dynamic cinematic HUD softness outside combat (snaps crisp when fighting!) */
  setCombatHudFocus(inCombat: boolean): void {
    this.hud.hudWrap.classList.toggle('hud-explore-soft', !inCombat);
  }

  /** Updates the live Playable Heavenly Tribulation banner during Độ Kiếp */
  updateTribulationBanner(trial: TribulationTrialState | null): void {
    const el = this.hud.root.querySelector('#tribulation-banner');
    if (!el) return;
    if (!trial || !trial.active) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    const title = this.hud.root.querySelector('#trib-title');
    const sub = this.hud.root.querySelector('#trib-sub');
    if (title) title.textContent = `⚡ THIÊN KIẾP GIÁNG LÂM · ĐỘ KIẾP ${trial.targetRealmName.toUpperCase()}`;
    if (sub) {
      const demonStatus = trial.heartDemonDefeated ? '✅ Tâm Ma Đã Trảm' : '⚔️ Hãy Trảm Tâm Ma Phân Thân';
      sub.textContent = `Thiên Lôi: ${trial.wavesCleared}/${trial.totalWaves} đợt (Né [Shift] / Đỡ [F]) · ${demonStatus}`;
    }
  }

  /** Updates the compact active Roguelite Dao Fruits badges on HUD */
  updateDaoFruitStrip(ownedIds: readonly string[]): void {
    const el = this.hud.root.querySelector('#hud-dao-strip');
    if (!el) return;
    if (ownedIds.length === 0) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    const byId = new Map(DAO_FRUITS.map((d) => [d.id, d]));
    el.innerHTML = ownedIds
      .slice(-6)
      .map((id) => {
        const d = byId.get(id);
        return d
          ? `<span class="dao-chip" style="border-color:${d.colorCss}" title="${d.name}: ${d.description}">${d.icon} ${d.name}</span>`
          : '';
      })
      .join('');
  }
}
