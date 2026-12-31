import { describe, it, expect } from 'vitest';
import { arrowAt } from '../src/wayfinder.ts';

const safe = { left: 44, top: 107, right: 800, bottom: 272 };
describe('yellow circle guidance', () => {
  it('points down at a visible ring, or up from below if the instructions are in the way', () => {
    expect(arrowAt(450, 212, safe, 40)).toEqual({ x: 450, y: 172, angle: Math.PI / 2 });
    expect(arrowAt(450, 112, safe, 40)).toEqual({ x: 450, y: 152, angle: -Math.PI / 2 });
  });
  it('stays inside the safe area and aims at offscreen destinations on every edge and corner', () => {
    for (const x of [-240, 400, 1024])
      for (const y of [-210, 163, 650]) {
        const a = arrowAt(x, y, safe, 40);
        expect(a.x).toBeGreaterThanOrEqual(safe.left);
        expect(a.x).toBeLessThanOrEqual(safe.right);
        expect(a.y).toBeGreaterThanOrEqual(safe.top);
        expect(a.y).toBeLessThanOrEqual(safe.bottom);
        const d = Math.hypot(x - a.x, y - a.y);
        expect(a.x + d * Math.cos(a.angle)).toBeCloseTo(x);
        expect(a.y + d * Math.sin(a.angle)).toBeCloseTo(y);
      }
  });
});
