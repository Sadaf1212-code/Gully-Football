export interface BallPhysicsConfig {
  radius: number;
  visualRadius: number;
  gravity: number;
  airDrag: number;
  minBounceSpeed: number;
  stopSpeed: number;
}

export const BALL_PHYSICS: BallPhysicsConfig = {
  radius: 0.11,
  visualRadius: 0.28,
  gravity: 9.81,
  airDrag: 0.25,
  minBounceSpeed: 0.4,
  stopSpeed: 0.05,
};
