import { ALL_HERO_IDS, ELEMENT_BADGES } from '../../core/genshinMechanics';
import { getDifficultyLabel, getLanguage, tr } from '../../core/i18n';
import { DifficultyId, HeroClassId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { filterRoster } from '../../data/heroes/styles';
import { DIFFICULTIES } from '../../data/difficulties';
import { HudManager } from '../hudManager';
import { bindRosterToggle, rosterToggleHtml } from '../rosterToggle';
import { skillIcon } from '../skillIcons';

/** Loading screen, hero select and zone transition overlay. */
export class TitleScreen {
  zoneTransHideTimer: number | null = null;

  constructor(private readonly hud: HudManager) {}

  renderTitleDifficulties(): void {
    const row = this.hud.root.querySelector('#title-diff-row')!;
    row.innerHTML = '';
    (['pham_nhan', 'tu_la', 'dia_nguc'] as DifficultyId[]).forEach((id) => {
      const cfg = DIFFICULTIES[id];
      const btn = document.createElement('button');
      btn.className = `diff-pill ${id === this.hud.selectedDifficulty ? 'active' : ''}`;
      btn.textContent = getDifficultyLabel(id, id === 'dia_nguc' ? 'Địa Ngục' : id === 'tu_la' ? 'Tu La' : 'Phàm Nhân');
      btn.title = cfg.description;
      btn.addEventListener('click', () => {
        this.hud.selectedDifficulty = id;
        this.renderTitleDifficulties();
      });
      row.appendChild(btn);
    });
    const notes: Record<DifficultyId, string> = {
      pham_nhan: tr('Nên chọn khi mới chơi. Đổi được bất cứ lúc nào trên bản đồ.', 'Best for new players. You can change it on the map at any time.'),
      tu_la: tr('Yêu ma trâu hơn 45%, đánh đau hơn 40%, thưởng +35%.', 'Foes have 45% more health and hit 40% harder. Rewards +35%.'),
      dia_nguc: tr('Yêu ma mạnh gấp đôi, thưởng +80%. Dành cho người đã quen tay.', 'Foes are twice as strong. Rewards +80%. For seasoned players.'),
    };
    this.hud.root.querySelector('#title-diff-note')!.textContent = notes[this.hud.selectedDifficulty];
  }

  renderClassCards(): void {
    const toggle = this.hud.root.querySelector('#roster-toggle') as HTMLElement;
    toggle.innerHTML = rosterToggleHtml(this.hud.rosterMode);
    bindRosterToggle(toggle, this.hud, () => this.renderClassCards());
    const list = this.hud.root.querySelector('#class-list')!;
    list.innerHTML = '';
    filterRoster(ALL_HERO_IDS, this.hud.rosterMode, [this.hud.selectedClass]).forEach((id) => {
      const cls = HERO_CLASSES[id];
      const genderBadge =
        cls.gender === 'female'
          ? `<span class="gender-pill female">♀ Nữ</span>`
          : `<span class="gender-pill male">♂ Nam</span>`;
      const newBadge = cls.modelKey.startsWith('Sf')
        ? `<span class="gender-pill" style="background:linear-gradient(135deg,#f59e0b,#ec4899);color:#fff;font-weight:700">✨ MỚI</span>`
        : '';
      const card = document.createElement('div');
      card.className = `class-card ${id === this.hud.selectedClass ? 'selected' : ''}`;
      card.dataset.heroId = id;
      card.innerHTML = `
        <div class="class-card-top">
          <span>${cls.heroName} ${genderBadge} ${newBadge}</span>
          <span class="class-badge">${cls.styleTag} · ${ELEMENT_BADGES[cls.element].label}</span>
        </div>
        <div class="class-desc">${cls.roleSummary}</div>
        <div class="class-skills-mini">
          ${cls.skills.map((s) => `<span class="skill-chip">${skillIcon(s.icon)} ${s.name}</span>`).join('')}
          <span class="skill-chip" style="border-color:${cls.ultimate.colorCss};color:${cls.ultimate.colorCss}">[4] ${skillIcon(cls.ultimate.icon)} ${cls.ultimate.shortName}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        if (this.hud.selectedClass === id) return;
        this.hud.selectedClass = id;
        list.querySelectorAll('.class-card').forEach((el) => {
          el.classList.toggle('selected', (el as HTMLElement).dataset.heroId === id);
        });
        this.hud.cb.onSelectPreviewClass(id);
      });
      list.appendChild(card);
    });
  }

  setLoadingProgress(loaded: number, total: number, key: string): void {
    const pct = Math.round((loaded / Math.max(1, total)) * 100);
    this.hud.loadingFill.style.width = `${pct}%`;
    this.hud.loadingSub.textContent = `Đang nạp tài nguyên 3D (${loaded}/${total}): ${key}`;
  }

  showZoneTransition(title: string, subtitle: string, kicker = 'ĐANG TRUYỀN TỐNG BẢN ĐỒ'): void {
    if (this.zoneTransHideTimer !== null) {
      window.clearTimeout(this.zoneTransHideTimer);
      this.zoneTransHideTimer = null;
    }
    const subEl = this.hud.zoneTransEl.querySelector('#zone-trans-sub');
    if (subEl) subEl.textContent = kicker;
    const titleEl = this.hud.zoneTransEl.querySelector('#zone-trans-title');
    if (titleEl) titleEl.textContent = title;
    const descEl = this.hud.zoneTransEl.querySelector('#zone-trans-desc');
    if (descEl) descEl.textContent = subtitle;
    const tipEl = this.hud.zoneTransEl.querySelector('#zone-trans-tip');
    if (tipEl) {
      const tips = HudManager.MAP_LOADING_TIPS;
      tipEl.textContent = tips[Math.floor(Math.random() * tips.length)];
    }
    this.setZoneTransitionProgress(5, 'Đang mở truyền tống trận...');
    this.hud.zoneTransEl.classList.remove('fading-out');
    this.hud.zoneTransEl.classList.remove('hidden');
  }

  setZoneTransitionProgress(percent: number, statusText?: string): void {
    const clamped = Math.max(4, Math.min(100, Math.round(percent)));
    const fill = this.hud.zoneTransEl.querySelector('#zone-trans-bar-fill') as HTMLElement | null;
    if (fill) fill.style.width = `${clamped}%`;
    const pctEl = this.hud.zoneTransEl.querySelector('#zone-trans-pct');
    if (pctEl) pctEl.textContent = `${clamped}%`;
    const st = this.hud.zoneTransEl.querySelector('#zone-trans-status');
    if (st && statusText) st.textContent = statusText;
  }

  hideZoneTransition(immediate = false): void {
    if (this.zoneTransHideTimer !== null) {
      window.clearTimeout(this.zoneTransHideTimer);
      this.zoneTransHideTimer = null;
    }
    if (immediate) {
      this.hud.zoneTransEl.classList.remove('fading-out');
      this.hud.zoneTransEl.classList.add('hidden');
      return;
    }
    this.hud.zoneTransEl.classList.add('fading-out');
    this.zoneTransHideTimer = window.setTimeout(() => {
      this.hud.zoneTransEl.classList.add('hidden');
      this.hud.zoneTransEl.classList.remove('fading-out');
      this.zoneTransHideTimer = null;
    }, 240);
  }

  showPreviewLoading(classId: HeroClassId): void {
    const cls = HERO_CLASSES[classId];
    const badge = ELEMENT_BADGES[cls.element];
    const iconEl = this.hud.previewLoadingEl.querySelector('#preview-load-icon') as HTMLElement | null;
    const nameEl = this.hud.previewLoadingEl.querySelector('#preview-load-name') as HTMLElement | null;
    const subEl = this.hud.previewLoadingEl.querySelector('#preview-load-sub') as HTMLElement | null;
    const statusEl = this.hud.previewLoadingEl.querySelector('#preview-load-status') as HTMLElement | null;
    if (iconEl) iconEl.textContent = badge.icon;
    if (nameEl) nameEl.textContent = cls.heroName;
    if (subEl) subEl.textContent = `${badge.label} · ${cls.styleTag}`;
    if (statusEl) statusEl.textContent = tr('✨ Đang triệu hồi ngoại hình 3D...', '✨ Summoning 3D Hero Model...');
    this.hud.previewLoadingEl.style.borderColor = cls.ultimate.colorCss;
    this.hud.previewLoadingEl.classList.remove('hidden');
  }

  hidePreviewLoading(): void {
    this.hud.previewLoadingEl.classList.add('hidden');
  }

  showTitleScreen(hasSave: boolean, inGameSwitch = false, activeClassId?: HeroClassId): void {
    this.hud.loadingEl.classList.add('hidden');
    this.hud.hudWrap.classList.add('hidden');
    this.hud.titleEl.classList.remove('hidden');
    this.hud.modalEl.classList.add('hidden');
    this.hidePreviewLoading();
    if (activeClassId) {
      this.hud.selectedClass = activeClassId;
      this.renderClassCards();
      this.hud.root.querySelector('.class-card.selected')?.scrollIntoView({ block: 'nearest' });
    }
    const applyBtn = this.hud.root.querySelector('#btn-apply-hero-inplace') as HTMLElement | null;
    const cancelBtn = this.hud.root.querySelector('#btn-cancel-hero-inplace') as HTMLElement | null;
    const startBtn = this.hud.root.querySelector('#btn-start') as HTMLElement | null;
    const contBtn = this.hud.root.querySelector('#btn-continue') as HTMLElement | null;
    if (applyBtn) applyBtn.classList.toggle('hidden', !inGameSwitch);
    if (cancelBtn) cancelBtn.classList.toggle('hidden', !inGameSwitch);
    if (startBtn) {
      startBtn.classList.toggle('btn-primary', !inGameSwitch);
      startBtn.classList.toggle('btn-secondary', inGameSwitch);
      startBtn.textContent = inGameSwitch
        ? '🆕 Chơi Mới Từ Đầu (Về Sơn Môn)'
        : getLanguage() === 'en'
          ? '🌍 Explore Azure Cloud Continent'
          : '🌍 Khám Phá 18 Đại Vùng Thanh Vân';
    }
    if (contBtn) {
      contBtn.classList.toggle('hidden', inGameSwitch || !hasSave);
    }
  }
}
