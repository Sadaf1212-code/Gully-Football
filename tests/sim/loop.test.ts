import { describe, it, expect } from 'vitest';
import { createStepper } from '../../src/core/loop';

describe('createStepper', () => {
  it('runs fixed steps for uneven frames', () => {
    let steps = 0;
    const advance = createStepper(() => steps++);
    advance(0.01);
    expect(steps).toBe(0);
    advance(0.01);
    expect(steps).toBe(1);
  });
});
