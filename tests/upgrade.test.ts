import { describe, expect, it } from 'vitest';
import { newJob, stepJob } from '../src/job.ts';
import { measure, diagnostics, reportText } from '../src/diagnostics.ts';
import { levelFor } from '../src/levels.ts';
import { blank, readStats } from '../src/crew.ts';
describe('advanced calls', () => {
  for (const hard of [false, true])
    for (let i = 1; i <= 10; i++) {
      it('bounds spread and allows a complete finish on ' + (hard ? 'hard ' : 'easy ') + i, () => {
        const j = newJob('fire', i, true, hard),
          start = j.fires.length;
        j.mode = 'spray';
        j.index = j.steps.length - 1;
        for (let n = 0; n < 180; n++) stepJob(j, 0.05);
        const count = start + Number(i >= 6 && hard);
        expect(j.fires).toHaveLength(count);
        for (const f of j.fires) {
          j.aim = { x: f.x, y: f.y + 0.8 };
          for (let frame = 0; frame < 60 && f.life > 0; frame++) stepJob(j, 0.05);
        }
        expect(j.mode).toBe('done');
        expect(j.fires).toHaveLength(count);
      });
    }
  it('stages traffic challenges in both campaigns', () => {
    for (const skin of ['plane', 'truck'] as const)
      for (const mode of ['easy', 'hard'] as const) {
        expect(levelFor(skin, mode, 1).mix.stuck ?? 0).toBe(0);
        expect(levelFor(skin, mode, 1).mix.change ?? 0).toBe(0);
        expect(levelFor(skin, mode, 10).mix.change).toBeGreaterThan(0);
      }
  });
  it('keeps the optional objective separate from campaign progress', () => {
    expect(readStats({ ...blank(), bonus: 7 }).bonus).toBe(7);
    expect(readStats({ missions: 8 }).bonus).toBe(0);
  });
  it('keeps separate phase timings and high water marks locally', () => {
    diagnostics.phases.clear();
    measure('airport', 0.02, { geometries: 543, textures: 22 });
    measure('airport', 0.02, { geometries: 65, textures: 14 });
    measure('truck', 0.04, { geometries: 122, textures: 12 });
    expect(reportText()).toContain('airport · 50 fps · peak 543 geometries · 22 textures');
    expect(reportText()).toContain('truck · 25 fps');
  });
});

import { repair, surfaceHeight } from '../src/road.ts';
import { BEHIND, carAt, Traffic } from '../src/traffic.ts';

it('only wheels over the road repair climb it', () => {
  const d = repair.ahead - BEHIND;
  expect(surfaceHeight(repair.x, d)).toBeGreaterThan(0.035);
  expect(Math.abs(surfaceHeight(0, d))).toBeLessThan(0.01);
});
it('yielding traffic slows down and stops at the kerb', () => {
  const traffic = new Traffic(levelFor('truck', 'easy', 1), 1, 0);
  traffic.extend(50);
  const car = traffic.cars.find((c) => c.kind === 'pull')!;
  const speed = (d: number) => carAt(car, d + 1) - carAt(car, d);
  expect(speed(car.turnStart - 1)).toBeGreaterThan(speed(car.meet - 2));
  expect(speed(car.meet)).toBe(0);
});

it('guides a child who keeps missing a window and clears the hint on contact', () => {
  const job = newJob('fire', 1, true);
  job.mode = 'spray';
  job.index = 2;
  job.aim = { x: -12, y: 1 };
  for (let i = 0; i < 40; i++) stepJob(job, 0.05);
  expect(job.missedSpray).toBeGreaterThan(1.8);
  const fire = job.fires[0]!;
  job.aim = { x: fire.x, y: fire.y + 0.8 };
  stepJob(job, 0.05);
  expect(job.missedSpray).toBe(0);
});
