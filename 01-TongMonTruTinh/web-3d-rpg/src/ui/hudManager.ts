import { hasAnySavedProgress } from '../core/saveSystem';
import type { EffectSettings } from '../engine/vfx/effectSettings';
import { loadRosterMode, RosterMode } from '../data/heroes/styles';
import { type InputGroup } from '../core/quest/questTypes';
import { GameLanguage, getLanguage, tr } from '../core/i18n';
import { OutfitWardrobeState } from '../core/outfitCatalog';
import { FusionIngredientRef, ImmortalScrollId, SkillForgeState, SkillSlotKey } from '../core/skillForge';
import { DifficultyId, HeroClassId, PlayerState, SaveSlotId } from '../core/types';
import { CameraControlMode, CameraSensitivityPreset } from '../engine/cameraRig';
import { GraphicsQualityPreset, TimeOfDayMode } from '../engine/worldTypes';
import { TitleScreen } from './panels/TitleScreen';
import { CombatHud } from './panels/CombatHud';
import { Minimap } from './panels/Minimap';
import { WorldOverlays } from './panels/WorldOverlays';
import { MapCompassModal } from './panels/MapCompassModal';
import { ServiceModals } from './panels/ServiceModals';
import { SkillForgeModal } from './panels/SkillForgeModal';
import { WardrobeModal } from './panels/WardrobeModal';
import { MechanicWidgetView } from './panels/MechanicWidgetView';
import type { MechanicWidget } from '../systems/world/zoneMechanics/types';

export interface HudCallbacks {
  onSelectPreviewClass: (id: HeroClassId) => void;
  onStartNewGame: (id: HeroClassId, difficulty: DifficultyId) => void;
  onContinueGame: () => void;
  onTriggerRmbSlash?: () => void;
  onTriggerSkill: (slot: 1 | 2 | 3) => void;
  onTriggerUltimate: () => void;
  onTriggerExtraSkill: () => void;
  onStartChargeSkill: () => void;
  onReleaseChargeSkill: () => void;
  onSwapPartyMember: (id: HeroClassId) => void;
  onTransformBlade: () => void;
  onTriggerParry: () => void;
  onTriggerPill: () => void;
  onToggleMute: () => boolean;
  onToggleBgm: () => boolean;
  onOpenElderModal: () => void;
  onOpenMapCompass: () => void;
  onOpenSquadModal: () => void;
  onOpenQuestLog: () => void;
  onOpenGear: () => void;
  onOpenBook: () => void;
  onOpenSkillForgeModal: () => void;
  onOpenWardrobeModal: () => void;
  onEquipOutfit: (outfitId: string | null) => void;
  onUnlockAllOutfits: () => void;
  onToggleLanguage: () => void;
  onSetLanguage: (lang: GameLanguage) => void;
  onOpenSaveModal: () => void;
  onUpgradeHeroSkill: (heroId: HeroClassId, slot: SkillSlotKey) => void;
  onUnlockScroll: (scrollId: ImmortalScrollId) => void;
  onEquipScroll: (scrollId: ImmortalScrollId) => void;
  onFuseSkills: (sourceA: FusionIngredientRef, sourceB: FusionIngredientRef) => void;
  onEquipFusedSkill: (fusedId: string) => void;
  onDeleteFusedSkill: (fusedId: string) => void;
  onSetSquadSlot: (slotIndex: number, heroId: HeroClassId) => void;
  onSaveToSlot: (slot: SaveSlotId) => void;
  onLoadFromSlot: (slot: SaveSlotId) => void;
  onDeleteSaveSlot: (slot: SaveSlotId) => void;
  onExportSaveSlot: (slot: SaveSlotId) => void;
  onImportSaveSlot: (slot: SaveSlotId, jsonText: string) => void;
  onWarpToMap: (mapId: number, difficulty: DifficultyId) => void;
  onEnterOpenWorld: (difficulty: DifficultyId) => void;
  onFastTravelWaypoint: (wpId: string, difficulty: DifficultyId) => void;
  onCycleTimeOfDay: () => TimeOfDayMode;
  onCycleSensitivity: () => CameraSensitivityPreset;
  onToggleCameraControlMode: () => CameraControlMode;
  onToggleGraphicsQuality: () => GraphicsQualityPreset;
  onCycleEffectLevel: () => void;
  onToggleCalmEffects: () => void;
  onElderBreakthrough: () => void;
  onElderBuyPill: () => void;
  onElderSwitchClass: (id: HeroClassId) => void;
  onLoadCustomVrm: (heroId: HeroClassId, buffer: ArrayBuffer, fileName: string) => void;
  onRestoreDefaultVrm: (heroId: HeroClassId) => void;
  onCloseModal: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
  onConfirmInPlaceHeroSwitch?: (classId: HeroClassId) => void;
  onCancelInPlaceHeroSwitch?: () => void;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeCssColor(value: string, fallback = '#38bdf8'): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : fallback;
}

