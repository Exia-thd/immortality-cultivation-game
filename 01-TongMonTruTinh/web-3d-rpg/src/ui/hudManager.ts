import * as THREE from 'three';
import {
  canAttemptBreakthrough,
  computePlayerAttack,
  computePlayerDefense,
} from '../core/combatMath';
import { DungeonBlueprint, findNextMapByEnvironment, MAX_MAP_ID } from '../core/dungeonGenerator';
import { OPEN_WORLD_REGIONS, OpenWorldRegionId } from '../core/openWorldGenerator';
import { QinggongMode } from '../core/qinggongPhysics';
import { getQuestObjective } from '../core/questSystem';
import {
  BLADE_FORMS,
  DIFFICULTIES,
  DifficultyId,
  HERO_CLASSES,
  HeroClassId,
  PlayerState,
  QuestState,
  REALMS,
} from '../core/types';
import { CameraSensitivityPreset } from '../engine/cameraRig';
import { EnemyEntity } from '../game/enemyController';
import {
  AltarInstance,
  ChestInstance,
  ShrineInstance,
  TimeOfDayMode,
  WaypointInstance,
  ZonePortalInstance,
} from '../engine/worldBuilder';

export interface HudCallbacks {
  onSelectPreviewClass: (id: HeroClassId) => void;
  onStartNewGame: (id: HeroClassId, difficulty: DifficultyId) => void;
  onContinueGame: () => void;
  onTriggerSkill: (slot: 1 | 2 | 3) => void;
  onTriggerUltimate: () => void;
  onTransformBlade: () => void;
  onTriggerPill: () => void;
  onToggleMute: () => boolean;
  onOpenElderModal: () => void;
  onOpenMapCompass: () => void;
  onWarpToMap: (mapId: number, difficulty: DifficultyId) => void;
  onEnterOpenWorld: (difficulty: DifficultyId) => void;
  onFastTravelWaypoint: (wpId: string, difficulty: DifficultyId) => void;
  onCycleTimeOfDay: () => TimeOfDayMode;
  onCycleSensitivity: () => CameraSensitivityPreset;
  onToggleGraphicsQuality: () => 'high' | 'medium';
  onElderBreakthrough: () => void;
  onElderBuyPill: () => void;
  onElderSwitchClass: (id: HeroClassId) => void;
  onCloseModal: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
}

interface FloatingText {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  age: number;
  maxAge: number;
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
  private bossWrap!: HTMLDivElement;
  private crosshairEl!: HTMLDivElement;
  private lockReticleEl!: HTMLDivElement;
  private pointerHintEl!: HTMLDivElement;
  private zoneTransEl!: HTMLDivElement;
  private minimapCtx!: CanvasRenderingContext2D;

  private readonly floatingTexts: FloatingText[] = [];
  private readonly enemyBarMap = new Map<string, HTMLDivElement>();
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
        <div id="loading-sub" class="loading-sub">Đang nạp 6 Tiên Vực Thế Giới Mở, nữ sinh VRM 3D & 12 Yêu Ma...</div>
      </div>

      <div id="title-screen" class="title-screen interactive hidden">
        <div class="title-header">
          <h1>ĐẠI LỤC THANH VÂN 3D — 6 ĐẠI VÙNG CHUẨN GENSHIN (1,600×1,600m)</h1>
          <p>6 Đại Vùng 1,600×1,600m (Núi Đỉnh Sắc · 4 Cao Nguyên · 4 Tiên Đảo Lơ Lửng) · Bay Khinh Công Where Winds Meet · Camera Naraka</p>
        </div>
        <div class="title-body">
          <div id="class-list" class="class-column"></div>
          <div class="controls-guide">
            <h3>Điều Khiển Naraka × Where Winds Meet</h3>
            <div><span class="kbd">Nhấp Màn Hình</span> <strong>Xoay Camera 360°</strong> · <span class="kbd">Alt</span>/<span class="kbd">Esc</span> hiện chuột</div>
            <div><span class="kbd">Space</span> <strong>Nhảy 3 Tầng Đạp Không → Bay Khinh Công!</strong></div>
            <div><span class="kbd">G</span> <strong>Đại Khinh Công Ngự Phong Bay 360°</strong> (<span class="kbd">Space</span> lên · <span class="kbd">Ctrl</span> xuống)</div>
            <div><span class="kbd">Shift</span> / <span class="kbd">Chuột Phải</span> <strong>Lộn né Dodge-Cancel</strong> · Giữ <span class="kbd">Shift</span> Chạy/Bay Xung Phong</div>
            <div><span class="kbd">Chuột Trái</span> / <span class="kbd">J</span> Chém Hoành Đao · <strong>Trên cao = Không Trung Trảm!</strong></div>
            <div><span class="kbd">Chuột Giữa</span> / <span class="kbd">V</span> Khóa Boss · <span class="kbd">R</span> Hóa Hình Đao · <span class="kbd">F</span> Rút/Vắt đao</div>
            <div><span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> Kỹ năng · <span class="kbd">4</span> <strong>⚡ Lôi Tổ Giáng Lâm (7 Đợt Thiên Lôi!)</strong></div>
            <div><span class="kbd">Q</span> Đan Dược · <span class="kbd">T</span> Ngày/Hoàng Hôn/Đêm · <span class="kbd">N</span> Bản Đồ 6 Vùng & 9,999 Bí Cảnh</div>
            <h3 style="margin-top:12px">Chọn Độ Khó Khởi Đầu</h3>
            <div id="title-diff-row" class="diff-pill-row"></div>
          </div>
        </div>
        <div class="title-footer">
          <button id="btn-start" class="btn-primary">🌍 Khám Phá 6 Đại Vùng Thanh Vân</button>
          <button id="btn-continue" class="btn-secondary hidden">Tiếp Tục Hành Trình Đã Lưu</button>
        </div>
      </div>

