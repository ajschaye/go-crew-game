import { bus as busModel } from './district.ts';
import type { Assignment } from './bonus.ts';
import { airports, rampTeam } from './groundOps.ts';
import { CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three';
import type { PersonName } from './assets.ts';
import { sounds } from './audio.ts';
import { bake } from './bake.ts';
import { baggageCar, BeltLoader, suitcase, trolley } from './gear.ts';
import { apron } from './incident.ts';
import { current, howManyPeople, type Job } from './job.ts';
import type { Weather } from './levels.ts';
import { box, paint, lettering, VEHICLES } from './models.ts';
import { Person } from './person.ts';
import { cones, ground, jetBridge, terminal } from './places.ts';
import { tags } from './missions.ts';
const PLANE_SIZE = 2.15;
const PLANE_Z = -3;
export const DOOR = { x: -7.82, y: 3.12, z: -1.35 };
const STAIR_END = 3.3;
const BAGS = [
  ['#8c2f39', '#2c5f7c', '#3c3f45'],
  ['#b0752a', '#3f6b4a', '#5b3f86'],
] as const;
const FOLK: PersonName[] = ['grandma', 'man', 'girl', 'woman', 'grandpa', 'boy'];

export class Airfield {
  private planeDoor = 0;
  private bags: Mesh[] = [];
  /** The middle of the baggage cart. */
  private cart = new Vector3(-2.5, 0.62, 4.3);
  pilot: Person | null = null;
  private belt = new BeltLoader();
  /** How each bag moves now. Null when it lies still. */
  private bagMoves: (((dt: number) => boolean) | null)[] = [];

  private scene: Scene;
  private job: Job;
  private people: Person[];
  private escort?: Person;

  private updates: ((seconds: number, dt: number) => void)[];
  private level: number;
  constructor(
    sceneRoot: Scene,
    job: Job,
    people: Person[],
    updates: ((seconds: number, dt: number) => void)[],
    level: number,
    weather: Weather,
    extra: Assignment,
  ) {
    this.scene = sceneRoot;
    this.job = job;
    this.people = people;
    this.updates = updates;
    this.level = level;
    const { scene } = this;
    this.updates.push(apron(scene, this.level));
    const white = paint('#dcdedd', 0.9);
    const yellow = paint('#d8a51c', 0.9);
    scene.add(
      ground('asphalt', 190, 140, 9, 0, 0, -10, { normal: true, color: '#d9dbdd', roughness: weather === 'rain' ? 0.3 : 0.93 }),
      ground('grass', 300, 90, 12, 0, -0.02, -115, { color: '#a9c27c' }),
      ...(airports[level - 1] === 'regional' ? [] : [terminal(-26, -9, -Math.PI / 2)]),
      ...(airports[level - 1] === 'hub' || airports[level - 1] === 'metro' ? [terminal(20, -62, 0)] : []),
    );
    const lines = new Group();
    lines.add(
      box(60, 0.015, 0.16, yellow, 6, 0.01, PLANE_Z),
      box(0.16, 0.015, 16, white, -14.8, 0.01, 2),
      box(0.16, 0.015, 9, yellow, -11, 0.01, PLANE_Z),
    );
    for (let x = -15; x < 6; x += 1.4) lines.add(box(0.7, 0.015, 0.14, white, x, 0.01, 8));
    scene.add(bake(lines));
    const far = VEHICLES.plane();
    far.position.set(9, 0, -40);
    far.rotation.y = 0;
    far.scale.setScalar(PLANE_SIZE);
    const third = VEHICLES.plane();
    third.position.set(36, 0, -40);
    third.scale.setScalar(PLANE_SIZE);
    const bridges = [9, 36].map((x) => {
      const bridge = jetBridge(5);
      bridge.position.set(x - 5.4, 0, -56);
      return bridge;
    });
    const plane = VEHICLES.plane();
    plane.scale.setScalar(PLANE_SIZE);
    plane.position.set(0, 0, PLANE_Z);
    plane.rotation.y = Math.PI / 2;
    scene.add(plane);
    // An island airport has the sea there instead.
    if (airports[level - 1] !== 'regional' && airports[level - 1] !== 'island') scene.add(far, bridges[0]!);
    if (airports[level - 1] === 'hub') scene.add(third, bridges[1]!);
    const riders = plane.children.filter((o) => o.name === 'riders');
    this.updates.push(() => {
      // The seats are empty until the next passengers are in.
      const now = current(this.job)?.id;
      for (const r of riders)
        r.visible =
          (now === 'off' && this.job.mode !== 'watch') || ((now === 'close' || !now) && this.job.steps.some((s) => s.id === 'on'));
    });

    // The way in: a dark opening, and a door that slides forward along the body.
    const curve = (paintwork: MeshStandardMaterial, lift: number, wide: number) => {
      const shell = new CylinderGeometry(0.8 * PLANE_SIZE + lift, 0.8 * PLANE_SIZE + lift, wide, 24, 1, true, -0.36, 0.98).rotateZ(
        Math.PI / 2,
      );
      return new Mesh(shell, paintwork);
    };
    const middle = 1.75 * PLANE_SIZE;
    const opening = curve(
      new MeshStandardMaterial({ color: '#2b2723', roughness: 1, emissive: '#ffcf8a', emissiveIntensity: 0.12, side: DoubleSide }),
      0.03,
      0.92,
    );
    opening.position.set(DOOR.x, middle, PLANE_Z);
    const door = curve(new MeshStandardMaterial({ color: '#e9ebed', roughness: 0.35, side: DoubleSide }), 0.06, 0.98);
    door.position.copy(opening.position);
    const hold = curve(new MeshStandardMaterial({ color: '#1c1d1f', roughness: 1, side: DoubleSide }), 0.03, 1.5);
    hold.position.set(-5, middle, PLANE_Z);
    hold.rotation.x = 1.02;
    const hatch = curve(new MeshStandardMaterial({ color: '#e1e4e6', roughness: 0.4, side: DoubleSide }), 0.05, 1.56);
    hatch.position.copy(hold.position);
    hatch.rotation.x = 1.02;
    scene.add(opening, door, hold, hatch, this.belt);
    this.updates.push((_, dt) => this.runBelt(dt, hatch, hold.position.x));
    this.updates.push((_, dt) => {
      const want = this.job.index === 0 && this.job.mode !== 'watch' ? 0 : this.job.mode === 'done' ? 0 : 1;
      this.planeDoor += Math.sign(want - this.planeDoor) * Math.min(Math.abs(want - this.planeDoor), dt * 1.4);
      door.position.x = DOOR.x - this.planeDoor * 1.02;
      door.scale.setScalar(1);
    });
    if (level >= 8) {
      const helper = (this.escort = new Person('crew', -10.55, 6.55, 1.45));
      const bus = busModel(false);
      bus.position.set(-17.1, 0, 3.9);
      bus.rotation.y = Math.PI / 2;
      this.people.push(helper);
      scene.add(helper, bus);
      this.updates.push(() => {
        helper.visible = bus.visible = extra.escorted;
      });
    }
    this.updates.push(rampTeam(scene, job, level, extra, plane, stairs()));
    this.updates.push(() => {
      for (const part of [door, hatch, opening, hold]) part.position.z = PLANE_Z;
      if (current(job)?.id === 'off' && extra.waiting(job)) {
        door.visible = opening.visible = hold.visible = hatch.visible = false;
      } else door.visible = opening.visible = hold.visible = hatch.visible = true;
      if (current(job)?.id === 'close') hatch.rotation.x = extra.waiting(job) && !extra.hatchClosed ? -0.42 : 1.02;
    });

    // The baggage car, and the bags still in the plane.
    const car = baggageCar();
    this.updates.push(() => car.position.set(this.cart.x, 0, this.cart.z));
    scene.add(
      car,
      cones([
        [-10.8, 5.6],
        [-1, 0.4],
        [-11.2, 0.6],
      ]),
    );
    this.bags = BAGS[0].map((colour, n) => {
      const bag = suitcase(colour);
      // Each hard-mode tag travels with the actual case. Swap tags when the cart returns.
      if (job.hard) {
        const tag = (index: number) => {
          const label = lettering(tags[(index + n) % tags.length]!, '#ffffff', 0.26, 0.26);
          label.position.set(-0.092, 0.02, 0.139);
          return label;
        };
        const outgoing = tag(job.steps.findIndex((s) => s.id === 'bags'));
        const incoming = tag(job.steps.findIndex((s) => s.id === 'load'));
        incoming.rotation.y = -Math.PI / 2;
        incoming.position.set(-0.316, 0.02, 0);
        bag.add(outgoing, incoming);
        this.updates.push(() => {
          incoming.visible = current(job)?.id === 'load';
          outgoing.visible = !incoming.visible;
        });
      }
      bag.visible = false;
      return bag;
    });
    this.bagMoves = this.bags.map(() => null);
    scene.add(...this.bags);
    const pilot = new Person('pilot', -9.5, 3.7, 0.5);
    this.people.push(pilot);
    this.pilot = pilot;
    scene.add(pilot);
  }

  private beltRun = 0;
  private runBelt(dt: number, hatch: Mesh, shut: number): void {
    const { job, belt } = this;
    const at = job.steps.findIndex((s) => s.id === 'ramp');
    const on = job.index > at || (job.index === at && job.mode !== 'walk');
    const done = current(job)?.id === 'close' || job.mode === 'done' || current(job)?.id === 'on';
    const want = on && !done ? 1 : 0;
    const up = belt.raised + Math.sign(want - belt.raised) * Math.min(Math.abs(want - belt.raised), dt * 0.8);
    hatch.position.x = shut + up * 1.7;
    const moving = this.bagMoves.some(Boolean) && up === 1;
    const back = job.index > at + 1 ? 1 : -1;
    if (moving) this.beltRun += dt * 1.6 * back;
    belt.turn(up, this.beltRun);
    if (moving && (this.beltSound += dt) > 0.28) {
      this.beltSound = 0;
      sounds.motor();
    }
    this.bagMoves.forEach((move, n) => {
      if (move && !move(dt)) this.bagMoves[n] = null;
    });
  }
  private beltSound = 0;

  private cartSpot = (n: number) => new Vector3(this.cart.x - 0.6 + n * 0.6, this.cart.y + 0.15, this.cart.z);

  /** The bags ride down the belt and wait at its end, one behind the other. */
  bagsDown(): void {
    this.bags.forEach((bag, n) => {
      let wait = 1.4 + n * 0.55;
      let t = 0;
      this.bagMoves[n] = (dt) => {
        if ((wait -= dt) > 0) return true;
        bag.visible = true;
        const stop = 0.96 - Math.max(0, n - (current(this.job)?.id === 'bags' ? this.job.count : 0)) * 0.13;
        t = Math.min(stop, t + dt * 0.45);
        bag.position.copy(this.belt.at(t));
        bag.rotation.set(this.belt.lean, 0, 0);
        return true;
      };
    });
  }

  /** The crew member lifts a bag from one place to the other. */
  private lift(n: number, to: Vector3, turn: number, then: (() => void) | null): void {
    const bag = this.bags[n];
    if (!bag) return;
    const [from, was] = [bag.position.clone(), bag.rotation.y];
    let t = 0;
    this.bagMoves[n] = (dt) => {
      t = Math.min(1, t + dt * 1.5);
      const ease = t * t * (3 - 2 * t);
      bag.position.lerpVectors(from, to, ease).y += Math.sin(t * Math.PI) * 0.42;
      bag.rotation.set(0, was + (turn - was) * ease, 0);
      if (t < 1) return true;
      queueMicrotask(() => then?.());
      return false;
    };
  }

  bagToCart = (n: number): void => this.lift(n, this.cartSpot(n), Math.PI / 2, null);

  bagToBelt(n: number): void {
    this.lift(n, this.belt.at(0.96), 0, () => {
      const bag = this.bags[n]!;
      let t = 0.96;
      this.bagMoves[n] = (dt) => {
        t -= dt * 0.42;
        bag.position.copy(this.belt.at(Math.max(0, t)));
        bag.rotation.x = this.belt.lean;
        bag.visible = t > 0;
        return t > 0;
      };
    });
  }

  /** The baggage car takes the bags away and comes back with those of the next passengers. */
  fetchBags(): void {
    const home = this.cart.x;
    let t = -0.12;
    let swapped = false;
    this.updates.push((_, dt) => {
      if (t >= 1) return;
      t = Math.min(1, t + dt / 4.7);
      const way = Math.max(0, t);
      this.cart.x = home + 17 * Math.sin(way * Math.PI) ** 1.3;
      if (t > 0.5 && !swapped) {
        swapped = true;
        this.bags.forEach((bag, n) => (bag.material as MeshStandardMaterial).color.set(BAGS[1][n]!));
      }
      if (t > 0) this.bags.forEach((bag, n) => bag.position.copy(this.cartSpot(n)));
    });
  }

  private passenger(
    name: PersonName,
    start: { x: number; y?: number; z: number },
    wait: number,
    path: { x: number; y?: number; z: number }[],
    hurry = 0,
  ): void {
    const p = new Person(name, start.x, start.z);
    p.position.y = start.y ?? 0;
    p.visible = false;
    // Grown-ups pull a small case. The large bags go in the hold.
    if (!['girl', 'boy'].includes(name)) p.add(trolley(['#7a1f2b', '#22577a', '#3d405b', '#4f772d'][FOLK.indexOf(name) % 4]!));
    p.speed = name === 'grandma' || name === 'grandpa' ? 1.45 : 1.6;
    p.speed += hurry;
    this.people.push(p);
    this.scene.add(p);
    let left = wait;
    this.updates.push((_, dt) => {
      if (left > 0) {
        left -= dt;
        if (left <= 0) {
          p.visible = true;
          p.walkTo(...path);
        }
      } else if (!p.path.length) {
        p.visible = false;
      }
    });
  }

  getOff(): void {
    const helper = this.escort;
    if (helper?.visible) {
      helper.gesture = 'wave';
      helper.talking = 2.75;
      helper.go(
        [
          { x: -13.3, z: 6.27 },
          { x: -16.4, z: 6.9 },
        ],
        'idle',
        1.52,
      );
    }
    for (let n = 0; n < howManyPeople(this.level); n++) {
      this.passenger(FOLK[n % FOLK.length]!, { ...DOOR, z: DOOR.z - 0.7 }, 0.7 + n * 1.15, [
        { ...DOOR, z: DOOR.z + 0.55 },
        { x: DOOR.x, y: 0, z: STAIR_END },
        { x: DOOR.x - 0.5, z: 4.7 },
        { x: -12, z: 5 + (n % 2) * 0.6 },
        { x: helper?.visible ? -16.2 : -18.6, z: helper?.visible ? 5.48 : 2 + (n % 3) },
      ]);
    }
  }

  getOn(): void {
    sounds.chime();
    const folk = [...FOLK].reverse();
    for (let n = 0; n < howManyPeople(this.level); n++) {
      this.passenger(
        folk[n % folk.length]!,
        { x: -18.4, z: 2 + (n % 3) },
        0.1 + n * 1.05,
        [
          { x: -12, z: 4.9 + (n % 2) * 0.4 },
          { x: DOOR.x - 0.3, z: 4.5 },
          { x: DOOR.x, y: 0, z: STAIR_END },
          { ...DOOR, z: DOOR.z + 0.55 },
          { ...DOOR, z: DOOR.z - 0.7 },
        ],
        0.6,
      );
    }
  }
}
function stairs(): Group {
  const g = new Group();
  const [steel, tread, rail] = [paint('#e3e6e8', 0.5), paint('#5a6066', 0.8), paint('#c9ced2', 0.35, 0.6)];
  const top = DOOR.z + 0.55;
  const steps = 13;
  for (let n = 0; n < steps; n++) {
    const t = (n + 0.5) / steps;
    g.add(box(1.25, 0.05, 0.36, tread, 0, DOOR.y * (1 - t) - 0.02, top + (STAIR_END - top) * t));
  }
  const length = Math.hypot(STAIR_END - top, DOOR.y);
  const lean = Math.atan2(DOOR.y, STAIR_END - top);
  for (const x of [-0.68, 0.68]) {
    const side = box(0.07, 0.3, length, steel, x, DOOR.y / 2 - 0.08, (top + STAIR_END) / 2);
    side.rotation.x = lean;
    const hand = box(0.05, 0.05, length, rail, x, DOOR.y / 2 + 0.85, (top + STAIR_END) / 2);
    hand.rotation.x = lean;
    g.add(side, hand, box(0.05, 0.05, 1, rail, x, DOOR.y + 0.85, top - 0.45), box(0.08, DOOR.y, 0.08, steel, x, DOOR.y / 2, top));
    for (let n = 0; n <= 6; n++)
      g.add(box(0.035, 0.9, 0.035, rail, x, DOOR.y * (1 - n / 6) + 0.42, top + ((STAIR_END - top) * n) / 6));
  }
  g.add(box(1.35, 0.08, 1, tread, 0, DOOR.y - 0.04, top - 0.45), box(1.5, 0.16, 3.2, steel, 0, 0.32, 1.2));
  for (const x of [-0.7, 0.7])
    for (const z of [0, 2.3]) {
      const wheel = new Mesh(new CylinderGeometry(0.24, 0.24, 0.16, 16).rotateZ(Math.PI / 2), paint('#151617', 0.9));
      wheel.position.set(x, 0.24, z);
      g.add(wheel);
    }
  const made = bake(g);
  made.position.x = DOOR.x;
  return made;
}
