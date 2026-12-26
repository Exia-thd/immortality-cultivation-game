import * as THREE from 'three';
import { ZONE_LAYOUTS } from '../data/zones';
import { tr } from '../core/i18n';
import {
  getOpenWorldRegion,
  getWildLandmarks,
  getZoneBridges,
  getZoneFloatingIslands,
  getZonePlateaus,
  getZoneRiverDistance,
  getZoneTerrainHeight,
  OPEN_WORLD_REGIONS,
  OPEN_ZONE_PLAYABLE_RADIUS,
  OpenWorldRegionId,
  WATER_LEVEL,
  ZONE_PORTALS,
} from '../core/openWorldGenerator';
import { DungeonBlueprint } from '../core/worldTypes';
import { WaypointInstance } from '../engine/worldTypes';
import { getWildPaths, getZoneVillages } from '../core/wilds';

export type WorldMapViewLevel = 'world' | 'region' | 'realm';

export interface WorldMapFilterState {
  waypoints: boolean;
  bosses: boolean;
  chests: boolean;
  shrines: boolean;
  islands: boolean;
  rivers: boolean;
}

export interface WorldMapRadarData {
  playerPos: THREE.Vector3;
  playerYaw: number;
  chests?: readonly { position: THREE.Vector3; opened: boolean; hidden?: boolean }[];
  shrines?: readonly { position: THREE.Vector3; used: boolean }[];
  elders?: readonly { position: THREE.Vector3; name: string }[];
  questMarkers?: ReadonlyArray<{ x: number; z: number; color?: string; giver?: boolean }>;
}

export interface MapHitTarget {
  kind: 'region' | 'waypoint' | 'portal';
  id: string;
  label: string;
  sublabel?: string;
  zoneId: OpenWorldRegionId;
  x: number;
  y: number;
  radius: number;
  unlocked?: boolean;
}

interface ContinentPolySpec {
  id: OpenWorldRegionId;
  icon: string;
  cx: number;
  cy: number;
  fillA: string;
  fillB: string;
  stroke: string;
  poly: ReadonlyArray<[number, number]>; // Normalized 0..1 coordinates on 940x580 canvas
  peaks: ReadonlyArray<[number, number, number]>;
}

/**
 * Hand-crafted Xianxia Continent geography matching the exact 6 interconnected Open Zones
 * (Bắc ↑ · Nam ↓ · Tây ← · Đông →):
 *   Row 1 (North): Đào Hoa Tiên Cốc (NW) — Tuyết Lĩnh Băng Phong (N) — Thái Cổ Lôi Đỉnh (NE)
 *   Row 2 (South): Thanh Vân Sơn Môn (SW) — Thúy Trúc Tiên Lâm (S)  — Xích Diễm Hỏa Cốc (SE)
 */
