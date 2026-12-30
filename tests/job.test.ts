import { describe, expect, it } from 'vitest';
import { current, howManyFires, isNear, type Job, newJob, press, stepJob } from '../src/job.ts';
import { LEVELS } from '../src/levels.ts';

const DT = 1 / 30;
/** Taps every marker, presses the button there, and aims at each flame. */
function doJob(job: Job, limit = 120): number {
  let time = 0;
  while (job.mode !== 'done' && time < limit) {
    if (job.mode === 'walk') {
      if (!press(job)) job.to ??= { ...current(job)!.at };
    } else if (job.mode === 'spray') {
      const fire = job.fires.find((f) => f.life > 0);
      job.aim = fire ? { x: fire.x, y: fire.y + 0.8 } : null;
    }
    stepJob(job, DT);
    time += DT;
  }
  return time;
}

describe.each(['fire', 'crash', 'airport'] as const)('%s', (kind) => {
  it('can be finished at every level, in under a minute and a half', () => {
    for (let level = 1; level <= LEVELS; level++) for (const last of [false, true]) {
      const job = newJob(kind, level, last);
      expect(doJob(job)).toBeLessThan(90);
      expect(job.mode).toBe('done');
    }
  });

  it('never walks through anything, wherever the child taps', () => {
    const job = newJob(kind, 5, false);
    for (let n = 0; n < 60; n++) {
      job.to = { x: ((n * 7.31) % 30) - 15, z: ((n * 3.77) % 16) - 8 };
      for (let t = 0; t < 8 && job.to; t += DT) {
        stepJob(job, DT);
        for (const b of job.blocks) expect(job.x > b.x0 && job.x < b.x1 && job.z > b.z0 && job.z < b.z1).toBe(false);
      }
      expect(job.to, `stuck after tap ${n}`).toBeNull();
    }
  });

  it('does nothing when the button is pressed too far away', () => {
    const job = newJob(kind, 1, true);
    expect(isNear(job)).toBe(false);
    expect(press(job)).toBe(false);
    expect(job.mode).toBe('walk');
  });
});

it('water only puts out the flames it reaches', () => {
  const job = newJob('fire', 10, true);
  expect(job.fires).toHaveLength(howManyFires(10));
  job.index = 1;
  job.mode = 'spray';
  job.aim = { x: -9, y: 1 };
  for (let t = 0; t < 5; t += DT) stepJob(job, DT);
  expect(job.fires.every((f) => f.life === 1)).toBe(true);
  expect(job.mode).toBe('spray');
});

it('people only get on when there is another stop', () => {
  const words = (last: boolean) => newJob('airport', 5, last).steps.map((s) => s.id);
  expect(words(false)).toEqual(['off', 'bags', 'on', 'close']);
  expect(words(true)).toEqual(['off', 'bags', 'close']);
});
