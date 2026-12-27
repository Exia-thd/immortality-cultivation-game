import { floorLevel } from './enemyScaling';
import {
  AltarBuffKind,
  BoxCollider2D,
  DifficultyId,
  EliteAffix,
  EnemyKind,
  EnvironmentKind,
} from './types';
import { DIFFICULTIES } from '../data/difficulties';
import { mulberry32 } from './prng';
import { assembleDungeon, DoorSpec, featureTiles, floorTiles } from './dungeonAssembler';
import { modifierSet } from './dungeonModifiers';
import { LAYOUT_ARCHETYPE_NAMES, LAYOUT_ARCHETYPES, BIOMES } from '../data/dungeon/biomes';
import {
  type RoomDef,
  type WallSegment,
  type ChestBlueprint,
  type HazardBlueprint,
  type ShrineBlueprint,
  type AltarBlueprint,
  type DestructibleBlueprint,
  type EnemySpawnBlueprint,
  type DungeonBlueprint,
} from './worldTypes';

export { mulberry32 };
export const MAX_MAP_ID = 9999;
export const TILE_SIZE = 4;

export function findNextMapByEnvironment(currentMapId: number, env: EnvironmentKind): number {
  const start = clampMapId(currentMapId);
  for (let offset = 1; offset <= BIOMES.length; offset++) {
    const candidate = ((start - 1 + offset) % MAX_MAP_ID) + 1;
    if (BIOMES[(candidate - 1) % BIOMES.length].environment === env) {
      return candidate;
    }
  }
  return start;
}

export function clampMapId(id: number): number {
  if (!Number.isFinite(id)) return 1;
  return Math.max(1, Math.min(MAX_MAP_ID, Math.floor(id)));
}

export function getMapScaling(mapId: number, difficulty: DifficultyId): {
  hpScale: number;
  atkScale: number;
  speedScale: number;
  cooldownScale: number;
  rewardScale: number;
  eliteChance: number;
} {
  const diff = DIFFICULTIES[difficulty];
  const floor = Math.max(0, mapId - 1);
  // Steep to floor 50, then a slow power curve: a maxed party with good gear can still fight on floor 9,999.
  const early = Math.min(floor, 49);
  const deep = Math.max(1, floor / 49);
  const floorHp = (1 + early * 0.18 + Math.pow(early, 1.25) * 0.045) * Math.pow(deep, 0.44);
  const floorAtk = (1 + early * 0.12 + Math.pow(early, 1.15) * 0.03) * Math.pow(deep, 0.14);
  const floorReward = (1 + early * 0.22) * Math.pow(deep, 0.35);
  const floorSpeed = Math.min(1.42, 1 + floor * 0.008);
  const floorCd = Math.max(0.55, 1 - floor * 0.006);

  return {
    hpScale: floorHp * diff.hpMult,
    atkScale: floorAtk * diff.atkMult,
    speedScale: Math.min(1.55, floorSpeed * diff.speedMult),
    cooldownScale: Math.max(0.45, floorCd * diff.cooldownMult),
    rewardScale: floorReward * diff.rewardMult,
    eliteChance: Math.min(0.85, 0.16 + floor * 0.025 + diff.eliteChanceBonus),
  };
}

const ALL_AFFIXES: readonly EliteAffix[] = ['cuong_bao', 'thiet_giap', 'toc_hanh', 'huyet_thuc'];

function edgeKey(tx1: number, tz1: number, tx2: number, tz2: number): string {
  if (tx1 < tx2 || (tx1 === tx2 && tz1 < tz2)) {
    return `${tx1},${tz1}|${tx2},${tz2}`;
  }
  return `${tx2},${tz2}|${tx1},${tz1}`;
}

function tileKey(tx: number, tz: number): string {
  return `${tx},${tz}`;
}

/** The random stream of one floor; room assembly draws from it first. */
export function dungeonRng(mapId: number): () => number {
  return mulberry32(mapId * 2654435761 + 1013904223);
}

