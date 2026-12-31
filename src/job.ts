/** The rules of a stop: where the crew member can walk, and what to do in which order. No drawing, so it can be tested alone. */
import type { Line, Word } from './phrases.ts';
import type { StopKind } from './skins.ts';

export type Spot = { x: number; z: number };
type Box = { x0: number; x1: number; z0: number; z1: number };
export type StepId =
  | 'open'
  | 'hose'
  | 'spray'
  | 'tool'
  | 'door'
  | 'help'
  | 'seat'
  | 'aid'
  | 'tank'
  | 'bucket'
  | 'save'
  | 'off'
  | 'ramp'
  | 'bags'
  | 'load'
  | 'on'
  | 'close';
export type Step = {
  id: StepId;
  word: Word;
  at: Spot;
  /** What somebody in the scene says when the step begins, and once its work is done. */
  line: Line;
  after?: Line;
  /** Seconds that the work takes, and how often it is done. */
  secs: number;
  times?: number;
  /** Seconds to watch what happens next. */
  watch?: number;
  /** In the bucket, where there is nowhere to walk. */
  aboard?: boolean;
};
export type Fire = { x: number; y: number; life: number };
export type Job = {
  spread?: boolean;
  missedSpray?: number;
  risk?: Fire;
  kind: StopKind;
  hard: boolean;
  steps: Step[];
  thanks: Line;
  index: number;
  bounds: Box;
  blocks: Box[];
  x: number;
  z: number;
  face: number;
  moving: boolean;
  to: Spot | null;
  mode: 'walk' | 'act' | 'spray' | 'watch' | 'done';
  /** Seconds spent in this mode, and how often the work of this step is done. */
  time: number;
  count: number;
  fires: Fire[];
  aim: { x: number; y: number } | null;
  /** The balcony where somebody is stuck. */
  balcony: { x: number; y: number } | null;
};

const SPEED = 3.4;
/** Close enough to a marker to start work. */
export const NEAR = 1.3;
const BODY = 0.4;
const HOSE_REACH = 1.5;
/** Seconds of water that one flame needs. */
const SOAK = 1.1;
/** In hard mode a flame that is not quite out grows back, this much a second. */
const REGROW = 0.14;

const WINDOWS = [
  [3.75, 0],
  [1.25, 1],
  [6.25, 1],
  [3.75, 2],
  [6.25, 0],
  [1.25, 2],
  [8.75, 1],
  [6.25, 2],
  [8.75, 0],
  [-1.25, 0],
  [-1.25, 1],
] as const;
/** The top of the shops, and the height of a floor, as drawn in places.ts. */
const floorAt = (floor: number) => 3.4 + floor * 3.25;

export const howManyFires = (level: number, hard = false) => Math.min(WINDOWS.length, 3 + Math.ceil(level / 2) + (hard ? 2 : 0));
export const howManyPeople = (level: number) => Math.min(6, 2 + Math.ceil(level / 2));

const TRUCK: Box = { x0: -12.2, x1: -4.8, z0: -3.1, z1: -0.9 };
/** In front of the compartment that holds the tools, and behind the truck where people can sit. */
const COMPARTMENT = { x: -8.35, z: 0.1 };
const BACK_STEP = { x: -3.7, z: -1.6 };
/** Where the bucket comes down to the street. */
export const BUCKET = { x: 0.4, z: 0.6 };

const flames = (count: number, floors = 3): Fire[] =>
  WINDOWS.filter(([, floor]) => floor < floors)
    .slice(0, count)
    .map(([x, floor]) => ({ x, y: floorAt(floor) + 0.75, life: 1 }));

const HOSE: Step = { id: 'hose', word: 'Get the hose', line: "Grab the hose! I'll turn on the water.", at: COMPARTMENT, secs: 1.4 };
const SPRAY: Step = { id: 'spray', word: 'Spray the fire', line: 'Water is on! Spray the fire!', at: { x: 2.6, z: -1.6 }, secs: 0 };
const CARE: Step[] = [
  { id: 'seat', word: 'Sit here', line: "Bring them to the truck. I'll get the first aid bag.", at: BACK_STEP, secs: 1 },
  { id: 'aid', word: 'First aid', line: 'Nice and gentle. Put on a bandage.', at: BACK_STEP, secs: 1.3, times: 2 },
];
const openTruck = (line: Line): Step => ({ id: 'open', word: 'Open the truck', line, at: COMPARTMENT, secs: 1.3 });