export class HudManager {
  readonly root: HTMLElement;
  loadingEl!: HTMLDivElement;
  loadingFill!: HTMLDivElement;
  loadingSub!: HTMLDivElement;
  titleEl!: HTMLDivElement;
  hudWrap!: HTMLDivElement;
  worldLayer!: HTMLDivElement;
  toastStack!: HTMLDivElement;
  interactEl!: HTMLDivElement;
  modalEl!: HTMLDivElement;
  customModalClass = '';
  bossWrap!: HTMLDivElement;
  crosshairEl!: HTMLDivElement;
  lockReticleEl!: HTMLDivElement;
  pointerHintEl!: HTMLDivElement;
  zoneTransEl!: HTMLDivElement;
  partyRailEl!: HTMLDivElement;
  chargeGaugeEl!: HTMLDivElement;
  qinggongRowEl!: HTMLDivElement;
  menuDrawerEl!: HTMLDivElement;
  previewLoadingEl!: HTMLDivElement;
  lastPartyKey = '';
  wardrobeRenderGridFn: ((player: PlayerState, wardrobe: OutfitWardrobeState) => void) | null = null;
  hudMinimalHidden = false;
  minimapCtx!: CanvasRenderingContext2D;
  selectedClass: HeroClassId = 'KiemTu';
  /** Style filter shared by hero select, squad and wardrobe. */
  rosterMode: RosterMode = loadRosterMode(hasAnySavedProgress());
  selectedDifficulty: DifficultyId = hasAnySavedProgress() ? 'tu_la' : 'pham_nhan';
  readonly title = new TitleScreen(this);
  readonly combatHud = new CombatHud(this);
  readonly radar = new Minimap(this);
  readonly overlays = new WorldOverlays(this);
  readonly mapCompass = new MapCompassModal(this);
  readonly modals = new ServiceModals(this);
  readonly forge = new SkillForgeModal(this);
  readonly wardrobePanel = new WardrobeModal(this);
  private readonly mechanicWidget = new MechanicWidgetView(this);

  setLoadingProgress(...args: Parameters<TitleScreen['setLoadingProgress']>): ReturnType<TitleScreen['setLoadingProgress']> {
    return this.title.setLoadingProgress(...args);
  }

  showZoneTransition(...args: Parameters<TitleScreen['showZoneTransition']>): ReturnType<TitleScreen['showZoneTransition']> {
    return this.title.showZoneTransition(...args);
  }

  setZoneTransitionProgress(...args: Parameters<TitleScreen['setZoneTransitionProgress']>): ReturnType<TitleScreen['setZoneTransitionProgress']> {
    return this.title.setZoneTransitionProgress(...args);
  }

  hideZoneTransition(...args: Parameters<TitleScreen['hideZoneTransition']>): ReturnType<TitleScreen['hideZoneTransition']> {
    return this.title.hideZoneTransition(...args);
  }

  showPreviewLoading(...args: Parameters<TitleScreen['showPreviewLoading']>): ReturnType<TitleScreen['showPreviewLoading']> {
    return this.title.showPreviewLoading(...args);
  }

  hidePreviewLoading(...args: Parameters<TitleScreen['hidePreviewLoading']>): ReturnType<TitleScreen['hidePreviewLoading']> {
    return this.title.hidePreviewLoading(...args);
  }

  showTitleScreen(...args: Parameters<TitleScreen['showTitleScreen']>): ReturnType<TitleScreen['showTitleScreen']> {
    return this.title.showTitleScreen(...args);
  }

  pulseSkillError(...args: Parameters<CombatHud['pulseSkillError']>): ReturnType<CombatHud['pulseSkillError']> {
    return this.combatHud.pulseSkillError(...args);
  }

  rebuildHotbar(...args: Parameters<CombatHud['rebuildHotbar']>): ReturnType<CombatHud['rebuildHotbar']> {
    return this.combatHud.rebuildHotbar(...args);
  }

  updateHud(...args: Parameters<CombatHud['updateHud']>): ReturnType<CombatHud['updateHud']> {
    return this.combatHud.updateHud(...args);
  }

  setCombatHudFocus(...args: Parameters<CombatHud['setCombatHudFocus']>): ReturnType<CombatHud['setCombatHudFocus']> {
    return this.combatHud.setCombatHudFocus(...args);
  }

  updateTribulationBanner(...args: Parameters<CombatHud['updateTribulationBanner']>): ReturnType<CombatHud['updateTribulationBanner']> {
    return this.combatHud.updateTribulationBanner(...args);
  }

  updateDaoFruitStrip(...args: Parameters<CombatHud['updateDaoFruitStrip']>): ReturnType<CombatHud['updateDaoFruitStrip']> {
    return this.combatHud.updateDaoFruitStrip(...args);
  }

  renderMinimap(...args: Parameters<Minimap['renderMinimap']>): ReturnType<Minimap['renderMinimap']> {
    return this.radar.renderMinimap(...args);
  }

  spawnFloatingNumber(...args: Parameters<WorldOverlays['spawnFloatingNumber']>): ReturnType<WorldOverlays['spawnFloatingNumber']> {
    return this.overlays.spawnFloatingNumber(...args);
  }

  updateWorldOverlays(...args: Parameters<WorldOverlays['updateWorldOverlays']>): ReturnType<WorldOverlays['updateWorldOverlays']> {
    return this.overlays.updateWorldOverlays(...args);
  }

  setMechanicWidget(w: MechanicWidget | null): void {
    this.mechanicWidget.set(w);
  }

  showToast(...args: Parameters<WorldOverlays['showToast']>): ReturnType<WorldOverlays['showToast']> {
    return this.overlays.showToast(...args);
  }

  openMapCompassModal(...args: Parameters<MapCompassModal['openMapCompassModal']>): ReturnType<MapCompassModal['openMapCompassModal']> {
    return this.mapCompass.openMapCompassModal(...args);
  }

