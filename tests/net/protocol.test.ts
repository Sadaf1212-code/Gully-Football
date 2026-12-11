import { describe, it, expect } from 'vitest';
import { emptyCommand, type Command } from '../../src/input/commands';
import { smoothMatchState } from '../../src/net/guest';
import { commandsEqual, decodeMessage, encodeMessage } from '../../src/net/protocol';
import {
  isValidRoomCode,
  makeShareLink,
  PEER_ID_PREFIX,
  readRoomCodeFromUrl,
  roomCodeToPeerId,
} from '../../src/net/room';
import { createMatch } from '../../src/sim/match';

describe('network protocol and room helpers', () => {
  it('prefixes peer IDs with gullyfb- and builds/parses ?room= share links', () => {
    expect(PEER_ID_PREFIX).toBe('gullyfb-');
    expect(roomCodeToPeerId('ab23c')).toBe('gullyfb-AB23C');
    expect(isValidRoomCode('AB23C')).toBe(true);
    expect(isValidRoomCode('0O1I!')).toBe(false);

    const link = makeShareLink('AB23C', 'https://gully.example.com/');
    expect(link).toBe('https://gully.example.com/?room=AB23C');
    expect(readRoomCodeFromUrl('?room=ab23c')).toBe('AB23C');
    expect(readRoomCodeFromUrl('?room=BAD')).toBeNull();
  });

  it('encodes and decodes valid messages and rejects malformed payloads', () => {
    const state = createMatch({ field: 'street' });
    const cmd: Command = {
      move: { x: 1, y: 0 },
      sprint: true,
      actions: ['pass'],
      skillDir: { x: 0, y: -1 },
    };

    const messages = [
      { type: 'welcome', seq: 1 } as const,
      { type: 'full' } as const,
      { type: 'rematch' } as const,
      { type: 'start', state } as const,
      { type: 'state', seq: 12, state } as const,
      { type: 'input', seq: 5, command: cmd } as const,
    ];

    for (const msg of messages) {
      const decoded = decodeMessage(encodeMessage(msg));
      expect(decoded).toEqual(msg);
    }

    expect(decodeMessage('not json')).toBeNull();
    expect(decodeMessage({ type: 'unknown' })).toBeNull();
    expect(decodeMessage({ type: 'input', seq: 'bad', command: cmd })).toBeNull();
    expect(decodeMessage({ type: 'state', seq: 1, state: {} })).toBeNull();
    expect(decodeMessage({ type: 'start', state: { ...state, field: 'invalid' } })).toBeNull();

    for (const field of ['beach', 'grass'] as const) {
      const fieldState = createMatch({ field });
      const decoded = decodeMessage(encodeMessage({ type: 'start', state: fieldState }));
      expect(decoded).toEqual({ type: 'start', state: fieldState });
    }
  });

  it('detects command changes reliably', () => {
    const a = emptyCommand();
    const b = emptyCommand();
    expect(commandsEqual(a, b)).toBe(true);

    expect(commandsEqual(a, { ...b, sprint: true })).toBe(false);
    expect(commandsEqual(a, { ...b, move: { x: 0.5, y: 0 } })).toBe(false);
    expect(commandsEqual(a, { ...b, actions: ['shoot'] })).toBe(false);
    expect(commandsEqual(a, { ...b, skillDir: { x: 1, y: 0 } })).toBe(false);
  });

  it('smooths small movements and snaps large kickoff jumps', () => {
    const current = createMatch({ field: 'street' });
    const target = createMatch({ field: 'street' });
    target.ball.pos = { x: 1.5, y: 0.5 };
    target.players[0].pos = { x: current.players[0].pos.x + 1.0, y: 0 };

    const smoothed = smoothMatchState(current, target, 1 / 60);
    expect(smoothed.ball.pos.x).toBeGreaterThan(0);
    expect(smoothed.ball.pos.x).toBeLessThan(1.5);
    expect(smoothed.players[0].pos.x).toBeGreaterThan(current.players[0].pos.x);
    expect(smoothed.players[0].pos.x).toBeLessThan(target.players[0].pos.x);

    // Large jump (> 4m) snaps immediately
    target.ball.pos = { x: 12, y: 0 };
    const snapped = smoothMatchState(current, target, 1 / 60);
    expect(snapped.ball.pos.x).toBe(12);
  });
});
