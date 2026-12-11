import { describe, it, expect } from 'vitest';
import { BALL_PHYSICS } from '../../src/config/ball';
import { FIELDS, PITCH } from '../../src/config/fields';
import { STEP_SECONDS } from '../../src/config/game';
import { createBall, stepBall } from '../../src/sim/ball';

describe('ball physics', () => {
  it('uses a 40 x 25 metre pitch config', () => {
    expect(PITCH.length).toBe(40);
    expect(PITCH.width).toBe(25);
  });

  it('slows down faster on high-friction fields and settles to rest', () => {
    let streetBall = { ...createBall(), vel: { x: 10, y: 0 } };
    let beachBall = { ...createBall(), vel: { x: 10, y: 0 } };

    for (let i = 0; i < 60; i++) {
      streetBall = stepBall(streetBall, FIELDS.street, STEP_SECONDS);
      beachBall = stepBall(beachBall, FIELDS.beach, STEP_SECONDS);
    }

    expect(streetBall.vel.x).toBeGreaterThan(beachBall.vel.x);
    expect(beachBall.vel.x).toBeGreaterThan(0);

    for (let i = 0; i < 600; i++) {
      beachBall = stepBall(beachBall, FIELDS.beach, STEP_SECONDS);
    }
    expect(beachBall.vel.x).toBe(0);
    expect(beachBall.vel.y).toBe(0);
  });

  it('simulates height, gravity, and bounce using field.bounce', () => {
    let streetBall = { ...createBall(), z: 2, vz: 0 };
    let beachBall = { ...createBall(), z: 2, vz: 0 };

    let streetPeakAfterBounce = 0;
    let beachPeakAfterBounce = 0;
    let streetHitGround = false;
    let beachHitGround = false;

    for (let i = 0; i < 120; i++) {
      streetBall = stepBall(streetBall, FIELDS.street, STEP_SECONDS);
      beachBall = stepBall(beachBall, FIELDS.beach, STEP_SECONDS);

      if (streetBall.z === 0) streetHitGround = true;
      if (streetHitGround) streetPeakAfterBounce = Math.max(streetPeakAfterBounce, streetBall.z);

      if (beachBall.z === 0) beachHitGround = true;
      if (beachHitGround) beachPeakAfterBounce = Math.max(beachPeakAfterBounce, beachBall.z);
    }

    expect(streetHitGround).toBe(true);
    expect(beachHitGround).toBe(true);
    expect(streetPeakAfterBounce).toBeGreaterThan(beachPeakAfterBounce);
    expect(beachPeakAfterBounce).toBeGreaterThan(0);
  });

  it('bounces off pitch walls when hasWalls is true and leaves bounds when false', () => {
    const startX = PITCH.length / 2 - BALL_PHYSICS.radius - 0.1;
    let streetBall = { ...createBall({ x: startX, y: 0 }), vel: { x: 12, y: 0 } };
    let grassBall = { ...createBall({ x: startX, y: 0 }), vel: { x: 12, y: 0 } };

    for (let i = 0; i < 5; i++) {
      streetBall = stepBall(streetBall, FIELDS.street, STEP_SECONDS);
      grassBall = stepBall(grassBall, FIELDS.grass, STEP_SECONDS);
    }

    expect(streetBall.pos.x).toBeLessThanOrEqual(PITCH.length / 2 - BALL_PHYSICS.radius);
    expect(streetBall.vel.x).toBeLessThan(0);
    expect(grassBall.pos.x).toBeGreaterThan(PITCH.length / 2);
    expect(grassBall.vel.x).toBeGreaterThan(0);
  });
});