  openDaoFruitModal(...args: Parameters<ServiceModals['openDaoFruitModal']>): ReturnType<ServiceModals['openDaoFruitModal']> {
    return this.modals.openDaoFruitModal(...args);
  }

  openElderModal(...args: Parameters<ServiceModals['openElderModal']>): ReturnType<ServiceModals['openElderModal']> {
    return this.modals.openElderModal(...args);
  }

  openEndModal(...args: Parameters<ServiceModals['openEndModal']>): ReturnType<ServiceModals['openEndModal']> {
    return this.modals.openEndModal(...args);
  }

  openSquadModal(...args: Parameters<ServiceModals['openSquadModal']>): ReturnType<ServiceModals['openSquadModal']> {
    return this.modals.openSquadModal(...args);
  }

  openSaveManagerModal(...args: Parameters<ServiceModals['openSaveManagerModal']>): ReturnType<ServiceModals['openSaveManagerModal']> {
    return this.modals.openSaveManagerModal(...args);
  }

  openSkillForgeModal(...args: Parameters<SkillForgeModal['openSkillForgeModal']>): ReturnType<SkillForgeModal['openSkillForgeModal']> {
    return this.forge.openSkillForgeModal(...args);
  }

  openWardrobeModal(...args: Parameters<WardrobeModal['openWardrobeModal']>): ReturnType<WardrobeModal['openWardrobeModal']> {
    return this.wardrobePanel.openWardrobeModal(...args);
  }

  refreshWardrobeModal(...args: Parameters<WardrobeModal['refreshWardrobeModal']>): ReturnType<WardrobeModal['refreshWardrobeModal']> {
    return this.wardrobePanel.refreshWardrobeModal(...args);
  }

  constructor(root: HTMLElement, readonly cb: HudCallbacks) {
    this.root = root;
    this.buildDom();
  }

