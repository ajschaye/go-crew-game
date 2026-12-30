import { describe, expect, it } from 'vitest';
import { type Drive, leaveStop, newDrive, ROAD_HALF, type Steer, step } from '../src/drive.ts';
import { LEVEL_LIST, levelFor, LEVELS, LITTLE_LEVEL, traffic } from '../src/levels.ts';
import { carAt, carX, clash, LANES } from '../src/traffic.ts';

const EDGE = ROAD_HALF - 1;
const DT = 1 / 60;
const place = (amount: number): Steer => ({ by: 'place', amount });
const push = (amount: number): Steer => ({ by: 'push', amount });
const run = (seconds: number, steer: Steer, d: Drive = newDrive(1), dt = DT) => {
  for (let t = 0; t < seconds; t += dt) step(d, steer, dt);
  return d;
};

/** Drives a whole level like a careful child: it follows the open lane and moves across at `slow` units a second. */
function childDrives(d: Drive, slow: number, each: (d: Drive) => void = () => {}): Drive {
  let aim = 0;
  while (d.phase !== 'finished' && d.time < 400) {
    if (d.phase === 'stopped') leaveStop(d);
    const row = d.traffic.rows.find((r) => r.meet + 8.5 > d.distance);
    const to = row ? LANES[row.lane]! : 0;
    aim += Math.max(-slow * DT, Math.min(slow * DT, to - aim));
    step(d, place(aim / EDGE), DT);
    each(d);
  }
  return d;
}

describe('steering', () => {
  it('with tilt, crosses the whole road quickly both ways, as often as asked', () => {
    const d = newDrive(1);
    for (let n = 0; n < 5; n++) {
      expect(run(1.2, place(1), d).x).toBeGreaterThan(EDGE * 0.95);
      expect(run(1.2, place(-1), d).x).toBeLessThan(-EDGE * 0.95);
    }
  });

  it('with tilt, comes back to the middle when level', () => {
    expect(Math.abs(run(1.2, place(0), run(1.5, place(1))).x)).toBeLessThan(0.2);
  });

  it('with tilt, settles where it is asked without swinging far past', () => {
    const d = newDrive(1);
    let most = 0;
    for (let n = 0; n < 120; n++) {
      step(d, place(0.5), DT);
      most = Math.max(most, d.x);
    }
    expect(d.x).toBeCloseTo(EDGE / 2, 1);
    expect(most).toBeLessThan(EDGE / 2 + 0.3);
  });

  it('feels the same at 60, 30 and 20 frames a second', () => {
    const at = (dt: number) => run(0.4, place(0.5), newDrive(1), dt).x;
    expect(Math.abs(at(1 / 60) - at(1 / 30))).toBeLessThan(0.3);
    expect(Math.abs(at(1 / 60) - at(1 / 20))).toBeLessThan(0.5);
  });

  it('with a push, moves until the edge and stays there when let go', () => {
    const d = run(3, push(1));
    expect(d.x).toBe(EDGE);
    expect(run(1, push(0), d).x).toBeCloseTo(EDGE, 0);
  });
});

const COURSES = Array.from({ length: LEVELS }, (_, n) => n + 1).flatMap((level) => [
  ['truck', 'easy', level], ['plane', 'easy', level], ['truck', 'hard', level], ['plane', 'hard', level],
] as const);
describe.each(COURSES)('%s, %s, level %i', (skin, mode, level) => {
  const start = () => newDrive(level, 1, levelFor(skin, mode, level));
  it('can be finished without a hit by a child who follows the open lane', () => {
    // Later levels ask for quicker hands. Even the hardest asks for less than two thirds of what the vehicle can do.
    const d = childDrives(start(), (3 + level * 0.45) * (mode === 'hard' ? 1.45 : 1));
    expect(d.phase).toBe('finished');
    expect(d.hits).toBe(0);
  });

  // In gentle flying a straight line may get through by luck, and that is fine.
  it.skipIf(skin === 'plane' && mode === 'easy')('has enough in the way that driving straight on hits something', () => {
    const d = start();
    while (d.time < 60 && d.phase === 'moving') step(d, place(0), DT);
    expect(d.hits).toBeGreaterThan(0);
  });

  it('never shows two vehicles driving through each other', () => {
    childDrives(start(), 8, (d) => {
      const { cars } = d.traffic;
      if (Math.round(d.time * 60) % 120) return;
      for (const [i, a] of cars.entries()) for (const b of cars.slice(i + 1)) expect(clash(a, b)).toBe(false);
    });
  });
});

