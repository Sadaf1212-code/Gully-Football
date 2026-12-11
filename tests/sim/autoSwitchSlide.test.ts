import { describe, it, expect } from 'vitest';
import { STEP_SECONDS } from '../../src/config/game';
import { PLAYER_TUNING } from '../../src/config/players';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('auto switch', () => {
  it('switches control to a teammate when he receives the ball', () => {
    let match = createMatch({
      players: [
        createPlayer('p1', 'home', { x: -8, y: 0 }, 0),
        createPlayer('h2', 'home', { x: 2, y: 0 }, 0),
      ],
      ball: { ...createBall({ x: 1.4, y: 0 }), vel: { x: 8, y: 0 }, lastTouchPlayerId: 'p1' },
    });

    expect(match.controlled.home).toBe('p1');
    match = stepMatch(match, { h2: { move: { x: 1, y: 0 }, sprint: false, actions: [] } }, STEP_SECONDS);
    expect(match.controlled.home).toBe('h2');
  });

  it('picks the defender who can reach the ball soonest and waits 0.8s between auto switches', () => {
    let match = createMatch({
      players: [
        createPlayer('p1', 'home', { x: -12, y: 0 }, 0),
        createPlayer('h2', 'home', { x: -2, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 0, y: 0 }, Math.PI),
      ],
      ball: { ...createBall({ x: 0.2, y: 0 }), vel: { x: 0, y: 0 }, lastTouchPlayerId: 'a1' },
    });

    match = stepMatch(match, {}, STEP_SECONDS);
    expect(match.controlled.home).toBe('h2');

    // Move p1 closer than h2 right away -> 0.8s cooldown blocks immediate auto-switch
    match = {
      ...match,
      players: match.players.map((p) => (p.id === 'p1' ? { ...p, pos: { x: 0.1, y: 0 } } : p)),
    };
    match = stepMatch(match, {}, STEP_SECONDS);
    expect(match.controlled.home).toBe('h2');

    // Manual switch still works immediately even during cooldown
    const manualCmd: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['switch'] };
    match = stepMatch(match, { h2: manualCmd }, STEP_SECONDS);
    expect(match.controlled.home).toBe('p1');

    // Wait > 0.8s with players idle, then auto-switch works again
    const idleAll = { p1: emptyCommand(), h2: emptyCommand(), a1: emptyCommand() };
    for (let i = 0; i < Math.ceil(PLAYER_TUNING.autoSwitchCooldown / STEP_SECONDS) + 2; i++) {
      match = stepMatch(match, idleAll, STEP_SECONDS);
    }
    match = {
      ...match,
      ball: { ...createBall({ x: 0.2, y: 0 }), vel: { x: 0, y: 0 }, lastTouchPlayerId: 'a1' },
      players: match.players.map((p) =>
        p.id === 'p1'
          ? { ...p, pos: { x: -12, y: 0 } }
          : p.id === 'h2'
            ? { ...p, pos: { x: -1.8, y: 0 } }
            : { ...p, pos: { x: 0, y: 0 } },
      ),
    };
    match = stepMatch(match, idleAll, STEP_SECONDS);
    expect(match.controlled.home).toBe('h2');
  });
});

describe('slide tackle', () => {
  it('lunges in facing direction, slows by friction, and takes time to get up', () => {
    let match = createMatch({
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: createBall({ x: 10, y: 10 }),
    });

    const slideCmd: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['slide'] };
    match = stepMatch(match, { p1: slideCmd }, STEP_SECONDS);
    const pStart = match.players[0];
    expect(pStart.slideTimer).toBeGreaterThan(0);
    expect(pStart.vel.x).toBeGreaterThan(8);

    // Friction slows the player during slide
    for (let i = 0; i < 6; i++) {
      match = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);
    }
    const pMid = match.players[0];
    expect(pMid.vel.x).toBeLessThan(pStart.vel.x);

    // After slideDuration expires, player enters getUpTimer
    for (let i = 0; i < 20; i++) {
      match = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);
    }
    const pAfter = match.players[0];
    expect(pAfter.slideTimer).toBe(0);
    expect(pAfter.getUpTimer).toBeGreaterThan(0);
  });

  it('wins the ball when touching ball first, and gives a free kick when hitting player first', () => {
    // Ball first -> clean win
    let clean = createMatch({
      players: [
        createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 1.5, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: 0.7, y: 0 }),
    });
    clean = stepMatch(
      clean,
      { p1: { move: { x: 0, y: 0 }, sprint: false, actions: ['slide'] }, a1: emptyCommand() },
      STEP_SECONDS,
    );
    expect(clean.ball.lastTouchPlayerId).toBe('p1');
    expect(clean.ball.vel.x).toBeGreaterThan(4);

    // Player first -> foul & free kick to fouled team
    let foul = createMatch({
      players: [
        createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 0.55, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: 3, y: 0 }),
    });
    foul = stepMatch(
      foul,
      { p1: { move: { x: 0, y: 0 }, sprint: false, actions: ['slide'] }, a1: emptyCommand() },
      STEP_SECONDS,
    );
    expect(foul.ball.pos.x).toBeGreaterThan(0.5);
    expect(foul.ball.pos.x).toBeLessThan(0.75);
    expect(foul.ball.vel.x).toBe(0);
    expect(foul.players.find((p) => p.id === 'p1')?.slideTimer).toBe(0);
  });
});
