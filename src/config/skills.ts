import type { Vec2 } from '../core/math';

export type SkillId =
  | 'step_over'
  | 'body_feint'
  | 'double_touch'
  | 'roulette'
  | 'rainbow_flick';

export interface SkillSpec {
  duration: number;
  cooldown: number;
  loseBallRisk: number;
  speedBoost: number;
  lateralSpeed: number;
  ballTouchSpeed: number;
}

export const SKILL_PRESSURE_RADIUS = 1.8;
export const SKILL_LOSE_COOLDOWN = 0.4;

export const SKILLS: Record<SkillId, SkillSpec> = {
  step_over: {
    duration: 0.35,
    cooldown: 0.9,
    loseBallRisk: 0.25,
    speedBoost: 7.5,
    lateralSpeed: 3.5,
    ballTouchSpeed: 8.5,
  },
  body_feint: {
    duration: 0.3,
    cooldown: 0.85,
    loseBallRisk: 0.2,
    speedBoost: 7.0,
    lateralSpeed: 4.5,
    ballTouchSpeed: 8.0,
  },
  double_touch: {
    duration: 0.28,
    cooldown: 1.0,
    loseBallRisk: 0.3,
    speedBoost: 9.2,
    lateralSpeed: 1.5,
    ballTouchSpeed: 10.5,
  },
  roulette: {
    duration: 0.42,
    cooldown: 1.2,
    loseBallRisk: 0.35,
    speedBoost: 6.5,
    lateralSpeed: 0,
    ballTouchSpeed: 7.5,
  },
  rainbow_flick: {
    duration: 0.45,
    cooldown: 1.4,
    loseBallRisk: 0.4,
    speedBoost: 6.8,
    lateralSpeed: 0,
    ballTouchSpeed: 9.0,
  },
};

export const RAINBOW_LOFT_VZ = 6.2;

export const DEFAULT_SKILL_DIR: Vec2 = { x: 1, y: 0 };
