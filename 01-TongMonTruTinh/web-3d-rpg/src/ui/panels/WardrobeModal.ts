import { getLanguage, tr } from '../../core/i18n';
import {
  isOutfitUnlocked,
  OUTFIT_CATALOG,
  OutfitCategory,
  OutfitSubGroup,
  OutfitWardrobeState,
} from '../../core/outfitCatalog';
import { PlayerState } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { bindRosterToggle, rosterToggleHtml } from '../rosterToggle';
import type { HudManager } from '../hudManager';

/** Outfit wardrobe. */
export class WardrobeModal {
  wardrobeCategory: OutfitCategory = 'sexy_beach';
  wardrobeSubFilter: 'all' | OutfitSubGroup = 'all';
  wardrobeSearch = '';
  wardrobeScrollTop = 0;

  constructor(private readonly hud: HudManager) {}

  openWardrobeModal(
    player: PlayerState,
    wardrobe: OutfitWardrobeState,
    initialCategory?: OutfitCategory
  ): void {
    // Only override category if explicitly requested AND different; preserve subFilter, search & scroll across equips!
    if (initialCategory && initialCategory !== this.wardrobeCategory) {
      this.wardrobeCategory = initialCategory;
      this.wardrobeSubFilter = 'all';
      this.wardrobeScrollTop = 0;
    }

    // The pure style filter leaves only the xianxia half of the catalogue.
    const pure = this.hud.rosterMode === 'pure';
    if (pure && this.wardrobeCategory !== 'fantasy_elegant') {
      this.wardrobeCategory = 'fantasy_elegant';
      this.wardrobeSubFilter = 'all';
      this.wardrobeScrollTop = 0;
    }

    const countOf = (category: OutfitCategory, sub: 'all' | OutfitSubGroup = 'all'): number =>
      OUTFIT_CATALOG.filter((o) => o.category === category && (sub === 'all' || o.subGroup === sub)).length;
    const allSubGroups: Record<OutfitCategory, Array<{ id: 'all' | OutfitSubGroup; vi: string; en: string }>> = {
      sexy_beach: [
        { id: 'all', vi: 'Tất Cả', en: 'All' },
        { id: 'bikini', vi: '👙 Bikini Biển', en: '👙 Bikini' },
        { id: 'midriff_shorts', vi: '🔥 Hở Eo · Short', en: '🔥 Midriff & Shorts' },
        { id: 'slit_gothic', vi: '👑 Váy Xẻ · Gothic', en: '👑 High-Slit & Goth' },
        { id: 'qipao_summer', vi: '💃 Sườn Xám · Hè', en: '💃 Qipao & Mini' },
      ],
      fantasy_elegant: [
        { id: 'all', vi: 'Tất Cả', en: 'All' },
        { id: 'tuvinhi_style', vi: '💎 Kiểu Tử Vi Nhi', en: '💎 Vivian Style' },
        { id: 'donghua_empress', vi: '👑 Phượng Hoàng · Băng Đế', en: '👑 Donghua Empress' },
        { id: 'lamdaotien_style', vi: '🌸 Kiểu Lâm Đào Tiên', en: '🌸 Fairy Gown' },
        { id: 'hanfu_immortal', vi: '🏮 Hán Phục · Hồ Tiên', en: '🏮 Hanfu & Fox' },
      ],
    };

    // Groups whose models are all shelved have nothing to show.
    const subGroups = (category: OutfitCategory) => allSubGroups[category].filter((g) => countOf(category, g.id) > 0);

    const normalizeSearch = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .trim();

    let currentPlayer = player;
    let currentWardrobe = wardrobe;

    const getFiltered = () => {
      const q = normalizeSearch(this.wardrobeSearch);
      return OUTFIT_CATALOG.filter((o) => {
        if (o.category !== this.wardrobeCategory) return false;
        if (this.wardrobeSubFilter !== 'all' && o.subGroup !== this.wardrobeSubFilter) return false;
        if (q) {
          const hayVi = normalizeSearch(o.nameVi);
          const hayEn = normalizeSearch(o.nameEn);
          if (!hayVi.includes(q) && !hayEn.includes(q)) return false;
        }
        return true;
      });
    };

    const hero = HERO_CLASSES[player.classId];
    this.hud.modalEl.classList.add('wardrobe-side-mode');
    this.hud.modalEl.innerHTML = `
      <div class="modal-card wardrobe-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
          <h2 style="margin:0;font-size:18px">${tr(`👗 Tủ Đồ ${OUTFIT_CATALOG.length} Bộ [O]`, `👗 Wardrobe: ${OUTFIT_CATALOG.length} Outfits [O]`)}</h2>
          <span id="w-stones-pill" class="realm-pill" style="color:#7dd3fc;border-color:rgba(56,189,248,0.45)">💎 ${player.spiritStones}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#cbd5e1;margin-bottom:8px">
          <span>${tr('Đang thay đồ 3D trực tiếp cho', 'Live 3D Wardrobe for')}: <strong id="w-hero-name" style="color:#fde68a">${hero.heroName}</strong></span>
          <span id="w-result-count" style="color:#94a3b8;font-size:11px"></span>
        </div>
        <div id="w-roster" style="margin-bottom:6px">${rosterToggleHtml(this.hud.rosterMode, false)}</div>
        <div class="diff-pill-row ${pure ? 'hidden' : ''}" style="margin-bottom:7px">
          <button class="diff-pill w-cat ${this.wardrobeCategory === 'sexy_beach' ? 'active' : ''}" data-cat="sexy_beach">${countOf('sexy_beach')} ${tr('Đồ Hè · Dạo Phố', 'Summer · Casual')}</button>
          <button class="diff-pill w-cat ${this.wardrobeCategory === 'fantasy_elegant' ? 'active' : ''}" data-cat="fantasy_elegant">${countOf('fantasy_elegant')} ${tr('Tiên Hiệp · Đẹp', 'Fantasy · Chic')}</button>
        </div>
        <div id="w-chip-row" class="wardrobe-chip-row"></div>
        <div style="display:flex;gap:6px;margin-bottom:8px">
          <input id="w-search" class="map-input" style="padding:6px 10px;font-size:12px" placeholder="${tr('Tìm tên bộ đồ (VD: Sườn Xám, Hán Phục, Đào...)', 'Search outfits (Qipao, Hanfu, Fairy...)')}" />
          <button id="w-search-clear" class="preset-btn ${this.wardrobeSearch ? '' : 'hidden'}" title="${tr('Xóa từ khóa tìm kiếm', 'Clear search')}">✕</button>
          <button id="w-random" class="preset-btn" title="${tr('Mặc ngẫu nhiên 1 bộ trong danh sách lọc hiện tại', 'Equip random outfit')}">🎲</button>
        </div>
        <div id="w-outfit-grid" class="outfit-grid"></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
          <button id="w-unlock-all" class="btn-secondary ${wardrobe.allUnlocked ? 'hidden' : ''}" style="padding:8px 10px;font-size:12px;border-color:#f472b6;color:#fbcfe8">${tr('🎁 Mở Hết', '🎁 Unlock All')}</button>
          <button id="w-default" class="btn-secondary" style="padding:8px 10px;font-size:12px">${tr('↺ Đồ Gốc', '↺ Default')}</button>
          <button id="m-wardrobe-close" class="btn-primary" style="flex:1;padding:8px 12px;font-size:13px">${tr('Xong (Esc)', 'Done (Esc)')}</button>
        </div>
      </div>
    `;

    bindRosterToggle(this.hud.modalEl.querySelector('#w-roster') as HTMLElement, this.hud, () => this.openWardrobeModal(currentPlayer, currentWardrobe));

    const chipRow = this.hud.modalEl.querySelector('#w-chip-row') as HTMLElement;
    const gridEl = this.hud.modalEl.querySelector('#w-outfit-grid') as HTMLElement;
    const searchEl = this.hud.modalEl.querySelector('#w-search') as HTMLInputElement;
    searchEl.value = this.wardrobeSearch;
    const clearSearchBtn = this.hud.modalEl.querySelector('#w-search-clear') as HTMLButtonElement;
    const stonesPill = this.hud.modalEl.querySelector('#w-stones-pill') as HTMLElement;
    const heroNameEl = this.hud.modalEl.querySelector('#w-hero-name') as HTMLElement;
    const countEl = this.hud.modalEl.querySelector('#w-result-count') as HTMLElement;
    const unlockAllBtn = this.hud.modalEl.querySelector('#w-unlock-all') as HTMLButtonElement;

    const renderSubChips = () => {
      const isEn = getLanguage() === 'en';
      // Ensure subFilter belongs to current category (if not, fall back to 'all')
      const validIds = subGroups(this.wardrobeCategory).map((g) => g.id);
      if (!validIds.includes(this.wardrobeSubFilter)) {
        this.wardrobeSubFilter = 'all';
      }
      chipRow.innerHTML = subGroups(this.wardrobeCategory)
        .map(
          (g) =>
            `<button class="wardrobe-chip ${this.wardrobeSubFilter === g.id ? 'active' : ''}" data-sub="${g.id}">${isEn ? g.en : g.vi} (${countOf(this.wardrobeCategory, g.id)})</button>`
        )
        .join('');
      chipRow.querySelectorAll('.wardrobe-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.wardrobeSubFilter = (btn.getAttribute('data-sub') as 'all' | OutfitSubGroup) || 'all';
          this.wardrobeScrollTop = 0;
          renderSubChips();
          renderGridOnly(currentPlayer, currentWardrobe, true);
        });
      });
    };

    const renderGridOnly = (p: PlayerState, w: OutfitWardrobeState, resetScroll = false) => {
      currentPlayer = p;
      currentWardrobe = w;
      const isEn = getLanguage() === 'en';
      const equippedId = w.equippedByHero[p.classId];
      const filtered = getFiltered();
      const savedScroll = resetScroll ? 0 : gridEl.scrollTop || this.wardrobeScrollTop;

      stonesPill.textContent = `💎 ${p.spiritStones}`;
      heroNameEl.textContent = HERO_CLASSES[p.classId].heroName;
      countEl.textContent = `${filtered.length} ${tr('bộ', 'items')}`;
      unlockAllBtn.classList.toggle('hidden', w.allUnlocked);
      clearSearchBtn.classList.toggle('hidden', !this.wardrobeSearch);

      gridEl.innerHTML =
        filtered
          .map((o) => {
            const unlocked = isOutfitUnlocked(w, o.id);
            const active = equippedId === o.id;
            const accBadge = o.accessory !== 'none' ? '✨' : '';
            const pHex = `#${o.primaryHex.toString(16).padStart(6, '0')}`;
            const sHex = `#${o.secondaryHex.toString(16).padStart(6, '0')}`;
            return `
              <button class="outfit-card ${active ? 'active' : ''}" data-oid="${o.id}" title="${isEn ? o.nameEn : o.nameVi}">
                <div class="outfit-swatch" style="background:linear-gradient(135deg,${pHex},${sHex})">${accBadge}</div>
                <div class="outfit-meta">
                  <div class="outfit-name">${isEn ? o.nameEn : o.nameVi}</div>
                  <div class="outfit-status" style="color:${active ? '#fde047' : unlocked ? '#6ee7b7' : '#7dd3fc'}">
                    ${active ? tr('✅ Đang Mặc', '✅ Equipped') : unlocked ? tr('Mặc Ngay', 'Equip') : `💎 ${o.unlockStoneCost}`}
                  </div>
                </div>
              </button>
            `;
          })
          .join('') || `<div style="color:#94a3b8;font-size:12px">${tr('Không tìm thấy bộ đồ phù hợp', 'No matching outfits')}</div>`;

      gridEl.querySelectorAll('.outfit-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.wardrobeScrollTop = gridEl.scrollTop;
          this.hud.cb.onEquipOutfit(btn.getAttribute('data-oid') || null);
        });
      });

      gridEl.scrollTop = savedScroll;
      this.wardrobeScrollTop = savedScroll;
    };

    this.hud.wardrobeRenderGridFn = (p, w) => renderGridOnly(p, w, false);

    gridEl.addEventListener('scroll', () => {
      this.wardrobeScrollTop = gridEl.scrollTop;
    });

    this.hud.modalEl.querySelectorAll('.w-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCat = (btn.getAttribute('data-cat') as OutfitCategory) || 'sexy_beach';
        if (nextCat === this.wardrobeCategory) return;
        this.wardrobeCategory = nextCat;
        this.wardrobeSubFilter = 'all';
        this.wardrobeScrollTop = 0;
        this.hud.modalEl.querySelectorAll('.w-cat').forEach((cBtn) => {
          cBtn.classList.toggle('active', cBtn.getAttribute('data-cat') === this.wardrobeCategory);
        });
        renderSubChips();
        renderGridOnly(currentPlayer, currentWardrobe, true);
      });
    });

    searchEl.addEventListener('input', () => {
      this.wardrobeSearch = searchEl.value;
      this.wardrobeScrollTop = 0;
      renderGridOnly(currentPlayer, currentWardrobe, true);
    });

    clearSearchBtn.addEventListener('click', () => {
      this.wardrobeSearch = '';
      searchEl.value = '';
      this.wardrobeScrollTop = 0;
      renderGridOnly(currentPlayer, currentWardrobe, true);
      searchEl.focus();
    });

    this.hud.modalEl.querySelector('#w-random')!.addEventListener('click', () => {
      const filtered = getFiltered();
      if (filtered.length === 0) return;
      const pool = filtered.filter((o) => isOutfitUnlocked(currentWardrobe, o.id));
      const src = pool.length > 0 ? pool : filtered;
      const pick = src[Math.floor(Math.random() * src.length)];
      if (pick) {
        this.wardrobeScrollTop = gridEl.scrollTop;
        this.hud.cb.onEquipOutfit(pick.id);
      }
    });

    unlockAllBtn.addEventListener('click', () => {
      this.wardrobeScrollTop = gridEl.scrollTop;
      this.hud.cb.onUnlockAllOutfits();
    });
    this.hud.modalEl.querySelector('#w-default')!.addEventListener('click', () => {
      this.wardrobeScrollTop = gridEl.scrollTop;
      this.hud.cb.onEquipOutfit(null);
    });
    this.hud.modalEl.querySelector('#m-wardrobe-close')!.addEventListener('click', () => this.hud.cb.onCloseModal());

    renderSubChips();
    renderGridOnly(player, wardrobe, false);
    this.hud.modalEl.classList.remove('hidden');
  }

  /** Updates Wardrobe badges & Spirit Stones IN-PLACE without resetting category, sub-filter, search, or scroll! */
  refreshWardrobeModal(player: PlayerState, wardrobe: OutfitWardrobeState): void {
    if (this.hud.isModalOpen() && this.hud.wardrobeRenderGridFn && this.hud.modalEl.querySelector('#w-outfit-grid')) {
      this.hud.wardrobeRenderGridFn(player, wardrobe);
    }
  }
}