      <div id="world-overlay-layer" class="world-overlay-layer"></div>

      <div id="hud-wrap" class="hidden">
        <div id="map-banner" class="map-banner interactive">
          <span id="map-banner-text">Tầng #1 / 9,999 · Thanh Vân Cổ Điện</span>
          <span id="map-diff-badge" style="color:#f97316">[Tu La]</span>
        </div>

        <div class="hud-top-left interactive">
          <div class="hero-row">
            <span id="hud-hero-name" class="hero-name">Bạch Tuyết Nhi</span>
            <span id="hud-realm" class="realm-pill">Luyện Khí · Cấp 1</span>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span>Sinh Lực (HP)</span><span id="hud-hp-txt">180 / 180</span></div>
            <div class="bar-track"><div id="hud-hp-fill" class="bar-hp" style="width:100%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span>Linh Lực (MP)</span><span id="hud-mp-txt">95 / 95</span></div>
            <div class="bar-track"><div id="hud-mp-fill" class="bar-mp" style="width:100%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span>Tu Vi (XP)</span><span id="hud-xp-txt">0 / 100</span></div>
            <div class="bar-track"><div id="hud-xp-fill" class="bar-xp" style="width:0%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span id="hud-blade-form">⚔️ Đao Ý · Tĩnh Đao</span><span id="hud-spirit-txt">40 / 100</span></div>
            <div class="bar-track"><div id="hud-spirit-fill" class="bar-spirit" style="width:40%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-label"><span id="hud-qinggong-lbl">☁️ Khinh Công [Space / G]</span><span id="hud-qinggong-txt">100 / 100</span></div>
            <div class="bar-track"><div id="hud-qinggong-fill" class="bar-qinggong" style="width:100%"></div></div>
          </div>
          <div class="resource-strip">
            <span id="hud-stones">💎 30 Linh Thạch</span>
            <span id="hud-pills">🧪 3 Đan Dược</span>
            <span id="hud-key">🔒 Chưa có Chìa</span>
          </div>
        </div>

        <div class="quest-box">
          <div class="quest-tag">Nhiệm Vụ Tầng Hiện Tại</div>
          <div id="quest-title" class="quest-title">Sơn Môn Thanh Vân</div>
          <div id="quest-desc" class="quest-desc"></div>
          <div id="quest-progress" class="quest-progress"></div>
        </div>

        <div id="boss-bar-wrap" class="boss-bar-wrap hidden">
          <div class="boss-name">
            <span id="boss-title">BOSS · HUYẾT SÁT YÊU TÔN</span>
            <span id="boss-hp-txt">1080 / 1080</span>
          </div>
          <div class="boss-hp-track"><div id="boss-hp-fill" class="boss-hp-fill" style="width:100%"></div></div>
        </div>

        <div class="hud-top-right interactive">
          <div class="minimap-wrap">
            <div class="minimap-title" id="minimap-title">Bản Đồ Tầng #1</div>
            <canvas id="minimap-canvas" width="150" height="200"></canvas>
          </div>
          <div class="hud-actions">
            <button id="btn-map-compass" class="mini-btn" style="border-color:#38bdf8">🗺️ Bản Đồ (N)</button>
            <button id="btn-time-cycle" class="mini-btn" title="Đổi bầu trời HDRI Ngày / Hoàng Hôn / Đêm (Phím T)">☀️ (T)</button>
            <button id="btn-cam-sens" class="mini-btn" title="Đổi độ nhạy xoay chuột Camera (Thấp / Vừa / Cao)">🎯 Vừa</button>
            <button id="btn-gfx-quality" class="mini-btn" title="Bật/Tắt hậu kỳ Bloom điện ảnh (Cao / Mượt)">✨ Cao</button>
            <button id="btn-elder-shortcut" class="mini-btn">⚡ Đột Phá (B)</button>
            <button id="btn-mute" class="mini-btn">🔊</button>
          </div>
        </div>

