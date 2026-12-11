export type TeamSide = 'home' | 'away';

export interface ScoreSnapshot {
  home: number;
  away: number;
}

export type MatchEvent =
  | { type: 'kickoff'; half: 1 | 2; team: TeamSide }
  | { type: 'goal'; scoringTeam: TeamSide; score: ScoreSnapshot }
  | { type: 'halftime'; score: ScoreSnapshot }
  | { type: 'fulltime'; score: ScoreSnapshot }
  | { type: 'rematch' };

export type EventHandler<T> = (event: T) => void;

export interface EventBus<T> {
  on(handler: EventHandler<T>): () => void;
  emit(event: T): void;
  clear(): void;
}

/** Lightweight typed event bus for match events. */
export function createEventBus<T>(): EventBus<T> {
  const handlers = new Set<EventHandler<T>>();
  return {
    on(handler: EventHandler<T>): () => void {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    emit(event: T): void {
      for (const handler of handlers) handler(event);
    },
    clear(): void {
      handlers.clear();
    },
  };
}
