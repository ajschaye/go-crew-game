import { finishDeck } from './cab.ts';
import { crashCall } from './crashCall.ts';
import { balconyCall } from './balconyCall.ts';
import { Group, PointLight, Scene, Vector3, type Object3D } from 'three';
import { type PersonName } from './assets.ts';
import { Person } from './person.ts';
import { fireground } from './fireground.ts';
import { helperLine } from './incident.ts';

import { prefs, type Trip } from './crew.ts';
import { bake } from './bake.ts';
import { sounds } from './audio.ts';
import { Flame } from './effects.ts';
import { airTank, cutters, hoseRoll } from './gear.ts';
import { type Job } from './job.ts';
import { Ladder } from './ladder.ts';
import type { Weather } from './levels.ts';
import { box, paint, VEHICLES } from './models.ts';
import { building, ground, hydrant, shopGlass, streetLamp, trees } from './places.ts';
import type { StopKind } from './skins.ts';
import { random } from './traffic.ts';
export const WALL_Z = -8;
export const TRUCK_AT = new Vector3(-8.4, 0, -2);
/** Build the street, the responding truck and the incident. Arrival directs the crew. */
export function streetCall(
  kind: Exclude<StopKind, 'airport'>,
  scene: Scene,
  job: Job,
  partner: Person,
  level: number,
  weather: Weather,
  activity: Trip['activity'] | undefined,
  extra: { petSafe: boolean; cleared: boolean },
  updates: ((seconds: number, dt: number) => void)[],
) {
  const truck = VEHICLES.truck();
  finishDeck(truck);
  const state: {
    ladder: Ladder | null;
    friend: Person | null;
    balcony: Vector3 | null;
    flames: Flame[];
    people: Person[];
    stored: { hose?: Object3D; tool?: Object3D; tank?: Object3D };
  } = { ladder: null, friend: null, balcony: null, flames: [], people: [], stored: {} };
  street(kind);
  return { ...state, truck };
  function compartment(truck: Group): void {
    // In the truck's own measures. The near side is at -x.
    const put = (o: Object3D, x: number, y: number, z: number, turn = 0) => {
      o.position.set(x, y, z);
      o.rotation.y = turn;
      truck.add(o);
      return o;
    };
    const spare = airTank();
    put(spare, -0.72, 1.14, 0.42, Math.PI / 2);
    state.stored = {
      hose: put(hoseRoll(), -0.88, 1.7, -0.18, -Math.PI / 2),
      tool: put(cutters(), -0.88, 0.86, -0.28, -Math.PI / 2),
      tank: put(airTank(), -0.72, 1.14, 0.12, Math.PI / 2),
    };
    const door = truck.children.filter((o) => o.name === 'door1');
    const top = 2.06;
    let open = 0;
    updates.push((_, dt) => {
      const opening = job.index > 0 || job.mode === 'act';
      if (!opening || open >= 1) return;
      if (open === 0) sounds.door();
      open = Math.min(1, open + dt * 0.9);
      // The slats roll up into the top of the frame.
      const left = 1 - open * 0.93;
      for (const part of door) {
        part.scale.y = left;
        part.position.y = top * (1 - left);
      }
    });
  }

  function street(kind: Exclude<StopKind, 'airport'>): void {
    const night = weather === 'night';
    const look = { night, glass: shopGlass(night) };
    const row = new Group();
    const parts = new Group();
    const rand = random(level * 7 + (kind === 'crash' ? 2 : 1));
    // Buildings are made for the right side of a street. Turned round, they stand across the view.
    const front = -WALL_Z;
    building(row, parts, 1, front, 10, 12.5, 4, kind === 'crash' ? 4 : 0, look, rand);
    building(row, parts, 1, front, -2.5, 12.5, 5, 1, look, rand);
    building(row, parts, 1, front, -15, 15, 6, 2, look, rand);
    building(row, parts, 1, front, 22.5, 12.5, 5, 4, look, rand);
    building(row, parts, 1, front, 35, 12.5, 11, 3, look, rand);
    row.add(bake(parts));
    row.rotation.y = Math.PI / 2;
    const wet = weather === 'rain' ? 0.28 : 0.93;
    scene.add(
      row,
      ground('asphalt', 90, 40, 7, 0, 0, 15.4, { normal: true, roughness: wet }),
      ground('paving', 90, 3.6, 5, 0, 0.12, -6.2, { normal: true, roughness: wet + 0.05 > 1 ? 0.9 : wet }),
    );
    const extras = new Group();
    extras.add(box(90, 0.16, 0.3, paint('#b7b1a5', 0.9), 0, 0.06, -4.5));
    const line = paint('#cfd0cc', 0.85);
    for (let x = -40; x < 40; x += 5) extras.add(box(2.4, 0.02, 0.13, line, x, 0.012, 2.4));
    extras.add(hydrant(-1.4, -5.2));
    scene.add(bake(extras), trees([new Vector3(11.5, 0.12, -5.3), new Vector3(-13.5, 0.12, -5.3)], 4));
    const lamps = new Group();
    streetLamp(lamps, 1, -13, night);
    const lamp = bake(lamps);
    lamp.rotation.y = Math.PI / 2;
    lamp.position.set(24, 0, 3.8);
    scene.add(lamp);

    truck.scale.setScalar(0.98);
    truck.position.copy(TRUCK_AT);
    truck.rotation.y = Math.PI / 2;
    scene.add(truck);

    compartment(truck);
    const [red, blue] = [new PointLight('#ff2a1a', 0, 16, 1.6), new PointLight('#2a4bff', 0, 16, 1.6)];
    red.position.set(-10.5, 3.6, -0.6);
    blue.position.set(-5.4, 2.6, -0.6);
    scene.add(red, blue);
    updates.push((seconds) => {
      const on = prefs.steady ? 1 : Math.floor(seconds * 3.2) % 2;
      red.intensity = on ? (night ? 40 : 11) : 0;
      blue.intensity = on ? 0 : night ? 40 : 11;
    });
    if (night) {
      const lampLight = new PointLight('#ffd9a0', 70, 26, 1.5);
      lampLight.position.set(1.5, 7, 3.5);
      scene.add(lampLight);
    }
    watchers(kind);
    if (kind === 'crash') return crashCall(scene, job, level, activity, extra, updates);
    if (level < 4) updates.push(helperLine(scene, partner, job));
    fire();
    if (kind === 'rescue') balconyCall(state, scene, job, truck, activity, extra, updates, WALL_Z);
  }

  /** Neighbours who watch from a safe place. */
  function watchers(kind: Exclude<StopKind, 'airport'>): void {
    const spots: [PersonName, number, number][] =
      kind === 'crash'
        ? [
            ['grandma', 8.6, -5.3],
            ['boy', 9.5, -5.1],
          ]
        : [
            ['grandpa', 9.4, -3.4],
            ['girl', 10.2, -2.9],
          ];
    state.people = spots.map(([name, x, z]) => new Person(name, x, z, kind === 'crash' ? -1.1 : -2.2));
    scene.add(...state.people);
  }

  function fire() {
    state.flames = fireground(scene, job, partner, level, WALL_Z, updates);
  }
}