        <div id="crosshair-dot" class="crosshair-dot hidden"></div>
        <div id="lock-reticle" class="lock-reticle hidden"></div>
        <div id="flight-badge" class="flight-badge hidden">☁️ NGỰ PHONG KHINH CÔNG</div>
        <div id="pointer-hint" class="pointer-hint">🖱️ Nhấp màn hình xoay Camera 360° · <strong>[Space]</strong> Nhảy 3 tầng · <strong>[G]</strong> Bay Khinh Công · <strong>[Shift/RMB]</strong> Né</div>
        <div id="interact-prompt" class="interact-prompt hidden">[E] Tương tác</div>

        <div id="hotbar" class="hotbar interactive"></div>
      </div>

      <div id="zone-transition" class="zone-transition hidden">
        <div class="zone-trans-sub">ĐANG TRUYỀN TỐNG QUA SƠN MÔN...</div>
        <div id="zone-trans-title" class="zone-trans-title">Thúy Trúc Tiên Lâm</div>
        <div id="zone-trans-desc" class="zone-trans-desc"></div>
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
    const miniCanvas = this.root.querySelector('#minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = miniCanvas.getContext('2d')!;

    this.renderClassCards();
    this.renderTitleDifficulties();

    this.root.querySelector('#btn-start')!.addEventListener('click', () => {
      this.cb.onStartNewGame(this.selectedClass, this.selectedDifficulty);
    });
    this.root.querySelector('#btn-continue')!.addEventListener('click', () => {
      this.cb.onContinueGame();
    });
    this.root.querySelector('#btn-mute')!.addEventListener('click', (e) => {
      const muted = this.cb.onToggleMute();
      (e.currentTarget as HTMLButtonElement).textContent = muted ? '🔇' : '🔊';
    });
    this.root.querySelector('#btn-elder-shortcut')!.addEventListener('click', () => {
      this.cb.onOpenElderModal();
    });
    this.root.querySelector('#btn-map-compass')!.addEventListener('click', () => {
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
      btn.textContent = id === 'dia_nguc' ? 'Địa Ngục' : id === 'tu_la' ? 'Tu La' : 'Phàm Nhân';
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
    (Object.keys(HERO_CLASSES) as HeroClassId[]).forEach((id) => {
      const cls = HERO_CLASSES[id];
      const card = document.createElement('div');
      card.className = `class-card ${id === this.selectedClass ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="class-card-top">
          <span>${cls.heroName} · ${cls.title}</span>
          <span class="class-badge">Hệ ${cls.element}</span>
        </div>
        <div class="class-desc">${cls.roleSummary}</div>
        <div class="class-skills-mini">
          ${cls.skills.map((s) => `<span class="skill-chip">${s.icon} ${s.name}</span>`).join('')}
        </div>
      `;
      card.addEventListener('click', () => {
        this.selectedClass = id;
        this.renderClassCards();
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

  setPointerLocked(locked: boolean): void {
    this.crosshairEl.classList.toggle('hidden', !locked);
    this.pointerHintEl.classList.toggle('hidden', locked);
  }

  setSensitivityLabel(preset: CameraSensitivityPreset): void {
    const btn = this.root.querySelector('#btn-cam-sens');
    if (!btn) return;
    const map: Record<CameraSensitivityPreset, string> = {
      low: '🎯 Thấp',
      medium: '🎯 Vừa',
      high: '🎯 Cao',
    };
    btn.textContent = map[preset];
  }

  setGraphicsQualityLabel(quality: 'high' | 'medium'): void {
    const btn = this.root.querySelector('#btn-gfx-quality');
    if (!btn) return;
    btn.textContent = quality === 'high' ? '✨ Cao' : '⚡ Mượt';
  }

  showZoneTransition(title: string, subtitle: string): void {
    this.root.querySelector('#zone-trans-title')!.textContent = title;
    this.root.querySelector('#zone-trans-desc')!.textContent = subtitle;
    this.zoneTransEl.classList.remove('hidden');
  }

  hideZoneTransition(): void {
    this.zoneTransEl.classList.add('hidden');
  }

  showTitleScreen(hasSave: boolean): void {
    this.loadingEl.classList.add('hidden');
    this.hudWrap.classList.add('hidden');
    this.titleEl.classList.remove('hidden');
    this.modalEl.classList.add('hidden');
    const contBtn = this.root.querySelector('#btn-continue')!;
    contBtn.classList.toggle('hidden', !hasSave);
  }

  showInGameHud(classId: HeroClassId): void {
    this.loadingEl.classList.add('hidden');
    this.titleEl.classList.add('hidden');
    this.hudWrap.classList.remove('hidden');
    this.rebuildHotbar(classId);
  }

  rebuildHotbar(classId: HeroClassId): void {
    const cls = HERO_CLASSES[classId];
    const bar = this.root.querySelector('#hotbar')!;
    bar.innerHTML = `
      <div class="skill-slot" data-slot="basic" title="Chém Hoành Đao Combo 3 Đòn (Chuột trái / J)">
        <span class="skill-key">LMB</span>
        <span class="skill-icon">⚔️</span>
        <span class="skill-cost">Hoành Đao</span>
      </div>
      ${cls.skills
        .map(
          (s) => `
        <div class="skill-slot" data-slot="${s.slot}" title="${s.name}: ${s.description}">
          <span class="skill-key">${s.slot}</span>
          <span class="skill-icon">${s.icon}</span>
          <span class="skill-cost">${s.mpCost} MP</span>
          <div class="skill-cd-overlay hidden" id="cd-slot-${s.slot}"></div>
        </div>
      `
        )
        .join('')}
      <div class="skill-slot skill-ult-thunder" data-slot="4" title="⚡ Lôi Tổ Giáng Lâm (Phím 4 · 40 MP · 14s CD): Mở Lôi Trận Bát Quái 9m gọi 7 đợt Cửu Tiêu Thần Lôi & Sét Liên Hoàn!">
        <span class="skill-key">4</span>
        <span class="skill-icon">⚡</span>
        <span class="skill-cost">Lôi Tổ</span>
        <div class="skill-cd-overlay hidden" id="cd-slot-4"></div>
      </div>
      <div class="skill-slot" id="slot-blade-morph" data-slot="morph" title="Hóa Hình Trảm Yêu Hoành Đao (Phím R · Nhị Giải ≥35 · Chung Giải ≥80)">
        <span class="skill-key">R</span>
        <span class="skill-icon">🔥</span>
        <span class="skill-cost" id="hotbar-blade-txt">Hóa Hình</span>
      </div>
      <div class="skill-slot" data-slot="dash" title="Lộn né tức thì — Dodge-Cancel mọi đòn (Shift / Chuột Phải)">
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
      el.addEventListener('click', () => {
        const slot = el.getAttribute('data-slot');
        if (slot === '1' || slot === '2' || slot === '3') {
          this.cb.onTriggerSkill(Number(slot) as 1 | 2 | 3);
        } else if (slot === '4') {
          this.cb.onTriggerUltimate();
        } else if (slot === 'morph') {
          this.cb.onTransformBlade();
        } else if (slot === 'pill') {
          this.cb.onTriggerPill();
        }
      });
    });
  }

  updateHud(
    player: PlayerState,
    quest: QuestState,
    blueprint: DungeonBlueprint,
    cooldowns: { s1: number; s2: number; s3: number; ult: number; dash: number },
    interactLabel: string | null,
    boss: EnemyEntity | undefined,
    playerInBossZone: boolean,
    openWorldRegionName?: string,
    timeOfDay: TimeOfDayMode = 'day',
    qinggongInfo?: { stamina: number; maxStamina: number; mode: QinggongMode; altitude: number }
  ): void {
    const cls = HERO_CLASSES[player.classId];
    const realm = REALMS[player.realmIndex];
    const bladeCfg = BLADE_FORMS[player.bladeForm];
    const diffCfg = DIFFICULTIES[player.difficulty];
    const isOpenWorld = blueprint.mapId === 0;

    const todIcon = timeOfDay === 'night' ? '🌙' : timeOfDay === 'sunset' ? '🌅' : '☀️';
    const timeBtn = this.root.querySelector('#btn-time-cycle');
    if (timeBtn) timeBtn.textContent = `${todIcon} (T)`;

    if (isOpenWorld) {
      this.root.querySelector('#map-banner-text')!.textContent = `🌍 Đại Lục Thanh Vân · ${openWorldRegionName ?? 'Thanh Vân Sơn Môn'} · ${todIcon}`;
      this.root.querySelector('#minimap-title')!.textContent = `🌍 ${openWorldRegionName ?? 'Đại Lục Thanh Vân'}`;
    } else {
      const envIcon = blueprint.biome.environment === 'outdoor' ? '🏔️' : '🏛️';
      this.root.querySelector('#map-banner-text')!.textContent = `${envIcon} Tầng #${blueprint.mapId.toLocaleString()} / ${MAX_MAP_ID.toLocaleString()} · ${blueprint.biome.name} · ${blueprint.layoutName}`;
      this.root.querySelector('#minimap-title')!.textContent = `${envIcon} Tầng #${blueprint.mapId} · ${blueprint.layoutName}`;
    }
    const diffBadge = this.root.querySelector('#map-diff-badge') as HTMLElement;
    diffBadge.textContent = `[${diffCfg.label}]`;
    diffBadge.style.color = diffCfg.colorCss;

    this.root.querySelector('#hud-hero-name')!.textContent = `${cls.heroName} (${cls.element})`;
    this.root.querySelector('#hud-realm')!.textContent = `${realm.name} · Cấp ${player.level}`;

    this.root.querySelector('#hud-hp-txt')!.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    (this.root.querySelector('#hud-hp-fill') as HTMLElement).style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;

    this.root.querySelector('#hud-mp-txt')!.textContent = `${Math.floor(player.mp)} / ${player.maxMp}`;
    (this.root.querySelector('#hud-mp-fill') as HTMLElement).style.width = `${Math.max(0, (player.mp / player.maxMp) * 100)}%`;

    this.root.querySelector('#hud-xp-txt')!.textContent = `${player.xp} / ${player.xpToNext}`;
    (this.root.querySelector('#hud-xp-fill') as HTMLElement).style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;

    const formLabel = this.root.querySelector('#hud-blade-form') as HTMLElement;
    formLabel.textContent = `⚔️ Đao Ý · ${bladeCfg.shortTitle}`;
    formLabel.style.color = bladeCfg.colorCss;
    this.root.querySelector('#hud-spirit-txt')!.textContent = `${Math.floor(player.bladeSpirit)} / 100`;
    (this.root.querySelector('#hud-spirit-fill') as HTMLElement).style.width = `${Math.min(100, player.bladeSpirit)}%`;

    if (qinggongInfo) {
      const pct = Math.max(0, Math.min(100, (qinggongInfo.stamina / Math.max(1, qinggongInfo.maxStamina)) * 100));
      this.root.querySelector('#hud-qinggong-txt')!.textContent = `${Math.floor(qinggongInfo.stamina)} / ${qinggongInfo.maxStamina}`;
      (this.root.querySelector('#hud-qinggong-fill') as HTMLElement).style.width = `${pct}%`;
      const flightBadge = this.root.querySelector('#flight-badge');
      if (flightBadge) {
        if (qinggongInfo.mode === 'soar') {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent = `☁️ NGỰ PHONG KHINH CÔNG (${qinggongInfo.altitude.toFixed(0)}m) · [Shift] Xung Phong · [LMB] Không Trung Trảm · [G] Hạ cánh`;
        } else if (qinggongInfo.mode === 'plunge') {
          flightBadge.classList.remove('hidden');
          flightBadge.textContent = '⚔️ KHÔNG TRUNG TRẢM — ĐANG BỔ NHÀO!';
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

    this.root.querySelector('#hud-stones')!.textContent = `💎 ${player.spiritStones} Linh Thạch`;
    this.root.querySelector('#hud-pills')!.textContent = `🧪 ${player.pills} Đan Dược`;
    this.root.querySelector('#hud-key')!.textContent = isOpenWorld
      ? `⚔️ Đã trảm: ${player.defeatedEnemies}`
      : player.hasBossKey
        ? '🗝️ Đã có Chìa'
        : '🔒 Chưa có Chìa';

    const pillCnt = this.root.querySelector('#hotbar-pill-cnt');
    if (pillCnt) pillCnt.textContent = String(player.pills);

    if (isOpenWorld) {
      this.root.querySelector('#quest-title')!.textContent = `${openWorldRegionName ?? 'Thanh Vân Sơn Môn'} (1,600×1,600m)`;
      this.root.querySelector('#quest-desc')!.textContent =
        'Bay Khinh Công [G] lên 4 Tiên Đảo Lơ Lửng mở Rương Vàng, kích hoạt 5 Điểm Truyền Tống Cao Nguyên (E), săn World Boss hoặc qua 4 Cổng Sơn Môn!';
      this.root.querySelector('#quest-progress')!.textContent = `[Space/G] Bay Khinh Công · [Shift/RMB] Né · [N] Dịch Chuyển Nhanh`;
    } else {
      const obj = getQuestObjective(quest);
      this.root.querySelector('#quest-title')!.textContent = obj.title;
      this.root.querySelector('#quest-desc')!.textContent = obj.description;
      this.root.querySelector('#quest-progress')!.textContent = obj.progressText;
    }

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
    setCd('cd-slot-1', cooldowns.s1);
    setCd('cd-slot-2', cooldowns.s2);
    setCd('cd-slot-3', cooldowns.s3);
    setCd('cd-slot-4', cooldowns.ult);
    setCd('cd-slot-dash', cooldowns.dash);

    if (interactLabel) {
      this.interactEl.textContent = interactLabel;
      this.interactEl.classList.remove('hidden');
    } else {
      this.interactEl.classList.add('hidden');
    }

    if (boss && boss.state !== 'dead' && playerInBossZone) {
      this.bossWrap.classList.remove('hidden');
      this.root.querySelector('#boss-title')!.textContent = `BOSS · ${boss.displayName.toUpperCase()}`;
      this.root.querySelector('#boss-hp-txt')!.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      (this.root.querySelector('#boss-hp-fill') as HTMLElement).style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      this.bossWrap.classList.add('hidden');
    }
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
    zonePortals: readonly ZonePortalInstance[] = []
  ): void {
    const ctx = this.minimapCtx;
    const W = 150;
    const H = 200;
    ctx.clearRect(0, 0, W, H);

    const isOpenWorld = blueprint.mapId === 0;
    const b = blueprint.bounds;
    const spanX = Math.max(10, b.maxX - b.minX);
    const spanZ = Math.max(10, b.maxZ - b.minZ);
    // Genshin-style Player-Centered Radar (±240m window) in massive 1,600m Open Zones!
    const radarHalfSpan = 240;
    const scale = isOpenWorld
      ? (W * 0.5 - 6) / radarHalfSpan
      : Math.min((W - 12) / spanX, (H - 12) / spanZ);
    const offX = (W - spanX * scale) * 0.5;
    const offY = (H - spanZ * scale) * 0.5;

    const toX = (wx: number) => (isOpenWorld ? W * 0.5 + (wx - playerPos.x) * scale : offX + (wx - b.minX) * scale);
    const toY = (wz: number) => (isOpenWorld ? H * 0.5 + (wz - playerPos.z) * scale : offY + (wz - b.minZ) * scale);

    if (isOpenWorld) {
      // Soft dark radar background & playable 720m zone boundary circle
      ctx.fillStyle = 'rgba(11, 20, 34, 0.85)';
      ctx.fillRect(0, 0, W, H);

      const baseColor = rooms[0]?.color ?? '#1e3a4c';
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), 720 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(148,163,184,0.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Compass stone highways from center to each Zone Portal
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.lineWidth = 2.4;
      for (const zp of zonePortals) {
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(zp.position.x), toY(zp.position.z));
        ctx.stroke();
      }

      // Edge-clamped Zone Portal compass indicators (always visible even 640m away!)
      const dirVn: Record<string, string> = { N: 'B', S: 'N', E: 'Đ', W: 'T' };
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const zp of zonePortals) {
        const px = Math.max(9, Math.min(W - 9, toX(zp.position.x)));
        const py = Math.max(9, Math.min(H - 9, toY(zp.position.z)));
        const hex = `#${zp.colorHex.toString(16).padStart(6, '0')}`;
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.arc(px, py, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillText(dirVn[zp.direction] ?? zp.direction, px, py + 0.5);
      }
    } else {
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

    // Alive enemies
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
    const proj = new THREE.Vector3();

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

    const activeIds = new Set<string>();
    for (const e of enemies) {
      if (e.state === 'dead' || e.archetype.isBoss) continue;
      activeIds.add(e.id);
      let bar = this.enemyBarMap.get(e.id);
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'enemy-hp-float';
        const nameCol = e.archetype.isMiniBoss ? '#e879f9' : e.eliteAffix ? '#fdba74' : '#f8fafc';
        bar.innerHTML = `<div class="enemy-hp-name" style="color:${nameCol}">${e.displayName}</div><div class="enemy-hp-bar"><div class="enemy-hp-fill"></div></div>`;
        this.worldLayer.appendChild(bar);
        this.enemyBarMap.set(e.id, bar);
      }

      proj
        .set(e.position.x, e.position.y + e.archetype.targetHeight + 0.38, e.position.z)
        .project(camera);
      const dist = camera.position.distanceTo(e.position);
      if (proj.z > 1 || dist > 26) {
        bar.style.display = 'none';
      } else {
        bar.style.display = 'block';
        bar.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
        bar.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
        const fill = bar.querySelector('.enemy-hp-fill') as HTMLElement;
        fill.style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
      }
    }

    for (const [id, el] of this.enemyBarMap.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.enemyBarMap.delete(id);
      }
    }
  }

  showToast(message: string): void {
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    this.toastStack.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3600);
  }

  openMapCompassModal(
    player: PlayerState,
    blueprint: DungeonBlueprint,
    unlockedWaypoints: ReadonlySet<string> = new Set(['wp-sanctuary']),
    currentZoneId: OpenWorldRegionId = 'sanctuary',
    localWaypoints: readonly WaypointInstance[] = []
  ): void {
    let chosenDiff: DifficultyId = player.difficulty;
    const isOpenWorld = blueprint.mapId === 0;

    const render = () => {
      const statusText = isOpenWorld
        ? `Hiện tại: <strong>🌍 ${blueprint.biome.name} (Đại Vùng 1,600×1,600m)</strong> · 6 Đại Vùng chuẩn Genshin · Bí Cảnh cao nhất: <strong>Tầng #${player.highestMapCleared}</strong>.`
        : `Hiện tại: <strong>Tầng #${blueprint.mapId}</strong> · <em>${blueprint.biome.name}</em> · <strong>${blueprint.layoutName}</strong> (${blueprint.rooms.length} phòng, ${blueprint.enemySpawns.length} yêu ma) · Cao nhất: <strong>Tầng #${player.highestMapCleared}</strong>.`;

      const wpButtons = OPEN_WORLD_REGIONS.map((r) => {
        const wpId = `wp-${r.id}`;
        const isCurrent = isOpenWorld && currentZoneId === r.id;
        const unlocked = unlockedWaypoints.has(wpId);
        return `<button class="preset-btn ow-wp-btn" data-wp="${wpId}" style="border-color:${isCurrent ? '#fbbf24' : unlocked ? '#22d3ee' : 'rgba(148,163,184,0.28)'};background:${isCurrent ? 'rgba(251,191,36,0.16)' : ''}" title="${r.subtitle}">
          ${isCurrent ? '📍' : unlocked ? '✨' : '🌍'} ${r.name}
        </button>`;
      }).join('');

      const localWpHtml =
        isOpenWorld && localWaypoints.length > 1
          ? `<div style="font-size:12px;color:#34d399;margin-bottom:6px;font-weight:700">⚡ Điểm Truyền Tống Nội Vùng (${blueprint.biome.name}):</div>
             <div class="preset-grid" style="margin-bottom:10px">
               ${localWaypoints
                 .map(
                   (w) =>
                     `<button class="preset-btn ow-wp-btn" data-wp="${w.id}" style="border-color:${w.unlocked ? '#34d399' : 'rgba(148,163,184,0.25)'};opacity:${w.unlocked ? '1' : '0.68'}" title="${w.unlocked ? 'Dịch chuyển nhanh ngay!' : 'Bay tới điểm này và nhấn [E] để mở khóa'}">${w.unlocked ? '✨' : '🧭'} ${w.name}</button>`
                 )
                 .join('')}
             </div>`
          : '';

      this.modalEl.innerHTML = `
        <div class="modal-card">
          <h2>🌍 Bản Đồ Đại Lục Thanh Vân & 9,999 Bí Cảnh</h2>
          <p>${statusText}</p>
          <div style="font-size:12px;color:#94a3b8;margin-bottom:6px;font-weight:700">1. Chọn Độ Khó:</div>
          <div class="diff-pill-row" id="compass-diff-row">
            ${(['pham_nhan', 'tu_la', 'dia_nguc'] as DifficultyId[])
              .map(
                (id) =>
                  `<button class="diff-pill ${id === chosenDiff ? 'active' : ''}" data-diff="${id}" title="${DIFFICULTIES[id].description}">${DIFFICULTIES[id].label}</button>`
              )
              .join('')}
          </div>
          <div style="font-size:12px;color:#38bdf8;margin-bottom:6px;font-weight:700">2. 🌍 6 Đại Vùng Thế Giới Mở (1,600×1,600m mỗi vùng):</div>
          ${
            !isOpenWorld
              ? `<button id="compass-return-ow" class="btn-primary" style="width:100%;margin-bottom:8px;padding:9px 14px">🌍 Quay Về Thế Giới Mở (Thanh Vân Sơn Môn)</button>`
              : ''
          }
          <div class="preset-grid" style="margin-bottom:10px">${wpButtons}</div>
          ${localWpHtml}
          <div style="font-size:12px;color:#94a3b8;margin-bottom:6px;font-weight:700">3. 🏛️ La Bàn 9,999 Tầng Bí Cảnh (1 → 9,999):</div>
          <div class="map-input-row">
            <input id="compass-map-input" class="map-input" type="number" min="1" max="${MAX_MAP_ID}" value="${Math.min(MAX_MAP_ID, Math.max(1, player.currentMapId + 1))}" />
            <button id="compass-go" class="btn-primary" style="padding:10px 20px">Vào Bí Cảnh</button>
          </div>
          <div style="display:flex;gap:8px;margin-bottom:10px">
            <button id="compass-next-outdoor" class="btn-secondary" style="flex:1;border-color:#34d399;color:#6ee7b7">🏔️ Bí Cảnh Núi Rừng</button>
            <button id="compass-next-dungeon" class="btn-secondary" style="flex:1;border-color:#f43f5e;color:#fda4af">🏛️ Bí Cảnh Cổ Điện</button>
          </div>
          <div class="preset-grid">
            <button class="preset-btn map-preset" data-map="1">🏔️ T1 Tiên Sơn</button>
            <button class="preset-btn map-preset" data-map="2">🌸 T2 Đào Hoa</button>
            <button class="preset-btn map-preset" data-map="3">🏛️ T3 Ma Quật</button>
            <button class="preset-btn map-preset" data-map="4">❄️ T4 Tuyết Sơn</button>
            <button class="preset-btn map-preset" data-map="5">🎋 T5 Rừng Trúc</button>
            <button class="preset-btn map-preset" data-map="7">🌋 T7 Hỏa Sơn</button>
            <button class="preset-btn map-preset" data-map="8">⚡ T8 Lôi Đỉnh</button>
            <button class="preset-btn map-preset" data-map="rand">🎲 Ngẫu Nhiên</button>
          </div>
          <button id="m-close" class="btn-secondary" style="width:100%">Đóng (Esc)</button>
        </div>
      `;

      const returnOwBtn = this.modalEl.querySelector('#compass-return-ow');
      if (returnOwBtn) {
        returnOwBtn.addEventListener('click', () => {
          this.cb.onEnterOpenWorld(chosenDiff);
        });
      }

      this.modalEl.querySelectorAll('.ow-wp-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const wpId = btn.getAttribute('data-wp') || 'wp-sanctuary';
          this.cb.onFastTravelWaypoint(wpId, chosenDiff);
        });
      });

      this.modalEl.querySelector('#compass-next-outdoor')!.addEventListener('click', () => {
        this.cb.onWarpToMap(findNextMapByEnvironment(Math.max(1, player.currentMapId), 'outdoor'), chosenDiff);
      });
      this.modalEl.querySelector('#compass-next-dungeon')!.addEventListener('click', () => {
        this.cb.onWarpToMap(findNextMapByEnvironment(Math.max(1, player.currentMapId), 'dungeon'), chosenDiff);
      });

      this.modalEl.querySelectorAll('#compass-diff-row .diff-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          chosenDiff = btn.getAttribute('data-diff') as DifficultyId;
          render();
        });
      });

      this.modalEl.querySelector('#compass-go')!.addEventListener('click', () => {
        const input = this.modalEl.querySelector('#compass-map-input') as HTMLInputElement;
        const target = Math.max(1, Math.min(MAX_MAP_ID, parseInt(input.value, 10) || 1));
        this.cb.onWarpToMap(target, chosenDiff);
      });

      this.modalEl.querySelectorAll('.map-preset').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-map');
          const target = val === 'rand' ? 1 + Math.floor(Math.random() * MAX_MAP_ID) : parseInt(val || '1', 10);
          this.cb.onWarpToMap(target, chosenDiff);
        });
      });

      this.modalEl.querySelector('#m-close')!.addEventListener('click', () => this.cb.onCloseModal());
    };

    render();
    this.modalEl.classList.remove('hidden');
  }

  openElderModal(player: PlayerState, quest: QuestState): void {
    const bt = canAttemptBreakthrough(player);
    const atk = computePlayerAttack(player);
    const def = computePlayerDefense(player);
    const realm = REALMS[player.realmIndex];
    const obj = getQuestObjective(quest);

    this.modalEl.innerHTML = `
      <div class="modal-card">
        <h2>Trưởng Lão Thanh Vân Tông — Tầng #${player.currentMapId}</h2>
        <p>"Đệ tử <strong>${HERO_CLASSES[player.classId].heroName}</strong>, cảnh giới <strong>${realm.name}</strong> (Công ${atk} · Thủ ${def} · Đao Ý ${Math.floor(player.bladeSpirit)}/100). Mục tiêu: <em>${obj.description}</em>"</p>
        <div class="modal-grid">
          <button id="m-breakthrough" class="modal-action">
            <strong>⚡ Đột Phá Cảnh Giới</strong>
            <span>${bt.reason}</span>
          </button>
          <button id="m-buy-pill" class="modal-action">
            <strong>🧪 Mua Trúc Cơ Đan (25 Linh Thạch)</strong>
            <span>Hiện có: ${player.pills} Đan Dược · ${player.spiritStones} Linh Thạch</span>
          </button>
          <button id="m-cls-kiem" class="modal-action">
            <strong>⚔️ Đổi sang Bạch Tuyết Nhi (Tóc Đen Dài · Váy Học Sinh)</strong>
            <span>Nữ sinh mái bằng VRM · Hoành Đao Đoạn Không 360°</span>
          </button>
          <button id="m-cls-phap" class="modal-action">
            <strong>🔥 Đổi sang Lâm Thanh Nguyệt (Tóc Đen Bob · Váy Học Sinh)</strong>
            <span>Nữ sinh tóc bob VRM · Đao Viêm & Cửu Tiêu Thần Lôi</span>
          </button>
          <button id="m-cls-anh" class="modal-action">
            <strong>💨 Đổi sang Tô Mộc Tuyết (Hoa Khôi · Váy Học Sinh)</strong>
            <span>Savi School VRM · Lướt Chém & Hồi Xuân</span>
          </button>
          <button id="m-compass" class="modal-action">
            <strong>🗺️ Mở La Bàn 9,999 Map (Phím N)</strong>
            <span>Dịch chuyển tới bất kỳ tầng nào & đổi Độ Khó</span>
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
    this.modalEl.querySelector('#m-cls-kiem')!.addEventListener('click', () => this.cb.onElderSwitchClass('KiemTu'));
    this.modalEl.querySelector('#m-cls-phap')!.addEventListener('click', () => this.cb.onElderSwitchClass('PhapTu'));
    this.modalEl.querySelector('#m-cls-anh')!.addEventListener('click', () => this.cb.onElderSwitchClass('AnhTu'));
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

  closeModal(): void {
    this.modalEl.classList.add('hidden');
  }

  isModalOpen(): boolean {
    return !this.modalEl.classList.contains('hidden');
  }
}
