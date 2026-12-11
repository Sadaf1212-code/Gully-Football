import { describe, it, expect } from 'vitest';
import { STEP_SECONDS } from '../../src/config/game';
import { DEFAULT_PLAYER, PLAYER_TUNING } from '../../src/config/players';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('match simulation', () => {
  it('keeps match state plain JSON-serializable across steps', () => {
    const initial = createMatch({
      field: 'street',
      players: [createPlayer('p1', 'home', { x: -1, y: 0 }, 0)],
      ball: createBall({ x: -0.4, y: 0 }),
    });

    const cmd: Command = { move: { x: 1, y: 0 }, sprint: false, actions: ['shoot'] };
    const stepped = stepMatch(initial, { p1: cmd }, STEP_SECONDS);
    const cloned = JSON.parse(JSON.stringify(stepped)) as typeof stepped;

    expect(cloned).toEqual(stepped);

    const nextFromStepped = stepMatch(stepped, { p1: emptyCommand() }, STEP_SECONDS);
    const nextFromCloned = stepMatch(cloned, { p1: emptyCommand() }, STEP_SECONDS);
    expect(nextFromCloned).toEqual(nextFromStepped);
  });

  it('dribbles the ball ahead with small touches rather than gluing it', () => {
    let match = createMatch({
      field: 'grass',
      players: [createPlayer('p1', 'home', { x: -1, y: 0 }, 0)],
      ball: createBall({ x: -0.4, y: 0 }),
    });

    const runRight: Command = { move: { x: 1, y: 0 }, sprint: false, actions: [] };
    let touchCount = 0;
    let prevBallVelX = 0;

    for (let i = 0; i < 60; i++) {
      match = stepMatch(match, { p1: runRight }, STEP_SECONDS);
      if (match.ball.vel.x > prevBallVelX + 0.1) {
        touchCount++;
      }
      prevBallVelX = match.ball.vel.x;
    }

    const player = match.players[0];
    expect(touchCount).toBeGreaterThanOrEqual(2);
    expect(match.ball.pos.x).toBeGreaterThan(player.pos.x);
    expect(match.ball.pos.x - player.pos.x).toBeLessThan(1.5);
    expect(match.ball.lastTouchPlayerId).toBe('p1');
  });

  it('passes once on pass press and does not re-pass while held', () => {
    const start = createMatch({
      field: 'grass',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: createBall({ x: 0.7, y: 0 }),
    });

    const passCmd: Command = { move: { x: 1, y: 0 }, sprint: false, actions: ['pass'] };
    const step1 = stepMatch(start, { p1: passCmd }, STEP_SECONDS);
    expect(step1.ball.vel.x).toBeGreaterThan(PLAYER_TUNING.passSpeed * 0.9);
    expect(step1.ball.lastTouchPlayerId).toBe('p1');

    // Holding pass while moving should not immediately re-trigger another pass.
    const step2 = stepMatch(step1, { p1: passCmd }, STEP_SECONDS);
    expect(step2.ball.vel.x).toBeLessThan(step1.ball.vel.x);
  });

  it('charges shot while held and shoots harder and higher after a longer hold', () => {
    const setup = () =>
      createMatch({
        field: 'grass',
        players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
        ball: createBall({ x: 0.6, y: 0 }),
      });

    const holdShoot: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['shoot'] };

    // Short tap (1 frame hold, release on frame 2)
    let shortMatch = setup();
    shortMatch = stepMatch(shortMatch, { p1: holdShoot }, STEP_SECONDS);
    shortMatch = stepMatch(shortMatch, { p1: emptyCommand() }, STEP_SECONDS);

    // Full charge hold (40 frames ~ 0.67s, release on frame 41)
    let longMatch = setup();
    for (let i = 0; i < 40; i++) {
      longMatch = stepMatch(longMatch, { p1: holdShoot }, STEP_SECONDS);
    }
    longMatch = stepMatch(longMatch, { p1: emptyCommand() }, STEP_SECONDS);

    expect(longMatch.ball.vel.x).toBeGreaterThan(shortMatch.ball.vel.x);
    expect(longMatch.ball.vel.x).toBeGreaterThan(DEFAULT_PLAYER.shotPower * 0.9);
    expect(longMatch.ball.vz).toBeGreaterThan(shortMatch.ball.vz);
    expect(longMatch.ball.z).toBeGreaterThan(0);
  });

  it('does not kick when shoot is released out of reach', () => {
    let match = createMatch({
      field: 'grass',
      players: [createPlayer('p1', 'home', { x: -5, y: 0 }, 0)],
      ball: createBall({ x: 5, y: 0 }),
    });

    const holdShoot: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['shoot'] };
    match = stepMatch(match, { p1: holdShoot }, STEP_SECONDS);
    match = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);

    expect(match.ball.vel.x).toBe(0);
    expect(match.ball.vel.y).toBe(0);
    expect(match.ball.lastTouchPlayerId).toBeNull();
  });
});
