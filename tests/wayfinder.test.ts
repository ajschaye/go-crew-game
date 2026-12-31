import { describe, it, expect } from 'vitest';
import { arrowAt } from '../src/wayfinder.ts';
import { heading, newJob } from '../src/job.ts';

const safe = { left: 44, top: 107, right: 800, bottom: 272 };
describe('yellow circle guidance', () => {
  it('leads from the firefighter instead of hovering over the car', () => {
    const from = { x: 125, y: 225 },
      car = { x: 704, y: 225 };
    expect(arrowAt(from, car, safe, 65)).toEqual({ x: 190, y: 225, angle: 0 });
    expect(arrowAt(car, from, safe, 65)).toEqual({ x: 639, y: 225, angle: Math.PI });
  });
  it('stays inside the safe area and aims at offscreen destinations on every edge and corner', () => {
    for (const from of [
      { x: 215, y: 178 },
      { x: 22, y: 88 },
      { x: 813, y: 300 },
    ])
      for (const x of [-240, 400, 1024])
        for (const y of [-210, 163, 650]) {
          const a = arrowAt(from, { x, y }, safe, 40);
          expect(a.x).toBeGreaterThanOrEqual(safe.left);
          expect(a.x).toBeLessThanOrEqual(safe.right);
          expect(a.y).toBeGreaterThanOrEqual(safe.top);
          expect(a.y).toBeLessThanOrEqual(safe.bottom);
          const d = Math.hypot(x - from.x, y - from.y);
          expect(from.x + d * Math.cos(a.angle)).toBeCloseTo(x);
          expect(from.y + d * Math.sin(a.angle)).toBeCloseTo(y);
        }
  });
  it('leads around the truck using exactly the same turns as the walker', () => {
    const job = newJob('crash', 3, true);
    job.x = -9;
    job.z = -5;
    const route: { x: number; z: number }[] = [];
    const goal = job.steps[0]!.at;
    heading(job, goal, route);
    expect(route.length).toBeGreaterThan(1);
    expect(route.at(-1)).toEqual(goal);
    for (const corner of route) {
      expect(heading(job, goal)).toEqual(corner);
      Object.assign(job, corner);
    }
  });
});
