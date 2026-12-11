import type { Command } from '../input/commands';
import type { MatchState } from '../sim/match';

export type NetMessage =
  | { type: 'welcome'; seq: number }
  | { type: 'full' }
  | { type: 'start'; state: MatchState }
  | { type: 'state'; seq: number; state: MatchState }
  | { type: 'input'; seq: number; command: Command }
  | { type: 'rematch' };

export function encodeMessage(msg: NetMessage): string {
  return JSON.stringify(msg);
}

/** Validates and parses an incoming PeerJS payload into a typed NetMessage. */
export function decodeMessage(raw: unknown): NetMessage | null {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  if (!isRecord(parsed) || typeof parsed.type !== 'string') {
    return null;
  }

  switch (parsed.type) {
    case 'full':
      return { type: 'full' };
    case 'rematch':
      return { type: 'rematch' };
    case 'welcome':
      return typeof parsed.seq === 'number' ? { type: 'welcome', seq: parsed.seq } : null;
    case 'start':
      return isMatchStateLike(parsed.state) ? { type: 'start', state: parsed.state } : null;
    case 'state':
      return typeof parsed.seq === 'number' && isMatchStateLike(parsed.state)
        ? { type: 'state', seq: parsed.seq, state: parsed.state }
        : null;
    case 'input':
      return typeof parsed.seq === 'number' && isCommandLike(parsed.command)
        ? { type: 'input', seq: parsed.seq, command: parsed.command }
        : null;
    default:
      return null;
  }
}

/** Returns true if two Commands have identical move, sprint, actions, and skillDir. */
export function commandsEqual(a: Command, b: Command): boolean {
  if (a.sprint !== b.sprint) return false;
  if (Math.abs(a.move.x - b.move.x) > 1e-4 || Math.abs(a.move.y - b.move.y) > 1e-4) {
    return false;
  }
  if (a.actions.length !== b.actions.length) return false;
  for (let i = 0; i < a.actions.length; i++) {
    if (a.actions[i] !== b.actions[i]) return false;
  }
  if (Boolean(a.skillDir) !== Boolean(b.skillDir)) return false;
  if (a.skillDir && b.skillDir) {
    if (
      Math.abs(a.skillDir.x - b.skillDir.x) > 1e-4 ||
      Math.abs(a.skillDir.y - b.skillDir.y) > 1e-4
    ) {
      return false;
    }
  }
  return true;
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isVec2Like(val: unknown): val is { x: number; y: number } {
  return isRecord(val) && typeof val.x === 'number' && typeof val.y === 'number';
}

function isCommandLike(val: unknown): val is Command {
  if (!isRecord(val)) return false;
  if (!isVec2Like(val.move) || typeof val.sprint !== 'boolean' || !Array.isArray(val.actions)) {
    return false;
  }
  if (!val.actions.every((a) => typeof a === 'string')) return false;
  if (val.skillDir !== undefined && !isVec2Like(val.skillDir)) return false;
  return true;
}

function isMatchStateLike(val: unknown): val is MatchState {
  if (!isRecord(val)) return false;
  return (
    (val.field === 'street' || val.field === 'beach' || val.field === 'grass') &&
    typeof val.tick === 'number' &&
    typeof val.elapsedSeconds === 'number' &&
    isRecord(val.score) &&
    isRecord(val.ball) &&
    Array.isArray(val.players)
  );
}
