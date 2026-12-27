import * as THREE from 'three';
import { DungeonBlueprint, EnemySpawnBlueprint } from '../../core/worldTypes';
import { OPEN_ZONE_PLAYABLE_RADIUS } from '../../core/openWorldGenerator';
import { getLanguage } from '../../core/i18n';
import { EnemyEntity } from '../../game/enemyController';
import {
  AltarInstance,
  ChestInstance,
  ShrineInstance,
  WaypointInstance,
  ZonePortalInstance,
} from '../../engine/worldTypes';
import type { HudManager } from '../hudManager';

/** Circular radar. */
export class Minimap {
  constructor(private readonly hud: HudManager) {}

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
    questMarkers: ReadonlyArray<{ x: number; z: number; color?: string; giver?: boolean }> = []
  ): void {
    const ctx = this.hud.minimapCtx;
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
      // Soft dark translucent radar background & playable zone boundary circle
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
      const dirVn: Record<string, string> = getLanguage() === 'en' ? {} : { N: 'B', S: 'N', E: 'Đ', W: 'T' };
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
      if (c.opened || c.hidden) continue;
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
      if (m.giver) {
        // Someone with a quest: only shown once in range, so the rim stays free for objectives.
        if (d > maxR) continue;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0b1120';
        ctx.strokeText('!', cx + dx, cy + dy);
        ctx.fillStyle = m.color ?? '#38bdf8';
        ctx.fillText('!', cx + dx, cy + dy);
        continue;
      }
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      ctx.fillStyle = m.color ?? '#fde047';
      ctx.strokeStyle = '#0b1120';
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
      if (Math.abs(sp.x - playerPos.x) > radarHalfSpan || Math.abs(sp.z - playerPos.z) > radarHalfSpan) continue;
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
}
