import { expect, it } from 'vitest';
import { BEHIND, pieceAt, SIGHT } from '../src/traffic.ts';

it.each([['city', 4, 66, SIGHT + 12], ['sky', 5, 60, SIGHT + 70]] as const)('the %s has no gap, from behind the camera to the fog', (_, count, gap, far) => {
  for (let distance = 0; distance < 700; distance += 0.7) {
    const ends = Array.from({ length: count }, (_, n) => pieceAt(n, count, gap, distance)).sort((a, b) => b - a);
    expect(ends[0]).toBeGreaterThanOrEqual(BEHIND);
    for (let n = 1; n < count; n++) expect(ends[n]).toBeCloseTo(ends[n - 1]! - gap, 6);
    expect(ends.at(-1)! - gap).toBeLessThan(-(far - 12));
  }
});
