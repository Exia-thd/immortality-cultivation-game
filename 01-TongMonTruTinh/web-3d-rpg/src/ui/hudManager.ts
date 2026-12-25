import * as THREE from 'three';
import {
  canAttemptBreakthrough,
  computePlayerAttack,
  computePlayerDefense,
} from '../core/combatMath';
import { DungeonBlueprint, EnemySpawnBlueprint, findNextMapByEnvironment, MAX_MAP_ID } from '../core/dungeonGenerator';
import { ALL_HERO_IDS, ELEMENT_BADGES } from '../core/genshinMechanics';
import {
  getOpenWorldRegion,
  getZonePlateaus,
  OPEN_WORLD_REGIONS,
  OPEN_ZONE_PLAYABLE_RADIUS,
  OpenWorldRegionId,
} from '../core/openWorldGenerator';
import {
  MapHitTarget,
  renderContinentWorldMap,
  renderRegionDetailedMap,
  WorldMapFilterState,
  WorldMapRadarData,
  WorldMapViewLevel,
} from './worldMapRenderer';
import { QinggongMode } from '../core/qinggongPhysics';
import { getQuestObjective } from '../core/questSystem';
import type { InputGroup } from '../core/quest/questTypes';
import {
  GameLanguage,
  getDifficultyLabel,
  getLanguage,
  getRealmLabel,
  getRegionLabel,
  tr,
} from '../core/i18n';
import {
  isOutfitUnlocked,
  OUTFIT_CATALOG,
  OutfitCategory,
  OutfitSubGroup,
  OutfitWardrobeState,
} from '../core/outfitCatalog';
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
} from '../core/skillForge';
import {
  BLADE_FORMS,
  ChargeTier,
  DIFFICULTIES,
  DifficultyId,
  HERO_CLASSES,
  HeroClassId,
  PartyMemberState,
  PlayerState,
  QuestState,
  REALMS,
  SaveSlotId,
  SaveSlotSummary,
} from '../core/types';
import { getHeroCombatArchetype } from '../core/combatDepth';
import {
  DAO_FRUITS,
  DaoFruitDef,
  TribulationTrialState,
} from '../core/xianxiaBreakthrough';
import { CameraControlMode, CameraSensitivityPreset } from '../engine/cameraRig';
import { EnemyEntity } from '../game/enemyController';
import {
  AltarInstance,
  ChestInstance,
  GraphicsQualityPreset,
  ShrineInstance,
  TimeOfDayMode,
  WaypointInstance,
  ZonePortalInstance,
} from '../engine/worldBuilder';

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

interface FloatingText {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  age: number;
  maxAge: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeCssColor(value: string, fallback = '#38bdf8'): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : fallback;
}

export class HudManager {
  private readonly root: HTMLElement;
  private loadingEl!: HTMLDivElement;
  private loadingFill!: HTMLDivElement;
  private loadingSub!: HTMLDivElement;
  private titleEl!: HTMLDivElement;
  private hudWrap!: HTMLDivElement;
  private worldLayer!: HTMLDivElement;
  private toastStack!: HTMLDivElement;
  private interactEl!: HTMLDivElement;
  private modalEl!: HTMLDivElement;
  private customModalClass = '';
  private bossWrap!: HTMLDivElement;
  private crosshairEl!: HTMLDivElement;
  private lockReticleEl!: HTMLDivElement;
  private pointerHintEl!: HTMLDivElement;
  private zoneTransEl!: HTMLDivElement;
  private partyRailEl!: HTMLDivElement;
  private chargeGaugeEl!: HTMLDivElement;
  private qinggongRowEl!: HTMLDivElement;
  private menuDrawerEl!: HTMLDivElement;
  private previewLoadingEl!: HTMLDivElement;
  private lastPartyKey = '';
  private wardrobeCategory: OutfitCategory = 'sexy_beach';
  private wardrobeSubFilter: 'all' | OutfitSubGroup = 'all';
  private wardrobeSearch = '';
  private wardrobeScrollTop = 0;
  private wardrobeRenderGridFn: ((player: PlayerState, wardrobe: OutfitWardrobeState) => void) | null = null;
  private hudMinimalHidden = false;
  private readonly activeToasts: Array<{ key: string; el: HTMLDivElement; timer: number }> = [];
  private minimapCtx!: CanvasRenderingContext2D;

  private readonly floatingTexts: FloatingText[] = [];
  private readonly enemyBarMap = new Map<
    string,
    {
      el: HTMLDivElement;
      fillEl: HTMLElement;
      postureEl: HTMLElement | null;
      badgeEl: HTMLElement | null;
      lastWidth: string;
      lastPostureWidth: string;
      lastBroken: boolean;
      lastBadge: string;
      visible: boolean;
    }
  >();
  private readonly projVec = new THREE.Vector3();
  private readonly activeEnemyIds = new Set<string>();
  private selectedClass: HeroClassId = 'KiemTu';
  private selectedDifficulty: DifficultyId = 'tu_la';

  constructor(root: HTMLElement, private readonly cb: HudCallbacks) {
    this.root = root;
    this.buildDom();
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <div id="loading-screen" class="loading-screen interactive">
        <div class="loading-title">ĐẠI LỤC THANH VÂN 3D · THẾ GIỚI MỞ & 9,999 BÍ CẢNH</div>
        <div class="loading-bar-wrap"><div id="loading-fill" class="loading-bar-fill"></div></div>
        <div id="loading-sub" class="loading-sub">Đang nạp 6 Tiên Vực Thế Giới Mở, 53 Nhân Vật VRM 3D &amp; Lò Ghép Chiêu...</div>
      </div>

      <div id="title-screen" class="title-screen interactive hidden">
        <div class="title-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px">
          <div>
            <h1 id="title-h1">ĐẠI LỤC THANH VÂN 3D — 6 TIÊN VỰC &amp; 53 ANH HÙNG (50 NỮ · 3 NAM)</h1>
            <p id="title-sub">Đồ Họa Realistic PBR · Phá Thế &amp; Trảm Sát [E] · Tiếp Ứng Đổi Người · Độ Kiếp Thiên Lôi · 18 Đạo Quả Roguelite</p>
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
          <div id="class-list" class="class-column"></div>
          <div id="controls-guide" class="controls-guide collapsed">
            <h3>Điều Khiển Chiến Đấu &amp; Tu Tiên</h3>
            <div><span class="kbd">WASD</span> Di chuyển · <span class="kbd">Space</span> Nhảy / Bay Khinh Công · <span class="kbd">G</span> Ngự Phong 360°</div>
            <div><span class="kbd">LMB</span> Combo 5 (Phá Thế) · <span class="kbd">RMB</span> Chém Dọc · <span class="kbd">F</span> Đỡ Đòn · <span class="kbd">Shift</span> Né Đòn Đỏ</div>
            <div><span class="kbd">E</span> <strong>Trảm Sát [Phá Thế]</strong> / Tương Tác · <span class="kbd">F1-F4</span> / <span class="kbd">Z</span> <strong>Tiếp Ứng Đổi Người!</strong></div>
            <div><span class="kbd">1</span>–<span class="kbd">4</span> Chiêu Thức · <span class="kbd">B</span> <strong>Độ Kiếp Đột Phá</strong> · <span class="kbd">N</span> Bản Đồ · <span class="kbd">O</span> Outfit · <span class="kbd">K</span> Ghép Chiêu</div>
            <h3 id="title-diff-heading" style="margin-top:12px">Chọn Độ Khó Khởi Đầu</h3>
            <div id="title-diff-row" class="diff-pill-row"></div>
          </div>
        </div>
        <div class="title-footer">
          <button id="btn-apply-hero-inplace" class="btn-primary hidden">✨ Đổi Sang Nhân Vật Này (Tại Chỗ)</button>
          <button id="btn-cancel-hero-inplace" class="btn-secondary hidden">↩️ Quay Lại (Giữ Nguyên)</button>
          <button id="btn-start" class="btn-primary">🌍 Khám Phá 6 Đại Vùng Thanh Vân</button>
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
              <button id="btn-map-compass" class="icon-btn" title="Bản Đồ Lớn 6 Vùng & 9,999 Bí Cảnh (Phím M / N)">🗺️</button>
              <button id="btn-quest-log" class="icon-btn" title="Sổ Nhiệm Vụ (Phím J)">📖</button>
              <button id="btn-squad" class="icon-btn" title="Đội Hình 53 Nhân Vật & Nạp .VRM (Phím U)">👥</button>
              <button id="btn-wardrobe" class="icon-btn icon-btn-pink" title="Tủ Đồ 200 Outfit Sexy & Tiên Hiệp (Phím O)">👗</button>
              <button id="btn-skill-forge" class="icon-btn icon-btn-accent" title="Nâng Cấp Skill · 8 Bí Kíp · Lò Ghép Chiêu (Phím K)">✨</button>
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
        <div id="pointer-hint" class="pointer-hint">🖱️ <strong>WASD</strong> / Nhấp khóa Camera · <strong>[M]</strong> Bản Đồ Lớn · <strong>[G]</strong> Ngự Phong · <strong>[Shift]</strong> Lăng Ba Vi Bộ · <strong>[F1-F4]</strong> Đổi Tướng · <strong>[H]</strong> Ẩn HUD</div>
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

    this.renderClassCards();
    this.renderTitleDifficulties();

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
    this.root.querySelector('#btn-toggle-hud')!.addEventListener('click', () => {
      this.menuDrawerEl.classList.add('hidden');
      const hidden = this.toggleHudVisibility();
      this.showToast(hidden ? '👁️ Đã ẩn HUD — Nhấn [H] để hiện lại' : '👁️ Đã hiện lại HUD');
    });
    this.root.querySelector('#map-banner')!.addEventListener('click', () => {
      this.cb.onOpenMapCompass();
    });
  }

  private renderTitleDifficulties(): void {
    const row = this.root.querySelector('#title-diff-row')!;
    row.innerHTML = '';
    (['pham_nhan', 'tu_la', 'dia_nguc'] as DifficultyId[]).forEach((id) => {
      const cfg = DIFFICULTIES[id];
      const btn = document.createElement('button');
      btn.className = `diff-pill ${id === this.selectedDifficulty ? 'active' : ''}`;
      btn.textContent = getDifficultyLabel(id, id === 'dia_nguc' ? 'Địa Ngục' : id === 'tu_la' ? 'Tu La' : 'Phàm Nhân');
      btn.title = cfg.description;
      btn.addEventListener('click', () => {
        this.selectedDifficulty = id;
        this.renderTitleDifficulties();
      });
      row.appendChild(btn);
    });
  }

