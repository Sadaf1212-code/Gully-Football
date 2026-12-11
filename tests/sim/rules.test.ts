import { describe, it, expect } from 'vitest';
import { PITCH } from '../../src/config/fields';
import { HALF_DURATION_SECONDS, STEP_SECONDS, TEAM_SIZE } from '../../src/config/game';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, createRematch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('match rules: 5v5, goals, timer, switching, tackle, rematch', () => {
  it('creates a 5 vs 5 lineup by default', () => {
    const match = createMatch();
    const home = match.players.filter((p) => p.team === 'home');
    const away = match.players.filter((p) => p.team === 'away');

    expect(home).toHaveLength(TEAM_SIZE);
    expect(away).toHaveLength(TEAM_SIZE);
    expect(match.half).toBe(1);
    expect(match.phase).toBe('playing');
  });

  it('detects goals in the goal mouth, updates score, and resets to kickoff', () => {
    // Ball heading into away goal (+x, y=0)
    let match = createMatch({
      players: [createPlayer('p1', 'home', { x: -10, y: 0 }, 0)],
      ball: { ...createBall({ x: PITCH.length / 2 - 0.3, y: 0 }), vel: { x: 15, y: 0 } },
    });

    match = stepMatch(match, {}, STEP_SECONDS);
    expect(match.score).toEqual({ home: 1, away: 0 });
    expect(match.lastEvent).toEqual({
      type: 'goal',
      scoringTeam: 'home',
      score: { home: 1, away: 0 },
    });
    expect(match.ball.pos).toEqual({ x: 0, y: 0 });
    expect(match.kickoffTeam).toBe('away');

    // Ball hitting end wall outside goal mouth (y = 8) bounces without scoring
    let wide = createMatch({
      players: [createPlayer('p1', 'home', { x: -10, y: 0 }, 0)],
      ball: { ...createBall({ x: PITCH.length / 2 - 0.2, y: 8 }), vel: { x: 15, y: 0 } },
    });
    wide = stepMatch(wide, {}, STEP_SECONDS);
    expect(wide.score).toEqual({ home: 0, away: 0 });
    expect(wide.ball.vel.x).toBeLessThan(0);
  });

  it('runs two 2-minute halves, reaches full time, and supports rematch', () => {
    let match = createMatch();

    // Advance 120 seconds (first half)
    const stepsPerHalf = Math.round(HALF_DURATION_SECONDS / STEP_SECONDS);
    for (let i = 0; i < stepsPerHalf; i++) {
      match = stepMatch(match, {}, STEP_SECONDS);
    }
    expect(match.half).toBe(2);
    expect(match.phase).toBe('playing');
    expect(match.lastEvent?.type).toBe('halftime');

    // Advance second half to full time (240s total)
    for (let i = 0; i < stepsPerHalf; i++) {
      match = stepMatch(match, {}, STEP_SECONDS);
    }
    expect(match.phase).toBe('fulltime');
    expect(match.elapsedSeconds).toBeCloseTo(HALF_DURATION_SECONDS * 2, 4);
    expect(match.lastEvent?.type).toBe('fulltime');

    // Time and play freeze at full time
    const frozen = stepMatch(match, { p1: { move: { x: 1, y: 0 }, sprint: false, actions: [] } }, STEP_SECONDS);
    expect(frozen.tick).toBe(match.tick);

    // Rematch resets score, clock, half, and phase
    const rematch = createRematch({ ...match, score: { home: 2, away: 1 } });
    expect(rematch.phase).toBe('playing');
    expect(rematch.half).toBe(1);
    expect(rematch.elapsedSeconds).toBe(0);
    expect(rematch.score).toEqual({ home: 0, away: 0 });
    expect(rematch.lastEvent).toEqual({ type: 'rematch' });
  });

  it('switches to the teammate closest to the ball on switch press', () => {
    let match = createMatch({
      players: [
        createPlayer('p1', 'home', { x: -10, y: 0 }, 0),
        createPlayer('h2', 'home', { x: 2, y: 0 }, 0),
        createPlayer('h3', 'home', { x: -6, y: 5 }, 0),
      ],
      ball: createBall({ x: 3, y: 0 }),
    });

    expect(match.controlled.home).toBe('p1');
    const switchCmd: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['switch'] };
    match = stepMatch(match, { p1: switchCmd }, STEP_SECONDS);

    expect(match.controlled.home).toBe('h2');

    // Subsequent movement via p1 command slot routes to the newly controlled h2
    const moveCmd: Command = { move: { x: 1, y: 0 }, sprint: false, actions: [] };
    match = stepMatch(match, { p1: moveCmd }, STEP_SECONDS);
    const h2 = match.players.find((p) => p.id === 'h2');
    expect(h2?.vel.x).toBeGreaterThan(0);
  });

  it('knocks the ball and dispossesses an opponent on tackle', () => {
    let match = createMatch({
      players: [
        createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 0.9, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: 0.7, y: 0 }),
    });

    const tackleCmd: Command = { move: { x: 1, y: 0 }, sprint: false, actions: ['tackle'] };
    match = stepMatch(match, { p1: tackleCmd, a1: emptyCommand() }, STEP_SECONDS);

    expect(match.ball.vel.x).toBeGreaterThan(5);
    expect(match.ball.lastTouchPlayerId).toBe('p1');
    const opponent = match.players.find((p) => p.id === 'a1');
    expect(opponent?.dribbleCooldown).toBeGreaterThan(0);
  });
});
