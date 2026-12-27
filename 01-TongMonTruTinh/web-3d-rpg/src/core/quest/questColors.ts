import type { QuestType } from './questTypes';

/** Yellow is the main story; everything the player may take on or leave is blue. */
export const MAIN_COLOR = '#facc15';
export const SIDE_COLOR = '#38bdf8';

export function questColor(type: QuestType): string {
  return type === 'main' ? MAIN_COLOR : SIDE_COLOR;
}
