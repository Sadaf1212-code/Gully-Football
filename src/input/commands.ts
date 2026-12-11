import type { Vec2 } from '../core/math';

export type Action =
  | 'pass' | 'through' | 'lofted' | 'shoot' | 'switch' | 'skill'
  | 'pressure' | 'tackle' | 'slide'
  | 'rainbow' | 'finesse' | 'chip' | 'power' | 'one_two' | 'shield';

/** Keyboard, touch, AI and network all produce this one type. */
export interface Command {
  move: Vec2;
  sprint: boolean;
  actions: Action[];
  skillDir?: Vec2;
}

export const emptyCommand = (): Command => ({
  move: { x: 0, y: 0 },
  sprint: false,
  actions: [],
});

/** Combines two commands (e.g. keyboard + touch) without mutating either. */
export function mergeCommands(primary: Command, secondary: Command): Command {
  const secMoveMag = Math.hypot(secondary.move.x, secondary.move.y);
  const move = secMoveMag > 0.01 ? { ...secondary.move } : { ...primary.move };

  const actions: Action[] = [...primary.actions];
  for (const action of secondary.actions) {
    if (!actions.includes(action)) actions.push(action);
  }

  const skillDir = secondary.skillDir ?? primary.skillDir;
  return skillDir
    ? { move, sprint: primary.sprint || secondary.sprint, actions, skillDir: { ...skillDir } }
    : { move, sprint: primary.sprint || secondary.sprint, actions };
}
