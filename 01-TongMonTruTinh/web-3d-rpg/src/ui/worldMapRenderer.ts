import * as THREE from 'three';
import { ZONE_LAYOUTS } from '../data/zones';
import { loc } from '../core/english';
import { tr } from '../core/i18n';
import {
  getOpenWorldRegion,
  getWildLandmarks,
  getZoneBridges,
  getZoneFloatingIslands,
  getZonePlateaus,
  OPEN_ZONE_PLAYABLE_RADIUS,
  OpenWorldRegionId,
  type OpenZoneBlueprint,
  ZONE_PORTALS,
} from '../core/openWorldGenerator';
import { DungeonBlueprint } from '../core/worldTypes';
import { WaypointInstance } from '../engine/worldTypes';
import { getWildPaths, getZoneVillages } from '../core/wilds';
import { regionTerrainBitmap } from './regionTerrain';
import type { ExploreState } from '../core/exploration';
import { getVistaTowers, towerOver } from '../core/vistas';
import { mapFog } from './mapFog';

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
  /** Names of what the player has finished, trials among them. */
  doneFlags?: readonly string[];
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
  ctx.fillText(tr('B', 'N'), 0, -r - 7);
  ctx.fillText(tr('N', 'S'), 0, r + 15);
  ctx.fillText(tr('Đ', 'E'), r + 12, 4);
  ctx.fillText(tr('T', 'W'), -r - 12, 4);
  ctx.restore();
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
    explore?: ExploreState;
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
  const terrainBmp = regionTerrainBitmap(opts.zoneId);
  const drawSize = mapRadiusPx / 0.47;

  // 1. Draw pre-rendered topographic terrain bitmap cleanly clipped inside the zone boundary!
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, mapRadiusPx, 0, Math.PI * 2);
  ctx.clip();
  if (terrainBmp) ctx.drawImage(terrainBmp, cx - drawSize * 0.5, cy - drawSize * 0.5, drawSize, drawSize);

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
      if (showHeart) ctx.fillText(loc('☁️ Tiên Đảo'), ix, iy - 12 * u);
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
    if (showHeart) ctx.fillText(`☠️ ${loc(zone.bossName ?? 'BOSS')}`, bx, by - 14 * u);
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

  // Trials of the land already seen
  if (opts.isCurrentZone) {
    const done = new Set(opts.radarData?.doneFlags);
    ctx.font = `bold ${9 * u}px sans-serif`;
    for (const p of (opts.blueprint as Partial<OpenZoneBlueprint>).pois ?? []) {
      if (!p.trial || (!showHeart && Math.hypot(p.x, p.z) < 900)) continue;
      ctx.fillStyle = done.has(p.id) ? '#64748b' : p.trial.sealed ? '#5ff2e0' : '#fdba74';
      ctx.beginPath();
      ctx.arc(toMapX(p.x), toMapY(p.z), 2.8 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // What no tower has shown yet stays under the clouds
  const known = !opts.explore || opts.explore.mapZones.includes(opts.zoneId);
  const open = (x: number, z: number): boolean => known || opts.explore!.vistas.includes(towerOver(opts.zoneId, x, z).id);
  if (!known) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, mapRadiusPx, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mapFog(opts.zoneId, opts.explore!.vistas), cx - mapRadiusPx, cy - mapRadiusPx, mapRadiusPx * 2, mapRadiusPx * 2);
    ctx.restore();
  }
  for (const t of getVistaTowers(opts.zoneId)) {
    if (!showHeart && !t.central && Math.hypot(t.x, t.z) < 900) continue;
    const x = toMapX(t.x);
    const y = toMapY(t.z);
    const lit = known || opts.explore!.vistas.includes(t.id);
    ctx.fillStyle = lit ? '#7dffdc' : '#fbbf24';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.moveTo(x - 3.4 * u, y + 5 * u);
    ctx.lineTo(x - 1.6 * u, y - 4 * u);
    ctx.lineTo(x, y - 8 * u);
    ctx.lineTo(x + 1.6 * u, y - 4 * u);
    ctx.lineTo(x + 3.4 * u, y + 5 * u);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    if (opts.zoom >= 1.6) {
      ctx.textAlign = 'center';
      ctx.font = `600 ${9.5 * u}px sans-serif`;
      ctx.fillText(tr(t.name.vi, t.name.en), x, y + 16 * u);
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
      if (!wp.unlocked && !open(wp.x, wp.z)) continue;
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
      ctx.fillText(loc(wp.name.replace(/^.*?·\s*/, '')), wx, wy + r + 12 * u);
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
    // The whole-zone view only has room for the direction; the destination shows closer in or under the mouse.
    const fullLabel = loc(p.label.replace(/^Cổng\s+/i, ''));
    const gate = `🚪 ${isHov || opts.zoom >= 1.6 ? fullLabel : fullLabel.split('→')[0].trim()}`;
    if (Math.abs(px - cx) > Math.abs(py - cy)) {
      // East and west gates write away from the middle, or towards it where the map ends.
      const width = ctx.measureText(gate).width;
      const west = px < cx;
      const fits = west ? px - 11 * u - width > cx - mapRadiusPx : px + 11 * u + width < cx + mapRadiusPx;
      const left = west === fits;
      ctx.textAlign = left ? 'right' : 'left';
      ctx.fillText(gate, left ? px - 11 * u : px + 11 * u, py + 4 * u);
    } else {
      ctx.fillText(gate, Math.max(cx - mapRadiusPx + 75, Math.min(cx + mapRadiusPx - 75, px)), py < cy ? py - 11 * u : py + 17 * u);
    }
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
