import type { LayoutArchetypeId } from './types';
import { ROOM_BY_KIND, RoomKind, RoomTemplate } from '../data/dungeon/rooms';

export interface DoorSpec {
  tx1: number;
  tz1: number;
  tx2: number;
  tz2: number;
  isBossGate?: boolean;
}

export interface PlacedRoom {
  id: string;
  template: RoomTemplate;
  /** Template rows after mirroring. */
  rows: readonly string[];
  tx: number;
  tz: number;
  w: number;
  h: number;
  isKeyVault?: boolean;
}

export interface FloorBand {
  id: 'nhap_mon' | 'tham_uyen' | 'cuu_tang' | 'vo_tan';
  label: string;
  from: number;
  to: number;
  /** Rooms between the entrance and the lieutenant. */
  middle: readonly [number, number];
  /** Modifier picks before entering. */
  modifierPicks: number;
  treasures: number;
}

export const FLOOR_BANDS: readonly FloorBand[] = [
  { id: 'nhap_mon', label: 'Nhập Môn', from: 1, to: 50, middle: [3, 3], modifierPicks: 0, treasures: 1 },
  { id: 'tham_uyen', label: 'Thâm Uyên', from: 51, to: 500, middle: [4, 5], modifierPicks: 1, treasures: 1 },
  { id: 'cuu_tang', label: 'Cửu Tầng', from: 501, to: 2000, middle: [5, 6], modifierPicks: 2, treasures: 2 },
  { id: 'vo_tan', label: 'Vô Tận', from: 2001, to: 9999, middle: [6, 7], modifierPicks: 3, treasures: 2 },
];

export function getFloorBand(mapId: number): FloorBand {
  return FLOOR_BANDS.find((b) => mapId <= b.to) ?? FLOOR_BANDS[FLOOR_BANDS.length - 1];
}

