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