it('easy flying has about a third less in the way than before, and hard mode half as much again, or twice as much in the truck', () => {
  LEVEL_LIST.forEach((base, n) => {
    const easy = traffic(levelFor('plane', 'easy', n + 1)) / traffic(base);
    const hard = traffic(levelFor('truck', 'hard', n + 1)) / traffic(base);
    const hardPlane = traffic(levelFor('plane', 'hard', n + 1)) / traffic(base);
    expect(hardPlane).toBeGreaterThan(1.4);
    expect(hardPlane).toBeLessThan(1.6);
    expect(easy).toBeGreaterThan(0.6);
    expect(easy).toBeLessThan(0.72);
    expect(hard).toBeGreaterThan(1.75);
    expect(hard).toBeLessThan(2.2);
  });
});

it('the little ones can drive for as long as they like and nothing ever hits them on the way they are going', () => {
  const d = newDrive(1, 7, LITTLE_LEVEL);
  let got = 0;
  while (d.time < 240) if (step(d, place(Math.sin(d.time / 3)), DT).tank) got += 1;
  expect(d.phase).toBe('moving');
  expect(d.hits).toBeLessThan(4);
  expect(got).toBeGreaterThan(15);
});

it('levels take longer as they go up, from about half a minute to about two', () => {
  const times = Array.from({ length: LEVELS }, (_, n) => childDrives(newDrive(n + 1), 8).time);
  expect(times[0]).toBeLessThan(45);
  expect(times.at(-1)).toBeLessThan(150);
  expect(times.at(-1)!).toBeGreaterThan(times[0]! * 2);
});

describe('tanks and stops', () => {
  it('shows no stop until there are enough tanks, however long that takes', () => {
    const d = newDrive(1);
    while (d.time < 90) {
      d.traffic.tanks = [];
      step(d, place(0), DT);
    }
    expect(d.stopAt).toBeNull();
    expect(d.phase).toBe('moving');
  });

  it('stops smoothly and waits for the job to be done', () => {
    const d = newDrive(4);
    let last = 0;
    childDrivesUntilStop(d, (now) => {
      if (d.stopAt !== null) expect(last - now).toBeLessThan(1.2);
      last = now;
    });
    expect(d.phase).toBe('stopped');
    expect(d.tanks).toBe(4);
    const at = d.distance;
    run(2, place(1), d);
    expect(d.distance).toBe(at);
    leaveStop(d);
    expect([d.phase, d.leg, d.tanks]).toEqual(['moving', 2, 0]);
  });

  it('is the same course on every try', () => {
    const where = () => run(12, place(0.2), newDrive(6)).traffic.cars.map((c) => [c.kind, c.meet, c.from]);
    expect(where()).toEqual(where());
  });
});

function childDrivesUntilStop(d: Drive, speed: (now: number) => void) {
  while (d.phase === 'moving' && d.time < 120) {
    const row = d.traffic.rows.find((r) => r.meet + 8.5 > d.distance);
    step(d, place((row ? LANES[row.lane]! : 0) / EDGE), DT);
    speed(d.speed);
  }
}

it('one vehicle counts as one hit, and there is a safe moment after it', () => {
  const d = newDrive(1);
  let seen = 0;
  for (let t = 0; t < 40; t += DT) {
    const { hit } = step(d, place(0), DT);
    if (hit) seen += 1;
  }
  expect(seen).toBe(d.hits);
  expect(d.hits).toBeGreaterThan(0);
  expect(d.hits).toBeLessThan(20);
});

it('a vehicle that pulls over is out of reach before the player arrives', () => {
  const d = newDrive(1);
  run(3, place(0), d);
  const pulls = d.traffic.cars.filter((c) => c.kind === 'pull');
  expect(pulls.length).toBeGreaterThan(0);
  for (const c of pulls) {
    const before = c.meet - 8;
    expect(Math.abs(carX(c, before))).toBeGreaterThan(EDGE + 1.75);
    expect(carAt(c, before)).toBeGreaterThan(before);
  }
});
