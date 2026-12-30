/** The rules of a stop: where the crew member can walk, and what to do in which order. No drawing, so it can be tested alone. */
import type { Phrase } from './phrases.ts';
import type { StopKind } from './skins.ts';

export type Spot = { x: number; z: number };
type Box = { x0: number; x1: number; z0: number; z1: number };
export type StepId = 'hose' | 'spray' | 'help' | 'seat' | 'tool' | 'door' | 'aid' | 'off' | 'bags' | 'on' | 'close';
export type Step = {
  id: StepId; word: Phrase; at: Spot;
  /** Seconds that the work takes, and how often it is done. */
  secs: number; times?: number;
  /** Seconds to watch what happens next. */
  watch?: number;
};
export type Fire = { x: number; y: number; life: number };
export type Job = {
  kind: StopKind; steps: Step[]; index: number; bounds: Box; blocks: Box[];
  x: number; z: number; face: number; moving: boolean; to: Spot | null;
  mode: 'walk' | 'act' | 'spray' | 'watch' | 'done';
  /** Seconds spent in this mode, and how often the work of this step is done. */
  time: number; count: number;
  fires: Fire[]; aim: { x: number; y: number } | null;
};

const SPEED = 3.4;
/** Close enough to a marker to start work. */
export const NEAR = 1.3;
const BODY = 0.4;
const HOSE_REACH = 1.5;
/** Seconds of water that one flame needs. */
const SOAK = 1.1;

const WINDOWS = [[3.75, 0], [1.25, 1], [6.25, 1], [3.75, 2], [-1.25, 0], [6.25, 0], [1.25, 2], [8.75, 1], [-1.25, 1]] as const;
/** The top of the shops, and the height of a floor, as drawn in places.ts. */
const windowSill = (floor: number) => 3.4 + floor * 3.25 + 0.75;

export const howManyFires = (level: number) => Math.min(WINDOWS.length, 3 + Math.ceil(level / 2));
export const howManyPeople = (level: number) => Math.min(6, 2 + Math.ceil(level / 2));
/** From this level on, somebody has to be helped out of the building too. */
const RESCUE_LEVEL = 4;

const TRUCK: Box = { x0: -12.2, x1: -4.8, z0: -3.1, z1: -0.9 };
const BY_THE_TRUCK = { x: -3.7, z: -1.6 };

export function newJob(kind: StopKind, level: number, last: boolean): Job {
  const base = { kind, index: 0, face: 0, moving: false, to: null, mode: 'walk', time: 0, count: 0, fires: [], aim: null } as const;
  if (kind === 'fire') {
    const steps: Step[] = [
      { id: 'hose', word: 'Get the hose', at: BY_THE_TRUCK, secs: 1.4 },
      { id: 'spray', word: 'Spray the fire', at: { x: 2.6, z: -1.6 }, secs: 0 },
    ];
    if (level >= RESCUE_LEVEL) {
      steps.push({ id: 'help', word: 'Help them out', at: { x: 0.4, z: -5.6 }, secs: 1.4 }, { id: 'seat', word: 'Sit here', at: BY_THE_TRUCK, secs: 1 });
    }
    return {
      ...base, steps, x: -5.4, z: 1.6, bounds: { x0: -11, x1: 10, z0: -6.6, z1: 4.5 }, blocks: [TRUCK],
      fires: WINDOWS.slice(0, howManyFires(level)).map(([x, floor]) => ({ x, y: windowSill(floor), life: 1 })),
    };
  }
  if (kind === 'crash') {
    return {
      ...base, fires: [], x: -5.4, z: 1.6, bounds: { x0: -11, x1: 9, z0: -6, z1: 4.5 },
      blocks: [TRUCK, { x0: 0.95, x1: 5.65, z0: -3.6, z1: -1.65 }, { x0: -1.9, x1: 0.95, z0: -5.4, z1: -2.2 }],
      steps: [
        { id: 'tool', word: 'Get the tool', at: BY_THE_TRUCK, secs: 1.4 },
        { id: 'door', word: 'Open the door', at: { x: 2.9, z: -0.75 }, secs: 2.4 },
        { id: 'help', word: 'Help them out', at: { x: 2.9, z: -0.75 }, secs: 1.4 },
        { id: 'seat', word: 'Sit here', at: BY_THE_TRUCK, secs: 1 },
        { id: 'aid', word: 'First aid', at: BY_THE_TRUCK, secs: 1.3, times: 2 },
      ],
    };
  }
  const people = howManyPeople(level);
  const steps: Step[] = [
    { id: 'off', word: 'Open the door', at: { x: -5.7, z: 4.4 }, secs: 1.2, watch: 5 + people },
    { id: 'bags', word: 'Get the bags', at: { x: -5, z: 1.2 }, secs: 1.1, times: 3 },
  ];
  // After the last stop nobody gets on.
  if (!last) steps.push({ id: 'on', word: 'Let the people on', at: { x: -10.2, z: 4.6 }, secs: 1, watch: 9 + people });
  steps.push({ id: 'close', word: 'Close the door', at: { x: -5.7, z: 4.4 }, secs: 1.2 });
  return {
    ...base, fires: [], steps, x: -3.6, z: 5.6, bounds: { x0: -15, x1: 1, z0: 0.6, z1: 7.5 },
    blocks: [{ x0: -8.9, x1: -6.7, z0: -2, z1: 3.6 }, { x0: -3.6, x1: -1.4, z0: 3.6, z1: 5 }],
  };
}

