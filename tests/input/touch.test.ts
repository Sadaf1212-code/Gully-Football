import { describe, it, expect } from 'vitest';
import { TOUCH_CONFIG } from '../../src/config/touch';
import { emptyCommand, mergeCommands } from '../../src/input/commands';
import {
  buildTouchCommand,
  createTouchControllerState,
  endButton,
  endJoystick,
  moveButton,
  moveJoystick,
  startButton,
  startJoystick,
} from '../../src/input/touchState';

describe('touch controls and commands', () => {
  it('merges keyboard and touch commands cleanly', () => {
    const keyboard = { move: { x: 1, y: 0 }, sprint: false, actions: ['pass'] as const };
    const touch = {
      move: { x: 0, y: -0.6 },
      sprint: true,
      actions: ['skill'] as const,
      skillDir: { x: 1, y: 0 },
    };

    const merged = mergeCommands(
      { ...keyboard, actions: [...keyboard.actions] },
      { ...touch, actions: [...touch.actions] },
    );

    expect(merged.move).toEqual({ x: 0, y: -0.6 });
    expect(merged.sprint).toBe(true);
    expect(merged.actions).toEqual(['pass', 'skill']);
    expect(merged.skillDir).toEqual({ x: 1, y: 0 });

    const idleMerged = mergeCommands(
      { move: { x: 1, y: 0 }, sprint: false, actions: [] },
      emptyCommand(),
    );
    expect(idleMerged.move).toEqual({ x: 1, y: 0 });
  });

  it('supports multi-touch joystick and attack/defence button modes', () => {
    const state = createTouchControllerState();

    // Pointer 1 on joystick, Pointer 2 on shoot
    startJoystick(state, 1, 100, 100);
    moveJoystick(state, 1, 100 + TOUCH_CONFIG.joystickMaxRadius, 100);
    startButton(state, 2, 'shoot', 500, 200);

    const attackCmd = buildTouchCommand(state);
    expect(attackCmd.move.x).toBeCloseTo(1, 5);
    expect(attackCmd.actions).toEqual(['shoot']);

    // Switch to without-the-ball defence mode
    state.hasBall = false;
    startButton(state, 3, 'pass', 420, 260);
    startButton(state, 4, 'through', 430, 210);
    startButton(state, 5, 'switch', 380, 230);

    const defenceCmd = buildTouchCommand(state);
    expect(defenceCmd.actions).toContain('tackle');
    expect(defenceCmd.actions).toContain('pressure');
    expect(defenceCmd.actions).toContain('slide');
    expect(defenceCmd.actions).toContain('switch');

    endJoystick(state, 1);
    endButton(state, 2);
    endButton(state, 3);
    endButton(state, 4);
    endButton(state, 5);
    expect(buildTouchCommand(state)).toEqual(emptyCommand());
  });

  it('triggers lofted pass when swiping up on PASS', () => {
    const state = createTouchControllerState();
    state.hasBall = true;

    startButton(state, 10, 'pass', 400, 300);
    expect(buildTouchCommand(state).actions).toEqual(['pass']);

    moveButton(state, 10, 400, 300 - TOUCH_CONFIG.loftedSwipePx - 4);
    expect(buildTouchCommand(state).actions).toEqual(['lofted']);
  });

  it('sprints when held and sends skill with direction when swiped', () => {
    const state = createTouchControllerState();

    startButton(state, 20, 'sprint', 500, 300);
    const sprintOnly = buildTouchCommand(state);
    expect(sprintOnly.sprint).toBe(true);
    expect(sprintOnly.actions).toEqual([]);
    expect(sprintOnly.skillDir).toBeUndefined();

    moveButton(state, 20, 500 + TOUCH_CONFIG.skillSwipePx + 10, 300);
    const skillCmd = buildTouchCommand(state);
    expect(skillCmd.sprint).toBe(true);
    expect(skillCmd.actions).toEqual(['skill']);
    expect(skillCmd.skillDir?.x).toBeCloseTo(1, 5);
    expect(skillCmd.skillDir?.y).toBeCloseTo(0, 5);
  });
});
