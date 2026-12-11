import { describe, it, expect } from 'vitest';
import { STEP_SECONDS } from '../../src/config/game';
import { PLAYER_TUNING } from '../../src/config/players';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('dribbling and player separation', () => {
  it('keeps close touches when walking and longer touches when sprinting', () => {
    const walkCmd: Command = { move: { x: 1, y: 0 }, sprint: false, actions: [] };
    const sprintCmd: Command = { move: { x: 1, y: 0 }, sprint: true, actions: [] };

    const walkMatch = stepMatch(
      createMatch({
        players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
        ball: createBall({ x: 0.4, y: 0 }),
      }),
      { p1: walkCmd },
      STEP_SECONDS,
    );
    const sprintMatch = stepMatch(
      createMatch({
        players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
        ball: createBall({ x: 0.4, y: 0 }),
      }),
      { p1: sprintCmd },
      STEP_SECONDS,
    );

    expect(sprintMatch.ball.vel.x).toBeGreaterThan(walkMatch.ball.vel.x);
  });

  it('cushions a fast incoming pass with a soft first touch', () => {
    const match = stepMatch(
      createMatch({
        players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
        ball: { ...createBall({ x: 0.5, y: 0 }), vel: { x: -10, y: 0 }, lastTouchPlayerId: 'h2' },
      }),
      { p1: { move: { x: 1, y: 0 }, sprint: false, actions: [] } },
      STEP_SECONDS,
    );

    expect(Math.abs(match.ball.vel.x)).toBeLessThan(5);
    expect(match.ball.lastTouchPlayerId).toBe('p1');
  });

  it('tucks the ball away from a nearby defender when shielding', () => {
    const match = stepMatch(
      createMatch({
        players: [
          createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
          createPlayer('a1', 'away', { x: 1.2, y: 0 }, Math.PI),
        ],
        ball: { ...createBall({ x: 0.2, y: 0 }), vel: { x: 0.5, y: 0 }, lastTouchPlayerId: 'p1' },
      }),
      { p1: { move: { x: 1, y: 0 }, sprint: false, actions: ['shield'] }, a1: emptyCommand() },
      STEP_SECONDS,
    );

    // Defender is at +x, so shielding pushes ball toward -x (away from defender)
    expect(match.ball.vel.x).toBeLessThan(0);
  });

  it('prevents players from overlapping each other', () => {
    const match = stepMatch(
      createMatch({
        players: [
          createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
          createPlayer('a1', 'away', { x: 0.1, y: 0 }, Math.PI),
        ],
        ball: createBall({ x: 10, y: 10 }),
      }),
      { p1: emptyCommand(), a1: emptyCommand() },
      STEP_SECONDS,
    );

    const p1 = match.players.find((p) => p.id === 'p1')!;
    const a1 = match.players.find((p) => p.id === 'a1')!;
    const dist = Math.hypot(a1.pos.x - p1.pos.x, a1.pos.y - p1.pos.y);
    expect(dist).toBeGreaterThanOrEqual(PLAYER_TUNING.playerCollisionRadius * 2 - 1e-4);
  });
});