export const current = (job: Job): Step | undefined => job.steps[job.index];
export const isNear = (job: Job): boolean => {
  const step = current(job);
  return job.mode === 'walk' && !!step && Math.hypot(step.at.x - job.x, step.at.z - job.z) < NEAR;
};

/** Starts the work at the marker. Does nothing when it is too far away. */
export function press(job: Job): boolean {
  if (!isNear(job)) return false;
  job.mode = current(job)!.id === 'spray' ? 'spray' : 'act';
  job.time = 0;
  job.to = null;
  job.moving = false;
  return true;
}

/** Moves a job on. `push` is a walking direction from keys. Returns the step that was just finished, if any. */
export function stepJob(job: Job, dt: number, push: Spot | null = null): StepId | null {
  job.time += dt;
  job.moving = false;
  const step = current(job);
  if (!step || job.mode === 'done') return null;
  if (job.mode === 'walk') {
    walk(job, dt, push);
    return null;
  }
  if (job.mode === 'watch') {
    if (job.time >= (step.watch ?? 0)) next(job);
    return null;
  }
  if (job.mode === 'spray') {
    const { aim } = job;
    if (aim) for (const fire of job.fires) {
      if (Math.hypot(fire.x - aim.x, fire.y + 0.8 - aim.y) < HOSE_REACH) fire.life = Math.max(0, fire.life - dt / SOAK);
    }
    if (job.fires.some((f) => f.life > 0)) return null;
    job.aim = null;
  } else {
    if (job.time < step.secs) return null;
    job.count += 1;
    if (job.count < (step.times ?? 1)) {
      // Every tap does one part of the work, so the child does each bag or bandage.
      job.mode = 'walk';
      job.time = 0;
      return null;
    }
  }
  if (step.watch) {
    job.mode = 'watch';
    job.time = 0;
  } else {
    next(job);
  }
  return step.id;
}

