/** Lays out the traffic and tanks, row by row, so that there is always one lane open. */
import type { Kind, Level } from './levels.ts';

export const LANES = [-4.5, -1.5, 1.5, 4.5] as const;
/** Where a vehicle that pulled over ends up, clear of anything the player can reach. */
export const KERB = 7.3;
/** How far ahead things can be seen. */
export const SIGHT = 120;
export const CAR_HALF_LENGTH = 2.3;

/** How fast each kind moves, as a share of the player's cruising speed. */
const PACE: Record<Kind, number> = { pull: 0.3, slow: 0.35, stuck: 0, change: 0.35 };
/** The gap to the player when a vehicle starts to move across, and when it has finished. */
const TURNS: Partial<Record<Kind, [number, number]>> = { pull: [70, 32], change: [85, 45] };
/** Slow vehicles can be seen from further back than still ones, so rows are laid out this far ahead. */
export const LAY_AHEAD = SIGHT / (1 - PACE.slow);

/** Everything about a vehicle follows from the player's distance, so there is no other state to keep. */
export type Car = {
  id: number;
  kind: Kind;
  look: number;
  /** The distance at which the player draws level with it. */
  meet: number;
  pace: number;
  from: number;
  to: number;
  turnStart: number;
  turnEnd: number;
  hit: boolean;
  airborne?: boolean;
};
export type Tank = { id: number; x: number; at: number; got: boolean };
/** `lane` is the one kept open. */
export type Row = { meet: number; lane: number };

/** A red signal can hold a through car until the emergency priority phase.
 * By the last 27 m the original meeting distance and guaranteed gap are restored. */
export function signalDelay(c: Car, distance: number) {
  if (c.airborne || c.kind !== 'slow' || !c.pace) return 0;
  const stopLine = Math.round((c.meet + BEHIND) / 66) * 66 - BEHIND;
  const release = stopLine - 52;
  const atGreen = c.meet - (c.meet - release) * c.pace;
  const wait = atGreen - stopLine + 2.8;
  if (wait <= 0 || wait > 11 || distance > release + 25) return 0;
  const ahead = distance - release;
  if (ahead < 0) return Math.max(0, wait + ahead * c.pace);
  const t = ahead / 25;
  return wait * (1 - t * t * (3 - 2 * t));
}
export function carAt(c: Car, distance: number): number {
  const at = c.meet - (c.meet - distance) * c.pace;
  if (c.kind !== 'pull' || c.airborne) return at - signalDelay(c, distance);
  // Work backwards from the planned meeting point. Brake along the curb
  // after changing lanes. Reach zero speed without reversing or overshooting.
  const span = Math.min(18, c.meet - c.turnEnd);
  if (span <= 0) return at;
  const left = Math.max(0, c.meet - distance);
  return c.meet - c.pace * (left > span ? left - span * 0.5 : (left * left) / (2 * span));
}

export function carX(c: Car, distance: number): number {
  const t = Math.min(1, Math.max(0, (distance - c.turnStart) / (c.turnEnd - c.turnStart)));
  return c.from + (c.to - c.from) * t * t * (3 - 2 * t);
}

/** The camera is this far behind the vehicle, with some to spare. */
export const BEHIND = 18;
/**
 * Where the near end of a piece of street is drawn. Pieces lie end to end and run towards -z. One moves to the front of the
 * line only when all of it is behind the camera.
 */
export function pieceAt(n: number, count: number, gap: number, distance: number): number {
  const loop = count * gap;
  return BEHIND + gap - ((((n * gap - distance) % loop) + loop) % loop);
}

/** A small repeatable random source (mulberry32), so a level is the same on every try. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCar(id: number, kind: Kind, lane: number, to: number, meet: number, look: number): Car {
  const pace = PACE[kind];
  const [start, end] = TURNS[kind] ?? [1, 0];
  return {
    id,
    kind,
    look,
    meet,
    pace,
    from: LANES[lane]!,
    to,
    turnStart: meet - start / (1 - pace),
    turnEnd: meet - end / (1 - pace),
    hit: false,
  };
}

const LOOK_STEP = 3;
/** True if two vehicles would be seen driving through each other. */
export function clash(a: Car, b: Car): boolean {
  const seen = (c: Car) => c.meet - SIGHT / (1 - c.pace);
  const last = Math.min(a.meet, b.meet) + 12;
  for (let d = Math.max(seen(a), seen(b)); d <= last; d += LOOK_STEP) {
    if (Math.abs(carX(a, d) - carX(b, d)) < 2.2 && Math.abs(carAt(a, d) - carAt(b, d)) < 5.4) return true;
  }
  return false;
}

