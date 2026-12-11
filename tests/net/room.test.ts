import { describe, it, expect } from 'vitest';
import { makeRoomCode, CODE_CHARS } from '../../src/net/room';

describe('makeRoomCode', () => {
  it('makes a 5-character code from allowed characters', () => {
    const code = makeRoomCode();
    expect(code).toHaveLength(5);
    expect([...code].every((c) => CODE_CHARS.includes(c))).toBe(true);
  });
});