function next(job: Job): void {
  job.index += 1;
  job.count = 0;
  job.time = 0;
  job.to = null;
  job.mode = job.index < job.steps.length ? 'walk' : 'done';
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const grow = (b: Box, by: number): Box => ({ x0: b.x0 - by, x1: b.x1 + by, z0: b.z0 - by, z1: b.z1 + by });
const inside = (b: Box, p: Spot) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1;

/** The nearest place that is on the ground and not inside anything. */
function free(job: Job, p: Spot): Spot {
  const out = { x: clamp(p.x, job.bounds.x0, job.bounds.x1), z: clamp(p.z, job.bounds.z0, job.bounds.z1) };
  for (const block of job.blocks) {
    const b = grow(block, BODY);
    if (!inside(b, out)) continue;
    const ways = [[b.x0, out.z], [b.x1, out.z], [out.x, b.z0], [out.x, b.z1]] as const;
    const open = ways.filter(([x, z]) => x >= job.bounds.x0 && x <= job.bounds.x1 && z >= job.bounds.z0 && z <= job.bounds.z1);
    const [x, z] = open.reduce((a, c) => (Math.hypot(c[0] - out.x, c[1] - out.z) < Math.hypot(a[0] - out.x, a[1] - out.z) ? c : a), open[0] ?? ways[3]);
    out.x = x;
    out.z = z;
  }
  return out;
}

/** True if a straight walk goes through a box. */
function crosses(b: Box, from: Spot, to: Spot): boolean {
  let [t0, t1] = [0, 1];
  for (const [p, d, low, high] of [[from.x, to.x - from.x, b.x0, b.x1], [from.z, to.z - from.z, b.z0, b.z1]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p <= low || p >= high) return false;
      continue;
    }
    const [a, c] = [(low - p) / d, (high - p) / d];
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  return t1 - t0 > 1e-6;
}

/** The first point on the shortest way round whatever stands between. */
function heading(job: Job, to: Spot): Spot {
  const from = { x: job.x, z: job.z };
  const boxes = job.blocks.map((b) => grow(b, BODY - 0.01));
  const clear = (a: Spot, b: Spot) => !boxes.some((box) => crosses(box, a, b));
  if (clear(from, to)) return to;
  const corners = job.blocks.map((b) => grow(b, BODY + 0.05)).flatMap((b) => [{ x: b.x0, z: b.z0 }, { x: b.x0, z: b.z1 }, { x: b.x1, z: b.z0 }, { x: b.x1, z: b.z1 }])
    .filter((c) => c.x >= job.bounds.x0 && c.x <= job.bounds.x1 && c.z >= job.bounds.z0 && c.z <= job.bounds.z1 && !boxes.some((b) => inside(b, c)));
  const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
  // Shortest path over the corners, worked back from the goal.
  const cost = corners.map((c) => (clear(c, to) ? far(c, to) : Infinity));
  for (let round = 0; round < corners.length; round++) {
    corners.forEach((a, i) => corners.forEach((b, j) => {
      const through = cost[j]! + far(a, b);
      if (through < cost[i]! - 1e-6 && clear(a, b)) cost[i] = through;
    }));
  }
  let best = to;
  let least = Infinity;
  corners.forEach((c, i) => {
    const total = far(from, c) + cost[i]!;
    if (far(from, c) > 0.02 && total < least && clear(from, c)) [best, least] = [c, total];
  });
  return best;
}

function walk(job: Job, dt: number, push: Spot | null): void {
  if (push && (push.x || push.z)) {
    const size = Math.hypot(push.x, push.z);
    job.to = null;
    job.face = Math.atan2(push.x, push.z);
    Object.assign(job, free(job, { x: job.x + (push.x / size) * SPEED * dt, z: job.z + (push.z / size) * SPEED * dt }), { moving: true });
    return;
  }
  if (!job.to) return;
  const goal = free(job, job.to);
  const via = heading(job, goal);
  const [dx, dz] = [via.x - job.x, via.z - job.z];
  const left = Math.hypot(dx, dz);
  if (left < 0.06 && via === goal) {
    job.to = null;
    return;
  }
  const move = Math.min(left, SPEED * dt);
  job.moving = true;
  job.face = Math.atan2(dx, dz);
  Object.assign(job, free(job, { x: job.x + (dx / (left || 1)) * move, z: job.z + (dz / (left || 1)) * move }));
}
