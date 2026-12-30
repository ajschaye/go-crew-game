import { describe, expect, it } from 'vitest';
import { newDrive, ROAD_HALF, step, TRUCK_HALF } from '../src/drive.ts';

const run = (seconds: number, steer: (x: number) => number, dt = 1 / 60) => {
  const d = newDrive();
  for (let t = 0; t < seconds; t += dt) step(d, steer(d.x), dt);
  return d;
};

describe('step', () => {
  it('goes forward by itself and stays straight', () => {
    const d = run(1, () => 0);
    expect(d.distance).toBeGreaterThan(15);
    expect(d.x).toBe(0);
  });

  it('stays on the road', () => {
    expect(run(5, () => 1).x).toBe(ROAD_HALF - TRUCK_HALF);
    expect(run(5, () => -1).x).toBe(TRUCK_HALF - ROAD_HALF);
  });

  it('counts each cone once', () => {
    // Driving straight meets only the middle cone, which is the third, 104 units along.
    expect(run(6.5, () => 0).hits).toBe(1);
  });

  it('ends up in nearly the same place at 60 and 30 frames a second', () => {
    expect(Math.abs(run(0.4, () => 0.5, 1 / 60).x - run(0.4, () => 0.5, 1 / 30).x)).toBeLessThan(0.3);
  });

  it('keeps putting cones ahead', () => {
    const d = run(60, () => 0);
    expect(d.cones.every((c) => c.z > d.distance - 13)).toBe(true);
    expect(d.cones.at(-1)!.z).toBeGreaterThan(d.distance + 80);
  });
});
