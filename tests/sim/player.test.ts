import { describe, it, expect } from 'vitest';
import { PITCH } from '../../src/config/fields';
import { STEP_SECONDS } from '../../src/config/game';
import { DEFAULT_PLAYER, PLAYER_TUNING } from '../../src/config/players';
import { emptyCommand, type Command } from '../../src/input/commands';
import { createPlayer, stepPlayer } from '../../src/sim/player';

describe('player movement and input edges', () => {
  it('accelerates up to base speed and decelerates when released', () => {
    let player = createPlayer('p1', 'home');
    const moveRight: Command = { move: { x: 1, y: 0 }, sprint: false, actions: [] };

    const first = stepPlayer(player, moveRight, STEP_SECONDS).player;
    expect(first.vel.x).toBeGreaterThan(0);
    expect(first.vel.x).toBeLessThan(DEFAULT_PLAYER.speed);

    player = first;
    for (let i = 0; i < 60; i++) {
      player = stepPlayer(player, moveRight, STEP_SECONDS).player;
    }
    expect(player.vel.x).toBeCloseTo(DEFAULT_PLAYER.speed, 4);

    const idle = emptyCommand();
    const afterRelease = stepPlayer(player, idle, STEP_SECONDS).player;
    expect(afterRelease.vel.x).toBeLessThan(player.vel.x);
    expect(afterRelease.vel.x).toBeGreaterThan(0);

    player = afterRelease;
    for (let i = 0; i < 60; i++) {
      player = stepPlayer(player, idle, STEP_SECONDS).player;
    }
    expect(player.vel.x).toBe(0);
    expect(player.vel.y).toBe(0);
  });

  it('turns gradually toward movement direction and supports sprint speed', () => {
    let player = createPlayer('p1', 'home', { x: 0, y: 0 }, 0);
    const turnUpSprint: Command = { move: { x: 0, y: 1 }, sprint: true, actions: [] };

    const step1 = stepPlayer(player, turnUpSprint, STEP_SECONDS).player;
    expect(step1.facing).toBeGreaterThan(0);
    expect(step1.facing).toBeLessThan(Math.PI / 2);
    expect(step1.sprinting).toBe(true);

    player = step1;
    for (let i = 0; i < 90; i++) {
      player = stepPlayer(player, turnUpSprint, STEP_SECONDS).player;
    }
    expect(player.facing).toBeCloseTo(Math.PI / 2, 4);
    expect(player.vel.y).toBeCloseTo(DEFAULT_PLAYER.speed * PLAYER_TUNING.sprintMultiplier, 4);
  });

  it('normalizes diagonal movement and clamps position to the 40x25 pitch', () => {
    let player = createPlayer('p1', 'home', { x: PITCH.length / 2 - 0.1, y: 0 }, 0);
    const diag: Command = { move: { x: 1, y: 1 }, sprint: false, actions: [] };

    for (let i = 0; i < 60; i++) {
      player = stepPlayer(player, diag, STEP_SECONDS).player;
    }

    expect(player.pos.x).toBeLessThanOrEqual(PITCH.length / 2);
    expect(Math.hypot(player.vel.x, player.vel.y)).toBeLessThanOrEqual(DEFAULT_PLAYER.speed + 1e-6);
  });

  it('detects press and release from held Command.actions', () => {
    let player = createPlayer('p1', 'home');

    // Hold pass across 2 frames: triggers only on first frame.
    const passCmd: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['pass'] };
    const pass1 = stepPlayer(player, passCmd, STEP_SECONDS);
    expect(pass1.passTriggered).toBe(true);
    expect(pass1.edges.pressed).toEqual(['pass']);

    const pass2 = stepPlayer(pass1.player, passCmd, STEP_SECONDS);
    expect(pass2.passTriggered).toBe(false);
    expect(pass2.edges.pressed).toEqual([]);

    const passRelease = stepPlayer(pass2.player, emptyCommand(), STEP_SECONDS);
    expect(passRelease.edges.released).toEqual(['pass']);

    // Hold shoot for several frames, then release: charges and reports ratio on release.
    player = passRelease.player;
    const shootCmd: Command = { move: { x: 0, y: 0 }, sprint: false, actions: ['shoot'] };
    for (let i = 0; i < 15; i++) {
      const res = stepPlayer(player, shootCmd, STEP_SECONDS);
      expect(res.shootPowerRatio).toBeNull();
      expect(res.player.chargingShot).toBe(true);
      player = res.player;
    }
    expect(player.shotCharge).toBeGreaterThan(0.3);

    const releaseRes = stepPlayer(player, emptyCommand(), STEP_SECONDS);
    expect(releaseRes.shootPowerRatio).toBeGreaterThan(0.3);
    expect(releaseRes.player.chargingShot).toBe(false);
    expect(releaseRes.player.shotCharge).toBe(0);
  });
});