export function generateDungeonBlueprint(
  rawMapId: number,
  difficulty: DifficultyId,
  modifiers: readonly string[] = []
): DungeonBlueprint {
  const mapId = clampMapId(rawMapId);
  const rng = dungeonRng(mapId);
  const biome = BIOMES[(mapId - 1) % BIOMES.length];
  const layout = LAYOUT_ARCHETYPES[(mapId - 1) % LAYOUT_ARCHETYPES.length];
  const scale = getMapScaling(mapId, difficulty);
  const mods = modifierSet(modifiers);
  if (mods.has('cuong_phong')) scale.speedScale = Math.min(1.9, scale.speedScale * 1.25);
  if (mods.has('tinh_anh')) scale.eliteChance = Math.min(1, scale.eliteChance * 2);

  const { rooms: placed, doors } = assembleDungeon(mapId, layout, (mapId - 1) % BIOMES.length, rng);

  const rooms: RoomDef[] = [];
  const tileOwner = new Map<string, RoomDef>();
  const roomDoorWorldCenters = new Map<string, Array<{ x: number; z: number }>>();

  for (const spec of placed) {
    const tiles = floorTiles(spec);
    const room: RoomDef = {
      id: spec.id,
      role: spec.template.role,
      txMin: spec.tx,
      txMax: spec.tx + spec.w - 1,
      tzMin: spec.tz,
      tzMax: spec.tz + spec.h - 1,
      minX: spec.tx * TILE_SIZE - 2,
      maxX: (spec.tx + spec.w - 1) * TILE_SIZE + 2,
      minZ: spec.tz * TILE_SIZE - 2,
      maxZ: (spec.tz + spec.h - 1) * TILE_SIZE + 2,
      hasCenterPit: spec.template.pit,
      tiles,
      pillars: [],
    };
    rooms.push(room);
    roomDoorWorldCenters.set(room.id, []);
    for (const t of tiles) tileOwner.set(tileKey(t.tx, t.tz), room);
  }

  // Register explicit doorways & locate Boss Gate
  const doorMap = new Map<string, DoorSpec>();
  let bossGatePos = { x: 0, z: -18 };
  let bossGateRotY = 0;

  for (const d of doors) {
    const ek = edgeKey(d.tx1, d.tz1, d.tx2, d.tz2);
    doorMap.set(ek, d);
    const wx = ((d.tx1 + d.tx2) * 0.5) * TILE_SIZE;
    const wz = ((d.tz1 + d.tz2) * 0.5) * TILE_SIZE;
    const r1 = tileOwner.get(tileKey(d.tx1, d.tz1));
    const r2 = tileOwner.get(tileKey(d.tx2, d.tz2));
    if (r1) roomDoorWorldCenters.get(r1.id)!.push({ x: wx, z: wz });
    if (r2) roomDoorWorldCenters.get(r2.id)!.push({ x: wx, z: wz });
    if (d.isBossGate) {
      bossGatePos = { x: wx, z: wz };
      bossGateRotY = d.tz1 === d.tz2 ? Math.PI / 2 : 0;
    } else if (r1 && r2) {
      // Automatically widen non-boss passages to 2 tiles (8m) whenever both rooms share an adjacent parallel edge!
      const isHorizEdge = d.tz1 !== d.tz2;
      const ox = isHorizEdge ? 1 : 0;
      const oz = isHorizEdge ? 0 : 1;
      for (const sign of [1, -1]) {
        const n1 = tileOwner.get(tileKey(d.tx1 + ox * sign, d.tz1 + oz * sign));
        const n2 = tileOwner.get(tileKey(d.tx2 + ox * sign, d.tz2 + oz * sign));
        if (n1 === r1 && n2 === r2) {
          const wideDoor: DoorSpec = {
            tx1: d.tx1 + ox * sign,
            tz1: d.tz1 + oz * sign,
            tx2: d.tx2 + ox * sign,
            tz2: d.tz2 + oz * sign,
          };
          doorMap.set(edgeKey(wideDoor.tx1, wideDoor.tz1, wideDoor.tx2, wideDoor.tz2), wideDoor);
          break;
        }
      }
    }
  }

  // Generate 1-to-1 WallSegments & Colliders strictly from Tile-Occupancy Boundaries!
  const wallSegments: WallSegment[] = [];
  const colliders: BoxCollider2D[] = [];
  const visitedEdges = new Set<string>();

  // Horizontal solid wall segments grouped by z*2 -> sorted list of tx
  const horizSolidByZ = new Map<number, number[]>();
  // Vertical solid wall segments grouped by x*2 -> sorted list of tz
  const vertSolidByX = new Map<number, number[]>();

  const pushHorizSolid = (z: number, tx: number) => {
    const k = Math.round(z * 2);
    let arr = horizSolidByZ.get(k);
    if (!arr) {
      arr = [];
      horizSolidByZ.set(k, arr);
    }
    arr.push(tx);
  };
  const pushVertSolid = (x: number, tz: number) => {
    const k = Math.round(x * 2);
    let arr = vertSolidByX.get(k);
    if (!arr) {
      arr = [];
      vertSolidByX.set(k, arr);
    }
    arr.push(tz);
  };

  const dirs: Array<{ dx: number; dz: number; rotY: number }> = [
    { dx: 0, dz: -1, rotY: 0 }, // North
    { dx: 0, dz: 1, rotY: 0 },  // South
    { dx: -1, dz: 0, rotY: Math.PI / 2 }, // West
    { dx: 1, dz: 0, rotY: Math.PI / 2 },  // East
  ];

  for (const r of rooms) {
    {
      for (const { tx, tz } of r.tiles) {
        for (const dir of dirs) {
          const ntx = tx + dir.dx;
          const ntz = tz + dir.dz;
          const neighbor = tileOwner.get(tileKey(ntx, ntz));
          if (neighbor === r) continue; // Interior of same room

          const ek = edgeKey(tx, tz, ntx, ntz);
          if (visitedEdges.has(ek)) continue;
          visitedEdges.add(ek);

          const wx = (tx + dir.dx * 0.5) * TILE_SIZE;
          const wz = (tz + dir.dz * 0.5) * TILE_SIZE;
          const isOuter = !neighbor;
          const door = doorMap.get(ek);

          if (door) {
            if (door.isBossGate) {
              wallSegments.push({ x: wx, z: wz, rotY: dir.rotY, kind: 'wall_gated', isOuter: false });
              if (dir.rotY === 0) {
                colliders.push({
                  id: 'boss-gate',
                  minX: wx - 2.0,
                  maxX: wx + 2.0,
                  minZ: wz - 0.55,
                  maxZ: wz + 0.55,
                  active: true,
                  isGate: true,
                });
              } else {
                colliders.push({
                  id: 'boss-gate',
                  minX: wx - 0.55,
                  maxX: wx + 0.55,
                  minZ: wz - 2.0,
                  maxZ: wz + 2.0,
                  active: true,
                  isGate: true,
                });
              }
            } else {
              wallSegments.push({ x: wx, z: wz, rotY: dir.rotY, kind: 'wall_doorway', isOuter: false });
            }
          } else {
            const isCenterBossOrHub =
              (r.role === 'boss' || r.role === 'hub' || r.role === 'sanctum') &&
              Math.abs(tx - Math.round((r.txMin + r.txMax) * 0.5)) === 0 &&
              dir.rotY === 0;
            const kind: WallSegment['kind'] = isCenterBossOrHub
              ? 'wall_arched'
              : Math.abs(tx * 3 + tz * 5) % 3 === 0
                ? 'wall_cracked'
                : 'wall';
            wallSegments.push({ x: wx, z: wz, rotY: dir.rotY, kind, isOuter });
            if (dir.rotY === 0) {
              pushHorizSolid(wz, tx);
            } else {
              pushVertSolid(wx, tz);
            }
          }
        }
      }
    }
  }

  // Merge contiguous solid wall runs into crisp AABB colliders (zero corner snagging, zero doorway bleed!)
  let wallColIdx = 0;
  for (const [zHalf, txList] of horizSolidByZ.entries()) {
    const z = zHalf / 2;
    txList.sort((a, b) => a - b);
    let runStart = txList[0];
    let runEnd = txList[0];
    const flush = () => {
      wallColIdx++;
      colliders.push({
        id: `wall-h-${wallColIdx}`,
        minX: runStart * TILE_SIZE - 2.0,
        maxX: runEnd * TILE_SIZE + 2.0,
        minZ: z - 0.45,
        maxZ: z + 0.45,
        active: true,
      });
    };
    for (let i = 1; i < txList.length; i++) {
      if (txList[i] === runEnd + 1) {
        runEnd = txList[i];
      } else {
        flush();
        runStart = txList[i];
        runEnd = txList[i];
      }
    }
    flush();
  }

  for (const [xHalf, tzList] of vertSolidByX.entries()) {
    const x = xHalf / 2;
    tzList.sort((a, b) => a - b);
    let runStart = tzList[0];
    let runEnd = tzList[0];
    const flush = () => {
      wallColIdx++;
      colliders.push({
        id: `wall-v-${wallColIdx}`,
        minX: x - 0.45,
        maxX: x + 0.45,
        minZ: runStart * TILE_SIZE - 2.0,
        maxZ: runEnd * TILE_SIZE + 2.0,
        active: true,
      });
    };
    for (let i = 1; i < tzList.length; i++) {
      if (tzList[i] === runEnd + 1) {
        runEnd = tzList[i];
      } else {
        flush();
        runStart = tzList[i];
        runEnd = tzList[i];
      }
    }
    flush();
  }

  // Helper to verify safe placement away from doorways and existing obstacles
  const placedPoints: Array<{ x: number; z: number; r: number }> = [];
  const isSafeInRoom = (room: RoomDef, x: number, z: number, minDoorDist = 3.6, minPropDist = 2.4): boolean => {
    if (x < room.minX + 1.8 || x > room.maxX - 1.8 || z < room.minZ + 1.8 || z > room.maxZ - 1.8) {
      return false;
    }
    const rDoors = roomDoorWorldCenters.get(room.id) ?? [];
    for (const d of rDoors) {
      if (Math.hypot(x - d.x, z - d.z) < minDoorDist) return false;
    }
    for (const pt of placedPoints) {
      if (Math.hypot(x - pt.x, z - pt.z) < minPropDist + pt.r) return false;
    }
    return true;
  };

  // Reserve Hub Spawn & Elder area
  const playerSpawn = { x: 0, z: 5.0 };
  const elderPos = { x: 3.0, z: 1.5 };
  placedPoints.push({ x: playerSpawn.x, z: playerSpawn.z, r: 2.0 }, { x: elderPos.x, z: elderPos.z, r: 1.6 });

  const world = (t: { tx: number; tz: number }) => ({ x: t.tx * TILE_SIZE, z: t.tz * TILE_SIZE });

  // Pillars where the template draws them, always clear of doorways
  rooms.forEach((r, i) => {
    for (const { x, z } of featureTiles(placed[i], 'o').map(world)) {
      if (!isSafeInRoom(r, x, z, 3.8, 2.0)) continue;
      r.pillars.push({ x, z });
      placedPoints.push({ x, z, r: 1.1 });
      colliders.push({
        id: `${r.id}-pil-${r.pillars.length}`,
        minX: x - 0.78,
        maxX: x + 0.78,
        minZ: z - 0.78,
        maxZ: z + 0.78,
        active: true,
      });
    }
  });

  // Alchemy table & crates colliders in Hub
  colliders.push({ id: 'hub-table', minX: 4.1, maxX: 6.3, minZ: -0.3, maxZ: 3.3, active: true });
  colliders.push({ id: 'hub-crates', minX: -8.8, maxX: -6.2, minZ: 1.2, maxZ: 7.2, active: true });

  // Place Chests, Shrines, Buff Altars, Environmental Hazards & Destructibles!
  const chests: ChestBlueprint[] = [];
  const shrines: ShrineBlueprint[] = [];
  const altars: AltarBlueprint[] = [];
  const hazards: HazardBlueprint[] = [];
  const destructibles: DestructibleBlueprint[] = [];
  const stoneBase = Math.round(26 * scale.rewardScale);

  // Starter Supply Chest in Hub
  chests.push({
    id: `m${mapId}-chest-hub`,
    label: `Rương Tiếp Tế Tầng ${mapId}`,
    x: -6.5,
    z: -1.5,
    rotY: Math.PI / 4,
    isGold: false,
    grantsKey: false,
    stoneReward: stoneBase,
    pillReward: 2,
  });
  placedPoints.push({ x: -6.5, z: -1.5, r: 1.4 });

  const ALTAR_CONFIGS: Array<{ kind: AltarBuffKind; label: string }> = [
    { kind: 'atk', label: 'Tế Đàn Kiếm Ý (+25% Công toàn tầng)' },
    { kind: 'crit', label: 'Tế Đàn Thiên Nhãn (+25% Chí Mạng toàn tầng)' },
    { kind: 'speed', label: 'Tế Đàn Phong Hành (+20% Tốc Độ & Hồi MP)' },
  ];

  let chestIdx = 0;
  let shrineIdx = 0;
  let altarIdx = 0;
  let hazardIdx = 0;
  let destrIdx = 0;

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    const spec = placed[i];

    for (const { x, z } of featureTiles(spec, 'c').map(world)) {
      if (spec.isKeyVault) {
        chests.push({
          id: `m${mapId}-chest-key`,
          label: `Rương Vàng Phong Ấn (Chìa Khóa Tầng ${mapId})`,
          x,
          z,
          rotY: 0,
          isGold: true,
          grantsKey: true,
          stoneReward: Math.round(stoneBase * 2.5),
          pillReward: 3,
        });
      } else {
        const gold = r.role === 'miniboss';
        chestIdx++;
        chests.push({
          id: `m${mapId}-chest-${chestIdx}`,
          label: gold ? 'Rương Chiến Lợi Tiểu Boss' : `Rương Bí Cảnh ${chestIdx}`,
          x,
          z,
          rotY: z < (r.minZ + r.maxZ) * 0.5 ? 0 : Math.PI,
          isGold: gold,
          grantsKey: false,
          stoneReward: Math.round(stoneBase * (gold ? 2.0 : 1.35)),
          pillReward: gold ? 3 : 2,
        });
      }
      placedPoints.push({ x, z, r: 1.6 });
    }

    for (const { x, z } of featureTiles(spec, 's').map(world)) {
      shrineIdx++;
      shrines.push({ id: `m${mapId}-shrine-${shrineIdx}`, x, z });
      placedPoints.push({ x, z, r: 1.6 });
    }

    for (const { x, z } of featureTiles(spec, 'a').map(world)) {
      altarIdx++;
      const cfg = ALTAR_CONFIGS[(mapId + altarIdx) % ALTAR_CONFIGS.length];
      altars.push({ id: `m${mapId}-altar-${altarIdx}`, buffKind: cfg.kind, label: cfg.label, x, z });
      placedPoints.push({ x, z, r: 1.6 });
    }

    // Traps hurt both the player and the monsters
    for (const { x, z } of featureTiles(spec, 'h').map(world)) {
      hazardIdx++;
      hazards.push({
        id: `m${mapId}-haz-${hazardIdx}`,
        kind: biome.hazardKind,
        x,
        z,
        radius: biome.hazardKind === 'frost_mire' ? 2.8 : 2.35,
        period: biome.hazardKind === 'flame_vent' ? 3.8 : 4.2,
        phase: rng() * Math.PI * 2,
        damage: Math.round(18 * scale.atkScale),
      });
      placedPoints.push({ x, z, r: 1.5 });
    }

    // Crates where the template asks for them, plus one in a free corner of every fighting room
    const crateSpots = featureTiles(spec, 'd').map(world);
    if (r.role !== 'hub' && r.role !== 'boss') {
      const corners = r.tiles.map(world).filter((c) => isSafeInRoom(r, c.x, c.z, 3.0, 1.4));
      if (corners.length > 0) crateSpots.push(corners[Math.floor(rng() * corners.length)]);
    }
    for (const { x, z } of crateSpots) {
      destrIdx++;
      destructibles.push({
        id: `m${mapId}-destr-${destrIdx}`,
        propKey: destrIdx % 2 === 0 ? 'barrel_large_decorated' : 'crates_stacked',
        x,
        z,
        rotY: rng() * Math.PI,
        stoneReward: Math.max(8, Math.round(10 * scale.rewardScale)),
      });
      placedPoints.push({ x, z, r: 1.0 });
    }
  }

  // Spawn Enemies from Biome-Specific Monster Ecosystem (12 diverse monster archetypes!)
  const enemySpawns: EnemySpawnBlueprint[] = [];
  const pickMobKind = (_roomIdx: number): EnemyKind => {
    const pool = biome.mobPool;
    return pool[Math.floor(rng() * pool.length)];
  };

  let mobCounter = 0;
  const spawnPackInRoom = (room: RoomDef, count: number, roomIdx: number, forceElite = false) => {
    for (let k = 0; k < count; k++) {
      mobCounter++;
      let spot = world(room.tiles[Math.floor(rng() * room.tiles.length)]);
      for (let attempt = 0; attempt < 10; attempt++) {
        const t = world(room.tiles[Math.floor(rng() * room.tiles.length)]);
        const x = t.x + (rng() - 0.5) * 1.6;
        const z = t.z + (rng() - 0.5) * 1.6;
        const nearDoor = roomDoorWorldCenters.get(room.id)!.some((d) => Math.hypot(x - d.x, z - d.z) < 4);
        if (!nearDoor && !placedPoints.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.8)) {
          spot = { x, z };
          break;
        }
      }
      const { x: ex, z: ez } = spot;
      const kind = pickMobKind(roomIdx);
      const isElite = forceElite || rng() < scale.eliteChance;
      const affix = isElite ? ALL_AFFIXES[Math.floor(rng() * ALL_AFFIXES.length)] : undefined;

      enemySpawns.push({
        id: `m${mapId}-e-${mobCounter}`,
        kind,
        zone: roomIdx <= 2 ? 'corridor' : 'hall',
        x: ex,
        z: ez,
        eliteAffix: affix,
        band: [floorLevel(mapId), floorLevel(mapId)],

        hpScale: scale.hpScale,
        atkScale: scale.atkScale,
        speedScale: scale.speedScale,
        cooldownScale: scale.cooldownScale,
        rewardScale: scale.rewardScale,

        xpScale: DIFFICULTIES[difficulty].rewardMult,
      });
    }
  };

  const bossRoom = rooms.find((r) => r.role === 'boss')!;
  const bossMidX = (bossRoom.minX + bossRoom.maxX) * 0.5;
  const bossMidZ = (bossRoom.minZ + bossRoom.maxZ) * 0.5;

  rooms.forEach((r, idx) => {
    if (r.role === 'hub' || r.role === 'boss' || r.role === 'rest') return;
    if (r.role === 'miniboss') {
      mobCounter++;
      enemySpawns.push({
        id: `m${mapId}-miniboss-${mobCounter}`,
        kind: 'miniboss',
        zone: 'hall',
        x: (r.minX + r.maxX) * 0.5,
        z: (r.minZ + r.maxZ) * 0.5,
        customName: `Thủ Lĩnh · ${biome.bossTitles[idx % biome.bossTitles.length]} (Ảnh)`,
        modelKeyOverride: biome.miniBossModelKey,
        band: [floorLevel(mapId), floorLevel(mapId)],

        hpScale: scale.hpScale,
        atkScale: scale.atkScale,
        speedScale: scale.speedScale,
        cooldownScale: scale.cooldownScale,
        rewardScale: scale.rewardScale,

        xpScale: DIFFICULTIES[difficulty].rewardMult,
      });
      spawnPackInRoom(r, 2, idx, false);
    } else if (r.role === 'side_treasure') {
      spawnPackInRoom(r, 2, idx, true);
    } else if (r.role === 'bridge') {
      spawnPackInRoom(r, 2 + (difficulty === 'dia_nguc' ? 1 : 0), idx, false);
    } else if (r.role === 'sanctum') {
      spawnPackInRoom(r, 4 + (difficulty === 'dia_nguc' ? 1 : 0), idx, false);
    } else {
      const basePack = 3 + Math.min(2, Math.floor((mapId - 1) / 5)) + (difficulty === 'dia_nguc' ? 1 : 0);
      spawnPackInRoom(r, basePack, idx, false);
    }
  });

  // Final Map Boss in Boss Arena (with biome-specific Boss 3D model!)
  const bossTitle = biome.bossTitles[Math.floor(rng() * biome.bossTitles.length)];
  enemySpawns.push({
    id: `m${mapId}-boss`,
    kind: 'boss',
    zone: 'boss',
    x: bossMidX,
    z: bossMidZ - 1.5,
    customName: `Tầng ${mapId} · ${bossTitle}`,
    modelKeyOverride: biome.bossModelKey,
    band: [floorLevel(mapId), floorLevel(mapId)],

    hpScale: scale.hpScale,
    atkScale: scale.atkScale,
    speedScale: scale.speedScale,
    cooldownScale: scale.cooldownScale,
    rewardScale: scale.rewardScale,

    xpScale: DIFFICULTIES[difficulty].rewardMult,
  });

  // Compute overall world bounding box for auto-scaling Minimap
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const r of rooms) {
    if (r.minX < minX) minX = r.minX;
    if (r.maxX > maxX) maxX = r.maxX;
    if (r.minZ < minZ) minZ = r.minZ;
    if (r.maxZ > maxZ) maxZ = r.maxZ;
  }

  return {
    mapId,
    difficulty,
    layout,
    layoutName: LAYOUT_ARCHETYPE_NAMES[layout],
    biome,
    rooms,
    wallSegments,
    colliders,
    chests,
    hazards,
    shrines,
    altars,
    destructibles,
    enemySpawns,
    playerSpawn,
    elderPos,
    bossGatePos,
    bossGateRotY,
    bossBounds: {
      minX: bossRoom.minX,
      maxX: bossRoom.maxX,
      minZ: bossRoom.minZ,
      maxZ: bossRoom.maxZ,
    },
    bossArenaMinZ: bossRoom.minZ,
    bossArenaMaxZ: bossRoom.maxZ,
    portalPos: { x: bossMidX, z: bossRoom.minZ + 3.2 },
    corridorKillTarget: Math.min(12, Math.max(5, Math.floor(mobCounter * 0.35))),
    bounds: { minX: minX - 2, maxX: maxX + 2, minZ: minZ - 2, maxZ: maxZ + 2 },
  };
}
