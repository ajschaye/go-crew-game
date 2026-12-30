import { describe, expect, it } from 'vitest';
import { type Drive, isFinished, newDrive, ROAD_HALF, type Steer, step, TRUCK_HALF } from '../src/drive.ts';

const EDGE = ROAD_HALF - TRUCK_HALF;
const place = (amount: number): Steer => ({ by: 'place', amount });
const push = (amount: number): Steer => ({ by: 'push', amount });
const run = (seconds: number, steer: Steer, d: Drive = newDrive(1), dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) step(d, steer, dt);
  return d;
};

describe('tilt', () => {
  it('crosses the whole road quickly, both ways, as often as asked', () => {
    const d = newDrive(1);
    for (let n = 0; n < 5; n++) {
      expect(run(1.2, place(1), d).x).toBeGreaterThan(EDGE * 0.95);
      expect(run(1.2, place(-1), d).x).toBeLessThan(-EDGE * 0.95);
    }
  });

  it('comes back to the middle when level', () => {
    expect(Math.abs(run(1.2, place(0), run(1.5, place(1))).x)).toBeLessThan(0.2);
  });

  it('settles where it is asked without swinging far past', () => {
    const d = newDrive(1);
    let most = 0;
    for (let n = 0; n < 120; n++) {
      step(d, place(0.5), 1 / 60);
      most = Math.max(most, d.x);
    }
    expect(d.x).toBeCloseTo(EDGE / 2, 1);
    expect(most).toBeLessThan(EDGE / 2 + 0.3);
  });

  it('ends up in nearly the same place at 60, 30 and 20 frames a second', () => {
    const at = (dt: number) => run(0.4, place(0.5), newDrive(1), dt).x;
    expect(Math.abs(at(1 / 60) - at(1 / 30))).toBeLessThan(0.3);
    expect(Math.abs(at(1 / 60) - at(1 / 20))).toBeLessThan(0.5);
  });
});

describe('a push', () => {
  it('moves until the edge of the road and stays put when let go', () => {
    const d = run(3, push(1));
    expect(d.x).toBe(EDGE);
    expect(run(1, push(0), d).x).toBeCloseTo(EDGE, 0);
  });
});

describe('a course', () => {
  it('counts each cone once', () => {
    const d = newDrive(1);
    const inTheWay = d.cones.filter((c) => Math.abs(c.x) < 1.4).length;
    while (!isFinished(d)) step(d, place(0), 1 / 60);
    expect(inTheWay).toBeGreaterThan(0);
    expect(d.hits).toBe(inTheWay);
  });

  it('can be finished without a hit on every level, and gets faster', () => {
    let last = 0;
    for (let level = 1; level <= 10; level++) {
      const d = newDrive(level);
      while (!isFinished(d)) {
        // Look only at the next cone, and pass it on the side with more room.
        const next = d.cones.find((c) => c.z > d.distance - 2.5);
        const x = next ? next.x + (next.x > 0 ? -2.4 : 2.4) : 0;
        step(d, place(x / EDGE), 1 / 60);
      }
      expect(d.hits).toBe(0);
      expect(d.speed).toBeGreaterThan(last);
      last = d.speed;
    }
  });
});
