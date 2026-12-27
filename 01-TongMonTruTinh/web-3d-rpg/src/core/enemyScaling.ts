import { REALMS } from '../data/realms';
import type { EnemyArchetype } from './types';

/**
 * How strong demons are at a given level. Everything is measured against a cultivator of the same
 * level, so a fight lasts about as long at level 5 as at level 25.
 */

/** Demons follow the player's level, but only between these two. */
export type LevelBand = readonly [min: number, max: number];

export function levelInBand(band: LevelBand, playerLevel: number): number {
  return Math.max(band[0], Math.min(band[1], playerLevel));
}

export const MAX_FLOOR_LEVEL = 32;
/** Floors get stronger until 50; past that the slow curve of `getMapScaling` takes over. */
export function floorLevel(mapId: number): number {
  return Math.min(MAX_FLOOR_LEVEL, Math.round(3 + (mapId - 1) * 0.6));
}

export function xpForLevel(level: number): number {
  return Math.round(100 * Math.pow(1.32, level - 1));
}

/** Realm values climb smoothly here; the player gets them in steps by breaking through. */
function betweenRealms(level: number, pick: (r: (typeof REALMS)[number]) => number): number {
  const next = REALMS.findIndex((r) => r.minLevel > level);
  if (next < 0) return pick(REALMS[REALMS.length - 1]);
  const a = REALMS[next - 1];
  const b = REALMS[next];
  const t = (level - a.minLevel) / (b.minLevel - a.minLevel);
  return pick(a) + (pick(b) - pick(a)) * t;
}

/** Attack of an average hero, with the skill levels, attributes and gear usual at that level. */
export function referenceAttack(level: number): number {
  return (34 + (level - 1) * 4.5) * betweenRealms(level, (r) => r.powerMultiplier) * (1 + (level - 1) * 0.015);
}

export function referenceHp(level: number): number {
  return 195 + (level - 1) * 18 + betweenRealms(level, (r) => r.bonusHp);
}

export function referenceDefense(level: number): number {
  return 11 + (level - 1) * 1.6 + betweenRealms(level, (r) => r.index) * 3;
}

/** Health in plain hits of a cultivator of the same level. */
const HITS = { mob: 12, miniboss: 85, boss: 300 } as const;
const MEAN_MOB = { hp: 160, attack: 24, xp: 65 };

export interface EnemyStats {
  hp: number;
  attack: number;
  defense: number;
  xp: number;
}

export function enemyStats(archetype: EnemyArchetype, level: number): EnemyStats {
  // The first levels stay gentle: a new player lands few of their blows.
  const settle = Math.min(1, 0.45 + level * 0.07);
  const hits = archetype.isBoss ? HITS.boss : archetype.isMiniBoss ? HITS.miniboss : HITS.mob * (archetype.maxHp / MEAN_MOB.hp);
  const atk = referenceAttack(level);
  const xpWeight = archetype.isBoss ? 8 : archetype.isMiniBoss ? 3.5 : archetype.xpReward / MEAN_MOB.xp;
  return {
    hp: atk * hits * settle,
    attack: referenceHp(level) * 0.09 * (archetype.attack / MEAN_MOB.attack) * settle + referenceDefense(level) * 0.55,
    defense: archetype.defense * (atk / 34),
    // About ten kills a level at first, fifty near the end: the story and side quests carry the rest.
    xp: (xpForLevel(level) / (6 + level * 1.5)) * xpWeight,
  };
}

/** Level at which the main story reaches each zone, in story order; the last entry is its end. */
export const STORY_LEVELS: readonly number[] = [3, 5, 7, 10, 13, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30];
/** The rest comes from the demons met on the way. */
const STORY_SHARE = 0.75;

function xpBetween(from: number, to: number): number {
  let sum = 0;
  for (let l = from; l < to; l++) sum += xpForLevel(l);
  return sum;
}

/** Everything the main story of one zone pays out. */
export function storyXp(zoneIndex: number): number {
  return xpBetween(STORY_LEVELS[zoneIndex], STORY_LEVELS[zoneIndex + 1]) * STORY_SHARE;
}

/** One ordinary side job in a zone: two or three make a level at first, later rather more. */
export function sideXp(zoneIndex: number): number {
  const level = STORY_LEVELS[Math.min(zoneIndex, STORY_LEVELS.length - 1)];
  return (xpForLevel(level) * 0.5) / (1 + level * 0.12);
}
