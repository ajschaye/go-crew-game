type Position = { x: number; y: number; z: number };
type Walker = { visible: boolean; position: Position; path: { x: number; z: number }[] };

/** Preserve the order of a queue. A stationary person or crossing pedestrian
 * is steered around on the apron. Never steer sideways on the narrow stairs. */
export function passBy(walker: Walker, other: Walker, dt: number) {
  const point = walker.path[0],
    p = walker.position,
    q = other.position;
  if (!point || walker === other || !other.visible || !dt || p.y > 0.05 || q.y > 0.05) return;
  const dx = point.x - p.x,
    dz = point.z - p.z,
    len = Math.hypot(dx, dz);
  if (len < 0.74) return;
  const x = q.x - p.x,
    z = q.z - p.z;
  const along = (x * dx + z * dz) / len,
    side = (z * dx - x * dz) / len;
  if (along < -0.15 || along > 1.2 || Math.abs(side) > 0.68) return;
  const push = (Math.min(dt * 1.4, 0.68 - Math.abs(side)) * (side >= 0 ? 1 : -1)) / len;
  p.x += dz * push;
  p.z -= dx * push;
}

/** Match the speed of each loop to distance covered, including the final
 * deceleration at the destination. Ignore teleports and paused frames. */
export function gait(speed: number, running: boolean, turn: number) {
  const ratio = Math.abs(speed) / (running ? 3.2 : 1.35);
  return Math.min(1.52, Math.max(0.53, ratio)) * (1 - Math.min(0.24, Math.abs(turn) * 0.09));
}
