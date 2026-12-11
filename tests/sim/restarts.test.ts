import { describe, it, expect } from 'vitest';
import { PITCH } from '../../src/config/fields';
import { STEP_SECONDS } from '../../src/config/game';
import type { Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, createRematch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('field restarts: kick-in, corner, goal kick vs street walls', () => {
  it('rebounds the ball off touchlines on grass, beach, and street without throw-ins', () => {
    for (const field of ['grass', 'beach', 'street'] as const) {
      const match = createMatch({
        field,
        players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
        ball: { ...createBall({ x: 3, y: PITCH.width / 2 - 0.12 }), vel: { x: 0, y: 8 }, lastTouchPlayerId: 'p1' },
      });

      const after = stepMatch(match, {}, STEP_SECONDS);
      expect(after.ball.vel.y).toBeLessThan(0);
      expect(after.ball.pos.y).toBeLessThanOrEqual(PITCH.width / 2);
    }
  });

  it('triggers corner when defending team touches last and goal kick when attacker touches last', () => {
    // Defender (away) touches ball over away end line outside goal -> corner for home
    const cornerMatch = createMatch({
      field: 'beach',
      players: [
        createPlayer('p1', 'home', { x: 15, y: 5 }, 0),
        createPlayer('a1', 'away', { x: 18, y: 6 }, Math.PI),
      ],
      ball: { ...createBall({ x: PITCH.length / 2 + 0.1, y: 6 }), vel: { x: 5, y: 0 }, lastTouchPlayerId: 'a1' },
    });
    const afterCorner = stepMatch(cornerMatch, {}, STEP_SECONDS);
    expect(afterCorner.ball.pos.x).toBeCloseTo(PITCH.length / 2 - 0.5, 2);
    expect(afterCorner.ball.pos.y).toBeCloseTo(PITCH.width / 2 - 0.5, 2);

    // Home defender touches ball over home (-x) end line outside goal -> corner for away
    const homeCorner = createMatch({
      field: 'grass',
      players: [
        createPlayer('p1', 'home', { x: -18, y: -6 }, 0),
        createPlayer('a1', 'away', { x: -15, y: -5 }, Math.PI),
      ],
      ball: { ...createBall({ x: -PITCH.length / 2 - 0.1, y: -6 }), vel: { x: -5, y: 0 }, lastTouchPlayerId: 'p1' },
    });
    const afterHomeCorner = stepMatch(homeCorner, {}, STEP_SECONDS);
    expect(afterHomeCorner.ball.pos.x).toBeCloseTo(-PITCH.length / 2 + 0.5, 2);
    expect(afterHomeCorner.ball.pos.y).toBeCloseTo(-PITCH.width / 2 + 0.5, 2);

    // Attacker (home) touches ball over away end line outside goal -> goal kick for away
    const gkMatch = createMatch({
      field: 'grass',
      players: [
        createPlayer('p1', 'home', { x: 15, y: 5 }, 0),
        createPlayer('a5', 'away', { x: 18, y: 0 }, Math.PI),
      ],
      ball: { ...createBall({ x: PITCH.length / 2 + 0.1, y: 6 }), vel: { x: 5, y: 0 }, lastTouchPlayerId: 'p1' },
    });
    const afterGk = stepMatch(gkMatch, {}, STEP_SECONDS);
    expect(afterGk.ball.pos.x).toBeCloseTo(PITCH.length / 2 - 3.5, 2);
    expect(afterGk.ball.pos.y).toBe(0);
  });

  it('still scores goals on beach and grass without triggering restarts', () => {
    for (const field of ['beach', 'grass'] as const) {
      const match = createMatch({
        field,
        players: [createPlayer('p1', 'home', { x: -10, y: 0 }, 0)],
        ball: { ...createBall({ x: PITCH.length / 2 - 0.3, y: 0 }), vel: { x: 15, y: 0 }, lastTouchPlayerId: 'p1' },
      });
      const after = stepMatch(match, {}, STEP_SECONDS);
      expect(after.score).toEqual({ home: 1, away: 0 });
      expect(after.lastEvent?.type).toBe('goal');
      expect(after.ball.pos).toEqual({ x: 0, y: 0 });
    }
  });

  it('gives beach slower ball, slower players, faster stamina drain, and preserves field on rematch', () => {
    let street = createMatch({
      field: 'street',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: { ...createBall({ x: 0, y: 5 }), vel: { x: 12, y: 0 } },
    });
    let beach = createMatch({
      field: 'beach',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: { ...createBall({ x: 0, y: 5 }), vel: { x: 12, y: 0 } },
    });

    const sprintCmd: Record<string, Command> = {
      p1: { move: { x: 1, y: 0 }, sprint: true, actions: [] },
    };
    for (let i = 0; i < 30; i++) {
      street = stepMatch(street, sprintCmd, STEP_SECONDS);
      beach = stepMatch(beach, sprintCmd, STEP_SECONDS);
    }

    expect(beach.ball.vel.x).toBeLessThan(street.ball.vel.x);
    expect(beach.players[0].pos.x).toBeLessThan(street.players[0].pos.x);
    expect(beach.players[0].stamina).toBeLessThan(street.players[0].stamina);

    const rematch = createRematch(beach);
    expect(rematch.field).toBe('beach');
  });
});
