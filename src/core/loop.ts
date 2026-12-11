import { STEP_SECONDS, MAX_FRAME_SECONDS } from '../config/game';

/** Turns uneven frame times into a whole number of fixed simulation steps. */
export function createStepper(step: (dt: number) => void) {
  let leftover = 0;
  return (frameSeconds: number): void => {
    leftover += Math.min(frameSeconds, MAX_FRAME_SECONDS);
    while (leftover >= STEP_SECONDS) {
      step(STEP_SECONDS);
      leftover -= STEP_SECONDS;
    }
  };
}