export const CONTINENT_TERRITORIES: readonly ContinentPolySpec[] = [
  {
    id: 'peach_valley',
    icon: '🌸',
    cx: 0.22,
    cy: 0.28,
    fillA: '#4a2342',
    fillB: '#2b1428',
    stroke: '#f472b6',
    poly: [
      [0.08, 0.22],
      [0.15, 0.11],
      [0.29, 0.10],
      [0.36, 0.19],
      [0.35, 0.37],
      [0.27, 0.43],
      [0.13, 0.42],
      [0.07, 0.33],
    ],
    peaks: [
      [0.16, 0.22, 16],
      [0.28, 0.20, 14],
    ],
  },
  {
    id: 'snow_peaks',
    icon: '❄️',
    cx: 0.51,
    cy: 0.24,
    fillA: '#1e3a5f',
    fillB: '#12243d',
    stroke: '#7dd3fc',
    poly: [
      [0.39, 0.16],
      [0.48, 0.08],
      [0.62, 0.10],
      [0.66, 0.21],
      [0.63, 0.38],
      [0.50, 0.41],
      [0.39, 0.36],
    ],
    peaks: [
      [0.47, 0.18, 22],
      [0.57, 0.17, 24],
      [0.52, 0.26, 18],
    ],
  },
  {
    id: 'thunder_ruins',
    icon: '⚡',
    cx: 0.80,
    cy: 0.27,
    fillA: '#311b54',
    fillB: '#1b0f32',
    stroke: '#c084fc',
    poly: [
      [0.70, 0.16],
      [0.80, 0.10],
      [0.91, 0.17],
      [0.93, 0.32],
      [0.86, 0.42],
      [0.72, 0.40],
      [0.68, 0.28],
    ],
    peaks: [
      [0.77, 0.22, 20],
      [0.86, 0.24, 19],
    ],
  },
  {
    id: 'sanctuary',
    icon: '🏯',
    cx: 0.23,
    cy: 0.70,
    fillA: '#134039',
    fillB: '#0c2724',
    stroke: '#34d399',
    poly: [
      [0.09, 0.56],
      [0.21, 0.50],
      [0.35, 0.54],
      [0.37, 0.71],
      [0.31, 0.85],
      [0.16, 0.86],
      [0.08, 0.73],
    ],
    peaks: [
      [0.16, 0.64, 17],
      [0.29, 0.62, 15],
    ],
  },
  {
    id: 'bamboo_forest',
    icon: '🎋',
    cx: 0.52,
    cy: 0.71,
    fillA: '#14442d',
    fillB: '#0b291b',
    stroke: '#4ade80',
    poly: [
      [0.40, 0.53],
      [0.54, 0.49],
      [0.65, 0.55],
      [0.66, 0.74],
      [0.57, 0.87],
      [0.42, 0.85],
      [0.39, 0.68],
    ],
    peaks: [
      [0.47, 0.63, 15],
      [0.58, 0.65, 16],
    ],
  },
  {
    id: 'volcanic_basin',
    icon: '🌋',
    cx: 0.80,
    cy: 0.71,
    fillA: '#4d2214',
    fillB: '#2b1109',
    stroke: '#fb923c',
    poly: [
      [0.70, 0.55],
      [0.82, 0.51],
      [0.92, 0.60],
      [0.91, 0.79],
      [0.81, 0.87],
      [0.69, 0.82],
      [0.68, 0.66],
    ],
    peaks: [
      [0.78, 0.64, 21],
      [0.85, 0.68, 17],
    ],
  },
];

const CONTINENT_ROUTES: ReadonlyArray<[OpenWorldRegionId, OpenWorldRegionId]> = [
  ['sanctuary', 'peach_valley'],
  ['sanctuary', 'bamboo_forest'],
  ['peach_valley', 'snow_peaks'],
  ['bamboo_forest', 'snow_peaks'],
  ['bamboo_forest', 'volcanic_basin'],
  ['snow_peaks', 'thunder_ruins'],
  ['volcanic_basin', 'thunder_ruins'],
];

/** Cache static topographic terrain bitmaps per zone so panning & zooming Region Maps stays locked 60 FPS! */
const regionTerrainCache = new Map<OpenWorldRegionId, HTMLCanvasElement>();