type Side = 'N' | 'S' | 'E' | 'W';
const OPPOSITE: Record<Side, Side> = { N: 'S', S: 'N', E: 'W', W: 'E' };
const STEP: Record<Side, readonly [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

/** How each archetype bends the main road. */
const LAYOUT_STYLE: Record<LayoutArchetypeId, { turn: number; keepTurning: boolean; extraRooms: number }> = {
  cross_sanctum: { turn: 0.12, keepTurning: false, extraRooms: 0 },
  serpentine: { turn: 0.75, keepTurning: false, extraRooms: 0 },
  twin_paths: { turn: 0.35, keepTurning: false, extraRooms: 0 },
  colosseum: { turn: 0.22, keepTurning: false, extraRooms: 0 },
  spiral_labyrinth: { turn: 0.7, keepTurning: true, extraRooms: 0 },
  grand_expedition: { turn: 0.4, keepTurning: false, extraRooms: 1 },
};

const isFloor = (rows: readonly string[], x: number, z: number): boolean => {
  const c = rows[z]?.[x];
  return c !== undefined && c !== '#';
};

/** Edge tiles a doorway may use, best ones (with a floor neighbour, so the door can be two tiles wide) first. */
function doorTiles(rows: readonly string[], side: Side): Array<[number, number]> {
  const w = rows[0].length;
  const h = rows.length;
  const out: Array<[number, number]> = [];
  if (side === 'N' || side === 'S') {
    const z = side === 'N' ? 0 : h - 1;
    for (let x = 0; x < w; x++) if (rows[z][x] === '.') out.push([x, z]);
    return out.sort((a, b) => Math.abs(a[0] - (w - 1) / 2) - Math.abs(b[0] - (w - 1) / 2));
  }
  const x = side === 'W' ? 0 : w - 1;
  for (let z = 0; z < h; z++) if (rows[z][x] === '.') out.push([x, z]);
  return out.sort((a, b) => Math.abs(a[1] - (h - 1) / 2) - Math.abs(b[1] - (h - 1) / 2));
}

/** Joins hand-made chambers: entrance → 3–8 rooms → lieutenant → boss, plus a key vault, a rest stop and treasure rooms. */
export function assembleDungeon(
  mapId: number,
  layout: LayoutArchetypeId,
  bossIndex: number,
  rng: () => number
): { rooms: PlacedRoom[]; doors: DoorSpec[] } {
  for (let attempt = 0; attempt < 60; attempt++) {
    const built = tryAssemble(mapId, layout, bossIndex, rng);
    if (built) return built;
  }
  throw new Error(`No room arrangement found for map ${mapId}`);
}

function tryAssemble(
  mapId: number,
  layout: LayoutArchetypeId,
  bossIndex: number,
  rng: () => number
): { rooms: PlacedRoom[]; doors: DoorSpec[] } | null {
  const band = getFloorBand(mapId);
  const style = LAYOUT_STYLE[layout];
  const rooms: PlacedRoom[] = [];
  const doors: DoorSpec[] = [];
  const taken = new Set<string>();
  const used = new Set<string>();

  const pick = (kind: RoomKind): RoomTemplate => {
    const pool = ROOM_BY_KIND[kind];
    const fresh = pool.filter((t) => !used.has(t.id));
    const from = fresh.length > 0 ? fresh : pool;
    const t = from[Math.floor(rng() * from.length)];
    used.add(t.id);
    return t;
  };

  const place = (id: string, template: RoomTemplate, rows: readonly string[], tx: number, tz: number): PlacedRoom | null => {
    const w = rows[0].length;
    const h = rows.length;
    for (let x = tx; x < tx + w; x++) for (let z = tz; z < tz + h; z++) if (taken.has(`${x},${z}`)) return null;
    for (let x = tx; x < tx + w; x++) for (let z = tz; z < tz + h; z++) taken.add(`${x},${z}`);
    const room: PlacedRoom = { id, template, rows, tx, tz, w, h };
    rooms.push(room);
    return room;
  };

  /** Puts `template` next to `from` so that one doorway tile of each touches. */
  const attach = (from: PlacedRoom, side: Side, id: string, template: RoomTemplate): PlacedRoom | null => {
    const rows = rng() < 0.5 ? template.rows : template.rows.map((r) => [...r].reverse().join(''));
    const exits = doorTiles(from.rows, side).slice(0, 3);
    const entries = doorTiles(rows, OPPOSITE[side]).slice(0, template.kind === 'boss' ? 1 : 3);
    const start = Math.floor(rng() * exits.length);
    for (let i = 0; i < exits.length; i++) {
      const [ex, ez] = exits[(start + i) % exits.length];
      for (const [nx, nz] of entries) {
        const [dx, dz] = STEP[side];
        const tx1 = from.tx + ex;
        const tz1 = from.tz + ez;
        const room = place(id, template, rows, tx1 + dx - nx, tz1 + dz - nz);
        if (!room) continue;
        doors.push({ tx1, tz1, tx2: tx1 + dx, tz2: tz1 + dz, ...(template.kind === 'boss' ? { isBossGate: true } : {}) });
        return room;
      }
    }
    return null;
  };

  // The camp must sit exactly around the origin: spawn, elder and supplies have fixed coordinates.
  const entrance = pick('entrance');
  let tail = place('room-hub', entrance, entrance.rows, -(entrance.rows[0].length - 1) / 2, 3 - entrance.rows.length)!;

  const middle = band.middle[0] + Math.floor(rng() * (band.middle[1] - band.middle[0] + 1)) + style.extraRooms;
  const trapAt = 1 + Math.floor(rng() * (middle - 1));
  let turn: Side = rng() < 0.5 ? 'E' : 'W';
  const hosts: PlacedRoom[] = [];
  for (let i = 0; i <= middle; i++) {
    const template = i === middle ? pick('elite') : pick(i === trapAt ? 'trap' : 'combat');
    const wantsTurn = i > 0 && rng() < style.turn;
    const order: Side[] = wantsTurn ? [turn, 'N', OPPOSITE[turn]] : ['N', turn, OPPOSITE[turn]];
    if (wantsTurn && !style.keepTurning) turn = OPPOSITE[turn];
    let next: PlacedRoom | null = null;
    for (const side of i === 0 ? (['N'] as Side[]) : order) {
      next = attach(tail, side, `room-${i + 1}`, template);
      if (next) break;
    }
    if (!next) return null;
    hosts.push(next);
    tail = next;
  }
  const bosses = ROOM_BY_KIND.boss;
  if (!attach(tail, 'N', 'room-boss', bosses[bossIndex % bosses.length])) return null;

  const branch = (id: string, kind: RoomKind): PlacedRoom | null => {
    const template = pick(kind);
    const order = hosts.map((h) => ({ h, k: rng() })).sort((a, b) => a.k - b.k);
    for (const { h } of order) {
      const sides: Side[] = rng() < 0.5 ? ['E', 'W', 'N', 'S'] : ['W', 'E', 'S', 'N'];
      for (const side of sides) {
        const room = attach(h, side, id, template);
        if (room) return room;
      }
    }
    return null;
  };
  const vault = branch('room-vault', 'treasure');
  if (!vault) return null;
  vault.isKeyVault = true;
  if (!branch('room-rest', 'rest')) return null;
  for (let i = 0; i < band.treasures; i++) if (!branch(`room-treasure-${i + 1}`, 'treasure')) return null;
  return { rooms, doors };
}

export type RoomFeature = 'o' | 'h' | 'c' | 's' | 'a' | 'd';

export function featureTiles(room: PlacedRoom, feature: RoomFeature): Array<{ tx: number; tz: number }> {
  const out: Array<{ tx: number; tz: number }> = [];
  room.rows.forEach((row, z) => {
    [...row].forEach((c, x) => {
      if (c === feature) out.push({ tx: room.tx + x, tz: room.tz + z });
    });
  });
  return out;
}

export function floorTiles(room: PlacedRoom): Array<{ tx: number; tz: number }> {
  const out: Array<{ tx: number; tz: number }> = [];
  for (let z = 0; z < room.h; z++) for (let x = 0; x < room.w; x++) if (isFloor(room.rows, x, z)) out.push({ tx: room.tx + x, tz: room.tz + z });
  return out;
}
