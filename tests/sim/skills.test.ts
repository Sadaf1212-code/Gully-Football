import { describe, it, expect } from 'vitest';
import { STEP_SECONDS } from '../../src/config/game';
import { SKILLS } from '../../src/config/skills';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

function makeSkillMatch() {
  return createMatch({
    field: 'street',
    players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
    ball: createBall({ x: 0.6, y: 0 }),
  });
}

describe('skill moves', () => {
  it('performs step over (right of facing) with duration and cooldown', () => {
    let match = makeSkillMatch();
    const cmd: Command = {
      move: { x: 0, y: 1 },
      sprint: false,
      actions: ['skill'],
      skillDir: { x: 0, y: 1 },
    };

    match = stepMatch(match, { p1: cmd }, STEP_SECONDS);
    expect(match.players[0].activeSkill).toBe('step_over');
    expect(match.players[0].skillTimer).toBeCloseTo(SKILLS.step_over.duration, 4);
    expect(match.players[0].skillCooldown).toBeGreaterThan(SKILLS.step_over.duration);
    expect(match.ball.vel.y).toBeGreaterThan(0);

    // Finishes after duration, but cooldown blocks immediate re-trigger.
    const steps = Math.ceil(SKILLS.step_over.duration / STEP_SECONDS) + 1;
    for (let i = 0; i < steps; i++) {
      match = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);
    }
    expect(match.players[0].activeSkill).toBeNull();
    expect(match.players[0].skillCooldown).toBeGreaterThan(0);

    const retry = stepMatch(match, { p1: cmd }, STEP_SECONDS);
    expect(retry.players[0].activeSkill).toBeNull();
  });

  it('performs body feint (left of facing) with lateral motion', () => {
    let match = makeSkillMatch();
    const cmd: Command = {
      move: { x: 0, y: -1 },
      sprint: false,
      actions: ['skill'],
      skillDir: { x: 0, y: -1 },
    };

    match = stepMatch(match, { p1: cmd }, STEP_SECONDS);
    expect(match.players[0].activeSkill).toBe('body_feint');

    const next = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);
    expect(next.players[0].vel.y).toBeLessThan(0);
    expect(next.players[0].vel.x).toBeGreaterThan(0);
  });

  it('performs double touch (forward) with high forward burst and ball push', () => {
    let match = makeSkillMatch();
    const cmd: Command = {
      move: { x: 1, y: 0 },
      sprint: false,
      actions: ['skill'],
      skillDir: { x: 1, y: 0 },
    };

    match = stepMatch(match, { p1: cmd }, STEP_SECONDS);
    expect(match.players[0].activeSkill).toBe('double_touch');
    expect(match.ball.vel.x).toBeGreaterThan(SKILLS.double_touch.ballTouchSpeed * 0.9);

    const next = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);
    expect(next.players[0].vel.x).toBeGreaterThan(8);
  });

  it('performs roulette (backward) and rotates player facing', () => {
    let match = makeSkillMatch();
    const cmd: Command = {
      move: { x: -1, y: 0 },
      sprint: false,
      actions: ['skill'],
      skillDir: { x: -1, y: 0 },
    };

    match = stepMatch(match, { p1: cmd }, STEP_SECONDS);
    expect(match.players[0].activeSkill).toBe('roulette');

    const next = stepMatch(match, { p1: emptyCommand() }, STEP_SECONDS);
    expect(next.players[0].facing).not.toBe(0);
  });

  it('can lose the ball under close opponent pressure and works for online guest', () => {
    const pressured = createMatch({
      field: 'street',
      players: [
        createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 1.0, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: 0.6, y: 0 }),
    });

    const cmd: Command = {
      move: { x: 1, y: 0 },
      sprint: false,
      actions: ['skill'],
      skillDir: { x: 1, y: 0 },
    };

    // Force loseBallRisk roll (0.05 < 0.30)
    const lost = stepMatch(pressured, { p1: cmd, a1: emptyCommand() }, STEP_SECONDS, {}, () => 0.05);
    expect(lost.players[0].activeSkill).toBeNull();
    expect(lost.ball.lastTouchPlayerId).toBeNull();

    // Online guest (away player) can trigger a skill and serialize state cleanly.
    const guestMatch = createMatch({
      field: 'street',
      players: [
        createPlayer('p1', 'home', { x: -10, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 2, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: 1.4, y: 0 }),
    });
    const guestCmd: Command = {
      move: { x: -1, y: 0 },
      sprint: true,
      actions: ['skill'],
      skillDir: { x: -1, y: 0 },
    };
    const afterGuest = stepMatch(guestMatch, { p1: emptyCommand(), a1: guestCmd }, STEP_SECONDS);
    const serialized = JSON.parse(JSON.stringify(afterGuest)) as typeof afterGuest;
    expect(serialized.players[1].activeSkill).toBe('double_touch');
  });
});