  buildDom(): void {
    this.root.innerHTML = `
      <div id="loading-screen" class="loading-screen interactive">
        <div class="loading-title">Đại Lục Thanh Vân</div>
        <div class="loading-bar-wrap"><div id="loading-fill" class="loading-bar-fill"></div></div>
        <div id="loading-sub" class="loading-sub">Đang nạp tài nguyên...</div>
      </div>

      <div id="title-screen" class="title-screen interactive hidden">
        <div class="title-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px">
          <div>
            <h1 id="title-h1">Đại Lục Thanh Vân</h1>
            <p id="title-sub">18 đại vùng · 9.999 bí cảnh · 53 nhân vật</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <button id="btn-toggle-title-guide" class="lang-pill" title="Ẩn/Hiện bảng phím tắt">❓ Phím Tắt</button>
            <div id="title-lang-switch" class="lang-pill-group">
              <button id="btn-lang-vi" class="lang-pill active">🇻🇳 Tiếng Việt</button>
              <button id="btn-lang-en" class="lang-pill">🇬🇧 English</button>
            </div>
          </div>
        </div>
        <div class="title-body">
          <div class="class-column-wrap">
            <div id="roster-toggle"></div>
            <div id="class-list" class="class-column"></div>
          </div>
          <div id="controls-guide" class="controls-guide collapsed">
            <h3>Điều Khiển Chiến Đấu &amp; Tu Tiên</h3>
            <div><span class="kbd">WASD</span> Di chuyển · <span class="kbd">Space</span> Nhảy / Bay Khinh Công · <span class="kbd">G</span> Ngự Phong 360°</div>
            <div><span class="kbd">LMB</span> Combo 5 (Phá Thế) · <span class="kbd">RMB</span> Chém Dọc · <span class="kbd">F</span> Đỡ Đòn · <span class="kbd">Shift</span> Né Đòn Đỏ</div>
            <div><span class="kbd">E</span> <strong>Trảm Sát [Phá Thế]</strong> / Tương Tác · <span class="kbd">F1-F4</span> / <span class="kbd">Z</span> <strong>Tiếp Ứng Đổi Người!</strong></div>
            <div><span class="kbd">1</span>–<span class="kbd">4</span> Chiêu Thức · <span class="kbd">B</span> <strong>Độ Kiếp Đột Phá</strong> · <span class="kbd">N</span> Bản Đồ · <span class="kbd">O</span> Outfit · <span class="kbd">K</span> Ghép Chiêu</div>
          </div>
        </div>
        <div class="title-diff">
          <span id="title-diff-heading">Độ khó</span>
          <div id="title-diff-row" class="diff-pill-row"></div>
          <span id="title-diff-note"></span>
        </div>
        <div class="title-footer">
          <button id="btn-apply-hero-inplace" class="btn-primary hidden">✨ Đổi Sang Nhân Vật Này (Tại Chỗ)</button>
          <button id="btn-cancel-hero-inplace" class="btn-secondary hidden">↩️ Quay Lại (Giữ Nguyên)</button>
          <button id="btn-start" class="btn-primary">🌍 Khám Phá 18 Đại Vùng Thanh Vân</button>
          <button id="btn-continue" class="btn-secondary hidden">Tiếp Tục Hành Trình Đã Lưu</button>
          <button id="btn-title-saves" class="btn-secondary">💾 Quản Lý 3 Ô Lưu</button>
        </div>
        <div id="preview-loading-card" class="preview-loading-card hidden">
          <div class="preview-rune-wrap">
            <div class="preview-rune-ring"></div>
            <div class="preview-rune-ring-inner"></div>
            <div id="preview-load-icon" class="preview-load-icon">⚔️</div>
          </div>
          <div id="preview-load-name" class="preview-load-name">Phượng Kim Hoàng</div>
          <div id="preview-load-sub" class="preview-load-sub">Hỏa · Tiên Hiệp</div>
          <div class="preview-load-bar-track"><div class="preview-load-bar-fill"></div></div>
          <div id="preview-load-status" class="preview-load-status">✨ Đang triệu hồi ngoại hình 3D...</div>
        </div>
      </div>

      <div id="world-overlay-layer" class="world-overlay-layer"></div>

      <div id="hud-wrap" class="hidden">
        <div id="map-banner" class="map-banner interactive" title="Mở Bản Đồ Thế Giới & 9,999 Bí Cảnh (Phím N)">
          <span id="map-banner-text">Tầng #1 / 9,999 · Thanh Vân Cổ Điện</span>
          <span id="map-diff-badge" style="color:#f97316">[Tu La]</span>
        </div>

        <div class="hud-top-left interactive">
          <div class="hero-row">
            <span id="hud-hero-name" class="hero-name">Bạch Tuyết Nhi</span>
            <span id="hud-realm" class="realm-pill">Luyện Khí · C1</span>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span>HP</span><span id="hud-hp-txt">180 / 180</span></div>
            <div class="bar-track bar-track-hp"><div id="hud-hp-fill" class="bar-hp" style="width:100%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span>MP</span><span id="hud-mp-txt">95 / 95</span></div>
            <div class="bar-track"><div id="hud-mp-fill" class="bar-mp" style="width:100%"></div></div>
          </div>
          <div class="bar-row bar-row-slim">
            <div class="bar-label"><span>XP</span><span id="hud-xp-txt">0 / 100</span></div>
            <div class="bar-track bar-track-xs"><div id="hud-xp-fill" class="bar-xp" style="width:0%"></div></div>
          </div>
          <div class="bar-row bar-row-slim">
            <div class="bar-label"><span id="hud-blade-form">⚔️ Tĩnh Đao</span><span id="hud-spirit-txt">40 / 100</span></div>
            <div class="bar-track bar-track-xs"><div id="hud-spirit-fill" class="bar-spirit" style="width:40%"></div></div>
          </div>
          <div id="qinggong-row" class="bar-row bar-row-slim qg-row qg-idle">
            <div class="bar-label"><span id="hud-qinggong-lbl">☁️ Khinh Công</span><span id="hud-qinggong-txt">100 / 100</span></div>
            <div class="bar-track bar-track-xs"><div id="hud-qinggong-fill" class="bar-qinggong" style="width:100%"></div></div>
          </div>
          <div class="resource-strip">
            <span id="hud-stones" title="Linh Thạch">💎 30</span>
            <span id="hud-pills" title="Trúc Cơ Đan">🧪 3</span>
            <span id="hud-key" title="Trạng thái">⚔️ 0</span>
            <span id="hud-archetype-tag" class="archetype-pill" title="Phong cách chiến đấu">⚔️ Ngự Kiếm</span>
          </div>
          <div id="hud-dao-strip" class="dao-strip hidden"></div>
        </div>

        <div id="tribulation-banner" class="tribulation-banner hidden">
          <div id="trib-title" class="trib-title">⚡ THIÊN KIẾP GIÁNG LÂM · ĐỘ KIẾP TRÚC CƠ</div>
          <div id="trib-sub" class="trib-sub">Né/Đỡ Thiên Lôi (0/3) &amp; Trảm Tâm Ma Phân Thân!</div>
        </div>

        <div id="quest-box" class="quest-box"></div>

        <div id="boss-bar-wrap" class="boss-bar-wrap hidden">
          <div class="boss-name">
            <span id="boss-title">BOSS · HUYẾT SÁT YÊU TÔN</span>
            <span id="boss-hp-txt">1080 / 1080</span>
          </div>
          <div class="boss-hp-track"><div id="boss-hp-fill" class="boss-hp-fill" style="width:100%"></div></div>
          <div class="boss-posture-track"><div id="boss-posture-fill" class="boss-posture-fill" style="width:0%"></div></div>
        </div>

        <div class="hud-top-right interactive">
          <div class="minimap-wrap">
            <div class="minimap-circle">
              <canvas id="minimap-canvas" width="144" height="144"></canvas>
            </div>
            <div class="minimap-title" id="minimap-title">Sơn Môn Thanh Vân</div>
          </div>
          <div class="hud-minimal-controls">
            <div class="hud-quick-icons">
              <button id="btn-book" class="icon-btn icon-btn-gold" data-key="Tab" title="Sổ Tu Luyện: nên làm gì, nhân vật, luyện đan, thành tựu, cách chơi (Phím Tab)">📘<span id="book-badge" class="icon-badge hidden"></span></button>
              <button id="btn-map-compass" class="icon-btn" data-key="M" title="Bản Đồ Lớn 18 Vùng & 9,999 Bí Cảnh (Phím M / N)">🗺️</button>
              <button id="btn-gear" class="icon-btn" data-key="I" title="Trang Bị (Phím I)">💠</button>
              <button id="btn-quest-log" class="icon-btn" data-key="J" title="Sổ Nhiệm Vụ (Phím J)">📖</button>
              <button id="btn-squad" class="icon-btn" data-key="U" title="Đội Hình 53 Nhân Vật & Nạp .VRM (Phím U)">👥</button>
              <button id="btn-wardrobe" class="icon-btn icon-btn-pink" data-key="O" title="Tủ Đồ 200 Outfit Sexy & Tiên Hiệp (Phím O)">👗</button>
              <button id="btn-skill-forge" class="icon-btn icon-btn-accent" data-key="K" title="Nâng Cấp Skill · 8 Bí Kíp · Lò Ghép Chiêu (Phím K)">✨</button>
              <button id="btn-title-select" class="icon-btn icon-btn-gold" title="Màn Hình Chính · Chọn Nhân Vật">🏠</button>
              <button id="btn-menu-drawer" class="icon-btn" title="Mở Menu Cài Đặt & Lưu Game">☰</button>
            </div>
            <div id="hud-menu-drawer" class="hud-menu-drawer hidden">
              <button id="btn-return-title-drawer" class="drawer-btn" title="Quay về Màn Hình Chính chọn 53 Nhân Vật">🏠 Chọn Nhân Vật (Màn Chính)</button>
              <button id="btn-save-mgr" class="drawer-btn" title="Lưu / Tải 3 Ô Tiến Trình & Xuất JSON (Phím P)">💾 Lưu Game (P)</button>
              <button id="btn-elder-shortcut" class="drawer-btn" title="Đột Phá Cảnh Giới & Cửa Hàng (Phím B)">⚡ Đột Phá (B)</button>
              <button id="btn-lang-toggle" class="drawer-btn" title="Switch Language: Tiếng Việt / English">🌐 Ngôn Ngữ: VI</button>
              <button id="btn-cam-mode" class="drawer-btn" title="Chuyển chế độ Chuột: Tự Khóa 360° hoặc Chuột Tự Do cho 2 Màn Hình">🖱️ Tự Khóa 360°</button>
              <button id="btn-cam-sens" class="drawer-btn" title="Đổi độ nhạy xoay chuột Camera">🎯 Chuột: Vừa</button>
              <button id="btn-time-cycle" class="drawer-btn" title="Đổi bầu trời Ngày / Hoàng Hôn / Đêm (Phím T)">☀️ Bầu Trời (T)</button>
              <button id="btn-gfx-quality" class="drawer-btn" title="Đổi mức đồ họa & khử răng cưa">✨ Cân Bằng</button>
              <button id="btn-fx-level" class="drawer-btn" title="Lượng hiệu ứng chiêu: Đầy Đủ / Vừa / Ít">🎆 Hiệu Ứng: Đầy Đủ</button>
              <button id="btn-fx-calm" class="drawer-btn" title="Giảm rung màn hình và chớp sáng">🌙 Giảm Rung & Chớp: Tắt</button>
              <button id="btn-bgm" class="drawer-btn" title="Bật/Tắt nhạc nền">🎵 Nhạc: Bật</button>
              <button id="btn-mute" class="drawer-btn" title="Tắt/Bật toàn bộ âm thanh">🔊 Âm Thanh</button>
              <button id="btn-toggle-hud" class="drawer-btn" title="Ẩn/Hiện toàn bộ giao diện (Phím H)">👁️ Ẩn HUD (H)</button>
              <div id="perf-badge" class="perf-badge">60 FPS · -- DC</div>
            </div>
          </div>
        </div>

        <div id="crosshair-dot" class="crosshair-dot hidden"></div>
        <div id="lock-reticle" class="lock-reticle hidden"></div>
        <div id="flight-badge" class="flight-badge hidden">☁️ NGỰ PHONG KHINH CÔNG</div>
        <div id="pointer-hint" class="pointer-hint">🖱️ Nhấp vào màn hình để điều khiển · <strong>[Tab]</strong> Không biết làm gì? Mở Sổ Tu Luyện</div>
        <div id="interact-prompt" class="interact-prompt hidden">[E] Tương tác</div>

        <div id="party-rail" class="party-rail interactive"></div>
        <div id="charge-gauge-wrap" class="charge-gauge-wrap hidden">
          <div id="charge-gauge-label" class="charge-gauge-label">⚡ TỤ LÔI HOÀNG TRẢM · Tầng I</div>
          <div class="charge-gauge-track"><div id="charge-gauge-fill" class="charge-gauge-fill"></div></div>
          <div class="charge-ticks"><span>I · Lôi Khí</span><span>II · Cuồng Lôi</span><span>III · HOÀN MỸ!</span></div>
        </div>

        <div id="hotbar" class="hotbar interactive"></div>
      </div>

      <div id="zone-transition" class="zone-transition hidden" role="status" aria-live="polite">
        <div class="zone-trans-card">
          <div class="zone-trans-emblem" aria-hidden="true">
            <div class="zone-trans-ring zone-trans-ring-outer"></div>
            <div class="zone-trans-ring zone-trans-ring-inner"></div>
            <div class="zone-trans-sigil">✦</div>
          </div>
          <div id="zone-trans-sub" class="zone-trans-sub">ĐANG TRUYỀN TỐNG QUA SƠN MÔN...</div>
          <div id="zone-trans-title" class="zone-trans-title">Thúy Trúc Tiên Lâm</div>
          <div id="zone-trans-desc" class="zone-trans-desc"></div>
          <div class="zone-trans-progress-wrap">
            <div class="zone-trans-bar-track"><div id="zone-trans-bar-fill" class="zone-trans-bar-fill"></div></div>
            <div class="zone-trans-meta">
              <span id="zone-trans-status" class="zone-trans-status">Đang tải bản đồ...</span>
              <span id="zone-trans-pct" class="zone-trans-pct">5%</span>
            </div>
          </div>
          <div id="zone-trans-tip" class="zone-trans-tip"></div>
        </div>
      </div>

      <div id="toast-stack" class="toast-stack"></div>
      <div id="modal-backdrop" class="modal-backdrop interactive hidden"></div>
    `;

    this.loadingEl = this.root.querySelector('#loading-screen')!;
    this.loadingFill = this.root.querySelector('#loading-fill')!;
    this.loadingSub = this.root.querySelector('#loading-sub')!;
    this.titleEl = this.root.querySelector('#title-screen')!;
    this.hudWrap = this.root.querySelector('#hud-wrap')!;
    this.worldLayer = this.root.querySelector('#world-overlay-layer')!;
    this.toastStack = this.root.querySelector('#toast-stack')!;
    this.interactEl = this.root.querySelector('#interact-prompt')!;
    this.modalEl = this.root.querySelector('#modal-backdrop')!;
    this.bossWrap = this.root.querySelector('#boss-bar-wrap')!;
    this.crosshairEl = this.root.querySelector('#crosshair-dot')!;
    this.lockReticleEl = this.root.querySelector('#lock-reticle')!;
    this.pointerHintEl = this.root.querySelector('#pointer-hint')!;
    this.zoneTransEl = this.root.querySelector('#zone-transition')!;
    this.partyRailEl = this.root.querySelector('#party-rail')!;
    this.chargeGaugeEl = this.root.querySelector('#charge-gauge-wrap')!;
    this.qinggongRowEl = this.root.querySelector('#qinggong-row')!;
    this.menuDrawerEl = this.root.querySelector('#hud-menu-drawer')!;
    this.previewLoadingEl = this.root.querySelector('#preview-loading-card')!;
    const miniCanvas = this.root.querySelector('#minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = miniCanvas.getContext('2d')!;

    this.title.renderClassCards();
    this.title.renderTitleDifficulties();

    this.root.querySelector('#btn-toggle-title-guide')?.addEventListener('click', () => {
      this.root.querySelector('#controls-guide')?.classList.toggle('collapsed');
    });
    this.root.querySelector('#btn-apply-hero-inplace')!.addEventListener('click', () => {
      this.cb.onConfirmInPlaceHeroSwitch?.(this.selectedClass);
    });
    this.root.querySelector('#btn-cancel-hero-inplace')!.addEventListener('click', () => {
      this.cb.onCancelInPlaceHeroSwitch?.();
    });
    this.root.querySelector('#btn-start')!.addEventListener('click', () => {
      this.cb.onStartNewGame(this.selectedClass, this.selectedDifficulty);
    });
    this.root.querySelector('#btn-continue')!.addEventListener('click', () => {
      this.cb.onContinueGame();
    });
    this.root.querySelector('#btn-title-saves')!.addEventListener('click', () => {
      this.cb.onOpenSaveModal();
    });
    this.root.querySelector('#btn-book')!.addEventListener('click', () => this.cb.onOpenBook());
    this.root.querySelector('#btn-gear')!.addEventListener('click', () => this.cb.onOpenGear());
    this.root.querySelector('#btn-quest-log')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenQuestLog();
    });
    this.root.querySelector('#btn-squad')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenSquadModal();
    });
    this.root.querySelector('#btn-skill-forge')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenSkillForgeModal();
    });
    this.root.querySelector('#btn-wardrobe')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenWardrobeModal();
    });
    this.root.querySelector('#btn-lang-vi')!.addEventListener('click', () => {
      this.cb.onSetLanguage('vi');
    });
    this.root.querySelector('#btn-lang-en')!.addEventListener('click', () => {
      this.cb.onSetLanguage('en');
    });
    this.root.querySelector('#btn-lang-toggle')!.addEventListener('click', () => {
      this.cb.onToggleLanguage();
    });
    this.root.querySelector('#btn-cam-mode')!.addEventListener('click', () => {
      this.cb.onToggleCameraControlMode();
    });
    this.root.querySelector('#btn-menu-drawer')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.menuDrawerEl.classList.toggle('hidden');
    });
    this.root.querySelector('#btn-save-mgr')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenSaveModal();
    });
    this.root.querySelector('#btn-mute')!.addEventListener('click', (e) => {
      const muted = this.cb.onToggleMute();
      (e.currentTarget as HTMLButtonElement).textContent = muted ? '🔇 Đang Tắt' : '🔊 Âm Thanh';
    });
    this.root.querySelector('#btn-bgm')!.addEventListener('click', (e) => {
      const bgmOff = this.cb.onToggleBgm();
      (e.currentTarget as HTMLButtonElement).textContent = bgmOff ? '🎵 Nhạc: Tắt' : '🎵 Nhạc: Bật';
    });
    this.root.querySelector('#btn-elder-shortcut')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenElderModal();
    });
    this.root.querySelector('#btn-map-compass')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenMapCompass();
    });
    this.root.querySelector('#btn-title-select')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onReturnTitle();
    });
    this.root.querySelector('#btn-return-title-drawer')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onReturnTitle();
    });
    this.root.querySelector('.minimap-wrap')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      this.cb.onOpenMapCompass();
    });
    this.root.querySelector('#btn-time-cycle')!.addEventListener('click', () => {
      this.cb.onCycleTimeOfDay();
    });
    this.root.querySelector('#btn-cam-sens')!.addEventListener('click', () => {
      this.cb.onCycleSensitivity();
    });
    this.root.querySelector('#btn-gfx-quality')!.addEventListener('click', () => {
      this.cb.onToggleGraphicsQuality();
    });
    this.root.querySelector('#btn-fx-level')!.addEventListener('click', () => this.cb.onCycleEffectLevel());
    this.root.querySelector('#btn-fx-calm')!.addEventListener('click', () => this.cb.onToggleCalmEffects());
    this.root.querySelector('#btn-toggle-hud')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      const hidden = this.toggleHudVisibility();
      this.overlays.showToast(hidden ? '👁️ Đã ẩn HUD — Nhấn [H] để hiện lại' : '👁️ Đã hiện lại HUD');
    });
    this.root.querySelector('#map-banner')!.addEventListener('click', () => {
      this.cb.onOpenMapCompass();
    });
  }

  setPointerLocked(locked: boolean, mode: CameraControlMode = 'auto_lock'): void {
    this.crosshairEl.classList.toggle('hidden', !locked);
    if (mode === 'rmb_orbit') {
      this.pointerHintEl.classList.add('hidden');
    } else {
      this.pointerHintEl.classList.toggle('hidden', locked);
    }
  }

  setCameraControlModeLabel(mode: CameraControlMode): void {
    const btn = this.root.querySelector('#btn-cam-mode');
    if (!btn) return;
    btn.textContent =
      mode === 'rmb_orbit'
        ? tr('🖱️ Tự Do (2 Màn)', '🖱️ Free Mouse (2-Mon)')
        : tr('🖱️ Tự Khóa 360°', '🖱️ Auto-Lock 360°');
  }

  refreshLanguage(
    activeClassId?: HeroClassId,
    skillForge?: SkillForgeState,
    sens: CameraSensitivityPreset = 'medium',
    camMode: CameraControlMode = 'auto_lock',
    gfx: GraphicsQualityPreset = 'balanced'
  ): void {
    const lang = getLanguage();
    const isEn = lang === 'en';
    this.root.querySelector('#btn-lang-vi')?.classList.toggle('active', !isEn);
    this.root.querySelector('#btn-lang-en')?.classList.toggle('active', isEn);

    const h1 = this.root.querySelector('#title-h1');
    if (h1) {
      h1.textContent = isEn
        ? 'Azure Cloud Continent'
        : 'Đại Lục Thanh Vân';
    }
    const sub = this.root.querySelector('#title-sub');
    if (sub) {
      sub.textContent = isEn
        ? '18 realms · 9,999 secret dungeons · 53 heroes'
        : '18 đại vùng · 9.999 bí cảnh · 53 nhân vật';
    }
    const diffHead = this.root.querySelector('#title-diff-heading');
    if (diffHead) diffHead.textContent = isEn ? 'Difficulty' : 'Độ khó';
    const startBtn = this.root.querySelector('#btn-start');
    if (startBtn) startBtn.textContent = isEn ? '🌍 Explore Azure Cloud Continent' : '🌍 Khám Phá 18 Đại Vùng Thanh Vân';
    const contBtn = this.root.querySelector('#btn-continue');
    if (contBtn) contBtn.textContent = isEn ? 'Continue Saved Journey' : 'Tiếp Tục Hành Trình Đã Lưu';
    const savesBtn = this.root.querySelector('#btn-title-saves');
    if (savesBtn) savesBtn.textContent = isEn ? '💾 Save Slots (3)' : '💾 Quản Lý 3 Ô Lưu';

    const langBtn = this.root.querySelector('#btn-lang-toggle');
    if (langBtn) langBtn.textContent = isEn ? '🌐 Language: EN' : '🌐 Ngôn Ngữ: VI';
    const saveMgrBtn = this.root.querySelector('#btn-save-mgr');
    if (saveMgrBtn) saveMgrBtn.textContent = isEn ? '💾 Save / Load (P)' : '💾 Lưu Game (P)';
    const elderBtn = this.root.querySelector('#btn-elder-shortcut');
    if (elderBtn) elderBtn.textContent = isEn ? '⚡ Breakthrough (B)' : '⚡ Đột Phá (B)';
    const hudBtn = this.root.querySelector('#btn-toggle-hud');
    if (hudBtn) hudBtn.textContent = isEn ? '👁️ Toggle HUD (H)' : '👁️ Ẩn HUD (H)';

    this.pointerHintEl.innerHTML = isEn
      ? '🖱️ Click the screen to take control · <strong>[Tab]</strong> Not sure what to do? Open the Cultivation Book'
      : '🖱️ Nhấp vào màn hình để điều khiển · <strong>[Tab]</strong> Không biết làm gì? Mở Sổ Tu Luyện';

    this.setSensitivityLabel(sens);
    this.setCameraControlModeLabel(camMode);
    this.setGraphicsQualityLabel(gfx);
    this.setEffectLabels(this.effectSettings);
    this.title.renderTitleDifficulties();
    this.title.renderClassCards();
    this.lastPartyKey = '';
    if (activeClassId) {
      this.combatHud.rebuildHotbar(activeClassId, skillForge);
    }
  }

  setSensitivityLabel(preset: CameraSensitivityPreset): void {
    const btn = this.root.querySelector('#btn-cam-sens');
    if (!btn) return;
    const map: Record<CameraSensitivityPreset, string> = {
      low: '🎯 Chuột: Thấp',
      medium: '🎯 Chuột: Vừa',
      high: '🎯 Chuột: Cao',
    };
    btn.textContent = map[preset];
  }

  toggleHudVisibility(): boolean {
    this.hudMinimalHidden = !this.hudMinimalHidden;
    this.hudWrap.classList.toggle('hud-minimal-hidden', this.hudMinimalHidden);
    return this.hudMinimalHidden;
  }

  setGraphicsQualityLabel(quality: GraphicsQualityPreset): void {
    const btn = this.root.querySelector('#btn-gfx-quality');
    if (!btn) return;
    btn.textContent =
      quality === 'ultra' ? '💎 Siêu Nét' : quality === 'balanced' ? '✨ Cân Bằng' : '⚡ Mượt';
  }

  private effectSettings: EffectSettings = { level: 'full', calm: false };

  setEffectLabels(settings: EffectSettings): void {
    this.effectSettings = settings;
    const level = this.root.querySelector('#btn-fx-level');
    const calm = this.root.querySelector('#btn-fx-calm');
    const names = { full: tr('Đầy Đủ', 'Full'), medium: tr('Vừa', 'Medium'), low: tr('Ít', 'Low') };
    if (level) level.textContent = `🎆 ${tr('Hiệu Ứng', 'Effects')}: ${names[settings.level]}`;
    if (calm) calm.textContent = `🌙 ${tr('Giảm Rung & Chớp', 'Less Shake & Flash')}: ${settings.calm ? tr('Bật', 'On') : tr('Tắt', 'Off')}`;
  }

  updatePerfBadge(fps: number, drawCalls: number): void {
    const el = this.root.querySelector('#perf-badge') as HTMLElement | null;
    if (!el) return;
    el.textContent = `${fps} FPS · ${drawCalls} DC`;
    el.style.color = fps >= 50 ? '#4ade80' : fps >= 35 ? '#fbbf24' : '#fb7185';
  }
  static readonly MAP_LOADING_TIPS: readonly string[] = [
    'Mẹo Tu Luyện: Nhấn [F] đúng thời điểm đòn đánh của Yêu Ma để Đỡ Xanh (Parry) và phá vỡ Kình Lực!',
    'Mẹo Khinh Công: Nhấn [Space] liên tiếp trên không để Ngự Kiếm Phi Hành vượt núi và lên Tiên Đảo lơ lửng.',
    'Mẹo Chiến Đấu: Nhấn [F1–F4] để đổi nhanh 4 Tiên Nữ trong đội hình và kích hoạt kỹ năng tiếp ứng.',
    'Mẹo Khám Phá: Mở [N] hoặc [M] để dùng La Bàn Truyền Tống di chuyển giữa 18 Vùng Đại Thế Giới và 9.999 Tầng Bí Cảnh.',
    'Mẹo Đột Phá: Khi đủ Linh Khí, nhấn [B] để triệu hồi Lôi Kiếp Độ Kiếp và nhận Đạo Quả vĩnh viễn.',
    'Mẹo Chiến Kỹ: Chuột Trái 5 đòn liên hoàn kết thúc bằng Nhát Quét Rộng; Chuột Phải phóng Kiếm Khí Chém Dọc tầm xa.',
  ];

  showInGameHud(classId: HeroClassId, skillForge?: SkillForgeState): void {
    this.loadingEl.classList.add('hidden');
    this.titleEl.classList.add('hidden');
    this.title.hidePreviewLoading();
    this.hudWrap.classList.remove('hidden');
    this.combatHud.rebuildHotbar(classId, skillForge);
  }

  closeModal(): void {
    this.wardrobeRenderGridFn = null;
    this.modalEl.classList.remove('wardrobe-side-mode');
    this.clearCustomModal();
    this.modalEl.classList.add('hidden');
  }

  /** Opens a modal whose DOM is built by the caller; `modeClass` styles the backdrop. */
  openCustomModal(modeClass: string, build: (host: HTMLElement) => void): void {
    this.closeModal();
    this.customModalClass = modeClass;
    this.modalEl.replaceChildren();
    build(this.modalEl);
    this.modalEl.classList.add(modeClass);
    this.modalEl.classList.remove('hidden');
  }

  isCustomModalOpen(modeClass: string): boolean {
    return this.isModalOpen() && this.customModalClass === modeClass;
  }

  clearCustomModal(): void {
    if (this.customModalClass) this.modalEl.classList.remove(this.customModalClass);
    this.customModalClass = '';
  }

  setMinimapHidden(hidden: boolean): void {
    this.root.querySelector('.minimap-wrap')!.classList.toggle('hidden', hidden);
  }

  /** How many things wait in the Cultivation Book. */
  setBookBadge(n: number): void {
    const badge = this.root.querySelector('#book-badge')!;
    badge.textContent = String(n);
    badge.classList.toggle('hidden', n === 0);
  }

  setLockedInputs(groups: readonly InputGroup[]): void {
    this.hudWrap.dataset.lockedInputs = groups.join(' ');
  }

  isModalOpen(): boolean {
    return !this.modalEl.classList.contains('hidden');
  }
}
