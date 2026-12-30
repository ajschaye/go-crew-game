import { describe, expect, it } from 'vitest';
import { downFrom, FEEL, leanOf, pictureAngle, steerFrom, turned } from '../src/input/tilt.ts';

const RAD = Math.PI / 180;

/**
 * The beta and gamma a real sensor gives for a grip. `pitch` is how far the screen is raised from flat, `wheel` turns it
 * clockwise like a steering wheel, `tip` drops its right side, and `angle` says which way the picture is turned.
 */
function grip({ pitch, wheel = 0, tip = 0, angle }: { pitch: number; wheel?: number; tip?: number; angle: number }) {
  // Gravity as the player sees it: x right, y down the screen, z into the screen.
  let x = 0, y = Math.sin(pitch * RAD), z = Math.cos(pitch * RAD);
  [x, z] = [x * Math.cos(tip * RAD) + z * Math.sin(tip * RAD), z * Math.cos(tip * RAD) - x * Math.sin(tip * RAD)];
  [x, y] = [x * Math.cos(wheel * RAD) + y * Math.sin(wheel * RAD), y * Math.cos(wheel * RAD) - x * Math.sin(wheel * RAD)];
  const device = turned({ x, y }, -angle);
  // Undo x = cos(beta) sin(gamma), y = sin(beta), z = cos(beta) cos(gamma), with gamma kept within 90 as browsers do.
  let beta = Math.asin(Math.max(-1, Math.min(1, device.y))) / RAD;
  let gamma = Math.atan2(device.x, z) / RAD;
  if (Math.abs(gamma) > 90) {
    gamma -= Math.sign(gamma) * 180;
    beta = (beta >= 0 ? 180 : -180) - beta;
  }
  return downFrom(beta, gamma);
}

const ANGLES = [0, 90, 180, 270];
const PITCHES = [25, 45, 60, 80, 90, 100];

/** The lean a player gets after holding the device straight at the same pitch. */
function lean(move: { wheel?: number; tip?: number }, pitch: number, angle: number) {
  const straight = grip({ pitch, angle });
  const used = pictureAngle(straight) ?? angle;
  return leanOf(turned(grip({ pitch, angle, ...move }), used)) - leanOf(turned(straight, used));
}

describe('a steering wheel turn', () => {
  it.each(ANGLES)('goes the right way at every pitch, with the picture at %i degrees', (angle) => {
    for (const pitch of PITCHES) {
      expect(lean({ wheel: 30 }, pitch, angle)).toBeGreaterThan(15);
      expect(lean({ wheel: -30 }, pitch, angle)).toBeLessThan(-15);
    }
  });

  it('is about the same number of degrees as the hands turned, once the device is raised', () => {
    for (const pitch of [45, 60, 80, 90, 100]) expect(Math.abs(lean({ wheel: 25 }, pitch, 90) - 25)).toBeLessThan(5);
  });

  it('never goes back on itself as the turn gets harder', () => {
    for (const angle of ANGLES) for (const pitch of PITCHES) {
      let last = 0;
      for (let wheel = 2; wheel <= 80; wheel += 2) {
        const now = lean({ wheel }, pitch, angle);
        expect(now).toBeGreaterThan(last);
        last = now;
      }
    }
  });

  it('finds which way the picture is turned from gravity alone, unless the device is flat', () => {
    for (const angle of ANGLES) {
      for (const pitch of PITCHES) for (const wheel of [-30, 0, 30]) expect(pictureAngle(grip({ pitch, wheel, angle }))).toBe(angle);
      expect(pictureAngle(grip({ pitch: 5, angle }))).toBeNull();
    }
  });
});

it('tipping one side down steers too, even held flat', () => {
  for (const angle of ANGLES) for (const pitch of [0, 25, 45]) {
    expect(lean({ tip: 20 }, pitch, angle)).toBeGreaterThan(12);
    expect(lean({ tip: -20 }, pitch, angle)).toBeLessThan(-12);
  }
});

it('pushing or pulling the top edge while playing does not steer', () => {
  for (const angle of ANGLES) for (const from of PITCHES) {
    const used = pictureAngle(grip({ pitch: from, angle }))!;
    for (const pitch of [0, 30, 60, 90, 110]) expect(leanOf(turned(grip({ pitch, angle }), used))).toBeCloseTo(0);
  }
});

it('leaning the device back or forward does not steer', () => {
  for (const angle of ANGLES) for (const pitch of [0, 30, 60, 90, 110]) {
    expect(leanOf(turned(grip({ pitch, angle }), angle))).toBeCloseTo(0);
  }
});

describe('steerFrom', () => {
  it('ignores small shakes and stops at full steering', () => {
    expect(steerFrom(1, 0, 'medium')).toBe(0);
    expect(steerFrom(FEEL.medium, 0, 'medium')).toBeCloseTo(1);
    expect(steerFrom(-80, 0, 'medium')).toBe(-1);
  });

  it('turns more for the same tilt when set to quick', () => {
    expect(steerFrom(10, 0, 'quick')).toBeGreaterThan(steerFrom(10, 0, 'medium'));
    expect(steerFrom(10, 0, 'medium')).toBeGreaterThan(steerFrom(10, 0, 'gentle'));
  });
});

it('reads the iPhone Duo inner screen correctly, from readings taken on a real one', () => {
  // Both were taken while the player only rocked the screen forward and back, with the browser reporting 270 degrees.
  for (const [beta, gamma] of [[59, 8], [18, 3]] as const) {
    const down = downFrom(beta, gamma);
    expect(pictureAngle(down)).toBe(0);
    expect(Math.abs(leanOf(turned(down, 0)))).toBeLessThan(10);
  }
});
