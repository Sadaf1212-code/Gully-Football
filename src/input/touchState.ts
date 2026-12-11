import { TOUCH_CONFIG } from '../config/touch';
import type { Vec2 } from '../core/math';
import type { Action, Command } from './commands';

export type TouchSlot = 'pass' | 'through' | 'shoot' | 'sprint' | 'switch';

interface ButtonPointer {
  slot: TouchSlot;
  startX: number;
  startY: number;
  x: number;
  y: number;
}

export interface TouchControllerState {
  hasBall: boolean;
  joystickPointerId: number | null;
  joystickOrigin: Vec2;
  joystickOffset: Vec2;
  buttons: Record<number, ButtonPointer>;
}

export function createTouchControllerState(): TouchControllerState {
  return {
    hasBall: true,
    joystickPointerId: null,
    joystickOrigin: { x: 0, y: 0 },
    joystickOffset: { x: 0, y: 0 },
    buttons: {},
  };
}

export function startJoystick(
  state: TouchControllerState,
  pointerId: number,
  originX: number,
  originY: number,
): void {
  state.joystickPointerId = pointerId;
  state.joystickOrigin = { x: originX, y: originY };
  state.joystickOffset = { x: 0, y: 0 };
}

export function moveJoystick(
  state: TouchControllerState,
  pointerId: number,
  x: number,
  y: number,
): void {
  if (state.joystickPointerId !== pointerId) return;
  const dx = x - state.joystickOrigin.x;
  const dy = y - state.joystickOrigin.y;
  const dist = Math.hypot(dx, dy);
  const maxR = TOUCH_CONFIG.joystickMaxRadius;
  if (dist > maxR && dist > 0) {
    state.joystickOffset = { x: (dx / dist) * maxR, y: (dy / dist) * maxR };
  } else {
    state.joystickOffset = { x: dx, y: dy };
  }
}

export function endJoystick(state: TouchControllerState, pointerId: number): void {
  if (state.joystickPointerId !== pointerId) return;
  state.joystickPointerId = null;
  state.joystickOffset = { x: 0, y: 0 };
}

export function startButton(
  state: TouchControllerState,
  pointerId: number,
  slot: TouchSlot,
  x: number,
  y: number,
): void {
  state.buttons[pointerId] = { slot, startX: x, startY: y, x, y };
}

export function moveButton(
  state: TouchControllerState,
  pointerId: number,
  x: number,
  y: number,
): void {
  const active = state.buttons[pointerId];
  if (!active) return;
  active.x = x;
  active.y = y;
}

export function endButton(state: TouchControllerState, pointerId: number): void {
  delete state.buttons[pointerId];
}

/** Converts current multi-touch joystick and button state into a simulation Command. */
export function buildTouchCommand(state: TouchControllerState): Command {
  const maxR = TOUCH_CONFIG.joystickMaxRadius;
  const rawX = state.joystickOffset.x / maxR;
  const rawY = state.joystickOffset.y / maxR;
  const mag = Math.hypot(rawX, rawY);
  const move: Vec2 =
    mag <= TOUCH_CONFIG.joystickDeadzone
      ? { x: 0, y: 0 }
      : { x: rawX, y: rawY };

  let sprint = false;
  let skillDir: Vec2 | undefined;
  const actions: Action[] = [];
  const pushAction = (action: Action): void => {
    if (!actions.includes(action)) actions.push(action);
  };

  for (const btn of Object.values(state.buttons)) {
    const dx = btn.x - btn.startX;
    const dy = btn.y - btn.startY;
    const swipeDist = Math.hypot(dx, dy);

    if (btn.slot === 'sprint') {
      sprint = true;
      if (swipeDist >= TOUCH_CONFIG.skillSwipePx) {
        pushAction('skill');
        skillDir = { x: dx / swipeDist, y: dy / swipeDist };
        if (swipeDist >= TOUCH_CONFIG.rainbowSwipePx) {
          pushAction('rainbow');
        }
      }
    } else if (btn.slot === 'switch') {
      pushAction(state.hasBall ? 'shield' : 'switch');
    } else if (btn.slot === 'pass') {
      if (state.hasBall) {
        if (dy <= -TOUCH_CONFIG.loftedSwipePx) pushAction('lofted');
        else if (dx >= TOUCH_CONFIG.loftedSwipePx) pushAction('one_two');
        else pushAction('pass');
      } else {
        pushAction('pressure');
      }
    } else if (btn.slot === 'through') {
      pushAction(state.hasBall ? 'through' : 'slide');
    } else if (btn.slot === 'shoot') {
      if (state.hasBall) {
        if (dy <= -TOUCH_CONFIG.shotVariantSwipePx) pushAction('chip');
        else if (dy >= TOUCH_CONFIG.shotVariantSwipePx) pushAction('finesse');
        else pushAction('shoot');
      } else {
        pushAction('tackle');
      }
    }
  }

  if (sprint && actions.includes('pass')) pushAction('one_two');
  if (sprint && actions.includes('shoot')) pushAction('power');

  return skillDir ? { move, sprint, actions, skillDir } : { move, sprint, actions };
}