export function newJob(kind: StopKind, level: number, last: boolean, hard = false): Job {
  const base: Omit<Job, 'steps' | 'thanks' | 'x' | 'z' | 'bounds' | 'blocks'> = {
    kind,
    hard,
    index: 0,
    face: 0,
    moving: false,
    to: null,
    mode: 'walk',
    time: 0,
    count: 0,
    fires: [],
    aim: null,
    balcony: null,
  };
  const street = { ...base, x: -5.2, z: 2, blocks: [TRUCK] };
  if (kind === 'fire') {
    const fires = flames(howManyFires(level, hard));
    if (level === 8) fires[0]!.y = 1.02;
    if (level === 10) fires[0]!.y = 12.85;
    return {
      risk: hard && level >= 6 ? { x: -3.75, y: floorAt(1), life: 0.78 } : undefined,
      ...street,
      bounds: { x0: -11, x1: 10, z0: -6.6, z1: 4.5 },
      thanks: 'Great work, partner! The fire is out.',
      steps: [openTruck('Come on, partner! Open the truck.'), HOSE, SPRAY],
      fires,
    };
  }
  if (kind === 'rescue') {
    const floor = level >= 6 || hard ? 2 : 1;
    // The fire is in the windows below and beside the balcony, never in the one that somebody stands at.
    const fires = flames(20)
      .filter((f) => f.x > 0)
      .slice(0, 2 + Math.ceil(level / 3) + (hard ? 2 : 0));
    return {
      ...street,
      bounds: { x0: -11, x1: 10, z0: -6.6, z1: 4.5 },
      thanks: 'Thank you! You saved me!',
      fires,
      balcony: { x: -1.25, y: floorAt(floor) + 0.3 },
      steps: [
        openTruck('Someone is stuck up there! First, we put out the fire. Open the truck.'),
        HOSE,
        SPRAY,
        {
          id: 'tank',
          word: 'Get the air tank',
          line: "The fire is out, but it's still smoky up there. Put on your air tank.",
          at: COMPARTMENT,
          secs: 1.5,
        },
        {
          id: 'bucket',
          word: 'Get in the bucket',
          line: "Get in the bucket. I'll work the ladder!",
          after: 'Going up! Hold on tight.',
          at: { x: BUCKET.x, z: BUCKET.z + 1.1 },
          secs: 0.8,
          watch: 6.5,
        },
        {
          id: 'save',
          word: 'Help them out',
          line: "Help! I'm stuck up here!",
          after: 'Coming down, nice and slow.',
          at: BUCKET,
          secs: 1.6,
          watch: 7,
          aboard: true,
        },
        ...CARE,
      ],
    };
  }
  if (kind === 'crash') {
    return {
      ...street,
      bounds: { x0: -11, x1: 9, z0: -6, z1: 4.5 },
      thanks: 'Thank you for saving me!',
      blocks: [TRUCK, { x0: 0.95, x1: 5.65, z0: -3.6, z1: -1.65 }, { x0: -1.9, x1: 0.95, z0: -5.4, z1: -2.2 }],
      steps: [
        openTruck('Somebody needs our help. Open the truck.'),
        { id: 'tool', word: 'Get the tool', line: "Get the big cutters. I'll put out the cones.", at: COMPARTMENT, secs: 1.4 },
        {
          id: 'door',
          word: 'Open the door',
          line: 'The door is stuck. Cut it open!',
          at: { x: 2.9, z: -0.75 },
          secs: 1.6,
          times: hard ? 3 : 2,
        },
        { id: 'help', word: 'Help them out', line: "Help! I can't get out!", at: { x: 2.9, z: -0.75 }, secs: 1.4 },
        ...CARE,
      ],
    };
  }
  const people = howManyPeople(level);
  const ramp = { x: -5, z: 3.9 };
  const steps: Step[] = [
    {
      id: 'off',
      word: 'Open the door',
      line: 'Everyone wants to get off. Open the door!',
      at: { x: -5.9, z: 4.6 },
      secs: 1.2,
      watch: 5 + people,
    },
    { id: 'ramp', word: 'Start the ramp', line: 'Now the bags. Start the ramp!', at: ramp, secs: 1, watch: 3.2 },
    {
      id: 'bags',
      word: 'Get the bags',
      line: 'Here they come! Put them on the cart.',
      at: ramp,
      secs: 1.1,
      times: 3,
      watch: last ? 0.8 : 5,
    },
  ];
  // After the last stop nobody gets on.
  if (!last)
    steps.push(
      {
        id: 'load',
        word: 'Load the bags',
        line: 'More bags are here! Put them on the ramp.',
        at: ramp,
        secs: 1.1,
        times: 3,
        watch: 2.5,
      },
      {
        id: 'on',
        word: 'Let the people on',
        line: 'Time to get on. Let them up the stairs!',
        at: { x: -10.2, z: 4.6 },
        secs: 1,
        watch: 9 + people,
      },
    );
  steps.push({ id: 'close', word: 'Close the door', line: 'All done! Close the door.', at: { x: -5.9, z: 4.6 }, secs: 1.2 });
  return {
    ...base,
    steps,
    thanks: 'Thank you, crew! Ready to fly.',
    x: -4.2,
    z: 5.8,
    bounds: { x0: -15, x1: 1, z0: 0.6, z1: 7.5 },
    blocks: [
      { x0: -8.9, x1: -6.7, z0: -2, z1: 3.6 },
      { x0: -5.6, x1: -4.4, z0: -2, z1: 3.1 },
      { x0: -3.6, x1: -1.4, z0: 3.6, z1: 5 },
    ],
  };
}

