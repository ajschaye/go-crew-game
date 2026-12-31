/** The rules of a level. No drawing and no page, so they can be tested alone. */
import { LEVEL_LIST, type Level } from './levels.ts';
import { CAR_HALF_LENGTH, carAt, carX, Traffic } from './traffic.ts';

export const ROAD_HALF = 6;
const HALF_WIDTH = 1;
const HALF_LENGTH = 2.6;
const EDGE = ROAD_HALF - HALF_WIDTH;
const SIDE_SPEED = 11;
/** Tilt can call for a longer move at once than a push does, so it may go faster. */
const PLACE_SPEED = 17;
/** How hard the vehicle heads for the place that tilt asks for. */
const PLACE_PULL = 7;
/** How fast the sideways speed catches up with the steering. Higher is snappier. */
const RESPONSE = 16;
const SPEED_UP = 8.5;
/** A plane rolls out behind its tug first, so that the pushback can be seen. */
const TAXI_SPEED_UP = 3.6;
const TAXI_LENGTH = 14;
const BRAKE = 8;
/** Closer than this across the road is a hit. It is a little less than the drawn width, to be kind. */
const HIT_WIDTH = 1.75;
const PICK_WIDTH = 1.7;
/** Seconds after a hit when nothing else can hit. */
const SAFE_TIME = 1.3;
/** Clear road between the last row of traffic and the stop. */
const RUN_IN = 45;

export type Drive = {
  level: Level;
  seed: number;
  traffic: Traffic;
  x: number;
  sideSpeed: number;
  distance: number;
  speed: number;
  time: number;
  hits: number;
  safeUntil: number;
  /** Counts from 1. */
  leg: number;
  legStart: number;
  tanks: number;
  /** Where the next stop is, once there are enough tanks. */
  stopAt: number | null;
  phase: 'moving' | 'stopped' | 'finished';
};
/** What happened during one step, for the sounds. */
export type Happened = { hit: boolean; tank: boolean; full: boolean; stopped: boolean };

export function newDrive(levelNumber: number, seed = 1, level: Level = LEVEL_LIST[levelNumber - 1]!): Drive {
  const own = levelNumber * 1000 + seed + (level.routeOffset ?? 0);
  return {
    level,
    seed: own,
    traffic: new Traffic(level, own, 0),
    x: 0,
    sideSpeed: 0,
    distance: 0,
    speed: 0,
    time: 0,
    hits: 0,
    safeUntil: 0,
    leg: 1,
    legStart: 0,
    tanks: 0,
    stopAt: null,
    phase: 'moving',
  };
}

/** Leaves a stop once the job there is done. After the last one, the level is finished. */
export function leaveStop(d: Drive): void {
  if (d.phase !== 'stopped') return;
  if (d.leg >= d.level.stops) {
    d.phase = 'finished';
    return;
  }
  d.leg += 1;
  d.legStart = d.distance;
  d.tanks = 0;
  d.stopAt = null;
  d.traffic = new Traffic(d.level, d.seed + d.leg * 100_000, d.distance);
  d.phase = 'moving';
}

/**
 * Steering from -1 (left) to 1 (right). Tilt sets a `place` across the road, so a level device always brings the vehicle
 * back to the middle. Touch and keys `push` it sideways for as long as they are held.
 */
export type Steer = { by: 'place' | 'push'; amount: number };

/** Moves the drive on by `dt` seconds. */
export function step(d: Drive, steer: Steer, dt: number): Happened {
  const happened: Happened = { hit: false, tank: false, full: false, stopped: false };
  if (d.phase !== 'moving') return happened;

  // Only settle an intentional tilt near a target. Never pull a centred or opposing grip.
  if (!d.level.hard && steer.by === 'place' && Math.abs(steer.amount) > 0.27 && Number.isFinite(d.level.tanks)) {
    const target = d.traffic.tanks.find((t) => !t.got && t.at > d.distance && t.at < d.distance + 10);
    if (target && Math.abs(steer.amount * EDGE - target.x) < 1.8)
      steer = { by: 'place', amount: 0.85 * steer.amount + (0.15 * target.x) / EDGE };
  }
  const wanted =
    steer.by === 'push'
      ? steer.amount * SIDE_SPEED
      : Math.max(-PLACE_SPEED, Math.min(PLACE_SPEED, (steer.amount * EDGE - d.x) * PLACE_PULL));
  d.sideSpeed += (wanted - d.sideSpeed) * (1 - Math.exp(-RESPONSE * dt));
  d.x += d.sideSpeed * dt;
  if (Math.abs(d.x) > EDGE) {
    d.x = Math.sign(d.x) * EDGE;
    d.sideSpeed = 0;
  }

  d.time += dt;
  d.speed = Math.min(d.level.speed, d.speed + (d.level.airborne && d.distance - d.legStart < TAXI_LENGTH ? TAXI_SPEED_UP : SPEED_UP) * dt);
  if (d.stopAt !== null) d.speed = Math.min(d.speed, Math.max(0.8, Math.sqrt(2 * BRAKE * Math.max(0, d.stopAt - d.distance))));
  d.distance += d.speed * dt;

  if (d.stopAt === null) d.traffic.extend(d.distance);
  for (const car of d.traffic.cars) {
    if (car.hit || Math.abs(carAt(car, d.distance) - d.distance) > HALF_LENGTH + CAR_HALF_LENGTH) continue;
    if (Math.abs(carX(car, d.distance) - d.x) > HIT_WIDTH) continue;
    car.hit = true;
    if (d.time < d.safeUntil) continue;
    d.hits += 1;
    d.safeUntil = d.time + SAFE_TIME;
    d.speed *= 0.45;
    happened.hit = true;
  }
  if (d.stopAt === null) {
    for (const tank of d.traffic.tanks) {
      if (
        tank.got ||
        Math.abs(tank.at - d.distance) > HALF_LENGTH ||
        Math.abs(tank.x - d.x) > PICK_WIDTH + (d.level.hard ? -0.08 : 0.35)
      )
        continue;
      tank.got = true;
      d.tanks += 1;
      happened.tank = true;
    }
    if (d.tanks >= d.level.tanks) {
      const last = Math.max(d.distance + 20, ...d.traffic.cars.map((c) => c.meet));
      d.stopAt = last + RUN_IN;
      d.traffic.tanks = [];
      happened.full = true;
    }
  } else if (d.distance >= d.stopAt - 0.05) {
    d.speed = 0;
    d.sideSpeed = 0;
    d.phase = 'stopped';
    happened.stopped = true;
  }
  return happened;
}