  private renderClassCards(): void {
    const list = this.root.querySelector('#class-list')!;
    list.innerHTML = '';
    ALL_HERO_IDS.forEach((id) => {
      const cls = HERO_CLASSES[id];
      const genderBadge =
        cls.gender === 'female'
          ? `<span class="gender-pill female">♀ Nữ</span>`
          : `<span class="gender-pill male">♂ Nam</span>`;
      const newBadge = cls.modelKey.startsWith('Sf')
        ? `<span class="gender-pill" style="background:linear-gradient(135deg,#f59e0b,#ec4899);color:#fff;font-weight:700">✨ MỚI</span>`
        : '';
      const card = document.createElement('div');
      card.className = `class-card ${id === this.selectedClass ? 'selected' : ''}`;
      card.dataset.heroId = id;
      card.innerHTML = `
        <div class="class-card-top">
          <span>${cls.heroName} ${genderBadge} ${newBadge}</span>
          <span class="class-badge">${cls.styleTag} · ${cls.element}</span>
        </div>
        <div class="class-desc">${cls.roleSummary}</div>
        <div class="class-skills-mini">
          ${cls.skills.map((s) => `<span class="skill-chip">${s.icon} ${s.name}</span>`).join('')}
          <span class="skill-chip" style="border-color:${cls.ultimate.colorCss};color:${cls.ultimate.colorCss}">[4] ${cls.ultimate.icon} ${cls.ultimate.shortName}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        if (this.selectedClass === id) return;
        this.selectedClass = id;
        list.querySelectorAll('.class-card').forEach((el) => {
          el.classList.toggle('selected', (el as HTMLElement).dataset.heroId === id);
        });
        this.cb.onSelectPreviewClass(id);
      });
      list.appendChild(card);
    });
  }

  setLoadingProgress(loaded: number, total: number, key: string): void {
    const pct = Math.round((loaded / Math.max(1, total)) * 100);
    this.loadingFill.style.width = `${pct}%`;
    this.loadingSub.textContent = `Đang nạp tài nguyên 3D (${loaded}/${total}): ${key}`;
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
        ? 'AZURE CLOUD CONTINENT 3D — 6 REALMS & 56 HEROES (53F · 3M)'
        : 'ĐẠI LỤC THANH VÂN 3D — 6 ĐẠI VÙNG & 56 NHÂN VẬT (53 NỮ · 3 NAM)';
    }
    const sub = this.root.querySelector('#title-sub');
    if (sub) {
      sub.textContent = isEn
        ? '53 Heroines (Hinata · Rosalynx · Ravenyth · Aerith · Cyberpunk · Deer Girl · Mitsuri · Cammy) · 3D Sci-Fi Katana · 200 Outfits [O]'
        : '53 Nữ Hiệp Chân Dài (Hinata · Rosalynx · Ravenyth · Aerith · Cyberpunk · Tiểu Lộc · Mitsuri · Cammy) · Katana Sci-Fi 3D · 200 Outfit [O]';
    }
    const diffHead = this.root.querySelector('#title-diff-heading');
    if (diffHead) diffHead.textContent = isEn ? 'Select Starting Difficulty' : 'Chọn Độ Khó Khởi Đầu';
    const startBtn = this.root.querySelector('#btn-start');
    if (startBtn) startBtn.textContent = isEn ? '🌍 Explore Azure Cloud Continent' : '🌍 Khám Phá 6 Đại Vùng Thanh Vân';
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
      ? '🖱️ Press <strong>WASD</strong> / Click to Lock Camera · <strong>[O]</strong> 200 Outfits · <strong>[K]</strong> Skill Forge · <strong>[U]</strong> 53 Heroes'
      : '🖱️ Nhấn <strong>WASD</strong> / Nhấp để khóa Camera · <strong>[O]</strong> 200 Outfit · <strong>[K]</strong> Ghép Skill · <strong>[U]</strong> 53 Nhân Vật';

    this.setSensitivityLabel(sens);
    this.setCameraControlModeLabel(camMode);
    this.setGraphicsQualityLabel(gfx);
    this.renderTitleDifficulties();
    this.lastPartyKey = '';
    if (activeClassId) {
      this.rebuildHotbar(activeClassId, skillForge);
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

  pulseSkillError(slotKey: string): void {
    const slotEl = this.root.querySelector(`#hotbar .skill-slot[data-slot="${slotKey}"]`) as HTMLElement | null;
    if (!slotEl) return;
    slotEl.classList.remove('skill-error-pulse');
    void slotEl.offsetWidth;
    slotEl.classList.add('skill-error-pulse');
    window.setTimeout(() => {
      slotEl.classList.remove('skill-error-pulse');
    }, 320);
  }

  setGraphicsQualityLabel(quality: GraphicsQualityPreset): void {
    const btn = this.root.querySelector('#btn-gfx-quality');
    if (!btn) return;
    btn.textContent =
      quality === 'ultra' ? '💎 Siêu Nét' : quality === 'balanced' ? '✨ Cân Bằng' : '⚡ Mượt';
  }

  updatePerfBadge(fps: number, drawCalls: number): void {
    const el = this.root.querySelector('#perf-badge') as HTMLElement | null;
    if (!el) return;
    el.textContent = `${fps} FPS · ${drawCalls} DC`;
    el.style.color = fps >= 50 ? '#4ade80' : fps >= 35 ? '#fbbf24' : '#fb7185';
  }

  private zoneTransHideTimer: number | null = null;
  private static readonly MAP_LOADING_TIPS: readonly string[] = [
    'Mẹo Tu Luyện: Nhấn [F] đúng thời điểm đòn đánh của Yêu Ma để Đỡ Xanh (Parry) và phá vỡ Kình Lực!',
    'Mẹo Khinh Công: Nhấn [Space] liên tiếp trên không để Ngự Kiếm Phi Hành vượt núi và lên Tiên Đảo lơ lửng.',
    'Mẹo Chiến Đấu: Nhấn [F1–F4] để đổi nhanh 4 Tiên Nữ trong đội hình và kích hoạt kỹ năng tiếp ứng.',
    'Mẹo Khám Phá: Mở [N] hoặc [M] để dùng La Bàn Truyền Tống di chuyển giữa 6 Vùng Đại Thế Giới và 9.999 Tầng Bí Cảnh.',
    'Mẹo Đột Phá: Khi đủ Linh Khí, nhấn [B] để triệu hồi Lôi Kiếp Độ Kiếp và nhận Đạo Quả vĩnh viễn.',
    'Mẹo Chiến Kỹ: Chuột Trái 5 đòn liên hoàn kết thúc bằng Nhát Quét Rộng; Chuột Phải phóng Kiếm Khí Chém Dọc tầm xa.',
  ];

  showZoneTransition(title: string, subtitle: string, kicker = 'ĐANG TRUYỀN TỐNG BẢN ĐỒ'): void {
    if (this.zoneTransHideTimer !== null) {
      window.clearTimeout(this.zoneTransHideTimer);
      this.zoneTransHideTimer = null;
    }
    const subEl = this.zoneTransEl.querySelector('#zone-trans-sub');
    if (subEl) subEl.textContent = kicker;
    const titleEl = this.zoneTransEl.querySelector('#zone-trans-title');
    if (titleEl) titleEl.textContent = title;
    const descEl = this.zoneTransEl.querySelector('#zone-trans-desc');
    if (descEl) descEl.textContent = subtitle;
    const tipEl = this.zoneTransEl.querySelector('#zone-trans-tip');
    if (tipEl) {
      const tips = HudManager.MAP_LOADING_TIPS;
      tipEl.textContent = tips[Math.floor(Math.random() * tips.length)];
    }
    this.setZoneTransitionProgress(5, 'Đang mở truyền tống trận...');
    this.zoneTransEl.classList.remove('fading-out');
    this.zoneTransEl.classList.remove('hidden');
  }

  setZoneTransitionProgress(percent: number, statusText?: string): void {
    const clamped = Math.max(4, Math.min(100, Math.round(percent)));
    const fill = this.zoneTransEl.querySelector('#zone-trans-bar-fill') as HTMLElement | null;
    if (fill) fill.style.width = `${clamped}%`;
    const pctEl = this.zoneTransEl.querySelector('#zone-trans-pct');
    if (pctEl) pctEl.textContent = `${clamped}%`;
    const st = this.zoneTransEl.querySelector('#zone-trans-status');
    if (st && statusText) st.textContent = statusText;
  }

  hideZoneTransition(immediate = false): void {
    if (this.zoneTransHideTimer !== null) {
      window.clearTimeout(this.zoneTransHideTimer);
      this.zoneTransHideTimer = null;
    }
    if (immediate) {
      this.zoneTransEl.classList.remove('fading-out');
      this.zoneTransEl.classList.add('hidden');
      return;
    }
    this.zoneTransEl.classList.add('fading-out');
    this.zoneTransHideTimer = window.setTimeout(() => {
      this.zoneTransEl.classList.add('hidden');
      this.zoneTransEl.classList.remove('fading-out');
      this.zoneTransHideTimer = null;
    }, 240);
  }

  showPreviewLoading(classId: HeroClassId): void {
    const cls = HERO_CLASSES[classId];
    const badge = ELEMENT_BADGES[cls.element];
    const iconEl = this.previewLoadingEl.querySelector('#preview-load-icon') as HTMLElement | null;
    const nameEl = this.previewLoadingEl.querySelector('#preview-load-name') as HTMLElement | null;
    const subEl = this.previewLoadingEl.querySelector('#preview-load-sub') as HTMLElement | null;
    const statusEl = this.previewLoadingEl.querySelector('#preview-load-status') as HTMLElement | null;
    if (iconEl) iconEl.textContent = badge.icon;
    if (nameEl) nameEl.textContent = cls.heroName;
    if (subEl) subEl.textContent = `${badge.label} · ${cls.styleTag}`;
    if (statusEl) statusEl.textContent = tr('✨ Đang triệu hồi ngoại hình 3D...', '✨ Summoning 3D Hero Model...');
    this.previewLoadingEl.style.borderColor = cls.ultimate.colorCss;
    this.previewLoadingEl.classList.remove('hidden');
  }

  hidePreviewLoading(): void {
    this.previewLoadingEl.classList.add('hidden');
  }

  showTitleScreen(hasSave: boolean, inGameSwitch = false, activeClassId?: HeroClassId): void {
    this.loadingEl.classList.add('hidden');
    this.hudWrap.classList.add('hidden');
    this.titleEl.classList.remove('hidden');
    this.modalEl.classList.add('hidden');
    this.hidePreviewLoading();
    if (activeClassId) {
      this.selectedClass = activeClassId;
      this.root.querySelectorAll('.class-card').forEach((c) => {
        c.classList.toggle('selected', c.getAttribute('data-hero-id') === activeClassId);
      });
    }
    const applyBtn = this.root.querySelector('#btn-apply-hero-inplace') as HTMLElement | null;
    const cancelBtn = this.root.querySelector('#btn-cancel-hero-inplace') as HTMLElement | null;
    const startBtn = this.root.querySelector('#btn-start') as HTMLElement | null;
    const contBtn = this.root.querySelector('#btn-continue') as HTMLElement | null;
    if (applyBtn) applyBtn.classList.toggle('hidden', !inGameSwitch);
    if (cancelBtn) cancelBtn.classList.toggle('hidden', !inGameSwitch);
    if (startBtn) {
      startBtn.classList.toggle('btn-primary', !inGameSwitch);
      startBtn.classList.toggle('btn-secondary', inGameSwitch);
      startBtn.textContent = inGameSwitch
        ? '🆕 Chơi Mới Từ Đầu (Về Sơn Môn)'
        : getLanguage() === 'en'
          ? '🌍 Explore Azure Cloud Continent'
          : '🌍 Khám Phá 6 Đại Vùng Thanh Vân';
    }
    if (contBtn) {
      contBtn.classList.toggle('hidden', inGameSwitch || !hasSave);
    }
  }

  showInGameHud(classId: HeroClassId, skillForge?: SkillForgeState): void {
    this.loadingEl.classList.add('hidden');
    this.titleEl.classList.add('hidden');
    this.hidePreviewLoading();
    this.hudWrap.classList.remove('hidden');
    this.rebuildHotbar(classId, skillForge);
  }

  rebuildHotbar(classId: HeroClassId, skillForge?: SkillForgeState): void {
    const cls = HERO_CLASSES[classId];
    const bar = this.root.querySelector('#hotbar')!;
    const lvBadge = (slotKey: SkillSlotKey) => {
      if (!skillForge) return '';
      const lv = getHeroSkillLevel(skillForge, classId, slotKey);
      return lv > 1 ? `<span class="skill-lv-badge">Lv${lv}</span>` : '';
    };
    const extraInfo = skillForge ? getActiveExtraSkillInfo(skillForge) : null;
    const extraIcon = escapeHtml(extraInfo?.icon ?? '⚔️');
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
        <span class="skill-icon">⚔️</span>
        <span class="skill-cost">Combo 5</span>
      </div>
      <div class="skill-slot" data-slot="rmb" style="border-color:#f59e0b" title="⚡ Phá Không Trường Trảm (Chuột Phải · CD 3.5s) — Chém chậm 1 phát bổ dọc xẻ 1 đường kiếm khí dài to (~13m) thẳng về trước, sát thương 1.95x!">
        <span class="skill-key">RMB</span>
        <span class="skill-icon">🗡️</span>
        <span class="skill-cost">Chém Dọc</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-rmb"></div>
      </div>
      ${cls.skills
        .map((s) => {
          const sk: SkillSlotKey = s.slot === 1 ? 's1' : s.slot === 2 ? 's2' : 's3';
          return `
        <div class="skill-slot" data-slot="${s.slot}" title="${s.name}: ${s.description}">
          <span class="skill-key">${s.slot}</span>
          ${lvBadge(sk)}
          <span class="skill-icon">${s.icon}</span>
          <span class="skill-cost">${s.mpCost} MP</span>
          <div class="skill-cd-overlay hidden" id="cd-slot-${s.slot}"></div>
        </div>
      `;
        })
        .join('')}
      <div class="skill-slot skill-ult-thunder" data-slot="4" style="border-color:${cls.ultimate.colorCss}" title="${cls.ultimate.icon} ${cls.ultimate.name} (Phím 4 · ${cls.ultimate.mpCost} MP · ${cls.ultimate.cooldown}s CD): ${cls.ultimate.description}">
        <span class="skill-key">4</span>
        ${lvBadge('ult')}
        <span class="skill-icon">${cls.ultimate.icon}</span>
        <span class="skill-cost">${cls.ultimate.shortName}</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-4"></div>
      </div>
      <div class="skill-slot skill-charge-thunder" data-slot="5" title="⚡ Thái Cổ Lôi Hoàng Trảm · TÍCH LỰC 3 TẦNG (Giữ Phím 5 hoặc Giữ Chuột Trái >0.28s)">
        <span class="skill-key">5</span>
        <span class="skill-icon">🔱</span>
        <span class="skill-cost">Tụ Lực</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-5"></div>
      </div>
      <div class="skill-slot skill-extra-fused" data-slot="x" style="border-color:${extraBorder}" title="${extraTitle}">
        <span class="skill-key">X</span>
        ${extraInfo?.isFused ? '<span class="skill-lv-badge">HỢP</span>' : ''}
        <span class="skill-icon">${extraIcon}</span>
        <span class="skill-cost">${extraShort}</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-x"></div>
      </div>
      <div class="skill-slot" id="slot-blade-morph" data-slot="morph" title="Hóa Hình Trảm Yêu Hoành Đao (Phím R · Nhị Giải ≥35 · Chung Giải ≥80)">
        <span class="skill-key">R</span>
        <span class="skill-icon">🔥</span>
        <span class="skill-cost" id="hotbar-blade-txt">Hóa Hình</span>
      </div>
      <div class="skill-slot" id="slot-parry" data-slot="parry" style="border-color:#38bdf8" title="🛡️ Đỡ Đòn Xanh / Phản Tiễn (Phím F) · Choáng địch 1.85s + Phản Trảm! Lưu ý: Đòn Đỏ không đỡ được — phải né [Shift]!">
        <span class="skill-key">F</span>
        <span class="skill-icon">🛡️</span>
        <span class="skill-cost">Đỡ Xanh</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-parry"></div>
      </div>
      <div class="skill-slot" data-slot="dash" title="💨 Lướt né tức thì — Né Đòn Đỏ & Dodge-Cancel mọi đòn (Phím Shift)">
        <span class="skill-key">SHF</span>
        <span class="skill-icon">💨</span>
        <span class="skill-cost">Né</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-dash"></div>
      </div>
      <div class="skill-slot" data-slot="pill" title="Uống Đan Dược hồi HP & MP (Q)">
        <span class="skill-key">Q</span>
        <span class="skill-icon">🧪</span>
        <span class="skill-cost" id="hotbar-pill-cnt">3</span>
      </div>
    `;

    bar.querySelectorAll('.skill-slot').forEach((el) => {
      const slot = el.getAttribute('data-slot');
      if (slot === '5') {
        el.addEventListener('mousedown', (ev) => {
          ev.stopPropagation();
          this.cb.onStartChargeSkill();
        });
        el.addEventListener('mouseup', (ev) => {
          ev.stopPropagation();
          this.cb.onReleaseChargeSkill();
        });
        return;
      }
      el.addEventListener('click', () => {
        if (slot === 'rmb') {
          this.cb.onTriggerRmbSlash?.();
        } else if (slot === '1' || slot === '2' || slot === '3') {
          this.cb.onTriggerSkill(Number(slot) as 1 | 2 | 3);
        } else if (slot === '4') {
          this.cb.onTriggerUltimate();
        } else if (slot === 'x') {
          this.cb.onTriggerExtraSkill();
        } else if (slot === 'morph') {
          this.cb.onTransformBlade();
        } else if (slot === 'parry') {
          this.cb.onTriggerParry();
        } else if (slot === 'pill') {
          this.cb.onTriggerPill();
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
    const timeBtn = this.root.querySelector('#btn-time-cycle');
    if (timeBtn) timeBtn.textContent = `${todIcon} Bầu Trời (T)`;

    if (isOpenWorld) {
      const regLabel = getRegionLabel(player.currentZoneId ?? 'sanctuary', openWorldRegionName ?? 'Thanh Vân Sơn Môn');
      this.root.querySelector('#map-banner-text')!.textContent = `${regLabel} · ${todIcon}`;
      this.root.querySelector('#minimap-title')!.textContent = regLabel;
    } else {
      const envIcon = blueprint.biome.environment === 'outdoor' ? '🏔️' : '🏛️';
      this.root.querySelector('#map-banner-text')!.textContent = `${envIcon} ${tr('Tầng', 'Floor')} #${blueprint.mapId.toLocaleString()} · ${blueprint.biome.name}`;
      this.root.querySelector('#minimap-title')!.textContent = `${tr('Tầng', 'Floor')} #${blueprint.mapId}`;
    }
    const diffBadge = this.root.querySelector('#map-diff-badge') as HTMLElement;
    diffBadge.textContent = getDifficultyLabel(player.difficulty, diffCfg.label);
    diffBadge.style.color = diffCfg.colorCss;

    this.root.querySelector('#hud-hero-name')!.textContent = `${cls.heroName}`;
    this.root.querySelector('#hud-realm')!.textContent = `${getRealmLabel(player.realmIndex, realm.name)} · ${tr('C', 'Lv')}${player.level}`;

    this.root.querySelector('#hud-hp-txt')!.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    (this.root.querySelector('#hud-hp-fill') as HTMLElement).style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;

    this.root.querySelector('#hud-mp-txt')!.textContent = `${Math.floor(player.mp)} / ${player.maxMp}`;
    (this.root.querySelector('#hud-mp-fill') as HTMLElement).style.width = `${Math.max(0, (player.mp / player.maxMp) * 100)}%`;

    this.root.querySelector('#hud-xp-txt')!.textContent = `${player.xp} / ${player.xpToNext}`;
    (this.root.querySelector('#hud-xp-fill') as HTMLElement).style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;

    const formLabel = this.root.querySelector('#hud-blade-form') as HTMLElement;
    formLabel.textContent = `⚔️ ${bladeCfg.shortTitle}`;
    formLabel.style.color = bladeCfg.colorCss;
    this.root.querySelector('#hud-spirit-txt')!.textContent = `${Math.floor(player.bladeSpirit)} / 100`;
    (this.root.querySelector('#hud-spirit-fill') as HTMLElement).style.width = `${Math.min(100, player.bladeSpirit)}%`;

    if (qinggongInfo) {
      const pct = Math.max(0, Math.min(100, (qinggongInfo.stamina / Math.max(1, qinggongInfo.maxStamina)) * 100));
      this.root.querySelector('#hud-qinggong-txt')!.textContent = `${Math.floor(qinggongInfo.stamina)} / ${qinggongInfo.maxStamina}`;
      (this.root.querySelector('#hud-qinggong-fill') as HTMLElement).style.width = `${pct}%`;
      const isIdleGround =
        qinggongInfo.mode === 'ground' &&
        !qinggongInfo.isWading &&
        qinggongInfo.stamina >= qinggongInfo.maxStamina - 0.5;
      this.qinggongRowEl.classList.toggle('qg-idle', isIdleGround);
      const flightBadge = this.root.querySelector('#flight-badge');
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

    const morphSlot = this.root.querySelector('#slot-blade-morph');
    const morphTxt = this.root.querySelector('#hotbar-blade-txt');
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

    this.root.querySelector('#hud-stones')!.textContent = `💎 ${player.spiritStones}`;
    this.root.querySelector('#hud-pills')!.textContent = `🧪 ${player.pills}`;
    this.root.querySelector('#hud-key')!.textContent = isOpenWorld
      ? `⚔️ ${player.defeatedEnemies}`
      : player.hasBossKey
        ? '🗝️ Chìa'
        : '🔒 Chưa';

    const pillCnt = this.root.querySelector('#hotbar-pill-cnt');
    if (pillCnt) pillCnt.textContent = String(player.pills);


    const setCd = (id: string, val: number) => {
      const el = this.root.querySelector(`#${id}`);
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
    const parrySlotEl = this.root.querySelector('#slot-parry');
    if (parrySlotEl) parrySlotEl.classList.toggle('parry-active', Boolean(cooldowns.parryActive));

    // Update 3-Tier Charged Skill Curved/Segmented Gauge
    if (chargeInfo?.active) {
      this.chargeGaugeEl.classList.remove('hidden');
      this.chargeGaugeEl.classList.toggle('tier-2', chargeInfo.tier === 2);
      this.chargeGaugeEl.classList.toggle('tier-3', chargeInfo.tier === 3);
      const fill = this.chargeGaugeEl.querySelector('#charge-gauge-fill') as HTMLElement;
      const lbl = this.chargeGaugeEl.querySelector('#charge-gauge-label') as HTMLElement;
      fill.style.width = `${Math.min(100, Math.round(chargeInfo.progress * 100))}%`;
      lbl.textContent = chargeInfo.inPerfectWindow
        ? '🔱 THẢ NGAY · HOÀN MỸ LÔI HOÀNG TRẢM (×5.6)!'
        : chargeInfo.tier === 3
          ? '⚡ TẦNG III MAX · LÔI TỔ PHÁ THIÊN TRẢM!'
          : chargeInfo.tier === 2
            ? '⚡ TẦNG II · CỬU TIÊU CUỒNG LÔI TRẢM'
            : '⚡ TỤ LÔI HOÀNG TRẢM · Đang tích lực...';
    } else {
      this.chargeGaugeEl.classList.add('hidden');
    }

    // Update Genshin-style Right-Side 4-Slot Quick-Swap Party Rail (customizable from 8 Female Heroines!)
    if (partyRoster) {
      const squad = activeSquad && activeSquad.length > 0 ? activeSquad : (['KiemTu', 'PhapTu', 'AnhTu', 'LoiCo'] as HeroClassId[]);
      const squadKey = squad.join(',');
      if (this.lastPartyKey !== squadKey) {
        this.lastPartyKey = squadKey;
        this.partyRailEl.innerHTML = '';
        squad.forEach((cid, idx) => {
          const hero = HERO_CLASSES[cid];
          const badge = ELEMENT_BADGES[hero.element];
          const btn = document.createElement('button');
          btn.className = 'party-card';
          btn.dataset.classId = cid;
          btn.title = `Bấm F${idx + 1} hoặc click chuyển sang ${hero.heroName} (${badge.label} · [4] ${hero.ultimate.name})`;
          btn.innerHTML = `
            <span class="party-key">F${idx + 1}</span>
            <span class="party-elem">${badge.icon}</span>
            <div class="party-info">
              <div class="party-name">${hero.heroName}</div>
              <div class="party-hp-track"><div class="party-hp-fill" id="party-hp-${cid}" style="width:100%"></div></div>
            </div>
            <span class="party-burst-dot" id="party-burst-${cid}" title="Tuyệt Kỹ [4] ${hero.ultimate.name}"></span>
          `;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.cb.onSwapPartyMember(cid);
          });
          this.partyRailEl.appendChild(btn);
        });
        const editBtn = document.createElement('button');
        editBtn.className = 'party-edit-btn';
        editBtn.textContent = tr(`👥 ${ALL_HERO_IDS.length} Nhân Vật (U)`, `👥 ${ALL_HERO_IDS.length} Heroes (U)`);
        editBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.cb.onOpenSquadModal();
        });
        this.partyRailEl.appendChild(editBtn);
      }
      squad.forEach((cid) => {
        const m = partyRoster[cid];
        const card = this.partyRailEl.querySelector(`.party-card[data-class-id="${cid}"]`);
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
      this.interactEl.textContent = interactLabel;
      this.interactEl.classList.remove('hidden');
    } else {
      this.interactEl.classList.add('hidden');
    }

    if (boss && boss.state !== 'dead' && playerInBossZone) {
      this.bossWrap.classList.remove('hidden');
      const broken = boss.posture.brokenTimer > 0;
      this.root.querySelector('#boss-title')!.textContent = broken
        ? `⚡ PHÁ THẾ! [E] TRẢM SÁT · ${boss.displayName.toUpperCase()}`
        : `BOSS · ${boss.displayName.toUpperCase()}`;
      this.root.querySelector('#boss-hp-txt')!.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      (this.root.querySelector('#boss-hp-fill') as HTMLElement).style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      const bossPostureEl = this.root.querySelector('#boss-posture-fill') as HTMLElement | null;
      if (bossPostureEl) {
        const pPct = Math.min(100, (boss.posture.posture / Math.max(1, boss.posture.maxPosture)) * 100);
        bossPostureEl.style.width = `${pPct.toFixed(1)}%`;
        bossPostureEl.classList.toggle('broken', broken);
      }
    } else {
      this.bossWrap.classList.add('hidden');
    }

    const archEl = this.root.querySelector('#hud-archetype-tag');
    if (archEl) {
      const cls = HERO_CLASSES[player.classId];
      const arch = getHeroCombatArchetype(player.classId, cls.element);
      archEl.textContent = `⚔️ ${arch.shortTag}`;
      archEl.setAttribute('title', `${arch.label}: ${arch.summary}`);
    }
  }

  /** Dynamic cinematic HUD softness outside combat (snaps crisp when fighting!) */
  setCombatHudFocus(inCombat: boolean): void {
    this.hudWrap.classList.toggle('hud-explore-soft', !inCombat);
  }

  /** Updates the live Playable Heavenly Tribulation banner during Độ Kiếp */
  updateTribulationBanner(trial: TribulationTrialState | null): void {
    const el = this.root.querySelector('#tribulation-banner');
    if (!el) return;
    if (!trial || !trial.active) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    const title = this.root.querySelector('#trib-title');
    const sub = this.root.querySelector('#trib-sub');
    if (title) title.textContent = `⚡ THIÊN KIẾP GIÁNG LÂM · ĐỘ KIẾP ${trial.targetRealmName.toUpperCase()}`;
    if (sub) {
      const demonStatus = trial.heartDemonDefeated ? '✅ Tâm Ma Đã Trảm' : '⚔️ Hãy Trảm Tâm Ma Phân Thân';
      sub.textContent = `Thiên Lôi: ${trial.wavesCleared}/${trial.totalWaves} đợt (Né [Shift] / Đỡ [F]) · ${demonStatus}`;
    }
  }

  /** Updates the compact active Roguelite Dao Fruits badges on HUD */
  updateDaoFruitStrip(ownedIds: readonly string[]): void {
    const el = this.root.querySelector('#hud-dao-strip');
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

  /** Opens the Hades-II style 3-Card Roguelite Dao Fruit Selection Modal! */
  openDaoFruitModal(choices: readonly DaoFruitDef[], sourceTitle: string, onPick: (fruit: DaoFruitDef) => void): void {
    const cardsHtml = choices
      .map(
        (d, idx) => `
      <button class="dao-card rarity-${d.rarity}" data-dao-idx="${idx}" style="--dao-col:${d.colorCss}">
        <div class="dao-card-rarity">${d.rarity === 'tien' ? '★ TIÊN PHẨM' : d.rarity === 'linh' ? '◆ LINH PHẨM' : '● PHÀM PHẨM'}</div>
        <div class="dao-card-icon">${d.icon}</div>
        <div class="dao-card-name">${d.name}</div>
        <div class="dao-card-desc">${d.description}</div>
      </button>`
      )
      .join('');
    this.modalEl.innerHTML = `
      <div class="modal-card modal-dao-card">
        <div class="modal-title">🍑 NGỘ ĐẠO · CHỌN 1 TRONG 3 ĐẠO QUẢ BIẾN CHIÊU</div>
        <div class="modal-sub">${escapeHtml(sourceTitle)} — Hiệu lực cộng dồn giúp biến đổi lối đánh ngay lập tức!</div>
        <div class="dao-card-grid">${cardsHtml}</div>
      </div>
    `;
    this.modalEl.classList.remove('hidden');
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-dao-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.daoIdx);
        const picked = choices[idx];
        this.closeModal();
        if (picked) onPick(picked);
      });
    });
  }

  renderMinimap(
    blueprint: DungeonBlueprint,
    rooms: Array<{ x: number; z: number; w: number; h: number; color: string }>,
    playerPos: THREE.Vector3,
    playerYaw: number,
    elderPos: THREE.Vector3,
    chests: readonly ChestInstance[],
    enemies: readonly EnemyEntity[],
    portalActive: boolean,
    shrines: readonly ShrineInstance[] = [],
    altars: readonly AltarInstance[] = [],
    waypoints: readonly WaypointInstance[] = [],
    zonePortals: readonly ZonePortalInstance[] = [],
    pendingSpawns: readonly EnemySpawnBlueprint[] = [],
    questMarkers: ReadonlyArray<{ x: number; z: number }> = []
  ): void {
    const ctx = this.minimapCtx;
    const W = 144;
    const H = 144;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const radius = W * 0.5 - 2;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    const isOpenWorld = blueprint.mapId === 0;
    const b = blueprint.bounds;
    const spanX = Math.max(10, b.maxX - b.minX);
    const spanZ = Math.max(10, b.maxZ - b.minZ);
    // Genshin-style Circular Player-Centered Radar (±240m window) in Open Zones!
    const radarHalfSpan = 240;
    const scale = isOpenWorld
      ? (radius - 6) / radarHalfSpan
      : Math.min((W - 22) / spanX, (H - 22) / spanZ);
    const offX = (W - spanX * scale) * 0.5;
    const offY = (H - spanZ * scale) * 0.5;

    const toX = (wx: number) => (isOpenWorld ? cx + (wx - playerPos.x) * scale : offX + (wx - b.minX) * scale);
    const toY = (wz: number) => (isOpenWorld ? cy + (wz - playerPos.z) * scale : offY + (wz - b.minZ) * scale);

    if (isOpenWorld) {
      // Soft dark translucent radar background & playable 900m zone boundary circle
      ctx.fillStyle = 'rgba(8, 15, 28, 0.72)';
      ctx.fillRect(0, 0, W, H);

      const baseColor = rooms[0]?.color ?? '#1e3a4c';
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), OPEN_ZONE_PLAYABLE_RADIUS * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(148,163,184,0.38)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Compass stone highways from center to each Zone Portal
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 2.0;
      for (const zp of zonePortals) {
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(zp.position.x), toY(zp.position.z));
        ctx.stroke();
      }

      // Rim-clamped Zone Portal compass indicators around circular radar!
      const dirVn: Record<string, string> = { N: 'B', S: 'N', E: 'Đ', W: 'T' };
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const zp of zonePortals) {
        let dx = toX(zp.position.x) - cx;
        let dy = toY(zp.position.z) - cy;
        const d = Math.hypot(dx, dy);
        const maxR = radius - 10;
        if (d > maxR && d > 0.001) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        const px = cx + dx;
        const py = cy + dy;
        const hex = `#${zp.colorHex.toString(16).padStart(6, '0')}`;
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.arc(px, py, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillText(dirVn[zp.direction] ?? zp.direction, px, py + 0.5);
      }
    } else {
      ctx.fillStyle = 'rgba(8, 15, 28, 0.72)';
      ctx.fillRect(0, 0, W, H);
      for (const r of rooms) {
        ctx.fillStyle = r.color;
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
        ctx.lineWidth = 1;
        ctx.fillRect(toX(r.x), toY(r.z), r.w * scale, r.h * scale);
        ctx.strokeRect(toX(r.x), toY(r.z), r.w * scale, r.h * scale);
      }
    }

    // Teleport Waypoints (cyan diamond = unlocked, crimson diamond = locked)
    for (const wp of waypoints) {
      const wx = toX(wp.position.x);
      const wy = toY(wp.position.z);
      ctx.fillStyle = wp.unlocked ? '#22d3ee' : '#f43f5e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 4.4);
      ctx.lineTo(wx + 4.4, wy);
      ctx.lineTo(wx, wy + 4.4);
      ctx.lineTo(wx - 4.4, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Elder NPC
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(toX(elderPos.x), toY(elderPos.z), 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Active Healing Shrines (emerald cross)
    for (const sh of shrines) {
      if (sh.used) continue;
      const sx = toX(sh.position.x);
      const sy = toY(sh.position.z);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(sx - 3, sy - 1, 6, 2);
      ctx.fillRect(sx - 1, sy - 3, 2, 6);
    }

    // Unactivated Buff Altars (cyan/gold diamond)
    for (const al of altars) {
      if (al.activated) continue;
      const ax = toX(al.position.x);
      const ay = toY(al.position.z);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(ax, ay - 3.5);
      ctx.lineTo(ax + 3.5, ay);
      ctx.lineTo(ax, ay + 3.5);
      ctx.lineTo(ax - 3.5, ay);
      ctx.closePath();
      ctx.fill();
    }

    // Unopened chests
    for (const c of chests) {
      if (c.opened) continue;
      ctx.fillStyle = c.isGold ? '#fbbf24' : '#fde68a';
      ctx.fillRect(toX(c.position.x) - 2.4, toY(c.position.z) - 2.4, 4.8, 4.8);
    }

    // Active Next-Map Portal
    if (portalActive) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(toX(blueprint.portalPos.x), toY(blueprint.portalPos.z), 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pinned quest objectives, clamped to the radar rim so they always show a direction
    for (const m of questMarkers) {
      let dx = toX(m.x) - cx;
      let dy = toY(m.z) - cy;
      const d = Math.hypot(dx, dy);
      const maxR = radius - 8;
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + dy - 6);
      ctx.lineTo(cx + dx + 5, cy + dy);
      ctx.lineTo(cx + dx, cy + dy + 6);
      ctx.lineTo(cx + dx - 5, cy + dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Alive enemies + unstreamed distant camp/boss markers on radar
    for (const sp of pendingSpawns) {
      ctx.fillStyle = sp.kind === 'boss' ? '#f43f5e' : sp.kind === 'miniboss' ? '#c084fc' : sp.eliteAffix ? '#fb923c' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toX(sp.x), toY(sp.z), sp.kind === 'boss' ? 4.8 : sp.kind === 'miniboss' ? 3.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      ctx.fillStyle = e.archetype.isBoss
        ? '#f43f5e'
        : e.archetype.isMiniBoss
          ? '#c084fc'
          : e.eliteAffix
            ? '#fb923c'
            : '#ef4444';
      ctx.beginPath();
      ctx.arc(
        toX(e.position.x),
        toY(e.position.z),
        e.archetype.isBoss ? 4.8 : e.archetype.isMiniBoss ? 3.8 : e.eliteAffix ? 3.0 : 2.2,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Player arrow
    const px = toX(playerPos.x);
    const py = toY(playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(0, 5.5);
    ctx.lineTo(-3.8, -3.8);
    ctx.lineTo(3.8, -3.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  spawnFloatingNumber(worldPos: THREE.Vector3, text: string, color = '#ffffff', size = 18): void {
    const el = document.createElement('div');
    el.className = 'damage-float';
    el.textContent = text;
    el.style.color = color;
    el.style.fontSize = `${size}px`;
    this.worldLayer.appendChild(el);
    this.floatingTexts.push({
      el,
      worldPos: worldPos.clone(),
      age: 0,
      maxAge: 0.9,
    });
  }

  updateWorldOverlays(
    dt: number,
    camera: THREE.Camera,
    enemies: readonly EnemyEntity[],
    lockedEnemy: EnemyEntity | null = null
  ): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const proj = this.projVec;

    // Naraka / AAA Lock-On target reticle projected smoothly onto locked enemy chest!
    if (lockedEnemy && lockedEnemy.state !== 'dead') {
      proj
        .set(
          lockedEnemy.position.x,
          lockedEnemy.position.y + lockedEnemy.archetype.targetHeight * 0.58,
          lockedEnemy.position.z
        )
        .project(camera);
      if (proj.z <= 1) {
        this.lockReticleEl.classList.remove('hidden');
        this.lockReticleEl.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
        this.lockReticleEl.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
      } else {
        this.lockReticleEl.classList.add('hidden');
      }
    } else {
      this.lockReticleEl.classList.add('hidden');
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.age += dt;
      f.worldPos.y += dt * 1.45;
      if (f.age >= f.maxAge) {
        f.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      proj.copy(f.worldPos).project(camera);
      if (proj.z > 1) {
        f.el.style.display = 'none';
      } else {
        f.el.style.display = 'block';
        f.el.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
        f.el.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
        f.el.style.opacity = String(1 - f.age / f.maxAge);
      }
    }

    const activeIds = this.activeEnemyIds;
    activeIds.clear();
    const camPos = camera.position;
    for (const e of enemies) {
      if (e.state === 'dead' || e.archetype.isBoss) continue;
      // Fast distance check BEFORE creating DOM nodes or projecting 3D -> 2D!
      const dx = camPos.x - e.position.x;
      const dy = camPos.y - e.position.y;
      const dz = camPos.z - e.position.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      let rec = this.enemyBarMap.get(e.id);
      if (distSq > 26 * 26) {
        if (rec && rec.visible) {
          rec.el.style.display = 'none';
          rec.visible = false;
        }
        if (rec) activeIds.add(e.id);
        continue;
      }

      activeIds.add(e.id);
      if (!rec) {
        const bar = document.createElement('div');
        bar.className = 'enemy-hp-float';
        const nameCol = e.isHeartDemon ? '#c084fc' : e.archetype.isMiniBoss ? '#e879f9' : e.eliteAffix ? '#fdba74' : '#f8fafc';
        bar.innerHTML = `<div class="enemy-hp-name" style="color:${nameCol}"><span class="enemy-hp-label"></span><span class="enemy-aura-badge"></span></div><div class="enemy-hp-bar"><div class="enemy-hp-fill"></div></div><div class="enemy-posture-bar"><div class="enemy-posture-fill"></div></div>`;
        const nameLabel = bar.querySelector('.enemy-hp-label');
        if (nameLabel) nameLabel.textContent = e.displayName;
        this.worldLayer.appendChild(bar);
        rec = {
          el: bar,
          fillEl: bar.querySelector('.enemy-hp-fill') as HTMLElement,
          postureEl: bar.querySelector('.enemy-posture-fill') as HTMLElement | null,
          badgeEl: bar.querySelector('.enemy-aura-badge') as HTMLElement | null,
          lastWidth: '',
          lastPostureWidth: '',
          lastBroken: false,
          lastBadge: '',
          visible: true,
        };
        this.enemyBarMap.set(e.id, rec);
      }

      proj
        .set(e.position.x, e.position.y + e.archetype.targetHeight + 0.38, e.position.z)
        .project(camera);
      if (proj.z > 1) {
        if (rec.visible) {
          rec.el.style.display = 'none';
          rec.visible = false;
        }
      } else {
        if (!rec.visible) {
          rec.el.style.display = 'block';
          rec.visible = true;
        }
        rec.el.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
        rec.el.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
        const widthStr = `${Math.max(0, (e.hp / e.maxHp) * 100).toFixed(1)}%`;
        if (rec.lastWidth !== widthStr) {
          rec.fillEl.style.width = widthStr;
          rec.lastWidth = widthStr;
        }
        if (rec.postureEl) {
          const pStr = `${Math.min(100, (e.posture.posture / Math.max(1, e.posture.maxPosture)) * 100).toFixed(1)}%`;
          const isBroken = e.posture.brokenTimer > 0;
          if (rec.lastPostureWidth !== pStr) {
            rec.postureEl.style.width = pStr;
            rec.lastPostureWidth = pStr;
          }
          if (rec.lastBroken !== isBroken) {
            rec.postureEl.classList.toggle('broken', isBroken);
            rec.el.classList.toggle('posture-broken', isBroken);
            rec.lastBroken = isBroken;
          }
        }
        if (rec.badgeEl) {
          const auraIcon = e.auraElement ? ELEMENT_BADGES[e.auraElement].icon : '';
          const shredIcon = e.defShredTimer > 0 ? '💔' : '';
          const burnIcon = e.burningTimer > 0 ? '🔥' : '';
          const badgeStr = `${auraIcon}${shredIcon}${burnIcon}`;
          if (rec.lastBadge !== badgeStr) {
            rec.badgeEl.textContent = badgeStr;
            rec.lastBadge = badgeStr;
          }
        }
      }
    }

    for (const [id, rec] of this.enemyBarMap.entries()) {
      if (!activeIds.has(id)) {
        rec.el.remove();
        this.enemyBarMap.delete(id);
      }
    }
  }

  showToast(message: string): void {
    const dedupKey = message.replace(/[\d.,]+/g, '#').trim().slice(0, 40);
    const existingIdx = this.activeToasts.findIndex((t) => t.key === dedupKey);
    const removeToast = (entry: { key: string; el: HTMLDivElement; timer: number }) => {
      window.clearTimeout(entry.timer);
      entry.el.classList.add('toast-fade-out');
      window.setTimeout(() => entry.el.remove(), 180);
      const idx = this.activeToasts.indexOf(entry);
      if (idx >= 0) this.activeToasts.splice(idx, 1);
    };

    if (existingIdx >= 0) {
      const existing = this.activeToasts[existingIdx];
      existing.el.textContent = message;
      existing.el.classList.remove('toast-fade-out');
      window.clearTimeout(existing.timer);
      existing.timer = window.setTimeout(() => removeToast(existing), 2600);
      return;
    }

    // Minimalist strict cap: at most 4 sleek toast pills visible at once!
    while (this.activeToasts.length >= 4) {
      const oldest = this.activeToasts.shift()!;
      window.clearTimeout(oldest.timer);
      oldest.el.remove();
    }

    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    this.toastStack.appendChild(el);
    const entry = { key: dedupKey, el, timer: 0 };
    entry.timer = window.setTimeout(() => removeToast(entry), 2600);
    this.activeToasts.push(entry);
  }

  openMapCompassModal(
    player: PlayerState,
    blueprint: DungeonBlueprint,
    unlockedWaypoints: ReadonlySet<string> = new Set(['wp-sanctuary']),
    currentZoneId: OpenWorldRegionId = 'sanctuary',
    localWaypoints: readonly WaypointInstance[] = [],
    radarData?: WorldMapRadarData
  ): void {
    let chosenDiff: DifficultyId = player.difficulty;
    const isOpenWorld = blueprint.mapId === 0;
    // Blade & Soul World Map mechanic: default to Full Continent World Map ('world'),
    // Left-Click a region to drill down into Region Detailed Map ('region'), Right-Click anywhere to zoom back out!
    let viewLevel: WorldMapViewLevel = 'world';
    let inspectedZoneId: OpenWorldRegionId = currentZoneId;
    let zoom = 1.0;
    let panX = 0;
    let panY = 0;
    let hoveredTarget: MapHitTarget | null = null;
    let hitTargets: MapHitTarget[] = [];
    const filters: WorldMapFilterState = {
      waypoints: true,
      bosses: true,
      chests: true,
      shrines: true,
      islands: true,
      rivers: true,
    };

    const redrawCanvas = () => {
      const canvas = this.modalEl.querySelector('#bns-world-canvas') as HTMLCanvasElement | null;
      if (!canvas) return;
      if (viewLevel === 'world') {
        hitTargets = renderContinentWorldMap(canvas, {
          currentZoneId,
          isOpenWorld,
          selectedZoneId: inspectedZoneId,
          hoveredId: hoveredTarget?.id ?? null,
          unlockedWaypoints,
          zoom,
          panX,
          panY,
        });
      } else if (viewLevel === 'region') {
        hitTargets = renderRegionDetailedMap(canvas, {
          zoneId: inspectedZoneId,
          isCurrentZone: isOpenWorld && inspectedZoneId === currentZoneId,
          isOpenWorld,
          blueprint,
          localWaypoints,
          unlockedWaypoints,
          radarData,
          filters,
          hoveredId: hoveredTarget?.id ?? null,
          zoom,
          panX,
          panY,
        });
      }
      const zoomLbl = this.modalEl.querySelector('#bns-zoom-label');
      if (zoomLbl) zoomLbl.textContent = `${Math.round(zoom * 100)}%`;
    };

    const render = () => {
      const regionInfo = getOpenWorldRegion(inspectedZoneId);
      const coordTag = radarData
        ? `(${Math.round(radarData.playerPos.x)}, ${Math.round(radarData.playerPos.z)})`
        : '(0, 0)';

      const plateaus = getZonePlateaus(inspectedZoneId);
      const wpButtons =
        isOpenWorld && inspectedZoneId === currentZoneId && localWaypoints.length > 0
          ? localWaypoints.map((w) => ({ id: w.id, name: w.name, unlocked: w.unlocked }))
          : [
              { id: `wp-${inspectedZoneId}`, name: `${regionInfo.name} · Trạm Trung Tâm`, unlocked: true },
              ...plateaus.map((pl, idx) => ({
                id: `wp-${inspectedZoneId}-p${idx + 1}`,
                name: pl.name,
                unlocked: unlockedWaypoints.has(`wp-${inspectedZoneId}-p${idx + 1}`),
              })),
            ];

      const mapStageHtml =
        viewLevel === 'realm'
          ? `<div class="bns-realm-stage">
               <div class="bns-realm-hero">
                 <div style="font-size:12px;color:#38bdf8;font-weight:800;letter-spacing:1.6px">LA BÀN TRUYỀN TỐNG BÍ CẢNH · 1 → 9,999 TẦNG</div>
                 <h3 style="margin:6px 0 4px;font-size:24px;color:#fde68a">Tháp Bí Cảnh Vô Tận</h3>
                 <p style="margin:0 0 14px;color:#cbd5e1;font-size:13px">Tầng cao nhất đã vượt qua: <strong style="color:#fbbf24">Tầng #${player.highestMapCleared}</strong> · Chọn tầng hoặc loại địa hình để truyền tống ngay.</p>
                 <div class="map-input-row" style="max-width:440px;margin:0 auto 12px">
                   <input id="compass-map-input" class="map-input" type="number" min="1" max="${MAX_MAP_ID}" value="${Math.min(MAX_MAP_ID, Math.max(1, player.currentMapId + 1))}" />
                   <button id="compass-go" class="btn-primary" style="padding:10px 24px">⚡ Vào Bí Cảnh</button>
                 </div>
                 <div style="display:flex;gap:10px;max-width:440px;margin:0 auto 16px">
                   <button id="compass-next-outdoor" class="btn-secondary" style="flex:1;border-color:#34d399;color:#6ee7b7">🏔️ Bí Cảnh Núi Rừng</button>
                   <button id="compass-next-dungeon" class="btn-secondary" style="flex:1;border-color:#f43f5e;color:#fda4af">🏛️ Bí Cảnh Cổ Điện</button>
                 </div>
                 <div class="preset-grid" style="max-width:620px;margin:0 auto">
                   <button class="preset-btn map-preset" data-map="1">🏔️ T1 Tiên Sơn</button>
                   <button class="preset-btn map-preset" data-map="2">🌸 T2 Đào Hoa</button>
                   <button class="preset-btn map-preset" data-map="3">🏛️ T3 Ma Quật</button>
                   <button class="preset-btn map-preset" data-map="4">❄️ T4 Tuyết Sơn</button>
                   <button class="preset-btn map-preset" data-map="5">🎋 T5 Rừng Trúc</button>
                   <button class="preset-btn map-preset" data-map="7">🌋 T7 Hỏa Sơn</button>
                   <button class="preset-btn map-preset" data-map="8">⚡ T8 Lôi Đỉnh</button>
                   <button class="preset-btn map-preset" data-map="rand">🎲 Ngẫu Nhiên</button>
                 </div>
               </div>
             </div>`
          : `<div class="bns-map-stage" id="bns-map-stage">
               <canvas id="bns-world-canvas" class="bns-world-canvas" width="940" height="580"></canvas>
               <div id="bns-map-tooltip" class="bns-map-tooltip hidden"></div>
               <div class="bns-zoom-controls">
                 ${viewLevel === 'region' ? `<button id="bns-zoom-out-world" class="bns-ctrl-btn bns-ctrl-gold">⬅️ Bản Đồ Thế Giới (Chuột Phải)</button>` : ''}
                 <button id="bns-zoom-minus" class="bns-ctrl-btn" title="Thu nhỏ">−</button>
                 <span id="bns-zoom-label" class="bns-zoom-label">${Math.round(zoom * 100)}%</span>
                 <button id="bns-zoom-plus" class="bns-ctrl-btn" title="Phóng to">+</button>
                 <button id="bns-zoom-reset" class="bns-ctrl-btn" title="Đưa về mặc định">⟲</button>
               </div>
               <div class="bns-stage-hint">
                 ${
                   viewLevel === 'world'
                     ? '🖱️ <strong>Nhấp Trái</strong> vào vùng để mở Bản Đồ Chi Tiết · <strong>Nhấp Đúp</strong> để Truyền Tống ngay · <strong>Kéo / Lăn chuột</strong> để di chuyển & phóng to'
                     : '🖱️ <strong>Nhấp Trái</strong> vào Điểm Truyền Tống (◆) để Độn Địa · <strong>Nhấp Phải</strong> bất kỳ đâu để thu nhỏ về Bản Đồ Thế Giới'
                 }
               </div>
             </div>`;

      this.modalEl.innerHTML = `
        <div class="modal-card bns-world-map-modal">
          <div class="bns-map-header">
            <div class="bns-map-tabs">
              <button class="bns-tab ${viewLevel === 'world' ? 'active' : ''}" data-view="world">🌏 Bản Đồ Thế Giới</button>
              <button class="bns-tab ${viewLevel === 'region' ? 'active' : ''}" data-view="region">🗺️ Khu Vực: ${regionInfo.name}</button>
              <button class="bns-tab ${viewLevel === 'realm' ? 'active' : ''}" data-view="realm">🏛️ Bí Cảnh 9.999 Tầng</button>
            </div>
            <div class="bns-header-right">
              <span class="bns-coord-pill">📍 ${isOpenWorld ? getOpenWorldRegion(currentZoneId).name : `Tầng #${blueprint.mapId}`} · ${coordTag}</span>
              <button id="m-close" class="bns-close-btn" title="Đóng Bản Đồ (M / Esc)">✕ Đóng [M]</button>
            </div>
          </div>

          <div class="bns-map-body">
            ${mapStageHtml}
            <div class="bns-map-sidebar">
              <div class="bns-side-section">
                <div class="bns-side-label">KHU VỰC ĐANG CHỌN</div>
                <div class="bns-region-name">${regionInfo.name}</div>
                <div class="bns-region-sub">${regionInfo.subtitle}</div>
                <div class="bns-region-stats">
                  <span>⚔️ ${regionInfo.recommendedLevel}</span>
                  <span>✨ ${regionInfo.recommendedRealm}</span>
                  ${regionInfo.bossName ? `<span>☠️ ${regionInfo.bossName}</span>` : ''}
                </div>
                <div class="bns-side-actions">
                  ${
                    viewLevel === 'world'
                      ? `<button id="bns-open-region" class="btn-secondary" style="width:100%">🔍 Xem Bản Đồ Chi Tiết</button>`
                      : ''
                  }
                  <button id="bns-windstride-region" class="btn-primary" style="width:100%">🌀 Truyền Tống Tới ${regionInfo.name}</button>
                </div>
              </div>

              <div class="bns-side-section">
                <div class="bns-side-label">ĐỘ KHÓ THẾ GIỚI</div>
                <div class="diff-pill-row" id="compass-diff-row" style="margin-bottom:0">
                  ${(['pham_nhan', 'tu_la', 'dia_nguc'] as DifficultyId[])
                    .map(
                      (id) =>
                        `<button class="diff-pill ${id === chosenDiff ? 'active' : ''}" data-diff="${id}" title="${DIFFICULTIES[id].description}">${DIFFICULTIES[id].label}</button>`
                    )
                    .join('')}
                </div>
              </div>

              <div class="bns-side-section">
                <div class="bns-side-label">🌀 ĐIỂM TRUYỀN TỐNG (WINDSTRIDE)</div>
                <div class="bns-wp-list">
                  ${wpButtons
                    .map(
                      (w) =>
                        `<button class="bns-wp-item ow-wp-btn" data-wp="${w.id}" data-zone="${inspectedZoneId}">
                           <span>${w.unlocked ? '🌀' : '🧭'} ${w.name.replace(/^.*?·\s*/, '')}</span>
                           <small>${w.unlocked ? 'Độn Địa' : 'Tới Vùng'}</small>
                         </button>`
                    )
                    .join('')}
                </div>
              </div>

              ${
                viewLevel === 'region'
                  ? `<div class="bns-side-section">
                       <div class="bns-side-label">BỘ LỌC KÝ HIỆU (BLADE &amp; SOUL)</div>
                       <div class="bns-filter-grid">
                         <label class="bns-filter-chk"><input type="checkbox" data-flt="waypoints" ${filters.waypoints ? 'checked' : ''} /> 🌀 Điểm TP</label>
                         <label class="bns-filter-chk"><input type="checkbox" data-flt="bosses" ${filters.bosses ? 'checked' : ''} /> ☠️ Boss</label>
                         <label class="bns-filter-chk"><input type="checkbox" data-flt="chests" ${filters.chests ? 'checked' : ''} /> 📦 Rương</label>
                         <label class="bns-filter-chk"><input type="checkbox" data-flt="shrines" ${filters.shrines ? 'checked' : ''} /> ⛩️ Miếu</label>
                         <label class="bns-filter-chk"><input type="checkbox" data-flt="islands" ${filters.islands ? 'checked' : ''} /> ☁️ Tiên Đảo</label>
                         <label class="bns-filter-chk"><input type="checkbox" data-flt="rivers" ${filters.rivers ? 'checked' : ''} /> 🌉 Cầu Đỏ</label>
                       </div>
                     </div>`
                  : `<div class="bns-side-section">
                       <div class="bns-side-label">6 TIÊN VỰC ĐẠI LỤC</div>
                       <div class="bns-quick-zones">
                         ${OPEN_WORLD_REGIONS.map(
                           (r) =>
                             `<button class="bns-qzone-btn ${r.id === inspectedZoneId ? 'active' : ''}" data-qzone="${r.id}">
                                <span>T${r.tierLevel} · ${r.name}</span>
                                <small>${r.recommendedLevel}</small>
                              </button>`
                         ).join('')}
                       </div>
                     </div>`
              }
            </div>
          </div>
        </div>
      `;

      // Bind Tabs
      this.modalEl.querySelectorAll('.bns-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewLevel = btn.getAttribute('data-view') as WorldMapViewLevel;
          zoom = 1.0;
          panX = 0;
          panY = 0;
          hoveredTarget = null;
          render();
        });
      });

      this.modalEl.querySelector('#m-close')!.addEventListener('click', () => this.cb.onCloseModal());

      this.modalEl.querySelector('#bns-open-region')?.addEventListener('click', () => {
        viewLevel = 'region';
        zoom = 1.0;
        panX = 0;
        panY = 0;
        hoveredTarget = null;
        render();
      });

      this.modalEl.querySelector('#bns-windstride-region')?.addEventListener('click', () => {
        this.cb.onFastTravelWaypoint(`wp-${inspectedZoneId}`, chosenDiff);
      });

      this.modalEl.querySelectorAll('.bns-qzone-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          inspectedZoneId = btn.getAttribute('data-qzone') as OpenWorldRegionId;
          render();
        });
      });

      this.modalEl.querySelectorAll('.ow-wp-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const wpId = btn.getAttribute('data-wp') || `wp-${inspectedZoneId}`;
          this.cb.onFastTravelWaypoint(wpId, chosenDiff);
        });
      });

      this.modalEl.querySelectorAll('#compass-diff-row .diff-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          chosenDiff = btn.getAttribute('data-diff') as DifficultyId;
          render();
        });
      });

      this.modalEl.querySelectorAll<HTMLInputElement>('.bns-filter-chk input').forEach((chk) => {
        chk.addEventListener('change', () => {
          const key = chk.getAttribute('data-flt') as keyof WorldMapFilterState;
          if (key) filters[key] = chk.checked;
          redrawCanvas();
        });
      });

      // Realm tab controls
      this.modalEl.querySelector('#compass-go')?.addEventListener('click', () => {
        const input = this.modalEl.querySelector('#compass-map-input') as HTMLInputElement;
        const target = Math.max(1, Math.min(MAX_MAP_ID, parseInt(input.value, 10) || 1));
        this.cb.onWarpToMap(target, chosenDiff);
      });
      this.modalEl.querySelector('#compass-next-outdoor')?.addEventListener('click', () => {
        this.cb.onWarpToMap(findNextMapByEnvironment(Math.max(1, player.currentMapId), 'outdoor'), chosenDiff);
      });
      this.modalEl.querySelector('#compass-next-dungeon')?.addEventListener('click', () => {
        this.cb.onWarpToMap(findNextMapByEnvironment(Math.max(1, player.currentMapId), 'dungeon'), chosenDiff);
      });
      this.modalEl.querySelectorAll('.map-preset').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-map');
          const target = val === 'rand' ? 1 + Math.floor(Math.random() * MAX_MAP_ID) : parseInt(val || '1', 10);
          this.cb.onWarpToMap(target, chosenDiff);
        });
      });

      // Interactive Pan, Wheel Zoom, Hover Tooltip, Click Drill-Down & Right-Click Zoom-Out (Blade & Soul!)
      const canvas = this.modalEl.querySelector('#bns-world-canvas') as HTMLCanvasElement | null;
      const tooltip = this.modalEl.querySelector('#bns-map-tooltip') as HTMLElement | null;
      if (canvas) {
        redrawCanvas();

        const getCanvasPoint = (e: MouseEvent): [number, number] => {
          const rect = canvas.getBoundingClientRect();
          return [
            ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
            ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
          ];
        };

        const findHit = (cx: number, cy: number): MapHitTarget | null => {
          for (let i = hitTargets.length - 1; i >= 0; i--) {
            const t = hitTargets[i];
            if (Math.hypot(cx - t.x, cy - t.y) <= t.radius) return t;
          }
          return null;
        };

        let dragging = false;
        let movedDist = 0;
        let lastX = 0;
        let lastY = 0;

        canvas.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          dragging = true;
          movedDist = 0;
          lastX = e.clientX;
          lastY = e.clientY;
        });

        canvas.addEventListener('mousemove', (e) => {
          if (dragging) {
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            movedDist += Math.hypot(dx, dy);
            lastX = e.clientX;
            lastY = e.clientY;
            panX = THREE.MathUtils.clamp(panX + dx, -360, 360);
            panY = THREE.MathUtils.clamp(panY + dy, -240, 240);
            redrawCanvas();
            return;
          }
          const [mx, my] = getCanvasPoint(e);
          const hit = findHit(mx, my);
          const changed = (hit?.id ?? null) !== (hoveredTarget?.id ?? null);
          hoveredTarget = hit;
          canvas.style.cursor = hit ? 'pointer' : 'grab';
          if (tooltip) {
            if (hit) {
              const rect = canvas.getBoundingClientRect();
              tooltip.textContent = '';
              const titleEl = document.createElement('strong');
              titleEl.textContent = hit.label;
              tooltip.appendChild(titleEl);
              if (hit.sublabel) {
                const subEl = document.createElement('div');
                subEl.textContent = hit.sublabel;
                tooltip.appendChild(subEl);
              }
              tooltip.style.left = `${Math.min(rect.width - 230, Math.max(12, e.clientX - rect.left + 14))}px`;
              tooltip.style.top = `${Math.min(rect.height - 64, Math.max(12, e.clientY - rect.top + 14))}px`;
              tooltip.classList.remove('hidden');
            } else {
              tooltip.classList.add('hidden');
            }
          }
          if (changed) redrawCanvas();
        });

        window.addEventListener(
          'mouseup',
          () => {
            dragging = false;
          },
          { passive: true }
        );

        canvas.addEventListener('click', (e) => {
          if (movedDist > 6) return;
          const [mx, my] = getCanvasPoint(e);
          const hit = findHit(mx, my);
          if (!hit) return;
          if (hit.kind === 'region') {
            inspectedZoneId = hit.zoneId;
            viewLevel = 'region';
            zoom = 1.0;
            panX = 0;
            panY = 0;
            hoveredTarget = null;
            render();
          } else if (hit.kind === 'portal') {
            inspectedZoneId = hit.zoneId;
            zoom = 1.0;
            panX = 0;
            panY = 0;
            hoveredTarget = null;
            render();
          } else if (hit.kind === 'waypoint') {
            this.cb.onFastTravelWaypoint(hit.id, chosenDiff);
          }
        });

        canvas.addEventListener('dblclick', (e) => {
          const [mx, my] = getCanvasPoint(e);
          const hit = findHit(mx, my);
          if (hit && hit.kind === 'region') {
            this.cb.onFastTravelWaypoint(`wp-${hit.zoneId}`, chosenDiff);
          }
        });

        // Iconic Blade & Soul Right-Click to Zoom Out from Region Map -> Continent World Map!
        canvas.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (viewLevel === 'region') {
            viewLevel = 'world';
            zoom = 1.0;
            panX = 0;
            panY = 0;
            hoveredTarget = null;
            render();
          }
        });

        canvas.addEventListener(
          'wheel',
          (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.14 : 0.88;
            zoom = THREE.MathUtils.clamp(zoom * factor, 0.85, 2.4);
            redrawCanvas();
          },
          { passive: false }
        );

        this.modalEl.querySelector('#bns-zoom-out-world')?.addEventListener('click', () => {
          viewLevel = 'world';
          zoom = 1.0;
          panX = 0;
          panY = 0;
          hoveredTarget = null;
          render();
        });
        this.modalEl.querySelector('#bns-zoom-plus')?.addEventListener('click', () => {
          zoom = Math.min(2.4, zoom * 1.18);
          redrawCanvas();
        });
        this.modalEl.querySelector('#bns-zoom-minus')?.addEventListener('click', () => {
          zoom = Math.max(0.85, zoom / 1.18);
          redrawCanvas();
        });
        this.modalEl.querySelector('#bns-zoom-reset')?.addEventListener('click', () => {
          zoom = 1.0;
          panX = 0;
          panY = 0;
          redrawCanvas();
        });
      }
    };

    render();
    this.modalEl.classList.remove('hidden');
  }

  openElderModal(
    player: PlayerState,
    quest: QuestState,
    elderInfo?: { name: string; title: string; gender: 'female' | 'male'; greeting: string },
    pillPrice = 25
  ): void {
    const bt = canAttemptBreakthrough(player);
    const atk = computePlayerAttack(player);
    const def = computePlayerDefense(player);
    const realm = REALMS[player.realmIndex];
    const obj = getQuestObjective(quest);
    const heading = elderInfo
      ? `${elderInfo.gender === 'female' ? '♀' : '♂'} ${elderInfo.name}`
      : `Trưởng Lão Thanh Vân Tông`;
    const quote = elderInfo
      ? elderInfo.greeting
      : `Mục tiêu hiện tại: ${obj.description}`;

    const heroDefs = Object.values(HERO_CLASSES);
    const totalHeroes = heroDefs.length;
    const femaleCount = heroDefs.filter((h) => h.gender === 'female').length;
    const maleCount = totalHeroes - femaleCount;

    this.modalEl.innerHTML = `
      <div class="modal-card">
        <h2>${heading}</h2>
        <p>"${quote}"<br/><span style="color:#94a3b8;font-size:12.5px">Đệ tử <strong>${HERO_CLASSES[player.classId].heroName}</strong> · Cảnh giới <strong>${realm.name}</strong> (Công ${atk} · Thủ ${def} · Đao Ý ${Math.floor(player.bladeSpirit)}/100)</span></p>
        <div class="modal-grid">
          <button id="m-breakthrough" class="modal-action">
            <strong>⚡ Đột Phá Cảnh Giới</strong>
            <span>${bt.reason}</span>
          </button>
          <button id="m-buy-pill" class="modal-action">
            <strong>🧪 Mua Trúc Cơ Đan (${pillPrice} Linh Thạch)</strong>
            <span>Hiện có: ${player.pills} Đan Dược · ${player.spiritStones} Linh Thạch</span>
          </button>
          <button id="m-squad-open" class="modal-action">
            <strong>👥 Đội Hình ${totalHeroes} Nhân Vật (${femaleCount} Nữ · ${maleCount} Nam)</strong>
            <span>Bikini, Hở Eo, Quần Ngắn, Kimono, Hán Phục &amp; Nạp .VRM [U]</span>
          </button>
          <button id="m-compass" class="modal-action">
            <strong>🗺️ Sơ Đồ 6 Đại Vùng & 9,999 Bí Cảnh [N]</strong>
            <span>Xem bản đồ tiến cấp T1→T6, dịch chuyển nhanh & đổi Độ Khó</span>
          </button>
          <button id="m-save-open" class="modal-action">
            <strong>💾 Lưu / Tải Tiến Trình (3 Ô Lưu) [P]</strong>
            <span>Lưu tọa độ 3D, đội hình, cảnh giới & xuất file JSON</span>
          </button>
          <button id="m-cls-hanfu" class="modal-action">
            <strong>🏮 Đổi nhanh sang Mộ Dung Cẩm (♀ Hán Phục)</strong>
            <span>Nữ Hán Phục Đỏ Vàng · Thiên Tinh Nham Sư hộ thuẫn bất hoại</span>
          </button>
        </div>
        <div style="display:flex;gap:10px">
          <button id="m-close" class="btn-primary" style="flex:1">Tiếp Tục Chiến Đấu (Esc)</button>
          <button id="m-title" class="btn-secondary">Về Màn Hình Chính</button>
        </div>
      </div>
    `;
    this.modalEl.classList.remove('hidden');

    this.modalEl.querySelector('#m-breakthrough')!.addEventListener('click', () => this.cb.onElderBreakthrough());
    this.modalEl.querySelector('#m-buy-pill')!.addEventListener('click', () => this.cb.onElderBuyPill());
    this.modalEl.querySelector('#m-squad-open')!.addEventListener('click', () => this.cb.onOpenSquadModal());
    this.modalEl.querySelector('#m-save-open')!.addEventListener('click', () => this.cb.onOpenSaveModal());
    this.modalEl.querySelector('#m-cls-hanfu')!.addEventListener('click', () => this.cb.onElderSwitchClass('NhamSu'));
    this.modalEl.querySelector('#m-compass')!.addEventListener('click', () => this.cb.onOpenMapCompass());
    this.modalEl.querySelector('#m-title')!.addEventListener('click', () => this.cb.onReturnTitle());
    this.modalEl.querySelector('#m-close')!.addEventListener('click', () => this.cb.onCloseModal());
  }

  openEndModal(victory: boolean, player: PlayerState): void {
    const isOpenWorld = player.currentMapId === 0;
    const nextMap = Math.min(MAX_MAP_ID, Math.max(1, player.currentMapId + 1));
    this.modalEl.innerHTML = `
      <div class="modal-card" style="text-align:center">
        <h2>${victory ? `🏆 ĐẠI THẮNG TẦNG #${player.currentMapId}!` : '💀 TRỌNG THƯƠNG RÚT LUI'}</h2>
        <p>${
          victory
            ? `${HERO_CLASSES[player.classId].heroName} đã trảm Boss Tầng #${player.currentMapId} ở cảnh giới ${REALMS[player.realmIndex].name} (Cấp ${player.level})! Truyền Tống Trận tới Tầng #${nextMap} đã mở!`
            : isOpenWorld
              ? `Linh lực cạn kiệt khi du ngoạn Đại Lục Thanh Vân! Trưởng Lão đã dùng Truyền Tống Phù đưa ngươi hồi sinh về Thanh Vân Sơn Môn (giữ nguyên cấp độ & Linh Thạch).`
              : `Linh lực cạn kiệt tại Tầng #${player.currentMapId}! Trưởng Lão đã dùng Truyền Tống Phù đưa ngươi hồi sinh về đầu tầng (giữ nguyên cấp độ & Linh Thạch).`
        }</p>
        <div style="display:flex;gap:12px;justify-content:center;margin-top:16px">
          <button id="m-end-primary" class="btn-primary">${victory ? `Tiến Vào Tầng #${nextMap} Ngay!` : isOpenWorld ? 'Hồi Sinh Tại Thanh Vân Sơn Môn' : 'Hồi Sinh Tại Đầu Tầng'}</button>
          <button id="m-end-compass" class="btn-secondary">${victory ? 'Mở Bản Đồ / Về Thế Giới Mở' : 'Mở Bản Đồ / Hạ Độ Khó'}</button>
        </div>
      </div>
    `;
    this.modalEl.classList.remove('hidden');
    this.modalEl.querySelector('#m-end-primary')!.addEventListener('click', () => {
      if (victory) this.cb.onWarpToMap(nextMap, player.difficulty);
      else this.cb.onRespawn();
    });
    this.modalEl.querySelector('#m-end-compass')!.addEventListener('click', () => this.cb.onOpenMapCompass());
  }

  openSquadModal(
    activeSquad: readonly HeroClassId[],
    roster: Record<HeroClassId, PartyMemberState>,
    activeClassId: HeroClassId
  ): void {
    let selectedSlot = 0;
    let genderFilter: 'all' | 'female' | 'male' = 'all';

    const render = () => {
      const slotPills = [0, 1, 2, 3]
        .map((idx) => {
          const cid = activeSquad[idx];
          const hero = cid ? HERO_CLASSES[cid] : null;
          const badge = hero ? ELEMENT_BADGES[hero.element] : null;
          return `<button class="squad-slot-pill ${idx === selectedSlot ? 'selected' : ''}" data-slot-idx="${idx}">
            [F${idx + 1}] ${badge ? badge.icon : ''} ${hero ? hero.heroName : 'Trống'}
          </button>`;
        })
        .join('');

      const filteredIds = ALL_HERO_IDS.filter((cid) =>
        genderFilter === 'all' ? true : HERO_CLASSES[cid].gender === genderFilter
      );
      const femaleCount = ALL_HERO_IDS.filter((cid) => HERO_CLASSES[cid].gender === 'female').length;
      const maleCount = ALL_HERO_IDS.length - femaleCount;

      const heroCards = filteredIds
        .map((cid) => {
          const hero = HERO_CLASSES[cid];
          const badge = ELEMENT_BADGES[hero.element];
          const slotIdx = activeSquad.indexOf(cid);
          const m = roster[cid];
          const gPill =
            hero.gender === 'female'
              ? `<span class="gender-pill female">♀ Nữ</span>`
              : `<span class="gender-pill male">♂ Nam</span>`;
          return `<div class="squad-hero-card ${slotIdx >= 0 ? 'in-squad' : ''}" data-hero-id="${cid}" role="button" tabindex="0">
          <div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:12.5px;gap:4px">
            <span>${badge.icon} ${hero.heroName} ${gPill} ${cid === activeClassId ? '★' : ''}</span>
            <span style="display:flex;align-items:center;gap:5px">
              <button class="vrm-mini-btn squad-vrm-upload" data-hero-id="${cid}" title="Nạp file .VRM riêng (Bikini / VRoid Hub / Booth) cho ${hero.heroName}">📂 .VRM</button>
              <span style="font-size:10.5px;color:${slotIdx >= 0 ? '#fde047' : badge.colorCss}">${slotIdx >= 0 ? `F${slotIdx + 1}` : badge.label}</span>
            </span>
          </div>
          <div style="font-size:10.5px;color:#94a3b8">${hero.styleTag} · ${hero.title}</div>
          <div style="font-size:10.5px;color:#cbd5e1">${hero.skills.map((s) => `${s.icon}${s.name}`).join(' · ')}</div>
          <div style="font-size:11px;font-weight:700;color:${hero.ultimate.colorCss}">[4] ${hero.ultimate.icon} ${hero.ultimate.name}</div>
          <div style="font-size:10.5px;color:#86efac">HP: ${m ? `${Math.ceil(m.hp)}/${m.maxHp}` : hero.baseHp}</div>
        </div>`;
        })
        .join('');

      const activeSlotHeroId = activeSquad[selectedSlot] ?? activeClassId;
      const activeSlotHero = HERO_CLASSES[activeSlotHeroId];

      this.modalEl.innerHTML = `
        <div class="modal-card" style="max-width:800px">
          <h2>👥 Đội Hình ${ALL_HERO_IDS.length} Nhân Vật (${femaleCount} Nữ Hiệp · ${maleCount} Nam Hiệp)</h2>
          <p style="margin-bottom:8px">Chọn ô <strong>[F1]–[F4]</strong> bên dưới rồi bấm chọn nhân vật (đủ phong cách Mùa Hè, Nhật Bản Kimono, Trung Quốc Hán Phục &amp; Hoa Tiên). Hỗ trợ <strong>📂 Nạp file .VRM</strong> (VRoid Hub / Booth — cả VRM 0.x &amp; VRM 1.0) cho từng nhân vật!</p>
          <div class="squad-slot-bar">${slotPills}</div>
          <div class="diff-pill-row" style="margin-bottom:8px">
            <button class="diff-pill squad-filter ${genderFilter === 'all' ? 'active' : ''}" data-filter="all">Tất Cả (${ALL_HERO_IDS.length})</button>
            <button class="diff-pill squad-filter ${genderFilter === 'female' ? 'active' : ''}" data-filter="female">♀ Nữ Hiệp (${femaleCount})</button>
            <button class="diff-pill squad-filter ${genderFilter === 'male' ? 'active' : ''}" data-filter="male">♂ Nam Hiệp (${maleCount})</button>
          </div>
          <div class="squad-grid" style="max-height:340px;overflow-y:auto">${heroCards}</div>
          <input id="squad-vrm-file" type="file" accept=".vrm,.glb" style="display:none" />
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            <button id="m-squad-vrm-pick" class="btn-secondary" style="border-color:#f472b6;color:#fbcfe8">📂 Nạp .VRM Cho ${activeSlotHero.heroName}</button>
            <button id="m-squad-vrm-reset" class="btn-secondary" title="Khôi phục model 3D mặc định cho ${activeSlotHero.heroName}">↺ Model Gốc</button>
            <button id="m-squad-close" class="btn-primary" style="flex:1">Xác Nhận &amp; Chiến Đấu (Esc)</button>
          </div>
        </div>
      `;

      const vrmInput = this.modalEl.querySelector('#squad-vrm-file') as HTMLInputElement;
      let vrmTargetHero: HeroClassId = activeSlotHeroId;

      this.modalEl.querySelectorAll('.squad-slot-pill').forEach((el) => {
        el.addEventListener('click', () => {
          selectedSlot = Number(el.getAttribute('data-slot-idx') || 0);
          render();
        });
      });

      this.modalEl.querySelectorAll('.squad-filter').forEach((el) => {
        el.addEventListener('click', () => {
          genderFilter = (el.getAttribute('data-filter') as 'all' | 'female' | 'male') || 'all';
          render();
        });
      });

      this.modalEl.querySelectorAll('.squad-vrm-upload').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          vrmTargetHero = btn.getAttribute('data-hero-id') as HeroClassId;
          vrmInput.value = '';
          vrmInput.click();
        });
      });

      this.modalEl.querySelectorAll('.squad-hero-card').forEach((el) => {
        el.addEventListener('click', () => {
          const heroId = el.getAttribute('data-hero-id') as HeroClassId;
          this.cb.onSetSquadSlot(selectedSlot, heroId);
        });
      });

      this.modalEl.querySelector('#m-squad-vrm-pick')!.addEventListener('click', () => {
        vrmTargetHero = activeSlotHeroId;
        vrmInput.value = '';
        vrmInput.click();
      });

      this.modalEl.querySelector('#m-squad-vrm-reset')!.addEventListener('click', () => {
        this.cb.onRestoreDefaultVrm(activeSlotHeroId);
      });

      vrmInput.addEventListener('change', () => {
        const f = vrmInput.files?.[0];
        if (!f) return;
        f.arrayBuffer().then((buf) => {
          this.cb.onLoadCustomVrm(vrmTargetHero, buf, f.name);
        });
      });

      this.modalEl.querySelector('#m-squad-close')!.addEventListener('click', () => this.cb.onCloseModal());
    };

    render();
    this.modalEl.classList.remove('hidden');
  }

  openSaveManagerModal(slots: readonly SaveSlotSummary[], activeSlot: SaveSlotId, canSaveNow: boolean): void {
    const fmtTime = (sec = 0) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}p ${String(s).padStart(2, '0')}s`;
    };
    const fmtDate = (iso?: string) => {
      if (!iso) return '';
      try {
        return new Date(iso).toLocaleString('vi-VN');
      } catch {
        return iso;
      }
    };

    this.modalEl.innerHTML = `
      <div class="modal-card" style="max-width:700px">
        <h2>💾 Quản Lý Lưu Tiến Trình (3 Ô Lưu + Tự Động Lưu Mỗi 30 Giây)</h2>
        <p style="margin-bottom:8px">Lưu trọn vẹn vị trí 3D, đại vùng, đội hình 4 nhân vật, trạng thái cả 53 nhân vật, cảnh giới, Điểm Truyền Tống &amp; rương báu. Hỗ trợ xuất/nhập file <code>.json</code> để sao lưu ra máy.</p>
        <div class="save-slot-list"></div>
        <input id="save-import-file" type="file" accept=".json,application/json" style="display:none" />
        <div style="display:flex;gap:10px;margin-top:10px">
          <button id="m-save-close" class="btn-primary" style="flex:1">Đóng (Esc)</button>
        </div>
      </div>
    `;
    this.modalEl.classList.remove('hidden');

    const slotList = this.modalEl.querySelector('.save-slot-list') as HTMLDivElement;
    const fileInput = this.modalEl.querySelector('#save-import-file') as HTMLInputElement;
    let importTargetSlot: SaveSlotId = 1;

    for (const s of slots) {
      const card = document.createElement('div');
      card.className = `save-slot-card ${s.slot === activeSlot ? 'active-slot' : ''}`;

      const infoWrap = document.createElement('div');
      const header = document.createElement('div');
      header.style.cssText = 'font-size:11px;font-weight:800;color:#fbbf24;margin-bottom:2px';
      header.textContent = `Ô LƯU #${s.slot} ${s.slot === activeSlot ? '· ĐANG DÙNG (AUTO-SAVE)' : ''}`;
      infoWrap.appendChild(header);

      if (s.empty) {
        const emptyEl = document.createElement('div');
        emptyEl.style.cssText = 'color:#94a3b8;font-size:12.5px';
        emptyEl.textContent = 'Ô lưu trống — Chưa có dữ liệu';
        infoWrap.appendChild(emptyEl);
      } else {
        const titleEl = document.createElement('div');
        titleEl.style.cssText = 'font-weight:800;font-size:14px;color:#f8fafc';
        titleEl.textContent = `${s.heroName ?? ''} · ${s.realmName ?? ''} (Cấp ${s.level ?? 1})`;
        infoWrap.appendChild(titleEl);

        const zoneEl = document.createElement('div');
        zoneEl.style.cssText = 'font-size:12px;color:#38bdf8';
        zoneEl.textContent = `📍 ${s.zoneLabel ?? ''} · 👥 Đội ${s.squadCount ?? 4} Nữ Tu · ⏱️ ${fmtTime(s.playTimeSeconds)}`;
        infoWrap.appendChild(zoneEl);

        const dateEl = document.createElement('div');
        dateEl.style.cssText = 'font-size:11px;color:#94a3b8';
        dateEl.textContent = `Lưu lúc: ${fmtDate(s.savedAt)}`;
        infoWrap.appendChild(dateEl);
      }

      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';

      const makeBtn = (label: string, extraClass: string, onClick: () => void, styleCss?: string) => {
        const btn = document.createElement('button');
        btn.className = `preset-btn ${extraClass}`;
        btn.textContent = label;
        btn.dataset.slot = String(s.slot);
        if (styleCss) btn.style.cssText = styleCss;
        btn.addEventListener('click', onClick);
        return btn;
      };

      if (canSaveNow) {
        actions.appendChild(
          makeBtn('💾 Lưu Ngay', 'save-do-save', () => this.cb.onSaveToSlot(s.slot), 'border-color:#34d399;color:#6ee7b7')
        );
      }
      if (!s.empty) {
        actions.appendChild(
          makeBtn('📂 Tải', 'save-do-load', () => this.cb.onLoadFromSlot(s.slot), 'border-color:#38bdf8;color:#7dd3fc')
        );
        actions.appendChild(makeBtn('⬇️ JSON', 'save-do-export', () => this.cb.onExportSaveSlot(s.slot)));
      }
      actions.appendChild(
        makeBtn('⬆️ Nhập', 'save-do-import', () => {
          importTargetSlot = s.slot;
          fileInput.value = '';
          fileInput.click();
        })
      );
      if (!s.empty) {
        actions.appendChild(
          makeBtn('🗑️', 'save-do-del', () => this.cb.onDeleteSaveSlot(s.slot), 'border-color:#f43f5e;color:#fda4af')
        );
      }

      card.appendChild(infoWrap);
      card.appendChild(actions);
      slotList.appendChild(card);
    }
    fileInput.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.cb.onImportSaveSlot(importTargetSlot, reader.result);
        }
      };
      reader.readAsText(f);
    });
    this.modalEl.querySelector('#m-save-close')!.addEventListener('click', () => this.cb.onCloseModal());
  }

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
                      <div style="font-weight:800;font-size:13px;color:#f8fafc">${r.icon} ${r.label} <span class="forge-lv-pill">Lv.${lv}/${MAX_SKILL_LEVEL}</span></div>
                      <div style="font-size:11px;color:#94a3b8;margin-top:2px">${r.desc}</div>
                      <div style="font-size:11px;color:#7dd3fc;margin-top:4px">
                        Hiện tại: ST ×${cur.damageMultiplier} · CD ${cur.cooldown}s · Tầm ${cur.radius}m
                        ${next ? ` → <strong style="color:#4ade80">Lv.${lv + 1}: ST ×${next.damageMultiplier} · CD ${next.cooldown}s</strong>` : ' · <strong style="color:#fde047">MAX CẤP!</strong>'}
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
                    <span>${sc.icon} ${sc.name}</span>
                    <span style="font-size:10.5px;color:${badge.colorCss}">${badge.icon} ${badge.label}</span>
                  </div>
                  <div style="font-size:11px;color:#cbd5e1;margin:4px 0">${sc.description}</div>
                  <div style="font-size:10.5px;color:#94a3b8;margin-bottom:6px">ST ×${sc.damageMultiplier} · ${sc.mpCost} MP · CD ${sc.cooldown}s · R ${sc.radius}m</div>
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
                            <div style="font-size:11px;color:#cbd5e1">ST ×${f.damageMultiplier} · ${f.mpCost} MP · CD ${f.cooldown}s · R ${f.radius}m</div>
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

      this.modalEl.innerHTML = `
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

      this.modalEl.querySelectorAll('.forge-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          tab = (btn.getAttribute('data-tab') as 'upgrade' | 'scrolls' | 'fusion') || 'upgrade';
          render();
        });
      });
      this.modalEl.querySelectorAll('.forge-up-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sk = btn.getAttribute('data-slot-key') as SkillSlotKey;
          this.cb.onUpgradeHeroSkill(player.classId, sk);
        });
      });
      this.modalEl.querySelectorAll('.forge-unlock-scroll').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onUnlockScroll(btn.getAttribute('data-scroll') as ImmortalScrollId);
        });
      });
      this.modalEl.querySelectorAll('.forge-equip-scroll').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onEquipScroll(btn.getAttribute('data-scroll') as ImmortalScrollId);
        });
      });
      const selA = this.modalEl.querySelector('#forge-sel-a') as HTMLSelectElement | null;
      const selB = this.modalEl.querySelector('#forge-sel-b') as HTMLSelectElement | null;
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
      const fuseBtn = this.modalEl.querySelector('#forge-do-fuse');
      if (fuseBtn) {
        fuseBtn.addEventListener('click', () => {
          const rA = ingredients.find((x) => x.key === selectedAKey)?.ref ?? ingredients[0].ref;
          const rB = ingredients.find((x) => x.key === selectedBKey)?.ref ?? ingredients[0].ref;
          this.cb.onFuseSkills(rA, rB);
        });
      }
      this.modalEl.querySelectorAll('.forge-equip-fused').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onEquipFusedSkill(btn.getAttribute('data-fid') || '');
        });
      });
      this.modalEl.querySelectorAll('.forge-del-fused').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onDeleteFusedSkill(btn.getAttribute('data-fid') || '');
        });
      });
      this.modalEl.querySelector('#m-forge-close')!.addEventListener('click', () => this.cb.onCloseModal());
    };

    render();
    this.modalEl.classList.remove('hidden');
  }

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

    const subGroupsByCat: Record<OutfitCategory, Array<{ id: 'all' | OutfitSubGroup; vi: string; en: string }>> = {
      sexy_beach: [
        { id: 'all', vi: 'Tất Cả (100)', en: 'All (100)' },
        { id: 'bikini', vi: '👙 Bikini Biển (25)', en: '👙 Bikini (25)' },
        { id: 'midriff_shorts', vi: '🔥 Hở Eo · Short (25)', en: '🔥 Midriff & Shorts (25)' },
        { id: 'slit_gothic', vi: '👑 Váy Xẻ · Gothic (25)', en: '👑 High-Slit & Goth (25)' },
        { id: 'qipao_summer', vi: '💃 Sườn Xám · Hè (25)', en: '💃 Qipao & Mini (25)' },
      ],
      fantasy_elegant: [
        { id: 'all', vi: 'Tất Cả (100)', en: 'All (100)' },
        { id: 'tuvinhi_style', vi: '💎 Kiểu Tử Vi Nhi (30)', en: '💎 Vivian Style (30)' },
        { id: 'donghua_empress', vi: '👑 Phượng Hoàng · Băng Đế (25)', en: '👑 Donghua Empress (25)' },
        { id: 'lamdaotien_style', vi: '🌸 Kiểu Lâm Đào Tiên (25)', en: '🌸 Fairy Gown (25)' },
        { id: 'hanfu_immortal', vi: '🏮 Hán Phục · Hồ Tiên (20)', en: '🏮 Hanfu & Fox (20)' },
      ],
    };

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
    this.modalEl.classList.add('wardrobe-side-mode');
    this.modalEl.innerHTML = `
      <div class="modal-card wardrobe-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
          <h2 style="margin:0;font-size:18px">${tr('👗 Tủ Đồ 200 Outfit [O]', '👗 200-Outfit Wardrobe [O]')}</h2>
          <span id="w-stones-pill" class="realm-pill" style="color:#7dd3fc;border-color:rgba(56,189,248,0.45)">💎 ${player.spiritStones}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#cbd5e1;margin-bottom:8px">
          <span>${tr('Đang thay đồ 3D trực tiếp cho', 'Live 3D Wardrobe for')}: <strong id="w-hero-name" style="color:#fde68a">${hero.heroName}</strong></span>
          <span id="w-result-count" style="color:#94a3b8;font-size:11px"></span>
        </div>
        <div class="diff-pill-row" style="margin-bottom:7px">
          <button class="diff-pill w-cat ${this.wardrobeCategory === 'sexy_beach' ? 'active' : ''}" data-cat="sexy_beach">${tr('👙 100 Đồ Sexy · Biển', '👙 100 Sexy · Beach')}</button>
          <button class="diff-pill w-cat ${this.wardrobeCategory === 'fantasy_elegant' ? 'active' : ''}" data-cat="fantasy_elegant">${tr('👑 100 Tiên Hiệp · Đẹp', '👑 100 Fantasy · Chic')}</button>
        </div>
        <div id="w-chip-row" class="wardrobe-chip-row"></div>
        <div style="display:flex;gap:6px;margin-bottom:8px">
          <input id="w-search" class="map-input" style="padding:6px 10px;font-size:12px" placeholder="${tr('Tìm tên bộ đồ (VD: Bikini, Tu Vi, Phuong, Ren...)', 'Search outfits (Bikini, Vivian, Phoenix, Lace...)')}" />
          <button id="w-search-clear" class="preset-btn ${this.wardrobeSearch ? '' : 'hidden'}" title="${tr('Xóa từ khóa tìm kiếm', 'Clear search')}">✕</button>
          <button id="w-random" class="preset-btn" title="${tr('Mặc ngẫu nhiên 1 bộ trong danh sách lọc hiện tại', 'Equip random outfit')}">🎲</button>
        </div>
        <div id="w-outfit-grid" class="outfit-grid"></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
          <button id="w-unlock-all" class="btn-secondary ${wardrobe.allUnlocked ? 'hidden' : ''}" style="padding:8px 10px;font-size:12px;border-color:#f472b6;color:#fbcfe8">${tr('🎁 Mở Hết 200 Bộ', '🎁 Unlock All 200')}</button>
          <button id="w-default" class="btn-secondary" style="padding:8px 10px;font-size:12px">${tr('↺ Đồ Gốc', '↺ Default')}</button>
          <button id="m-wardrobe-close" class="btn-primary" style="flex:1;padding:8px 12px;font-size:13px">${tr('Xong (Esc)', 'Done (Esc)')}</button>
        </div>
      </div>
    `;

    const chipRow = this.modalEl.querySelector('#w-chip-row') as HTMLElement;
    const gridEl = this.modalEl.querySelector('#w-outfit-grid') as HTMLElement;
    const searchEl = this.modalEl.querySelector('#w-search') as HTMLInputElement;
    searchEl.value = this.wardrobeSearch;
    const clearSearchBtn = this.modalEl.querySelector('#w-search-clear') as HTMLButtonElement;
    const stonesPill = this.modalEl.querySelector('#w-stones-pill') as HTMLElement;
    const heroNameEl = this.modalEl.querySelector('#w-hero-name') as HTMLElement;
    const countEl = this.modalEl.querySelector('#w-result-count') as HTMLElement;
    const unlockAllBtn = this.modalEl.querySelector('#w-unlock-all') as HTMLButtonElement;

    const renderSubChips = () => {
      const isEn = getLanguage() === 'en';
      // Ensure subFilter belongs to current category (if not, fall back to 'all')
      const validIds = subGroupsByCat[this.wardrobeCategory].map((g) => g.id);
      if (!validIds.includes(this.wardrobeSubFilter)) {
        this.wardrobeSubFilter = 'all';
      }
      chipRow.innerHTML = subGroupsByCat[this.wardrobeCategory]
        .map(
          (g) =>
            `<button class="wardrobe-chip ${this.wardrobeSubFilter === g.id ? 'active' : ''}" data-sub="${g.id}">${isEn ? g.en : g.vi}</button>`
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
          this.cb.onEquipOutfit(btn.getAttribute('data-oid') || null);
        });
      });

      gridEl.scrollTop = savedScroll;
      this.wardrobeScrollTop = savedScroll;
    };

    this.wardrobeRenderGridFn = (p, w) => renderGridOnly(p, w, false);

    gridEl.addEventListener('scroll', () => {
      this.wardrobeScrollTop = gridEl.scrollTop;
    });

    this.modalEl.querySelectorAll('.w-cat').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCat = (btn.getAttribute('data-cat') as OutfitCategory) || 'sexy_beach';
        if (nextCat === this.wardrobeCategory) return;
        this.wardrobeCategory = nextCat;
        this.wardrobeSubFilter = 'all';
        this.wardrobeScrollTop = 0;
        this.modalEl.querySelectorAll('.w-cat').forEach((cBtn) => {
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

    this.modalEl.querySelector('#w-random')!.addEventListener('click', () => {
      const filtered = getFiltered();
      if (filtered.length === 0) return;
      const pool = filtered.filter((o) => isOutfitUnlocked(currentWardrobe, o.id));
      const src = pool.length > 0 ? pool : filtered;
      const pick = src[Math.floor(Math.random() * src.length)];
      if (pick) {
        this.wardrobeScrollTop = gridEl.scrollTop;
        this.cb.onEquipOutfit(pick.id);
      }
    });

    unlockAllBtn.addEventListener('click', () => {
      this.wardrobeScrollTop = gridEl.scrollTop;
      this.cb.onUnlockAllOutfits();
    });
    this.modalEl.querySelector('#w-default')!.addEventListener('click', () => {
      this.wardrobeScrollTop = gridEl.scrollTop;
      this.cb.onEquipOutfit(null);
    });
    this.modalEl.querySelector('#m-wardrobe-close')!.addEventListener('click', () => this.cb.onCloseModal());

    renderSubChips();
    renderGridOnly(player, wardrobe, false);
    this.modalEl.classList.remove('hidden');
  }

  /** Updates Wardrobe badges & Spirit Stones IN-PLACE without resetting category, sub-filter, search, or scroll! */
  refreshWardrobeModal(player: PlayerState, wardrobe: OutfitWardrobeState): void {
    if (this.isModalOpen() && this.wardrobeRenderGridFn && this.modalEl.querySelector('#w-outfit-grid')) {
      this.wardrobeRenderGridFn(player, wardrobe);
    }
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

  private clearCustomModal(): void {
    if (this.customModalClass) this.modalEl.classList.remove(this.customModalClass);
    this.customModalClass = '';
  }

  setLockedInputs(groups: readonly InputGroup[]): void {
    this.hudWrap.dataset.lockedInputs = groups.join(' ');
  }

  isModalOpen(): boolean {
    return !this.modalEl.classList.contains('hidden');
  }
}