/** True if a vehicle would be seen driving through a tank. */
export function covers(c: Car, t: Tank): boolean {
  for (let d = t.at - SIGHT; d <= t.at; d += LOOK_STEP) {
    if (Math.abs(carX(c, d) - t.x) < 1.9 && Math.abs(carAt(c, d) - t.at) < 3.6) return true;
  }
  return false;
}

export class Traffic {
  cars: Car[] = [];
  tanks: Tank[] = [];
  rows: Row[] = [];
  private level: Level;
  private rand: () => number;
  private next: number;
  private lane = 1;
  private count = 0;

  constructor(level: Level, seed: number, start: number) {
    this.level = level;
    this.rand = random(seed);
    this.next = start + 55;
  }

  /** Lays out rows until there are enough ahead of `distance`, and forgets what is far behind. */
  extend(distance: number): void {
    while (this.next < distance + LAY_AHEAD) this.addRow();
    this.cars = this.cars.filter((c) => carAt(c, distance) > distance - 25);
    this.tanks = this.tanks.filter((t) => !t.got && t.at > distance - 15);
  }

  private addRow(): void {
    const { rest, speed, crowd } = this.level;
    const meet = this.next;
    const gap = rest * speed;
    this.next += gap;
    const before = this.lane;
    this.lane = this.neighbour(before);
    if (this.rows.length > 32) this.rows.shift();
    this.rows.push({ meet, lane: this.lane });

    // The tank is in the open lane, halfway from the last row, so following the tanks is always a safe way through.
    if (this.rows.length > 1) {
      const tank: Tank = { id: this.count++, x: LANES[this.lane]!, at: meet - gap * 0.36, got: false };
      if (!this.cars.some((c) => covers(c, tank))) this.tanks.push(tank);
    }
    LANES.forEach((_, lane) => {
      // The lane the player was just in is blocked more often, so there is a reason to move.
      const chance = lane === before ? Math.min(0.95, crowd + 0.3) : crowd;
      if (this.rand() < chance) this.addCar(lane, meet, lane === this.lane);
    });
  }

  private neighbour(lane: number): number {
    const move = this.rand() < 0.75 ? (this.rand() < 0.5 ? -1 : 1) : 0;
    const to = lane + move;
    return to < 0 || to >= LANES.length ? lane - move : to;
  }

  private addCar(lane: number, meet: number, open: boolean): void {
    // Only a vehicle that moves aside may start in the open lane.
    const outer = lane === 0 || lane === LANES.length - 1;
    const kind = open ? 'pull' : this.pickKind(outer);
    if (open && !this.level.mix.pull) return;
    const look = Math.floor(this.rand() * 1000);
    const side = lane < LANES.length / 2 ? -1 : 1;
    // The two middle lanes swap places.
    const tries = [
      kind === 'change'
        ? makeCar(this.count++, kind, LANES.length - 1 - lane, LANES[lane]!, meet, look)
        : makeCar(this.count++, kind, lane, kind === 'pull' ? side * KERB : LANES[lane]!, meet, look),
    ];
    if (!open) tries.push(makeCar(this.count++, outer && this.level.mix.stuck ? 'stuck' : 'slow', lane, LANES[lane]!, meet, look));
    for (const car of tries) {
      if (this.level.airborne) car.airborne = true;
      if (car.kind === 'pull') car.turnStart += (look % 7) + (this.level.hard ? 6 : 0);
    }
    const fits = tries.find((c) => !this.cars.some((o) => clash(c, o)) && !this.tanks.some((t) => covers(c, t)));
    if (fits) this.cars.push(fits);
  }

  /**
   * Vehicles that do not move stand in the outer lanes, and moving ones keep to the middle lanes. Sharing a lane would
   * have them drive through each other.
   */
  private pickKind(outer: boolean): Kind {
    const { stuck } = this.level.mix;
    const kinds = (Object.entries(this.level.mix) as [Kind, number][]).filter(([kind]) =>
      outer ? kind !== 'change' && !(stuck && kind === 'slow') : kind !== 'stuck',
    );
    let left = this.rand() * kinds.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [kind, weight] of kinds) if ((left -= weight) < 0) return kind;
    return kinds[0]![0];
  }
}
