const RAD = Math.PI / 180;

/** The part of gravity that lies in the plane of the screen: x towards its right edge, y towards its bottom edge. */
export type Down = { x: number; y: number };

/** Where gravity points, seen from the device's own upright position, from the angles of a DeviceOrientationEvent. */
export const downFrom = (beta: number, gamma: number): Down => ({
  x: Math.cos(beta * RAD) * Math.sin(gamma * RAD),
  y: Math.sin(beta * RAD),
});

/** The same gravity, seen from a screen whose content is turned by `angle` degrees. */
export const turned = ({ x, y }: Down, angle: number): Down => {
  const cos = Math.cos(angle * RAD);
  const sin = Math.sin(angle * RAD);
  return { x: x * cos + y * sin, y: y * cos - x * sin };
};

/** Below this the device is lying too flat for gravity to say which edge is the bottom. */
const LYING_FLAT = 0.3;

/**
 * Which way the picture is turned, going by gravity while the player holds the device ready to play. The bottom of the
 * picture is the edge nearest the ground. The browser's own answer cannot be used: on the iPhone Duo's inner screen it is
 * a quarter turn away from the sensor's. Gives null when the device is too flat to tell.
 */
export function pictureAngle(down: Down): number | null {
  if (Math.hypot(down.x, down.y) < LYING_FLAT) return null;
  const degrees = Math.atan2(-down.x, down.y) / RAD;
  return (Math.round(degrees / 90) * 90 + 360) % 360;
}

/** Stops a nearly flat device from being far too sensitive. */
const LEAST_DOWN = 0.6;

/**
 * How far the picture leans to the right, in degrees. Held upright, this is the turn of a steering wheel. Held low, it
 * also answers to tipping one side down, and a wheel turn still counts nearly as much as it does upright.
 */
export const leanOf = ({ x, y }: Down): number => Math.atan2(x, Math.max(y, LEAST_DOWN)) / RAD;

/** Degrees of lean that reach the edge of the road. Fewer degrees feels quicker. */
export const FEEL = { gentle: 35, medium: 25, quick: 16 } as const;
export type Feel = keyof typeof FEEL;

/** A lean smaller than this does nothing, so small hand shakes do not steer. */
const DEAD_ZONE = 1.5;

/** Turns a lean into steering from -1 (full left) to 1 (full right). `centre` is the lean that means straight ahead. */
export function steerFrom(lean: number, centre: number, feel: Feel): number {
  const offset = lean - centre;
  const past = Math.abs(offset) - DEAD_ZONE;
  if (past <= 0) return 0;
  return Math.sign(offset) * Math.min(1, past / (FEEL[feel] - DEAD_ZONE));
}
