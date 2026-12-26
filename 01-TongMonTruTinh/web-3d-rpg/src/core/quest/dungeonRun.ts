import { onEnemyDefeated, onGateUnlocked, onKeyCollected } from '../questSystem';
import type { QuestState } from '../types';
import type { GameEvent } from './questTypes';

/**
 * The classic elder -> corridor -> key -> gate -> boss chain, driven by the shared event bus.
 * Kills made in an open zone (mapId 0) never reach it, so the "wrong toast" class of bug (B4/B5) cannot return.
 */
export function applyDungeonRunEvent(quest: QuestState, event: GameEvent): string | null {
  switch (event.type) {
    case 'enemy:defeated':
      return event.mapId > 0 ? onEnemyDefeated(quest, event.isBoss, event.name).toast ?? null : null;
    case 'dungeon:key_collected':
      return onKeyCollected(quest).toast ?? null;
    case 'dungeon:gate_unlocked':
      return onGateUnlocked(quest).toast ?? null;
    default:
      return null;
  }
}
