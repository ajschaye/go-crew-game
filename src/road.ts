/** Local coordinates along an avenue tile. Each block starts BEHIND metres past the origin. */
import { BEHIND } from './traffic.ts';
export const BLOCK_LENGTH = 66;
export const repair = { x: -3.12, ahead: 55, width: 1.46, length: 2.3 };
const profile = (x: number) => (Math.abs(x) >= 1 ? 0 : (1 + Math.cos(Math.PI * x)) * 0.5);

/** Sample the crosswalk seams and raised repair at each contact patch. */
export function surfaceHeight(x: number, distance: number) {
  const along = (((distance + BEHIND) % BLOCK_LENGTH) + BLOCK_LENGTH) % BLOCK_LENGTH;
  const patch = profile((along - repair.ahead) / (0.5 * repair.length + 0.55)) * profile((x - repair.x) / (0.5 * repair.width + 0.27));
  return 0.046 * patch - 0.024 * profile((along - 11) / 0.96) + 0.006 * Math.sin(distance * 1.33 + x);
}

export function tunnelBlock(level: number, piece: number, little = false) {
  return (level === 6 && piece === 2) || (level === 10 && piece === 3) || (little && piece === 1);
}
/** The camera starts a block and 18 m past the start of tile zero.
 * Only feed the long echo while actually underneath the roof. */
export function insideTunnel(level: number, distance: number) {
  const along = distance + BEHIND;
  const piece = (Math.floor(along / BLOCK_LENGTH) + 1) % 4;
  const z = along % BLOCK_LENGTH;
  return tunnelBlock(level, piece) && z >= 13.5 && z <= 61.6;
}

export function contactSound(x: number, distance: number, wet: boolean) {
  if (Math.abs(surfaceHeight(x - 1, distance)) > 0.017 || Math.abs(surfaceHeight(x + 1, distance)) > 0.017) return 2;
  return wet ? 1 : 0;
}
