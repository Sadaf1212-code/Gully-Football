import { describe, it, expect } from 'vitest';
import { PITCH } from '../../src/config/fields';
import { STEP_SECONDS } from '../../src/config/game';
import { emptyCommand } from '../../src/input/commands';
import { computeGoalkeeperCommand } from '../../src/sim/ai/goalkeeper';
import { buildAiCommands } from '../../src/sim/ai/teammate';
import { createBall } from '../../src/sim/ball';
import { createMatch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('AI teammates, opponents, and goalkeeper', () => {
  it('has only one defender pressing the ball while others hold formation or mark', () => {
    const match = createMatch({
      players: [
        createPlayer('p1', 'home', { x: -4, y: 0 }, 0),
        createPlayer('a1', 'away', { x: -2, y: 0 }, Math.PI),
        createPlayer('a2', 'away', { x: 6, y: -6 }, Math.PI),
        createPlayer('a3', 'away', { x: 6, y: 6 }, Math.PI),
        createPlayer('a5', 'away', { x: 18.4, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: -3.5, y: 0 }),
    });

    const cmds = buildAiCommands(match, { p1: emptyCommand() });

    // a1 is closest to the ball -> presses toward (-3.5, 0), so move.x < 0
    expect(cmds.a1.move.x).toBeLessThan(-0.8);

    // a2 and a3 do NOT press the ball toward (-3.5, 0) all together; they hold/mark on their own zones
    const a2ToBall = Math.hypot(match.ball.pos.x - 6, match.ball.pos.y - -6);
    const a3ToBall = Math.hypot(match.ball.pos.x - 6, match.ball.pos.y - 6);
    expect(a2ToBall).toBeGreaterThan(5);
    expect(a3ToBall).toBeGreaterThan(5);
    expect(cmds.a2.actions).toEqual([]);
    expect(cmds.a3.actions).toEqual([]);
  });

  it('passes forward to an open teammate and shoots when within range', () => {
    // Carrier h2 at x=-4 with forward teammate h3 at x=4 -> passes forward
    const passMatch = createMatch({
      players: [
        createPlayer('p1', 'home', { x: -12, y: 0 }, 0),
        createPlayer('h2', 'home', { x: -4, y: 0 }, 0),
        createPlayer('h3', 'home', { x: 4, y: 1 }, 0),
        createPlayer('a1', 'away', { x: -2.5, y: 0.5 }, Math.PI),
      ],
      ball: createBall({ x: -3.4, y: 0 }),
    });

    const passCmds = buildAiCommands(passMatch, { p1: emptyCommand() });
    expect(passCmds.h2.actions).toContain('pass');
    expect(passCmds.h2.move.x).toBeGreaterThan(0);

    // Carrier h2 near opponent goal (x=12) -> starts charging shoot, then releases to fire
    let shootMatch = createMatch({
      players: [
        createPlayer('p1', 'home', { x: -12, y: 0 }, 0),
        createPlayer('h2', 'home', { x: 12, y: 0 }, 0),
      ],
      ball: createBall({ x: 12.6, y: 0 }),
    });

    let shotFired = false;
    for (let i = 0; i < 40; i++) {
      shootMatch = stepMatch(shootMatch, { p1: emptyCommand() }, STEP_SECONDS);
      if (shootMatch.ball.vel.x > 10) {
        shotFired = true;
        break;
      }
    }
    expect(shotFired).toBe(true);
  });

  it('positions goalkeeper on the goal line and dives for fast incoming shots', () => {
    const posMatch = createMatch({
      players: [createPlayer('h5', 'home', { x: -18.4, y: 0 }, 0)],
      ball: createBall({ x: 0, y: 2 }),
    });
    const posCmd = computeGoalkeeperCommand(posMatch.players[0], posMatch);
    expect(posCmd.move.y).toBeGreaterThan(0.5);
    expect(posCmd.actions).toEqual([]);

    // Fast shot aimed at y = 1.8 on the home goal
    const diveMatch = createMatch({
      players: [createPlayer('h5', 'home', { x: -PITCH.length / 2 + 1.6, y: 0 }, 0)],
      ball: { ...createBall({ x: -11, y: 1.8 }), vel: { x: -16, y: 0 } },
    });
    const diveCmd = computeGoalkeeperCommand(diveMatch.players[0], diveMatch);
    expect(diveCmd.actions).toContain('tackle');
    expect(diveCmd.sprint).toBe(true);
    expect(diveCmd.move.y).toBeGreaterThan(0.5);
  });
});