function getOrBuildRegionTerrainCanvas(zoneId: OpenWorldRegionId): HTMLCanvasElement {
  const existing = regionTerrainCache.get(zoneId);
  if (existing) return existing;

  const size = 760;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const zone = getOpenWorldRegion(zoneId);
  const half = size * 0.5;
  const radPx = size * 0.47;
  const worldPerPx = OPEN_ZONE_PLAYABLE_RADIUS / radPx;

  const baseColor = new THREE.Color(zone.palette.terrain.ground);
  const accentColor = new THREE.Color(zone.palette.terrain.accent);
  const peakColor = new THREE.Color(zone.liquidStyle === 'lava' ? 0x7c2d12 : 0xe2e8f0);
  const waterColor = new THREE.Color(
    zone.liquidStyle === 'lava' ? 0xf97316 : zone.liquidStyle === 'ice' ? 0xbae6fd : 0x0ea5e9
  );
  const c = new THREE.Color(0, 0, 0);
  const water = new THREE.Color();
  const heights = new Float32Array(size * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) heights[py * size + px] = getZoneTerrainHeight(zoneId, (px - half) * worldPerPx, (py - half) * worldPerPx);
  }

  for (let py = 0; py < size; py++) {
    const wz = (py - half) * worldPerPx;
    for (let px = 0; px < size; px++) {
      const wx = (px - half) * worldPerPx;
      const dist = Math.hypot(wx, wz);
      const idx = (py * size + px) * 4;
      if (dist > OPEN_ZONE_PLAYABLE_RADIUS) {
        data[idx + 3] = 0;
        continue;
      }

      const h = heights[py * size + px];
      // 0 land .. 1 water, blended over about a pixel so shores stay smooth when zoomed in.
      let wet = 0;
      if (zone.liquidStyle !== 'none') {
        wet = (WATER_LEVEL - h) / 1.4 + 0.5;
        if (dist < 420) wet = Math.max(wet, (18 - getZoneRiverDistance(zoneId, wx, wz)) / worldPerPx + 0.5);
        wet = Math.max(0, Math.min(1, wet));
      }

      if (wet < 1) {
        // Elevation shading + contour bands for authentic Wuxia topographic map feel!
        const elevT = Math.max(0, Math.min(1, (h + 2) / 58));
        c.copy(baseColor).lerp(accentColor, elevT * 0.65);
        if (elevT > 0.62) c.lerp(peakColor, (elevT - 0.62) * 1.45);
        // Subtle hillshade from NW sunlight
        const hx = heights[py * size + Math.min(size - 1, px + 1)];
        const hz = heights[Math.min(size - 1, py + 1) * size + px];
        const shade = Math.max(0.6, Math.min(1.35, 1.0 + (h - hx + (h - hz)) * 0.05));
        c.multiplyScalar(shade * 0.72);
      }
      if (wet > 0) {
        const depthT = Math.max(0, Math.min(1, (WATER_LEVEL - h) / 2.4));
        water.copy(waterColor).multiplyScalar(1.05 - depthT * 0.34);
        c.lerp(water, wet);
      }

      data[idx] = Math.min(255, Math.round(c.r * 255));
      data[idx + 1] = Math.min(255, Math.round(c.g * 255));
      data[idx + 2] = Math.min(255, Math.round(c.b * 255));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  regionTerrainCache.set(zoneId, off);
  return off;
}

function drawInkMountain(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, stroke: string): void {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.strokeStyle = stroke;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - h * 1.15, y + h * 0.45);
  ctx.lineTo(x, y - h * 0.85);
  ctx.lineTo(x + h * 1.15, y + h * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCompassRose(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  const pts = [
    [0, -r * 1.15],
    [r * 0.22, -r * 0.22],
    [r * 1.15, 0],
    [r * 0.22, r * 0.22],
    [0, r * 1.15],
    [-r * 0.22, r * 0.22],
    [-r * 1.15, 0],
    [-r * 0.22, -r * 0.22],
  ];
  ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('B', 0, -r - 7);
  ctx.fillText('N', 0, r + 15);
  ctx.fillText('Đ', r + 12, 4);
  ctx.fillText('T', -r - 12, 4);
  ctx.restore();
}

/**
 * Renders Level 1: Full Illustrated Blade & Soul-style Continent World Map (6 Interconnected Regions).
 * Returns clickable hit targets in canvas pixel space.
 */
export function renderContinentWorldMap(
  canvas: HTMLCanvasElement,
  opts: {
    currentZoneId: OpenWorldRegionId;
    isOpenWorld: boolean;
    selectedZoneId: OpenWorldRegionId;
    hoveredId: string | null;
    unlockedWaypoints: ReadonlySet<string>;
    zoom: number;
    panX: number;
    panY: number;
  }
): MapHitTarget[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const W = canvas.width;
  const H = canvas.height;
  const targets: MapHitTarget[] = [];

  // 1. Deep Azure Eastern Sea parchment-jade backdrop
  const seaGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.62);
  seaGrad.addColorStop(0, '#0f2844');
  seaGrad.addColorStop(0.6, '#091a2e');
  seaGrad.addColorStop(1, '#050d18');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle antique sea grid & ocean wave contours
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 60; gx < W; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 50; gy < H; gy += 75) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  // Watermark title in sea
  ctx.fillStyle = 'rgba(148, 163, 184, 0.09)';
  ctx.font = 'italic 700 22px serif';
  ctx.textAlign = 'center';
  ctx.fillText('ĐÔNG HẢI · ĐẠI LỤC THANH VÂN', W * 0.5, H - 18);
  ctx.restore();

  // Apply Pan & Zoom transform
  ctx.save();
  ctx.translate(W * 0.5 + opts.panX, H * 0.5 + opts.panY);
  ctx.scale(opts.zoom, opts.zoom);
  ctx.translate(-W * 0.5, -H * 0.5);

  const toScreen = (nx: number, ny: number): [number, number] => [
    W * 0.5 + opts.panX + (nx * W - W * 0.5) * opts.zoom,
    H * 0.5 + opts.panY + (ny * H - H * 0.5) * opts.zoom,
  ];

  // 2. Glowing Windstride / Sơn Môn Travel Routes connecting regions
  const byId = new Map(CONTINENT_TERRITORIES.map((t) => [t.id, t]));
  for (const [aId, bId] of CONTINENT_ROUTES) {
    const a = byId.get(aId)!;
    const b = byId.get(bId)!;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(a.cx * W, a.cy * H);
    const mx = (a.cx + b.cx) * 0.5 * W;
    const my = (a.cy + b.cy) * 0.5 * H - 14;
    ctx.quadraticCurveTo(mx, my, b.cx * W, b.cy * H);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Draw 6 Organic Painted Continent Territories
  for (const t of CONTINENT_TERRITORIES) {
    const region = OPEN_WORLD_REGIONS.find((r) => r.id === t.id)!;
    const isCurrent = opts.isOpenWorld && opts.currentZoneId === t.id;
    const isSelected = opts.selectedZoneId === t.id;
    const isHovered = opts.hoveredId === t.id;
    const unlocked = opts.unlockedWaypoints.has(`wp-${t.id}`);

    const cx = t.cx * W;
    const cy = t.cy * H;

    // Soft coastal aura / shelf
    ctx.save();
    ctx.beginPath();
    t.poly.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px * W, py * H);
      else ctx.lineTo(px * W, py * H);
    });
    ctx.closePath();

    ctx.shadowColor = isHovered || isSelected ? t.stroke : 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = isHovered || isSelected ? 26 : 16;

    const grad = ctx.createRadialGradient(cx, cy - 16, 12, cx, cy, 130);
    grad.addColorStop(0, t.fillA);
    grad.addColorStop(1, t.fillB);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = isHovered || isSelected ? 3.2 : isCurrent ? 2.6 : 1.7;
    ctx.strokeStyle = isSelected || isHovered ? '#fde047' : t.stroke;
    ctx.stroke();
    ctx.restore();

    // Painterly ink-brush mountain peaks inside territory
    for (const [mx, my, mh] of t.peaks) {
      drawInkMountain(ctx, mx * W, my * H, mh, t.stroke);
    }

    // Region Tier Badge + Icon + Title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '26px sans-serif';
    ctx.fillText(t.icon, cx, cy - 14);

    // Tier pill
    const pillTxt = `T${region.tierLevel} · ${region.recommendedLevel}`;
    ctx.font = 'bold 11px sans-serif';
    const pw = ctx.measureText(pillTxt).width + 16;
    ctx.fillStyle = 'rgba(8, 15, 29, 0.85)';
    ctx.strokeStyle = t.stroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - pw * 0.5, cy - 4, pw, 19, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.fillText(pillTxt, cx, cy + 9);

    // Region Name
    ctx.font = '800 15px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 6;
    ctx.fillText(region.name, cx, cy + 33);

    // Cultivation Realm + Unlock status
    ctx.shadowBlur = 0;
    ctx.font = '600 11px sans-serif';
    ctx.fillStyle = unlocked ? '#6ee7b7' : '#94a3b8';
    ctx.fillText(`${region.recommendedRealm} · ${unlocked ? '🌀 Đã mở Truyền Tống' : '🧭 Nhấp để xem chi tiết'}`, cx, cy + 50);

    // Live pulsing "Bạn đang ở đây" marker!
    if (isCurrent) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, cy - 48, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('📍 VỊ TRÍ CỦA BẠN', cx, cy - 60);
    }
    ctx.restore();

    const [sx, sy] = toScreen(t.cx, t.cy);
    targets.push({
      kind: 'region',
      id: t.id,
      label: region.name,
      sublabel: `${region.recommendedLevel} · ${region.recommendedRealm} — Nhấp để phóng to · Nhấp đúp để Truyền Tống!`,
      zoneId: t.id,
      x: sx,
      y: sy,
      radius: 78 * opts.zoom,
      unlocked,
    });
  }

  ctx.restore();

  // Ornate Wuxia Compass Rose in bottom-left corner
  drawCompassRose(ctx, 52, H - 54, 22);

  return targets;
}

