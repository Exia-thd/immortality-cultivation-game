import { ELEMENT_BADGES } from '../../core/genshinMechanics';
import { tr } from '../../core/i18n';
import {
  canUpgradeHeroSkill,
  fuseSkills,
  FusionIngredientRef,
  getActiveExtraSkillInfo,
  getHeroSkillLevel,
  getScaledSkillStats,
  IMMORTAL_SCROLLS,
  ImmortalScrollId,
  MAX_SKILL_LEVEL,
  SkillForgeState,
  SkillSlotKey,
} from '../../core/skillForge';
import { HeroClassId, PlayerState } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { skillIcon } from '../skillIcons';
import type { HudManager } from '../hudManager';
import { escapeHtml, safeCssColor } from '../hudManager';

/** Skill upgrades, scrolls and skill fusion. */
export class SkillForgeModal {
  constructor(private readonly hud: HudManager) {}

  openSkillForgeModal(
    player: PlayerState,
    skillForge: SkillForgeState,
    activeSquad: readonly HeroClassId[],
    initialTab: 'upgrade' | 'scrolls' | 'fusion' = 'upgrade'
  ): void {
    let tab: 'upgrade' | 'scrolls' | 'fusion' = initialTab;
    const ingredients: Array<{ key: string; label: string; ref: FusionIngredientRef }> = [];
    for (const hid of activeSquad) {
      const h = HERO_CLASSES[hid];
      for (const s of h.skills) {
        const badge = ELEMENT_BADGES[s.element];
        ingredients.push({
          key: `hero:${hid}:${s.slot}`,
          label: `${badge.icon} ${h.heroName} · ${s.name} (${badge.label})`,
          ref: { kind: 'hero_skill', heroId: hid, slot: s.slot },
        });
      }
    }
    for (const sid of skillForge.unlockedScrolls) {
      const sc = IMMORTAL_SCROLLS.find((x) => x.id === sid);
      if (sc) {
        const badge = ELEMENT_BADGES[sc.element];
        ingredients.push({
          key: `scroll:${sid}`,
          label: `📜 ${sc.icon} ${sc.name} (${badge.label})`,
          ref: { kind: 'scroll', scrollId: sid },
        });
      }
    }
    let selectedAKey = ingredients[0]?.key ?? 'scroll:van_kiem_quy_tong';
    let selectedBKey = ingredients[Math.min(3, Math.max(0, ingredients.length - 1))]?.key ?? selectedAKey;

    const render = () => {
      const hero = HERO_CLASSES[player.classId];
      const activeExtra = getActiveExtraSkillInfo(skillForge);

      let bodyHtml = '';
      if (tab === 'upgrade') {
        const rows: Array<{ slotKey: SkillSlotKey; label: string; icon: string; desc: string; dmg: number; cd: number; rad: number }> = [
          ...hero.skills.map((s) => ({
            slotKey: (s.slot === 1 ? 's1' : s.slot === 2 ? 's2' : 's3') as SkillSlotKey,
            label: `[${s.slot}] ${s.name}`,
            icon: s.icon,
            desc: s.description,
            dmg: s.damageMultiplier,
            cd: s.cooldown,
            rad: Math.max(4.5, s.radius || 5.0),
          })),
          {
            slotKey: 'ult',
            label: `[4] ${hero.ultimate.name}`,
            icon: hero.ultimate.icon,
            desc: hero.ultimate.description,
            dmg: hero.ultimate.damageMultiplier,
            cd: hero.ultimate.cooldown,
            rad: hero.ultimate.radius,
          },
        ];

        bodyHtml = `
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px">
            Đang tu luyện kỹ năng cho <strong style="color:#fde68a">${hero.heroName}</strong> · Mốc <strong>Lv.3</strong> &amp; <strong>Lv.5</strong> mở thêm Đợt Nổ Phụ!
          </div>
          <div class="forge-list">
            ${rows
              .map((r) => {
                const lv = getHeroSkillLevel(skillForge, player.classId, r.slotKey);
                const cur = getScaledSkillStats(r.dmg, r.cd, r.rad, lv);
                const check = canUpgradeHeroSkill(skillForge, player.spiritStones, player.classId, r.slotKey);
                const next = lv < MAX_SKILL_LEVEL ? getScaledSkillStats(r.dmg, r.cd, r.rad, lv + 1) : null;
                return `
                  <div class="forge-card">
                    <div class="forge-card-info">
                      <div style="font-weight:800;font-size:13px;color:#f8fafc">${skillIcon(r.icon)} ${r.label} <span class="forge-lv-pill">Lv.${lv}/${MAX_SKILL_LEVEL}</span></div>
                      <div style="font-size:11px;color:#94a3b8;margin-top:2px">${r.desc}</div>
                      <div style="font-size:11px;color:#7dd3fc;margin-top:4px">
                        Hiện tại: ST ×${cur.damageMultiplier} · CD ${cur.cooldown}s · Tầm ${cur.radius}m
                        ${next ? ` → <strong style="color:#4ade80">Lv.${lv + 1}: ${tr('ST', 'damage')} ×${next.damageMultiplier} · CD ${next.cooldown}s</strong>` : ' · <strong style="color:#fde047">MAX CẤP!</strong>'}
                      </div>
                    </div>
                    <button class="preset-btn forge-up-btn" data-slot-key="${r.slotKey}" ${!check.ok ? 'disabled style="opacity:0.5;cursor:not-allowed"' : 'style="border-color:#fbbf24;color:#fef08a"'}>
                      ${lv >= MAX_SKILL_LEVEL ? '👑 MAX' : `⬆️ Lv.${lv + 1}<br/><span style="font-size:10px">⭐${check.pointCost} · 💎${check.stoneCost}</span>`}
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;
      } else if (tab === 'scrolls') {
        bodyHtml = `
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px">
            Lĩnh ngộ <strong>8 Bí Kíp Tiên Thuật</strong> mở rộng để gắn thẳng lên phím <strong>[X]</strong> hoặc dùng làm nguyên liệu Ghép Chiêu!
          </div>
          <div class="squad-grid" style="max-height:360px">
            ${IMMORTAL_SCROLLS.map((sc) => {
              const unlocked = skillForge.unlockedScrolls.includes(sc.id);
              const equipped = skillForge.equippedExtra.kind === 'scroll' && skillForge.equippedExtra.scrollId === sc.id;
              const badge = ELEMENT_BADGES[sc.element];
              return `
                <div class="forge-scroll-card ${equipped ? 'equipped' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:12.5px">
                    <span style="color:${badge.colorCss}">${skillIcon(sc.icon)} <span style="color:#f8fafc">${sc.name}</span></span>
                    <span style="font-size:10.5px;color:${badge.colorCss}">${badge.icon} ${badge.label}</span>
                  </div>
                  <div style="font-size:11px;color:#cbd5e1;margin:4px 0">${sc.description}</div>
                  <div style="font-size:10.5px;color:#94a3b8;margin-bottom:6px">${tr('ST', 'Damage')} ×${sc.damageMultiplier} · ${sc.mpCost} MP · CD ${sc.cooldown}s · R ${sc.radius}m</div>
                  ${
                    unlocked
                      ? `<button class="preset-btn forge-equip-scroll" data-scroll="${sc.id}" style="width:100%;border-color:${equipped ? '#fbbf24' : '#38bdf8'};color:${equipped ? '#fde047' : '#bae6fd'}">${equipped ? '✅ Đang Gắn Phím [X]' : '⚡ Gắn Lên Phím [X]'}</button>`
                      : `<button class="preset-btn forge-unlock-scroll" data-scroll="${sc.id}" style="width:100%;border-color:#34d399;color:#6ee7b7">🔓 Lĩnh Ngộ (💎 ${sc.unlockStoneCost} Linh Thạch)</button>`
                  }
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else {
        const refA = ingredients.find((x) => x.key === selectedAKey)?.ref ?? ingredients[0].ref;
        const refB = ingredients.find((x) => x.key === selectedBKey)?.ref ?? ingredients[0].ref;
        const preview = fuseSkills(refA, refB, skillForge);

        bodyHtml = `
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px">
            Chọn <strong>Skill Gốc (A)</strong> + <strong>Skill Phụ (B)</strong> để luyện ra <strong>Tuyệt Học Hợp Kích</strong> mang 2 tầng hiệu ứng &amp; tự kích Phản Ứng Nguyên Tố trên phím <strong>[X]</strong>!
          </div>
          <div class="fusion-picker-row">
            <div class="fusion-col">
              <label>1. Kỹ Năng Gốc (A)</label>
              <select id="forge-sel-a" class="forge-select">
                ${ingredients.map((it) => `<option value="${it.key}" ${it.key === selectedAKey ? 'selected' : ''}>${it.label}</option>`).join('')}
              </select>
            </div>
            <div class="fusion-plus">➕</div>
            <div class="fusion-col">
              <label>2. Kỹ Năng Phụ (B)</label>
              <select id="forge-sel-b" class="forge-select">
                ${ingredients.map((it) => `<option value="${it.key}" ${it.key === selectedBKey ? 'selected' : ''}>${it.label}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="fusion-preview-card" style="border-color:${preview.colorCss}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15px;color:${preview.colorCss}">${preview.icon} ${preview.name}</strong>
              <span class="forge-lv-pill">${preview.recipeTag}</span>
            </div>
            <div style="font-size:12px;color:#e2e8f0;margin:5px 0">${preview.description}</div>
            <div style="font-size:11.5px;color:#7dd3fc">
              Sát Thương: <strong>×${preview.damageMultiplier}</strong> · Hồi Chiêu: <strong>${preview.cooldown}s</strong> · Tiêu Hao: <strong>${preview.mpCost} MP</strong> · Phạm Vi: <strong>${preview.radius}m</strong>
            </div>
            <button id="forge-do-fuse" class="btn-primary" style="width:100%;margin-top:9px;padding:9px 14px">🔥 Luyện Hợp Kích &amp; Gắn Ngay Phím [X]</button>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:#94a3b8;margin:10px 0 6px">Kho Tuyệt Học Đã Ghép (${skillForge.fusedSkills.length}/3):</div>
          <div class="forge-list">
            ${
              skillForge.fusedSkills.length === 0
                ? '<div style="font-size:11.5px;color:#64748b">Chưa có chiêu ghép nào — hãy chọn A + B rồi bấm Luyện Hợp Kích ở trên!</div>'
                : skillForge.fusedSkills
                    .map((f) => {
                      const eq = skillForge.equippedExtra.kind === 'fused' && skillForge.equippedExtra.fusedId === f.id;
                      return `
                        <div class="forge-card ${eq ? 'equipped' : ''}">
                          <div class="forge-card-info">
                            <div style="font-weight:800;font-size:12.5px;color:${safeCssColor(f.colorCss, '#f472b6')}">${escapeHtml(f.icon)} ${escapeHtml(f.name)} <span class="forge-lv-pill">${escapeHtml(f.recipeTag)}</span></div>
                            <div style="font-size:11px;color:#cbd5e1">${tr('ST', 'Damage')} ×${f.damageMultiplier} · ${f.mpCost} MP · CD ${f.cooldown}s · R ${f.radius}m</div>
                          </div>
                          <div style="display:flex;gap:5px">
                            <button class="preset-btn forge-equip-fused" data-fid="${escapeHtml(f.id)}" style="border-color:${eq ? '#fbbf24' : '#38bdf8'}">${eq ? '✅ [X]' : 'Gắn [X]'}</button>
                            <button class="preset-btn forge-del-fused" data-fid="${escapeHtml(f.id)}" style="border-color:#f43f5e;color:#fda4af">🗑️</button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        `;
      }

      this.hud.modalEl.innerHTML = `
        <div class="modal-card" style="max-width:800px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
            <h2 style="margin:0">✨ Tàng Kinh Các &amp; Lò Ghép Chiêu [K]</h2>
            <div style="display:flex;gap:8px;font-size:12px;font-weight:800">
              <span class="realm-pill">⭐ ${skillForge.skillPoints} Điểm Tu Luyện</span>
              <span class="realm-pill" style="color:#7dd3fc;border-color:rgba(56,189,248,0.45)">💎 ${player.spiritStones} Linh Thạch</span>
            </div>
          </div>
          <div style="font-size:11.5px;color:#94a3b8;margin-bottom:10px">
            Phím <strong style="color:#fde047">[X]</strong> đang trang bị: <strong style="color:${safeCssColor(activeExtra.colorCss)}">${escapeHtml(activeExtra.icon)} ${escapeHtml(activeExtra.name)}</strong>
          </div>
          <div class="diff-pill-row" style="margin-bottom:10px">
            <button class="diff-pill forge-tab ${tab === 'upgrade' ? 'active' : ''}" data-tab="upgrade">⬆️ Nâng Cấp (Lv.1→5)</button>
            <button class="diff-pill forge-tab ${tab === 'scrolls' ? 'active' : ''}" data-tab="scrolls">📜 8 Bí Kíp Tiên Thuật</button>
            <button class="diff-pill forge-tab ${tab === 'fusion' ? 'active' : ''}" data-tab="fusion">🔥 Lò Ghép Chiêu</button>
          </div>
          ${bodyHtml}
          <div style="display:flex;gap:10px;margin-top:12px">
            <button id="m-forge-close" class="btn-primary" style="flex:1">Hoàn Tất &amp; Chiến Đấu (Esc)</button>
          </div>
        </div>
      `;

      this.hud.modalEl.querySelectorAll('.forge-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          tab = (btn.getAttribute('data-tab') as 'upgrade' | 'scrolls' | 'fusion') || 'upgrade';
          render();
        });
      });
      this.hud.modalEl.querySelectorAll('.forge-up-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sk = btn.getAttribute('data-slot-key') as SkillSlotKey;
          this.hud.cb.onUpgradeHeroSkill(player.classId, sk);
        });
      });
      this.hud.modalEl.querySelectorAll('.forge-unlock-scroll').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.hud.cb.onUnlockScroll(btn.getAttribute('data-scroll') as ImmortalScrollId);
        });
      });
      this.hud.modalEl.querySelectorAll('.forge-equip-scroll').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.hud.cb.onEquipScroll(btn.getAttribute('data-scroll') as ImmortalScrollId);
        });
      });
      const selA = this.hud.modalEl.querySelector('#forge-sel-a') as HTMLSelectElement | null;
      const selB = this.hud.modalEl.querySelector('#forge-sel-b') as HTMLSelectElement | null;
      if (selA) {
        selA.addEventListener('change', () => {
          selectedAKey = selA.value;
          render();
        });
      }
      if (selB) {
        selB.addEventListener('change', () => {
          selectedBKey = selB.value;
          render();
        });
      }
      const fuseBtn = this.hud.modalEl.querySelector('#forge-do-fuse');
      if (fuseBtn) {
        fuseBtn.addEventListener('click', () => {
          const rA = ingredients.find((x) => x.key === selectedAKey)?.ref ?? ingredients[0].ref;
          const rB = ingredients.find((x) => x.key === selectedBKey)?.ref ?? ingredients[0].ref;
          this.hud.cb.onFuseSkills(rA, rB);
        });
      }
      this.hud.modalEl.querySelectorAll('.forge-equip-fused').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.hud.cb.onEquipFusedSkill(btn.getAttribute('data-fid') || '');
        });
      });
      this.hud.modalEl.querySelectorAll('.forge-del-fused').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.hud.cb.onDeleteFusedSkill(btn.getAttribute('data-fid') || '');
        });
      });
      this.hud.modalEl.querySelector('#m-forge-close')!.addEventListener('click', () => this.hud.cb.onCloseModal());
    };

    render();
    this.hud.modalEl.classList.remove('hidden');
  }
}
