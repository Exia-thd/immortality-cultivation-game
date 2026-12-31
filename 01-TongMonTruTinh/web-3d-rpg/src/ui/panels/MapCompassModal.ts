import { tr } from '../../core/i18n';
import * as THREE from 'three';
import { getZoneVillages } from '../../core/wilds';
import { findNextMapByEnvironment, MAX_MAP_ID } from '../../core/dungeonGenerator';
import { FLOOR_BANDS } from '../../core/dungeonAssembler';
import { DungeonProgress, formatClock } from '../../core/dungeonRun';
import { DungeonBlueprint } from '../../core/worldTypes';
import {
  getOpenWorldRegion,
  getZonePlateaus,
  levelLabel,
  OPEN_WORLD_REGIONS,
  OpenWorldRegionId,
} from '../../core/openWorldGenerator';
import {
  MapHitTarget,
  renderRegionDetailedMap,
  WorldMapFilterState,
  WorldMapRadarData,
  WorldMapViewLevel,
} from '../worldMapRenderer';
import { globeProgress, globeRadius, loadGlobe, renderWorldGlobe, territoryOf } from '../worldGlobe';
import { regionTerrainProgress, requestRegionTerrain } from '../regionTerrain';
import { DifficultyId, PlayerState } from '../../core/types';
import { DIFFICULTIES } from '../../data/difficulties';
import { WaypointInstance } from '../../engine/worldTypes';
import type { ExploreState } from '../../core/exploration';
import type { HudManager } from '../hudManager';

/** World map, region map and dungeon floor picker. */
export class MapCompassModal {
  constructor(private readonly hud: HudManager) {}

