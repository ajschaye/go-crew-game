import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PointLight, Scene, Vector3, type Object3D } from 'three';
import { type PersonName, vehicle } from './assets.ts';
import { Person } from './person.ts';
import { dampWindow, dent, helperLine, legs, stormDamage } from './incident.ts';
import { cat } from './depot.ts';
import { prefs, type Trip } from './crew.ts';
import { bake } from './bake.ts';
import { sounds } from './audio.ts';
import { Flame, Smoke } from './effects.ts';
import { airTank, cutters, hoseRoll } from './gear.ts';
import { current, type Job } from './job.ts';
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
    if (kind === 'crash') return crash();
    updates.push(helperLine(scene, partner, job));
    fire();
    if (kind === 'rescue') stuck();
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

  function fire(): void {
    state.flames = job.fires.map((fire, n) => {
      const flame = new Flame(2, n + 1, 4);
      flame.position.set(fire.x, fire.y - 0.15, WALL_Z + 0.3);
      scene.add(flame);
      updates.push(dampWindow(scene, fire, WALL_Z));
      return flame;
    });
    const glowing = new PointLight('#ff7a24', 60, 18, 1.5);
    glowing.position.set(3.4, 6.4, WALL_Z + 2.2);
    scene.add(glowing);
    updates.push((seconds) => {
      const left = job.fires.reduce((sum, f) => sum + f.life, 0) / job.fires.length;
      glowing.intensity = left * (55 + Math.sin(seconds * 13) * 9 + Math.sin(seconds * 31) * 6);
    });
  }

  /** Somebody on a balcony, away from the flames but with no way down. */
  function stuck(): void {
    const { x, y } = job.balcony!;
    state.balcony = new Vector3(x, y, WALL_Z + 0.65);
    const parts = new Group();
    const [slab, iron] = [paint('#aaa499', 0.9), paint('#1f2226', 0.55, 0.4)];
    parts.add(
      box(2.3, 0.16, 1.3, slab, x, y - 0.08, WALL_Z + 0.65),
      box(1.1, 2.1, 0.08, paint('#120f0d', 1), x, y + 1.05, WALL_Z + 0.03),
    );
    for (const end of [-1.1, 1.1])
      for (const high of [0.45, 0.9]) parts.add(box(0.04, 0.04, 1.25, iron, x + end, y + high, WALL_Z + 0.65));
    // The front rail has a gap to step through.
    for (const side of [-0.85, 0.85])
      for (const high of [0.45, 0.9]) parts.add(box(0.5, 0.04, 0.04, iron, x + side, y + high, WALL_Z + 1.27));
    for (const post of [-1.1, -0.6, 0.6, 1.1]) parts.add(box(0.05, 0.9, 0.05, iron, x + post, y + 0.45, WALL_Z + 1.27));
    const smoke = new Smoke(6, 0.6, '#5b5653', 3);
    smoke.position.set(x + 0.1, y + 1.5, WALL_Z + 0.2);
    scene.add(bake(parts), smoke);
    updates.push((seconds) => smoke.update(seconds, 0.4));
    state.friend = new Person('woman', x, WALL_Z + 0.75, 0.2);
    state.friend.position.y = y;
    state.friend.talking = 4;
    scene.add(state.friend);
    updates.push(legs(scene, job));
    if (activity === 'pet') {
      const pet = cat();
      pet.position.set(0.48, 0, 0.33);
      state.friend.add(pet);
      updates.push((t, dt) => {
        if (!extra.petSafe) {
          pet.rotation.y = Math.sin(t * 1.4) * 0.42;
          return;
        }
        pet.position.y = Math.min(0.88, pet.position.y + dt);
        pet.position.x = Math.max(0.19, pet.position.x - dt * 0.39);
      });
    }
    state.ladder = new Ladder(truck!);
    let next = 0;
    updates.push((seconds) => {
      if (!state.ladder!.moving || seconds < next) return;
      next = seconds + 0.26;
      sounds.motor();
    });
  }

  function crash(): void {
    const one = vehicle('sedan', ['paint'], '#27507f');
    one.position.set(3.3, 0, -2.62);
    one.rotation.y = Math.PI / 2;
    const two = vehicle('suv', ['paint'], '#c9ccce');
    two.position.set(-0.55, 0, -3.8);
    two.rotation.y = -0.62;
    const smoke = new Smoke(8, 0.55, '#c3c8cc');
    smoke.position.set(1.1, 0.95, -2.7);
    dent(one);
    dent(two);
    if (activity === 'storm') {
      const log = stormDamage(scene);
      updates.push((_, dt) => {
        if (extra.cleared) log.position.x = Math.min(16, log.position.x + dt * 4);
      });
    }
    scene.add(one, two, smoke);
    updates.push((seconds) => smoke.update(seconds, 0.55));
    // Bits of lamp and bumper on the road. None are red, which could look like blood.
    const bits = new Group();
    const rand = random(8);
    for (let n = 0; n < 26; n++) {
      const bit = box(
        0.05 + rand() * 0.1,
        0.02,
        0.04 + rand() * 0.08,
        paint(['#1b1c1e', '#e08a1e', '#d7dbde'][n % 3]!, 0.4),
        0.7 + (rand() - 0.5) * 2.6,
        0.02,
        -2 + (rand() - 0.5) * 2.6,
      );
      bit.rotation.y = rand() * 3;
      bits.add(bit);
    }
    scene.add(bake(bits));

    // The door: a panel on a hinge, with the dark inside of the car behind it.
    const skin = vehicle('sedan', ['paint'], '#27507f').children.find((o) => o.userData.own === 'paint') as Mesh;
    const side = -1.655;
    const hole = new Mesh(new BoxGeometry(0.94, 0.62, 0.02), new MeshStandardMaterial({ color: '#08090a', roughness: 1 }));
    hole.position.set(3, 0.62, side - 0.035);
    const door = new Group();
    const panel = new Mesh(new BoxGeometry(0.98, 0.6, 0.05), skin.material);
    panel.position.set(0.49, 0.62, 0);
    const handle = box(0.17, 0.03, 0.03, paint('#d5d8db', 0.2, 1), 0.82, 0.78, 0.035);
    door.add(panel, handle);
    door.traverse((o) => (o.castShadow = true));
    door.position.set(2.5, 0, side);
    scene.add(hole, door);
    const sparks = new Smoke(6, 0.09, '#ffd27a');
    sparks.position.set(3.45, 0.7, side + 0.1);
    scene.add(sparks);
    let open = 0;
    updates.push((seconds, dt) => {
      const cutting = job.mode === 'act' && current(job)?.id === 'door';
      sparks.update(seconds * 9, cutting ? 1 : 0);
      if (job.index > job.steps.findIndex((s) => s.id === 'door')) open = Math.min(1, open + dt * 1.6);
      door.rotation.y = -1.25 * open * (2 - open) + (cutting ? Math.sin(seconds * 40) * 0.012 : 0);
    });
  }
}
