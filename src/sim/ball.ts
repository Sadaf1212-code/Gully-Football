import { BALL_PHYSICS } from '../config/ball';
import { PITCH, type FieldConfig } from '../config/fields';
import type { Vec2 } from '../core/math';

export interface BallState {
  pos: Vec2;
  vel: Vec2;
  /** Height above pitch in metres (>= 0). */
  z: number;
  /** Vertical velocity in m/s. */
  vz: number;
  lastTouchPlayerId: string | null;
}

/** Creates a stationary ball at ground level. */
export function createBall(pos: Vec2 = { x: 0, y: 0 }): BallState {
  return {
    pos: { x: pos.x, y: pos.y },
    vel: { x: 0, y: 0 },
    z: 0,
    vz: 0,
    lastTouchPlayerId: null,
  };
}

/** Advances ball position, height, bounce, friction, and wall collisions by dt seconds. */
export function stepBall(ball: BallState, field: FieldConfig, dt: number): BallState {
  if (dt <= 0) {
    return {
      ...ball,
      pos: { ...ball.pos },
      vel: { ...ball.vel },
    };
  }

  let x = ball.pos.x + ball.vel.x * dt;
  let y = ball.pos.y + ball.vel.y * dt;
  let vx = ball.vel.x;
  let vy = ball.vel.y;
  let z = ball.z;
  let vz = ball.vz;

  if (z > 0 || vz > 0) {
    vz -= BALL_PHYSICS.gravity * dt;
    z += vz * dt;
    if (z <= 0) {
      z = 0;
      if (vz < 0) {
        const rebound = -vz * field.bounce;
        vz = rebound >= BALL_PHYSICS.minBounceSpeed ? rebound : 0;
      } else {
        vz = 0;
      }
    }
  } else {
    z = 0;
    vz = 0;
  }

  const grounded = z === 0 && vz === 0;
  const dragRate = grounded ? field.friction : BALL_PHYSICS.airDrag;
  const damping = Math.exp(-dragRate * dt);
  vx *= damping;
  vy *= damping;

  if (grounded && Math.hypot(vx, vy) < BALL_PHYSICS.stopSpeed) {
    vx = 0;
    vy = 0;
  }

  const maxY = PITCH.width / 2 - BALL_PHYSICS.radius;
  const sidelineBounce = Math.max(field.bounce, 0.55);
  if (y < -maxY) {
    y = -maxY;
    vy = Math.abs(vy) * sidelineBounce;
  } else if (y > maxY) {
    y = maxY;
    vy = -Math.abs(vy) * sidelineBounce;
  }

  if (field.hasWalls) {
    const maxX = PITCH.length / 2 - BALL_PHYSICS.radius;

    if (x < -maxX) {
      x = -maxX;
      vx = Math.abs(vx) * field.bounce;
    } else if (x > maxX) {
      x = maxX;
      vx = -Math.abs(vx) * field.bounce;
    }
  }

  return {
    pos: { x, y },
    vel: { x: vx, y: vy },
    z,
    vz,
    lastTouchPlayerId: ball.lastTouchPlayerId,
  };
}
