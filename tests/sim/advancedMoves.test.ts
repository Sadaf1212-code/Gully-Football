import { describe, it, expect } from 'vitest';
import { STEP_SECONDS } from '../../src/config/game';
import { DEFAULT_PLAYER, PLAYER_TUNING } from '../../src/config/players';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createBall } from '../../src/sim/ball';
import { createMatch, stepMatch } from '../../src/sim/match';
import { createPlayer } from '../../src/sim/player';

describe('advanced moves and stamina', () => {
  it('performs rainbow flick with lofted ball and activeSkill', () => {
    const match = createMatch({
      field: 'street',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: createBall({ x: 0.6, y: 0 }),
    });

    const cmd: Command = { move: { x: 1, y: 0 }, sprint: true, actions: ['skill', 'rainbow'] };
    const next = stepMatch(match, { p1: cmd }, STEP_SECONDS);
    expect(next.players[0].activeSkill).toBe('rainbow_flick');
    expect(next.ball.vz).toBeGreaterThan(4);
  });

  it('performs finesse, chip, power, and first-time shots', () => {
    const setup = () =>
      createMatch({
        field: 'grass',
        players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
        ball: createBall({ x: 0.6, y: 0 }),
      });

    const finesse = stepMatch(setup(), { p1: { move: { x: 1, y: 0 }, sprint: false, actions: ['finesse'] } }, STEP_SECONDS);
    const chip = stepMatch(setup(), { p1: { move: { x: 1, y: 0 }, sprint: false, actions: ['chip'] } }, STEP_SECONDS);
    const power = stepMatch(setup(), { p1: { move: { x: 1, y: 0 }, sprint: true, actions: ['power'] } }, STEP_SECONDS);

    expect(chip.ball.vz).toBeGreaterThan(finesse.ball.vz);
    expect(power.ball.vel.x).toBeGreaterThan(DEFAULT_PLAYER.shotPower);

    // First-time shot on an incoming pass without charging
    const incoming = createMatch({
      field: 'grass',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: { ...createBall({ x: 0.8, y: 0 }), vel: { x: -10, y: 0 } },
    });
    const firstTime = stepMatch(incoming, { p1: { move: { x: 1, y: 0 }, sprint: false, actions: ['shoot'] } }, STEP_SECONDS);
    expect(firstTime.ball.vel.x).toBeGreaterThan(DEFAULT_PLAYER.shotPower);
  });

  it('performs one-two pass with forward sprint boost and ball shielding against tackles', () => {
    let match = createMatch({
      field: 'grass',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
      ball: createBall({ x: 0.6, y: 0 }),
    });
    match = stepMatch(match, { p1: { move: { x: 1, y: 0 }, sprint: true, actions: ['one_two'] } }, STEP_SECONDS);
    expect(match.ball.vel.x).toBeGreaterThan(10);
    expect(match.players[0].oneTwoBoostTimer).toBeGreaterThan(0.5);

    // Shielding prevents tackle dispossession at outer tackle range (> 0.75m)
    const shieldMatch = createMatch({
      field: 'grass',
      players: [
        createPlayer('p1', 'home', { x: 0, y: 0 }, 0),
        createPlayer('a1', 'away', { x: 1.4, y: 0 }, Math.PI),
      ],
      ball: createBall({ x: 0.4, y: 0 }),
    });
    const afterShield = stepMatch(
      shieldMatch,
      {
        p1: { move: { x: 0, y: 0 }, sprint: false, actions: ['shield'] },
        a1: { move: { x: -1, y: 0 }, sprint: false, actions: ['tackle'] },
      },
      STEP_SECONDS,
    );
    expect(afterShield.players[0].shielding).toBe(true);
    expect(afterShield.players[0].dribbleCooldown).toBe(0);
  });

  it('drains stamina faster on beach, stops sprinting when empty, and slows beach players', () => {
    let grass = createMatch({
      field: 'grass',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
    });
    let beach = createMatch({
      field: 'beach',
      players: [createPlayer('p1', 'home', { x: 0, y: 0 }, 0)],
    });

    const sprintCmd: Command = { move: { x: 1, y: 0 }, sprint: true, actions: [] };
    for (let i = 0; i < 60; i++) {
      grass = stepMatch(grass, { p1: sprintCmd }, STEP_SECONDS);
      beach = stepMatch(beach, { p1: sprintCmd }, STEP_SECONDS);
    }

    expect(beach.players[0].stamina).toBeLessThan(grass.players[0].stamina);
    expect(beach.players[0].vel.x).toBeLessThan(grass.players[0].vel.x);

    // Drain stamina to 0 -> sprint stops until recovered
    for (let i = 0; i < 300 && beach.players[0].stamina > 0; i++) {
      beach = stepMatch(beach, { p1: sprintCmd }, STEP_SECONDS);
    }
    expect(beach.players[0].stamina).toBe(0);
    beach = stepMatch(beach, { p1: sprintCmd }, STEP_SECONDS);
    expect(beach.players[0].sprinting).toBe(false);

    // Resting recovers stamina
    for (let i = 0; i < 60; i++) {
      beach = stepMatch(beach, { p1: emptyCommand() }, STEP_SECONDS);
    }
    expect(beach.players[0].stamina).toBeGreaterThan(PLAYER_TUNING.staminaMinToSprint);
  });
});
