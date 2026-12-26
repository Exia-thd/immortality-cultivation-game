import type { GameEvent } from './questTypes';

export type GameEventListener = (event: GameEvent) => void;

export class GameEventBus {
  private readonly listeners = new Set<GameEventListener>();

  on(listener: GameEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: GameEvent): void {
    for (const l of [...this.listeners]) l(event);
  }
}