/**
 * Renders Level 2: Blade & Soul Zoomed Region Detailed Map with Real Topographic Terrain,
 * Winding Rivers, Red Bridges, Plateaus, Floating Sky Islands & Clickable Windstride Waypoints!
 */
export function renderRegionDetailedMap(
  canvas: HTMLCanvasElement,
  opts: {
    zoneId: OpenWorldRegionId;
    isCurrentZone: boolean;
    isOpenWorld: boolean;
    blueprint: DungeonBlueprint;
    localWaypoints: readonly WaypointInstance[];
    unlockedWaypoints: ReadonlySet<string>;
    radarData?: WorldMapRadarData;
    filters: WorldMapFilterState;
    hoveredId: string | null;
    zoom: number;
    panX: number;
    panY: number;
  }
): MapHitTarget[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const W = canvas.width;
  const H = canvas.height;
  const targets: MapHitTarget[] = [];

  // Dark slate-jade parchment canvas backdrop
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.6);
  bg.addColorStop(0, '#10233a');
  bg.addColorStop(1, '#060e1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W * 0.5 + opts.panX, H * 0.5 + opts.panY);
  ctx.scale(opts.zoom, opts.zoom);
  ctx.translate(-W * 0.5, -H * 0.5);

  const cx = W * 0.5;
  const cy = H * 0.5;
  const mapRadiusPx = Math.min(W, H) * 0.44;
  const scale = mapRadiusPx / OPEN_ZONE_PLAYABLE_RADIUS;
  const toMapX = (wx: number) => cx + wx * scale;
  const toMapY = (wz: number) => cy + wz * scale;
  const toScreen = (mx: number, my: number): [number, number] => [
    W * 0.5 + opts.panX + (mx - W * 0.5) * opts.zoom,
    H * 0.5 + opts.panY + (my - H * 0.5) * opts.zoom,
  ];

  // Symbols keep a readable size while the land under them grows.
  const u = 1 / Math.max(1, Math.pow(opts.zoom, 0.82));
  // The heart of the zone is crowded; its small labels appear once the player zooms in on it.
  const showHeart = opts.zoom >= 2.4;
  const zone = getOpenWorldRegion(opts.zoneId);
  const terrainBmp = getOrBuildRegionTerrainCanvas(opts.zoneId);
  const drawSize = mapRadiusPx / 0.47;

  // 1. Draw pre-rendered topographic terrain bitmap cleanly clipped inside the zone boundary!
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, mapRadiusPx, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(terrainBmp, cx - drawSize * 0.5, cy - drawSize * 0.5, drawSize, drawSize);

  // Subtle range rings (1 km / 2 km)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  for (const r of [1000, 2000]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Compass Highways
  const portals = ZONE_PORTALS[opts.zoneId] ?? [];
  ctx.strokeStyle = 'rgba(235, 214, 175, 0.52)';
  ctx.lineWidth = 4.2 * u;
  for (const p of portals) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(toMapX(p.x), toMapY(p.z));
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(221, 199, 160, 0.42)';
  ctx.lineWidth = 2 * u;
  ctx.setLineDash([6 * u, 4 * u]);
  for (const path of [...ZONE_LAYOUTS[opts.zoneId].paths, ...getWildPaths(opts.zoneId)]) {
    ctx.beginPath();
    path.forEach(([x, z], i) => (i ? ctx.lineTo(toMapX(x), toMapY(z)) : ctx.moveTo(toMapX(x), toMapY(z))));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Red Bridges
  if (opts.filters.rivers) {
    for (const br of getZoneBridges(opts.zoneId)) {
      ctx.save();
      ctx.translate(toMapX(br.x), toMapY(br.z));
      ctx.rotate(-br.rotY);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1;
      const bw = Math.max(4 * u, br.length * scale);
      const bh = Math.max(3 * u, br.width * scale);
      ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
      ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
      ctx.restore();
    }
  }

  // 4 Mountain Plateaus
  const plateaus = getZonePlateaus(opts.zoneId);
  for (const pl of plateaus) {
    const px = toMapX(pl.x);
    const py = toMapY(pl.z);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(4 * u, pl.radius * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 4 Floating Sky Islands
  if (opts.filters.islands) {
    for (const isl of getZoneFloatingIslands(opts.zoneId)) {
      const ix = toMapX(isl.x);
      const iy = toMapY(isl.z);
      ctx.fillStyle = 'rgba(94, 234, 212, 0.28)';
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ix, iy, Math.max(4 * u, isl.radius * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ccfbf1';
      ctx.font = `bold ${10 * u}px sans-serif`;
      ctx.textAlign = 'center';
      if (showHeart) ctx.fillText('☁️ Tiên Đảo', ix, iy - 12 * u);
    }
  }

  ctx.textAlign = 'center';
  for (const lm of [...getWildLandmarks(opts.zoneId), ...(showHeart ? ZONE_LAYOUTS[opts.zoneId].landmarks : [])]) {
    const lx = toMapX(lm.x);
    const ly = toMapY(lm.z);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(lx, ly - 7 * u);
    ctx.lineTo(lx + 4 * u, ly + 4 * u);
    ctx.lineTo(lx - 4 * u, ly + 4 * u);
    ctx.fill();
    ctx.font = `bold ${10 * u}px sans-serif`;
    if (opts.zoom >= 1.6) ctx.fillText(tr(lm.name.vi, lm.name.en), lx, ly + 15 * u);
  }

  // Central Safe Plaza
  ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(5 * u, 38 * scale), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Boss Sanctum
  if (opts.filters.bosses && zone.bossPos) {
    const bx = toMapX(zone.bossPos.x);
    const by = toMapY(zone.bossPos.z);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bx, by, 9 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe4e6';
    ctx.font = `bold ${11 * u}px sans-serif`;
    ctx.textAlign = 'center';
    if (showHeart) ctx.fillText(`☠️ ${zone.bossName ?? 'BOSS'}`, bx, by - 14 * u);
  }

  // Live Chests & Shrines (when viewing current active zone)
  if (opts.isCurrentZone && opts.radarData) {
    if (opts.filters.chests && opts.radarData.chests) {
      ctx.fillStyle = '#fbbf24';
      for (const ch of opts.radarData.chests) {
        if (ch.opened || ch.hidden) continue;
        const x = toMapX(ch.position.x);
        const y = toMapY(ch.position.z);
        ctx.fillRect(x - 2.5 * u, y - 2.5 * u, 5 * u, 5 * u);
      }
    }
    if (opts.filters.shrines && opts.radarData.shrines) {
      ctx.fillStyle = '#34d399';
      for (const sh of opts.radarData.shrines) {
        ctx.beginPath();
        ctx.arc(toMapX(sh.position.x), toMapY(sh.position.z), 3.2 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Clickable Blade & Soul Windstride Waypoints!
  if (opts.filters.waypoints) {
    const wpList: Array<{ id: string; name: string; x: number; z: number; unlocked: boolean }> =
      opts.isCurrentZone && opts.localWaypoints.length > 0
        ? opts.localWaypoints.map((w) => ({
            id: w.id,
            name: w.name,
            x: w.position.x,
            z: w.position.z,
            unlocked: w.unlocked,
          }))
        : [
            {
              id: `wp-${opts.zoneId}`,
              name: `${zone.name} · Trạm Trung Tâm`,
              x: opts.zoneId === 'sanctuary' ? 14 : -14,
              z: opts.zoneId === 'sanctuary' ? 10 : 12,
              unlocked: true,
            },
            ...plateaus.map((pl, i) => ({
              id: `wp-${opts.zoneId}-p${i + 1}`,
              name: pl.name,
              x: pl.x - 18,
              z: pl.z + 18,
              unlocked: opts.unlockedWaypoints.has(`wp-${opts.zoneId}-p${i + 1}`),
            })),
            ...getZoneVillages(opts.zoneId).map((v) => ({
              id: `wp-${v.id}`,
              name: v.name.vi,
              x: v.x + 9,
              z: v.z + 9,
              unlocked: opts.unlockedWaypoints.has(`wp-${v.id}`),
            })),
          ];

    for (const wp of wpList) {
      const isHeart = Math.hypot(wp.x, wp.z) < 900;
      const isCentre = wp.id === `wp-${opts.zoneId}`;
      if (isHeart && !isCentre && !showHeart) continue;
      const wx = toMapX(wp.x);
      const wy = toMapY(wp.z);
      const isHov = opts.hoveredId === wp.id;

      ctx.save();
      ctx.fillStyle = wp.unlocked ? '#38bdf8' : '#f43f5e';
      ctx.strokeStyle = isHov ? '#fde047' : '#ffffff';
      ctx.lineWidth = (isHov ? 2.6 : 1.6) * u;
      const r = (isHov ? 10 : 7.5) * u;
      ctx.beginPath();
      ctx.moveTo(wx, wy - r);
      ctx.lineTo(wx + r * 0.85, wy);
      ctx.lineTo(wx, wy + r);
      ctx.lineTo(wx - r * 0.85, wy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHov ? '#fef08a' : '#e0f2fe';
      ctx.font = isHov ? `bold ${12 * u}px sans-serif` : `600 ${11 * u}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 4;
      ctx.fillText(wp.name.replace(/^.*?·\s*/, ''), wx, wy + r + 12 * u);
      ctx.restore();

      const [sx, sy] = toScreen(wx, wy);
      targets.push({
        kind: 'waypoint',
        id: wp.id,
        label: wp.name,
        sublabel: wp.unlocked ? '🌀 Nhấp để Truyền Tống nhanh ngay lập tức!' : '🧭 Nhấp để Truyền Tống tới vùng này',
        zoneId: opts.zoneId,
        x: sx,
        y: sy,
        radius: 15 * u * opts.zoom,
        unlocked: wp.unlocked,
      });
    }
  }

  // Adjacent Zone Portals on the compass borders
  for (const p of portals) {
    const px = toMapX(p.x);
    const py = toMapY(p.z);
    const isHov = opts.hoveredId === p.id;
    const colHex = `#${p.colorHex.toString(16).padStart(6, '0')}`;

    ctx.save();
    ctx.fillStyle = colHex;
    ctx.strokeStyle = isHov ? '#fde047' : '#ffffff';
    ctx.lineWidth = (isHov ? 2.8 : 1.8) * u;
    ctx.beginPath();
    ctx.arc(px, py, (isHov ? 9 : 6) * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${10 * u}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 5;
    ctx.fillText(`🚪 ${p.label.replace(/^Cổng\s+/i, '')}`, Math.max(cx - mapRadiusPx + 75, Math.min(cx + mapRadiusPx - 75, px)), py < cy ? py - 11 * u : py + 17 * u);
    ctx.restore();

    const [sx, sy] = toScreen(px, py);
    targets.push({
      kind: 'portal',
      id: p.id,
      label: p.label,
      sublabel: '🚪 Nhấp để chuyển sang Bản Đồ Vùng kế bên',
      zoneId: p.toZone,
      x: sx,
      y: sy,
      radius: 14 * u * opts.zoom,
    });
  }

  // Quests go on top of waypoints and portals
  if (opts.isCurrentZone && opts.radarData) {
    ctx.textAlign = 'center';
    ctx.lineWidth = 4 * u;
    ctx.strokeStyle = '#0b1120';
    // Three villagers share a well: from afar one sign above the village says enough.
    const signs: Array<{ x: number; y: number }> = [];
    for (const m of opts.radarData.questMarkers ?? []) {
      const x = toMapX(m.x);
      let y = toMapY(m.z) + 7 * u;
      if (m.giver) {
        y -= 14 * u;
        if (signs.some((s) => Math.hypot(s.x - x, s.y - y) < 9 * u)) continue;
        signs.push({ x, y });
      }
      const sign = m.giver ? '!' : '◆';
      ctx.font = `900 ${(m.giver ? 17 : 22) * u}px sans-serif`;
      ctx.fillStyle = m.color ?? '#fde047';
      ctx.strokeText(sign, x, y);
      ctx.fillText(sign, x, y);
    }
  }

  // Player Live Arrow (if currently in this zone)
  if (opts.isCurrentZone && opts.radarData) {
    const px = toMapX(opts.radarData.playerPos.x);
    const py = toMapY(opts.radarData.playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-opts.radarData.playerYaw);
    ctx.scale(u, u);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-7, -7);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(7, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // End circular boundary clip

  // Ornate golden-cyan zone frame border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, mapRadiusPx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, mapRadiusPx + 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore(); // End Pan & Zoom

  // Compass Rose in bottom-left
  drawCompassRose(ctx, 52, H - 54, 22);

  return targets;
}
