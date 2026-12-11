export const TOUCH_CONFIG = {
  joystickSize: 136,
  knobSize: 54,
  joystickMaxRadius: 48,
  joystickDeadzone: 0.12,
  joystickLeft: 24,
  joystickBottom: 22,
  loftedSwipePx: 26,
  skillSwipePx: 24,
  rainbowSwipePx: 56,
  shotVariantSwipePx: 24,
  possessionDistance: 2.2,
  chargeSeconds: 0.6,
} as const;

export interface TouchButtonLayout {
  size: number;
  right: number;
  bottom: number;
}

export const TOUCH_BUTTONS = {
  sprint: { size: 88, right: 24, bottom: 20 },
  shoot: { size: 68, right: 26, bottom: 122 },
  through: { size: 64, right: 112, bottom: 98 },
  pass: { size: 68, right: 124, bottom: 18 },
  switch: { size: 50, right: 196, bottom: 62 },
} as const satisfies Record<string, TouchButtonLayout>;
