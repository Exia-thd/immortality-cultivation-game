import type { RoomRole } from '../../core/worldTypes';

export type RoomKind = 'entrance' | 'combat' | 'treasure' | 'trap' | 'rest' | 'elite' | 'boss';

/**
 * One hand-drawn chamber. Each character is a 4 × 4 m tile, the top row is north.
 *   . floor   # solid   o pillar   h hazard   c chest   s shrine   a altar   d crate or barrel
 * Every side needs at least one floor tile: the generator puts doorways on edge tiles.
 */
export interface RoomTemplate {
  id: string;
  kind: RoomKind;
  role: RoomRole;
  rows: readonly string[];
  pit?: boolean;
}

const room = (id: string, kind: RoomKind, role: RoomRole, rows: string, pit = false): RoomTemplate => ({
  id, kind, role, pit, rows: rows.trim().split(/\s+/),
});

export const ROOM_TEMPLATES: readonly RoomTemplate[] = [
  // Entrances. The last four rows must hold the 5 × 4 safe camp in the middle (spawn, elder, supplies).
  room('entrance_square', 'entrance', 'hub', `..... ..... ..... .....`),
  room('entrance_porch', 'entrance', 'hub', `##.## ..... ..... ..... .....`),
  room('entrance_colonnade', 'entrance', 'hub', `.o.o. ..... ..... ..... ..... .....`),
  room('entrance_wings', 'entrance', 'hub', `#.....# ....... ....... #.....# #.....#`),
  room('entrance_tee', 'entrance', 'hub', `####.#### .o.....o. ......... ##.....## ##.....## ##.....##`),
  room('entrance_apse', 'entrance', 'hub', `##...## #.....# #.....# #.....# .......`),

  // Combat halls
  room('combat_square', 'combat', 'combat', `..... .o.o. ..... .o.o. .....`),
  room('combat_long', 'combat', 'combat', `..... d...d ..h.. ..... .....`),
  room('combat_wide', 'combat', 'combat', `....... .o...o. ...h... d.....d`),
  room('combat_cross', 'combat', 'sanctum', `##...## ##...## ....... ...h... ....... ##...## ##...##`),
  room('combat_ell', 'combat', 'combat', `...### d..### ...... ....o. ...h..`),
  room('combat_ring', 'combat', 'sanctum', `....... .d...d. ..###.. ..###.. ..###.. .d...d. .......`),
  room('combat_diamond', 'combat', 'sanctum', `##...## #.....# ...o... ..o.o.. ...o... #.....# ##...##`),
  room('combat_bridge', 'combat', 'bridge', `... ... .h. ... ... d..`),
  room('combat_causeway', 'combat', 'bridge', `##...## ....... ...h... ....... ##...##`),
  room('combat_aitch', 'combat', 'combat', `..#.. ..#.. ..h.. ..#.. d.#.d`),
  room('combat_zigzag', 'combat', 'combat', `###.... ###.... ....d.. ...h... ....### d...###`),
  room('combat_hypostyle', 'combat', 'sanctum', `....... .o.o.o. ....... .o.o.o. ....... .o.o.o. .......`),
  room('combat_altar', 'combat', 'sanctum', `....... .o...o. ...a... .o...o. d.....d`),
  room('combat_pit', 'combat', 'sanctum', `....... .o...o. ....... ....... ....... .o...o. ..h.h..`, true),
  room('combat_cloister', 'combat', 'combat', `...... d.##.. ..##.. ...... .h...d`),
  room('combat_amphitheatre', 'combat', 'sanctum', `#.......# ....h.... .o.....o. ......... ##.....## ###...###`),

  // Treasure side rooms
  room('treasure_cell', 'treasure', 'side_treasure', `... .c. ...`),
  room('treasure_vault', 'treasure', 'side_treasure', `..... .o.o. ..c.. .....`),
  room('treasure_niche', 'treasure', 'side_treasure', `#.. .c. ... d.#`),
  room('treasure_gallery', 'treasure', 'side_treasure', `...... d.c..d ......`),
  room('treasure_shrine', 'treasure', 'side_treasure', `s...a ..c.. .....`),
  room('treasure_crypt', 'treasure', 'side_treasure', `##.## ..... o.c.o ..... ##.##`),

  // Trap gauntlets: the reward sits behind the hazards
  room('trap_corridor', 'trap', 'bridge', `... .h. ... h.. ..h ... ...`),
  room('trap_chessboard', 'trap', 'bridge', `..... .h.h. ..c.. .h.h. .....`),
  room('trap_snake', 'trap', 'bridge', `.....## ..h..## ##...## ##..h.. ##..... ##..d..`),
  room('trap_islands', 'trap', 'bridge', `...#... .h.#.c. ....... .d.#.h. ...#...`),
  room('trap_crucible', 'trap', 'sanctum', `##...## #.h.h.# ...c... #.h.h.# ##...##`),
  room('trap_pincer', 'trap', 'bridge', `....... ..h.h.. d.###.d ..h.h.. .......`),

  // Rest stops: no enemies
  room('rest_spring', 'rest', 'rest', `..... ..s.. ..... d....`),
  room('rest_garden', 'rest', 'rest', `##.## ..... .s.a. ..... ##.##`),
  room('rest_cell', 'rest', 'rest', `... .s. ...`),

  // Lieutenant arenas
  room('elite_ring', 'elite', 'miniboss', `....... .o...o. ....... ....... .o...o. ..c....`),
  room('elite_court', 'elite', 'miniboss', `#.....# ....... ....... ....... #..c..#`),
  room('elite_long', 'elite', 'miniboss', `..... .o.o. ..... ..... .o.o. .c...`),
  room('elite_cross', 'elite', 'miniboss', `##...## ....... ....... ....... ##..c##`),
  room('elite_throne', 'elite', 'miniboss', `##.c.## ....... .o...o. ....... .......`),

  // Boss arenas. The doorway is the middle of the south edge, the exit portal stands at the north edge.
  room('boss_square', 'boss', 'boss', `....... ....... .o...o. ....... ....... .o...o. .......`, true),
  room('boss_octagon', 'boss', 'boss', `##.....## #.......# ......... ..o...o.. ......... ......... #.......# ##.....##`, true),
  room('boss_nave', 'boss', 'boss', `....... .o...o. ....... .o...o. ....... .o...o. ....... ##...##`),
  room('boss_colosseum', 'boss', 'boss', `#.......# ......... .o.....o. ......... ......... .o.....o. ......... #.......#`, true),
  room('boss_wings', 'boss', 'boss', `##.....## ......... .o.....o. ......... ......... ##.....## ##.....##`),
  room('boss_dais', 'boss', 'boss', `....... ....... ....... o.....o ....... ....... #.....# ##...##`, true),
];

export const ROOM_BY_KIND: Readonly<Record<RoomKind, readonly RoomTemplate[]>> = {
  entrance: ROOM_TEMPLATES.filter((r) => r.kind === 'entrance'),
  combat: ROOM_TEMPLATES.filter((r) => r.kind === 'combat'),
  treasure: ROOM_TEMPLATES.filter((r) => r.kind === 'treasure'),
  trap: ROOM_TEMPLATES.filter((r) => r.kind === 'trap'),
  rest: ROOM_TEMPLATES.filter((r) => r.kind === 'rest'),
  elite: ROOM_TEMPLATES.filter((r) => r.kind === 'elite'),
  boss: ROOM_TEMPLATES.filter((r) => r.kind === 'boss'),
};
