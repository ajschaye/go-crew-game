import { describe, expect, it } from 'vitest';
import { FEEL, rollFrom, steerFrom } from '../src/input/tilt.ts';

describe('rollFrom', () => {
  it('reads a flat device tipped to the right as positive', () => {
    expect(rollFrom(0, 20, 0)).toBeCloseTo(20);
    expect(rollFrom(0, -20, 0)).toBeCloseTo(-20);
  });

  it('is level when the device is only leaned back', () => {
    for (const beta of [0, 30, 60, 90]) expect(rollFrom(beta, 0, 0)).toBeCloseTo(0);
    for (const gamma of [-80, -45, -10]) expect(rollFrom(0, gamma, 90)).toBeCloseTo(0);
    for (const gamma of [80, 45, 10]) expect(rollFrom(0, gamma, 270)).toBeCloseTo(0);
  });

  it('steers the same way in both landscape directions', () => {
    // Angle 90 puts the top of the device on the left, so its bottom edge going down is a tilt to the right.
    expect(rollFrom(20, 0, 90)).toBeCloseTo(20);
    expect(rollFrom(-20, 0, 270)).toBeCloseTo(20);
  });

  it('does not jump when gamma flips sign near upright', () => {
    // Around upright landscape the browser switches between these two descriptions of nearly the same position.
    const before = rollFrom(10, -89.9, 90);
    const after = rollFrom(170, 89.9, 90);
    expect(Math.abs(before - after)).toBeLessThan(0.5);
  });
});

describe('steerFrom', () => {
  it('ignores small shakes and stops at full steering', () => {
    expect(steerFrom(1, 0, 'medium')).toBe(0);
    expect(steerFrom(FEEL.medium, 0, 'medium')).toBeCloseTo(1);
    expect(steerFrom(-80, 0, 'medium')).toBe(-1);
  });

  it('measures from the centre', () => {
    expect(steerFrom(12, 12, 'medium')).toBe(0);
    expect(steerFrom(2, 12, 'medium')).toBeLessThan(0);
  });

  it('turns more for the same tilt when set to quick', () => {
    expect(steerFrom(10, 0, 'quick')).toBeGreaterThan(steerFrom(10, 0, 'medium'));
    expect(steerFrom(10, 0, 'medium')).toBeGreaterThan(steerFrom(10, 0, 'gentle'));
  });
});
