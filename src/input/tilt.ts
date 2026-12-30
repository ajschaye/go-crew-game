const RAD = Math.PI / 180;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * How far the right edge of the screen is below the left edge, in degrees.
 *
 * It asks how much of gravity points along the screen's own left-to-right line. That gives the same answer whether the
 * device is held upright and turned like a steering wheel, or held flat and tipped sideways.
 *
 * @param beta front-to-back angle from the DeviceOrientationEvent
 * @param gamma side-to-side angle from the DeviceOrientationEvent
 * @param screenAngle screen.orientation.angle
 */
export function rollFrom(beta: number, gamma: number, screenAngle: number): number {
  const downX = Math.cos(beta * RAD) * Math.sin(gamma * RAD);
  const downY = -Math.sin(beta * RAD);
  const along = downX * Math.cos(screenAngle * RAD) - downY * Math.sin(screenAngle * RAD);
  return Math.asin(clamp(along, -1, 1)) / RAD;
}

/** Degrees of tilt for full steering. Fewer degrees feels quicker. */
export const FEEL = { gentle: 35, medium: 25, quick: 16 } as const;
export type Feel = keyof typeof FEEL;

/** Tilt smaller than this does nothing, so small hand shakes do not steer. */
const DEAD_ZONE = 1.5;

/** Turns a roll into steering from -1 (full left) to 1 (full right). `centre` is the roll that means straight ahead. */
export function steerFrom(roll: number, centre: number, feel: Feel): number {
  const offset = roll - centre;
  const past = Math.abs(offset) - DEAD_ZONE;
  if (past <= 0) return 0;
  return Math.sign(offset) * Math.min(1, past / (FEEL[feel] - DEAD_ZONE));
}
