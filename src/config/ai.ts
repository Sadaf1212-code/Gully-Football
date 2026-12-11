import type { Vec2 } from '../core/math';

export const AI_CONFIG = {
  gkLineOffset: 1.6,
  gkMaxY: 2.2,
  gkDiveBallSpeed: 8,
  gkDiveRangeX: 11,
  shootRange: 13.5,
  shootChargeRelease: 0.35,
  passPressureRadius: 2.6,
  passMinForwardGain: 2.0,
  possessionRadius: 2.2,
  markDistance: 2.4,
  supportOffsetX: 4.5,
  arrivalDeadzone: 0.35,
  formationShiftX: 0.35,
  formationShiftY: 0.2,
  sprintThreshold: 3.5,
} as const;

export const HOME_ANCHORS: Readonly<Record<string, Vec2>> = {
  p1: { x: -2.0, y: 0 },
  h2: { x: -5.5, y: -5.5 },
  h3: { x: -5.5, y: 5.5 },
  h4: { x: -11.5, y: 0 },
  h5: { x: -18.4, y: 0 },
};

export const AWAY_ANCHORS: Readonly<Record<string, Vec2>> = {
  a1: { x: 2.0, y: 0 },
  a2: { x: 5.5, y: -5.5 },
  a3: { x: 5.5, y: 5.5 },
  a4: { x: 11.5, y: 0 },
  a5: { x: 18.4, y: 0 },
};