  openMapCompassModal(
    player: PlayerState,
    blueprint: DungeonBlueprint,
    unlockedWaypoints: ReadonlySet<string> = new Set(['wp-sanctuary']),
    currentZoneId: OpenWorldRegionId = 'sanctuary',
    localWaypoints: readonly WaypointInstance[] = [],
    radarData?: WorldMapRadarData,
    dungeon?: DungeonProgress,
    tab: WorldMapViewLevel = 'world',
    explore?: ExploreState
  ): void {
    let chosenDiff: DifficultyId = player.difficulty;
    const isOpenWorld = blueprint.mapId === 0;
    // Blade & Soul World Map mechanic: default to Full Continent World Map ('world'),
    // Left-Click a region to drill down into Region Detailed Map ('region'), Right-Click anywhere to zoom back out!
    let viewLevel: WorldMapViewLevel = tab;
    let inspectedZoneId: OpenWorldRegionId = currentZoneId;
    let zoom = 1.0;
    let panX = 0;
    let panY = 0;
    // The globe turns to face the chosen zone, then belongs to the player's mouse.
    const start = territoryOf(currentZoneId);
    const globe = { lon: start.lon * 0.45, lat: start.lat * 0.45 };
    let turnTo: { lon: number; lat: number } | null = null;
    let globeTimer = 0;
    let regionTimer = 0;
    const maxZoom = (): number => (viewLevel === 'region' ? 12 : 7);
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

    const records = `<div class="realm-records">${FLOOR_BANDS.map((b) => {
      const best = dungeon?.best[b.id];
      return `<div><span>${b.label} (${b.from}–${b.to})</span><strong>${best ? formatClock(best) : '—'}</strong></div>`;
    }).join('')}${(Object.keys(DIFFICULTIES) as DifficultyId[])
      .map((d) => `<div><span>Cao nhất · ${DIFFICULTIES[d].label}</span><strong>${dungeon?.highest[d] ? `#${dungeon.highest[d]}` : '—'}</strong></div>`)
      .join('')}</div>`;

    /** Shows how far the picture has come, and hides itself once it is there. */
    const showLoading = (progress: number): void => {
      const box = this.hud.modalEl.querySelector('#bns-map-loading') as HTMLElement | null;
      if (!box) return;
      box.classList.toggle('hidden', progress >= 1);
      const shown = Math.min(100, Math.round(progress * 100));
      (box.querySelector('i') as HTMLElement).style.width = `${shown}%`;
      box.querySelector('small')!.textContent = `${shown}%`;
    };

    const redrawCanvas = () => {
      const canvas = this.hud.modalEl.querySelector('#bns-world-canvas') as HTMLCanvasElement | null;
      if (!canvas) return;
      // One canvas pixel per screen pixel: nothing is stretched, and the mouse points at what it shows.
      const { clientWidth, clientHeight } = canvas.parentElement!;
      if (clientWidth > 0 && (canvas.width !== clientWidth || canvas.height !== clientHeight)) {
        canvas.width = clientWidth;
        canvas.height = clientHeight;
      }
      if (viewLevel === 'world') {
        showLoading(globeProgress());
        hitTargets = renderWorldGlobe(canvas, {
          currentZoneId,
          isOpenWorld,
          selectedZoneId: inspectedZoneId,
          hoveredId: hoveredTarget?.id ?? null,
          unlockedWaypoints,
          playerPos: radarData?.playerPos,
          zoom,
          view: globe,
          time: performance.now() / 1000,
        });
      } else if (viewLevel === 'region') {
        const progress = regionTerrainProgress(inspectedZoneId);
        showLoading(progress);
        if (progress < 1) {
          cancelAnimationFrame(regionTimer);
          regionTimer = requestAnimationFrame(() => {
            if (canvas.isConnected && !this.hud.modalEl.classList.contains('hidden')) redrawCanvas();
          });
        }
        hitTargets = renderRegionDetailedMap(canvas, {
          zoneId: inspectedZoneId,
          isCurrentZone: isOpenWorld && inspectedZoneId === currentZoneId,
          isOpenWorld,
          blueprint,
          localWaypoints,
          unlockedWaypoints,
          radarData,
          explore,
          filters,
          hoveredId: hoveredTarget?.id ?? null,
          zoom,
          panX,
          panY,
        });
      }
      const zoomLbl = this.hud.modalEl.querySelector('#bns-zoom-label');
      if (zoomLbl) zoomLbl.textContent = `${Math.round(zoom * 100)}%`;
    };

    /** Keeps clouds drifting while the globe is on screen; ends by itself when the window closes. */
    const spin = (stage: HTMLCanvasElement): void => {
      let last = performance.now();
      cancelAnimationFrame(globeTimer);
      const frame = (now: number): void => {
        if (!stage.isConnected || viewLevel !== 'world' || this.hud.modalEl.classList.contains('hidden')) return;
        globeTimer = requestAnimationFrame(frame);
        if (now - last < 30) return;
        const k = 1 - Math.exp(-(now - last) / 160);
        last = now;
        if (turnTo) {
          const dLon = ((turnTo.lon - globe.lon + 540) % 360) - 180;
          globe.lon += dLon * k;
          globe.lat += (turnTo.lat - globe.lat) * k;
          if (Math.abs(dLon) + Math.abs(turnTo.lat - globe.lat) < 0.1) turnTo = null;
        }
        redrawCanvas();
      };
      globeTimer = requestAnimationFrame(frame);
    };

    const render = () => {
      void loadGlobe();
      // Asked for already on the world tab, so it is usually there when the player looks closer.
      requestRegionTerrain(inspectedZoneId);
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
              ...getZoneVillages(inspectedZoneId).map((v) => ({ id: `wp-${v.id}`, name: v.name.vi, unlocked: unlockedWaypoints.has(`wp-${v.id}`) })),
            ];

      const unfound = wpButtons.filter((w) => !w.unlocked).length;
      const mapStageHtml =
        viewLevel === 'realm'
          ? `<div class="bns-realm-stage">
               <div class="bns-realm-hero">
                 <div style="font-size:12px;color:#38bdf8;font-weight:800;letter-spacing:1.6px">LA BÀN TRUYỀN TỐNG BÍ CẢNH · 1 → 9,999 TẦNG</div>
                 <h3 style="margin:6px 0 4px;font-size:24px;color:#fde68a">Tháp Bí Cảnh Vô Tận</h3>
                 <p style="margin:0 0 14px;color:#cbd5e1;font-size:13px">Tầng cao nhất đã vượt qua: <strong style="color:#fbbf24">Tầng #${player.highestMapCleared}</strong> · Chọn tầng hoặc loại địa hình để truyền tống ngay.</p>
                 ${records}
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
               <div id="bns-map-loading" class="bns-map-loading hidden">
                 <span class="bns-map-spinner"></span>
                 <strong>Đang vẽ bản đồ…</strong>
                 <div class="bns-map-loadbar"><i></i></div>
                 <small></small>
               </div>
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
                     ? '🖱️ <strong>Kéo</strong> để xoay địa cầu · <strong>Lăn chuột</strong> phóng to thấy từng thôn · <strong>Nhấp</strong> vào vùng để mở chi tiết'
                     : '🖱️ <strong>Nhấp Trái</strong> vào Điểm Truyền Tống (◆) để Độn Địa · <strong>Nhấp Phải</strong> bất kỳ đâu để thu nhỏ về Bản Đồ Thế Giới'
                 }
               </div>
             </div>`;

      this.hud.modalEl.innerHTML = `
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
                  <span>⚔️ ${levelLabel(regionInfo)}</span>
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
                    .filter((w) => w.unlocked)
                    .map(
                      (w) =>
                        `<button class="bns-wp-item ow-wp-btn" data-wp="${w.id}" data-zone="${inspectedZoneId}">
                           <span>🌀 ${w.name.replace(/^.*?·\s*/, '')}</span>
                           <small>Độn Địa</small>
                         </button>`
                    )
                    .join('')}
                  ${unfound > 0 ? `<div class="bns-wp-unfound">${tr(`Còn ${unfound} trạm chưa tìm ra`, `${unfound} still to be found`)}</div>` : ''}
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
                       <div class="bns-side-label">${OPEN_WORLD_REGIONS.length} TIÊN VỰC THANH VÂN</div>
                       <div class="bns-quick-zones">
                         ${OPEN_WORLD_REGIONS.map(
                           (r) =>
                             `<button class="bns-qzone-btn ${r.id === inspectedZoneId ? 'active' : ''}" data-qzone="${r.id}">
                                <span>T${r.tierLevel} · ${r.name}</span>
                                <small>${levelLabel(r)}</small>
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
      this.hud.modalEl.querySelectorAll('.bns-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewLevel = btn.getAttribute('data-view') as WorldMapViewLevel;
          zoom = 1.0;
          panX = 0;
          panY = 0;
          hoveredTarget = null;
          render();
        });
      });

      this.hud.modalEl.querySelector('#m-close')!.addEventListener('click', () => this.hud.cb.onCloseModal());

      this.hud.modalEl.querySelector('#bns-open-region')?.addEventListener('click', () => {
        viewLevel = 'region';
        zoom = 1.0;
        panX = 0;
        panY = 0;
        hoveredTarget = null;
        render();
      });

      this.hud.modalEl.querySelector('#bns-windstride-region')?.addEventListener('click', () => {
        this.hud.cb.onFastTravelWaypoint(`wp-${inspectedZoneId}`, chosenDiff);
      });

      this.hud.modalEl.querySelectorAll('.bns-qzone-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          inspectedZoneId = btn.getAttribute('data-qzone') as OpenWorldRegionId;
          turnTo = territoryOf(inspectedZoneId);
          render();
        });
      });

      this.hud.modalEl.querySelectorAll('.ow-wp-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const wpId = btn.getAttribute('data-wp') || `wp-${inspectedZoneId}`;
          this.hud.cb.onFastTravelWaypoint(wpId, chosenDiff);
        });
      });

      this.hud.modalEl.querySelectorAll('#compass-diff-row .diff-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          chosenDiff = btn.getAttribute('data-diff') as DifficultyId;
          render();
        });
      });

      this.hud.modalEl.querySelectorAll<HTMLInputElement>('.bns-filter-chk input').forEach((chk) => {
        chk.addEventListener('change', () => {
          const key = chk.getAttribute('data-flt') as keyof WorldMapFilterState;
          if (key) filters[key] = chk.checked;
          redrawCanvas();
        });
      });

      // Realm tab controls
      this.hud.modalEl.querySelector('#compass-go')?.addEventListener('click', () => {
        const input = this.hud.modalEl.querySelector('#compass-map-input') as HTMLInputElement;
        const target = Math.max(1, Math.min(MAX_MAP_ID, parseInt(input.value, 10) || 1));
        this.hud.cb.onWarpToMap(target, chosenDiff);
      });
      this.hud.modalEl.querySelector('#compass-next-outdoor')?.addEventListener('click', () => {
        this.hud.cb.onWarpToMap(findNextMapByEnvironment(Math.max(1, player.currentMapId), 'outdoor'), chosenDiff);
      });
      this.hud.modalEl.querySelector('#compass-next-dungeon')?.addEventListener('click', () => {
        this.hud.cb.onWarpToMap(findNextMapByEnvironment(Math.max(1, player.currentMapId), 'dungeon'), chosenDiff);
      });
      this.hud.modalEl.querySelectorAll('.map-preset').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-map');
          const target = val === 'rand' ? 1 + Math.floor(Math.random() * MAX_MAP_ID) : parseInt(val || '1', 10);
          this.hud.cb.onWarpToMap(target, chosenDiff);
        });
      });

      // Interactive Pan, Wheel Zoom, Hover Tooltip, Click Drill-Down & Right-Click Zoom-Out (Blade & Soul!)
      const canvas = this.hud.modalEl.querySelector('#bns-world-canvas') as HTMLCanvasElement | null;
      const tooltip = this.hud.modalEl.querySelector('#bns-map-tooltip') as HTMLElement | null;
      if (canvas) {
        redrawCanvas();
        if (viewLevel === 'world') spin(canvas);

        // The turning globe is redrawn every frame anyway.
        const redrawAfterZoom = (): void => {
          if (viewLevel !== 'world') redrawCanvas();
        };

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
            if (viewLevel === 'world') {
              const degrees = ((180 / Math.PI) * canvas.width) / Math.max(1, canvas.getBoundingClientRect().width) / globeRadius(canvas.height, zoom);
              turnTo = null;
              globe.lon = ((globe.lon - dx * degrees + 540) % 360) - 180;
              globe.lat = THREE.MathUtils.clamp(globe.lat + dy * degrees, -80, 80);
              return;
            }
            panX = THREE.MathUtils.clamp(panX + dx, -360 * Math.max(1, zoom), 360 * Math.max(1, zoom));
            panY = THREE.MathUtils.clamp(panY + dy, -300 * Math.max(1, zoom), 300 * Math.max(1, zoom));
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
            this.hud.cb.onFastTravelWaypoint(hit.id, chosenDiff);
          }
        });

        canvas.addEventListener('dblclick', (e) => {
          const [mx, my] = getCanvasPoint(e);
          const hit = findHit(mx, my);
          if (hit && hit.kind === 'region') {
            this.hud.cb.onFastTravelWaypoint(`wp-${hit.zoneId}`, chosenDiff);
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
            const before = zoom;
            zoom = THREE.MathUtils.clamp(zoom * factor, 0.85, maxZoom());
            if (viewLevel === 'world') {
              // What lies under the pointer stays there.
              const [mx, my] = getCanvasPoint(e);
              const degrees = (180 / Math.PI) * (1 / globeRadius(canvas.height, before) - 1 / globeRadius(canvas.height, zoom));
              turnTo = null;
              globe.lon += ((mx - canvas.width / 2) * degrees) / Math.max(0.3, Math.cos((globe.lat * Math.PI) / 180));
              globe.lat = THREE.MathUtils.clamp(globe.lat - (my - canvas.height / 2) * degrees, -80, 80);
            }
            redrawAfterZoom();
          },
          { passive: false }
        );

        this.hud.modalEl.querySelector('#bns-zoom-out-world')?.addEventListener('click', () => {
          viewLevel = 'world';
          zoom = 1.0;
          panX = 0;
          panY = 0;
          hoveredTarget = null;
          render();
        });
        this.hud.modalEl.querySelector('#bns-zoom-plus')?.addEventListener('click', () => {
          zoom = Math.min(maxZoom(), zoom * 1.35);
          if (viewLevel === 'world') turnTo = territoryOf(inspectedZoneId);
          redrawAfterZoom();
        });
        this.hud.modalEl.querySelector('#bns-zoom-minus')?.addEventListener('click', () => {
          zoom = Math.max(0.85, zoom / 1.35);
          redrawAfterZoom();
        });
        this.hud.modalEl.querySelector('#bns-zoom-reset')?.addEventListener('click', () => {
          zoom = 1.0;
          panX = 0;
          panY = 0;
          if (viewLevel === 'world') turnTo = territoryOf(inspectedZoneId);
          redrawAfterZoom();
        });
      }
    };

    this.hud.modalEl.classList.remove('hidden');
    render();
  }
}
