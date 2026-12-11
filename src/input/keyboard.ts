import type { Action, Command } from './commands';

export interface KeyboardInput {
  readCommand(): Command;
  dispose(): void;
}

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const ACTION_BINDINGS: ReadonlyArray<readonly [string, Action]> = [
  ['KeyJ', 'pass'],
  ['KeyK', 'shoot'],
  ['KeyL', 'through'],
  ['KeyI', 'lofted'],
  ['KeyQ', 'switch'],
  ['Space', 'skill'],
  ['KeyF', 'finesse'],
  ['KeyC', 'chip'],
  ['KeyE', 'shield'],
];

/** Tracks held keyboard keys and converts them to a simulation Command. */
export function createKeyboardInput(target: Window = window): KeyboardInput {
  const held = new Set<string>();

  const onKeyDown = (event: KeyboardEvent): void => {
    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }
    held.add(event.code);
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    held.delete(event.code);
  };

  const onBlur = (): void => {
    held.clear();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);

  return {
    readCommand(): Command {
      let x = 0;
      let y = 0;

      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;

      const sprint = held.has('ShiftLeft') || held.has('ShiftRight');
      const actions: Action[] = [];
      for (const [code, action] of ACTION_BINDINGS) {
        if (held.has(code)) actions.push(action);
      }
      if (sprint && actions.includes('skill')) actions.push('rainbow');
      if (sprint && actions.includes('pass')) actions.push('one_two');
      if (sprint && actions.includes('shoot')) actions.push('power');

      const moveMag = Math.hypot(x, y);
      const skillDir =
        actions.includes('skill') && moveMag > 0
          ? { x: x / moveMag, y: y / moveMag }
          : undefined;

      return skillDir
        ? { move: { x, y }, sprint, actions, skillDir }
        : { move: { x, y }, sprint, actions };
    },

    dispose(): void {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
      held.clear();
    },
  };
}