export const current = (job: Job): Step | undefined => job.steps[job.index];
export const isNear = (job: Job): boolean => {
  const step = current(job);
  return job.mode === 'walk' && !!step && (!!step.aboard || Math.hypot(step.at.x - job.x, step.at.z - job.z) < NEAR);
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
    if (!step.aboard) walk(job, dt, push);
    return null;
  }
  if (job.mode === 'watch') {
    if (job.time >= (step.watch ?? 0)) next(job);
    return null;
  }
  if (job.mode === 'spray') {
    if (job.risk && !job.spread && job.time > 8 && job.fires.some((f) => f.life > 0.7)) {
      job.spread = true;
      job.fires.push(job.risk);
    }
    const { aim } = job;
    let onTarget = false;
    for (const fire of job.fires) {
      const wet = aim && Math.hypot(fire.x - aim.x, fire.y + 0.8 - aim.y) < HOSE_REACH + (job.hard ? 0 : 0.18);
      if (wet && fire.life > 0) onTarget = true;
      if (wet) fire.life = Math.max(0, fire.life - dt / SOAK);
      else if (job.hard && fire.life > 0) fire.life = Math.min(1, fire.life + REGROW * dt);
    }
    if (onTarget) job.missedSpray = 0;
    else if (aim) job.missedSpray = (job.missedSpray ?? 0) + dt;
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
  // The bucket sets the crew member down where it stands.
  if (current(job)?.aboard) Object.assign(job, { x: BUCKET.x, z: BUCKET.z + 1.1 });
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
    const ways = [
      [b.x0, out.z],
      [b.x1, out.z],
      [out.x, b.z0],
      [out.x, b.z1],
    ] as const;
    const open = ways.filter(([x, z]) => x >= job.bounds.x0 && x <= job.bounds.x1 && z >= job.bounds.z0 && z <= job.bounds.z1);
    const [x, z] = open.reduce(
      (a, c) => (Math.hypot(c[0] - out.x, c[1] - out.z) < Math.hypot(a[0] - out.x, a[1] - out.z) ? c : a),
      open[0] ?? ways[3],
    );
    out.x = x;
    out.z = z;
  }
  return out;
}

/** True if a straight walk goes through a box. */
function crosses(b: Box, from: Spot, to: Spot): boolean {
  let [t0, t1] = [0, 1];
  for (const [p, d, low, high] of [
    [from.x, to.x - from.x, b.x0, b.x1],
    [from.z, to.z - from.z, b.z0, b.z1],
  ] as const) {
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
export function heading(job: Job, to: Spot, route?: Spot[]): Spot {
  const from = { x: job.x, z: job.z };
  const boxes = job.blocks.map((b) => grow(b, BODY - 0.01));
  const clear = (a: Spot, b: Spot) => !boxes.some((box) => crosses(box, a, b));
  if (clear(from, to)) {
    route?.push(to);
    return to;
  }
  const corners = job.blocks
    .map((b) => grow(b, BODY + 0.05))
    .flatMap((b) => [
      { x: b.x0, z: b.z0 },
      { x: b.x0, z: b.z1 },
      { x: b.x1, z: b.z0 },
      { x: b.x1, z: b.z1 },
    ])
    .filter(
      (c) =>
        c.x >= job.bounds.x0 &&
        c.x <= job.bounds.x1 &&
        c.z >= job.bounds.z0 &&
        c.z <= job.bounds.z1 &&
        !boxes.some((b) => inside(b, c)),
    );
  const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
  // Shortest path over the corners, worked back from the goal.
  const cost = corners.map((c) => (clear(c, to) ? far(c, to) : Infinity));
  const next = route ? corners.map(() => to) : null;
  for (let round = 0; round < corners.length; round++) {
    corners.forEach((a, i) =>
      corners.forEach((b, j) => {
        const through = cost[j]! + far(a, b);
        if (through < cost[i]! - 1e-6 && clear(a, b)) {
          cost[i] = through;
          if (next) next[i] = b;
        }
      }),
    );
  }
  let best = to;
  let least = Infinity;
  corners.forEach((c, i) => {
    const total = far(from, c) + cost[i]!;
    if (far(from, c) > 0.02 && total < least && clear(from, c)) [best, least] = [c, total];
  });
  if (route && next) {
    for (let p = best; p !== to; p = next[corners.indexOf(p)]!) route.push(p);
    route.push(to);
  }
  return best;
}

function walk(job: Job, dt: number, push: Spot | null): void {
  if (push && (push.x || push.z)) {
    const size = Math.hypot(push.x, push.z);
    job.to = null;
    job.face = Math.atan2(push.x, push.z);
    Object.assign(job, free(job, { x: job.x + (push.x / size) * SPEED * dt, z: job.z + (push.z / size) * SPEED * dt }), {
      moving: true,
    });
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
