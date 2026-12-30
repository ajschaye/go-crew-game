import { flurry } from './district.ts';
import { Assignment } from './bonus.ts';
import { apron, dampWindow, dent, helperLine, legs, stormDamage } from './incident.ts';
import { HoseGeometry } from './hose.ts';
import { cat } from './depot.ts';
import { prefs, type Trip } from './crew.ts';
/** The scene at a stop, where the child walks a crew member around. The rules are in job.ts. */
import {
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  type WebGLRenderer,
  ConeGeometry,
  BoxGeometry,
  type Object3D,
} from 'three';
import type { PersonName } from './assets.ts';
import { vehicle } from './assets.ts';
import { bake } from './bake.ts';
import { sounds } from './audio.ts';
import { Flame, Smoke, Water } from './effects.ts';
import { airTank, baggageCar, BeltLoader, cutters, firstAidBag, hoseRoll, straps, suitcase, trolley, tubeAt } from './gear.ts';
import { BUCKET, current, howManyPeople, isNear, type Job, newJob, type Spot, type Step, type StepId, stepJob } from './job.ts';
import { Ladder } from './ladder.ts';
import type { Weather } from './levels.ts';
import { box, paint, VEHICLES } from './models.ts';
import { Person } from './person.ts';
import type { Speaker } from './phrases.ts';
import { building, cones, ground, hydrant, jetBridge, shopGlass, streetLamp, terminal, trees } from './places.ts';
import { drops, disposeScene, withoutShadows } from './scene.ts';
import type { SkinId, StopKind } from './skins.ts';
import { lightUp, useSky } from './sky.ts';
import { random } from './traffic.ts';

const WALL_Z = -8;
const TRUCK_AT = new Vector3(-8.4, 0, -2);
/** The back step of the truck, where people can sit. */
const SEAT = new Vector3(-4.72, 0.2, -2);
const PLANE_SIZE = 2.15;
const PLANE_Z = -3;
const DOOR = { x: -7.82, y: 3.12, z: -1.35 };
const STAIR_END = 3.3;
/** Where the pump and the ladder controls are, on the near side of the truck. */
const PUMP = { x: -9.55, z: -0.35 };
const CONTROLS = { x: -5.3, z: -0.3 };
const CONES = [
  [-2.6, 0.6],
  [0.2, 0.9],
  [5.9, 0.7],
  [7.4, -1.2],
] as const;
/** How far a thumb moves for full speed. */
const STICK = 46;
const BAGS = [
  ['#8c2f39', '#2c5f7c', '#3c3f45'],
  ['#b0752a', '#3f6b4a', '#5b3f86'],
] as const;
const FOLK: PersonName[] = ['grandma', 'man', 'girl', 'woman', 'grandpa', 'boy'];

export class Arrival {
  job: Job;
  extra: Assignment;
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.1, 300);
  private crew: Person;
  /** The helper who looks after themselves: a second firefighter, or the one who loads bags. */
  private partner: Person;
  /** The step that the partner is working on. */
  private seen = -1;
  private ladder: Ladder | null = null;
  private balcony: Vector3 | null = null;
  /** For a child who walks with a thumb instead of tapping: where the thumb went down, and how far it has moved. */
  stick: { x: number; y: number; dx: number; dy: number } | null = null;
  private thumb: boolean;
  private people: Person[] = [];
  private friend: Person | null = null;
  private follows = false;
  private marker: Group;
  private updates: ((seconds: number, dt: number) => void)[] = [];
  private canvas: HTMLCanvasElement;
  private weather: Weather;
  private keys = new Set<string>();
  private touching: number | null = null;
  private look = new Vector3();
  private eye = new Vector3();
  private settled = false;
  private stops = new AbortController();
  private flames: Flame[] = [];
  private lastWork = 0;
  private level: number;
  private activity?: Trip['activity'];
  bucketView = false;
  /** Set while the child is in control. */
  active = false;

  constructor(
    skin: SkinId,
    kind: StopKind,
    level: number,
    last: boolean,
    weather: Weather,
    canvas: HTMLCanvasElement,
    {
      hard = false,
      thumb = false,
      activity,
      season,
    }: { hard?: boolean; thumb?: boolean; season?: Trip['season']; activity?: Trip['activity'] } = {},
  ) {
    this.activity = activity;
    this.job = newJob(kind, level, last, hard);
    this.extra = new Assignment(this.scene, this.job, level, activity);
    if (weather === 'rain') {
      const shower = drops();
      this.scene.add(shower);
      this.updates.push((t) => shower.position.set(-3, (-t * 28) % 12, 9));
    }
    const timeOfYear = season ?? (level === 8 ? 'Winter' : level === 4 ? 'Fall' : 'Summer');
    if (timeOfYear !== 'Summer') {
      const snow = flurry(timeOfYear);
      this.scene.add(snow);
      this.updates.push((t) => snow.position.set(-3 + Math.sin(t), (-t * 2) % 11, 9));
    }
    this.thumb = thumb;
    this.canvas = canvas;
    this.weather = weather;
    this.level = level;
    const sun = lightUp(this.scene, weather, { side: 17, ahead: 20, behind: 16 }, 170);
    if (kind === 'airport') sun.position.x = -4;
    this.crew = new Person(skin === 'truck' ? 'firefighter' : 'crew', this.job.x, this.job.z, 0.6);
    this.crew.own = false;
    this.partner = kind === 'airport' ? new Person('loader', -3.9, 2.4, 0) : new Person('partner', -2.4, 1.2, -0.9);
    this.partner.speed = 2.7;
    this.marker = makeMarker();
    this.scene.add(this.crew, this.partner, this.marker);
    if (kind === 'airport') this.airport();
    else this.street(kind);
    this.listen();
  }

  private listen(): void {
    const { signal } = this.stops;
    const { canvas } = this;
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active) return;
        this.touching = e.pointerId;
        if (this.thumb && this.job.mode !== 'spray') this.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        else this.point(e);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (this.touching !== e.pointerId || !this.active) return;
        const { stick } = this;
        if (!stick) return this.point(e);
        const [dx, dy] = [e.clientX - stick.x, e.clientY - stick.y];
        const size = Math.max(STICK, Math.hypot(dx, dy));
        Object.assign(stick, { dx: (dx / size) * STICK, dy: (dy / size) * STICK });
      },
      { signal },
    );
    for (const type of ['pointerup', 'pointercancel'] as const)
      addEventListener(
        type,
        (e) => {
          if (this.touching !== e.pointerId) return;
          this.touching = null;
          this.stick = null;
          if (this.job.mode === 'spray') this.job.aim = null;
        },
        { signal },
      );
    addEventListener('keydown', (e) => this.keys.add(e.code), { signal });
    addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    addEventListener('blur', () => this.keys.clear(), { signal });
  }

  /** A touch on the ground says where to walk. With the hose on, it says where the water goes. */
  private point(e: PointerEvent): void {
    const ray = new Raycaster();
    ray.setFromCamera(
      new Vector2((e.offsetX / this.canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / this.canvas.clientHeight) * 2),
      this.camera,
    );
    const hit = new Vector3();
    if (this.job.mode === 'spray') {
      if (ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -WALL_Z), hit)) this.job.aim = { x: hit.x, y: Math.max(0.3, hit.y) };
    } else if (this.job.mode === 'walk') {
      const target = current(this.job)?.at;
      if (target) {
        const screen = new Vector3(target.x, 1, target.z).project(this.camera);
        if (
          Math.abs(((screen.x + 1) * innerWidth) / 2 - e.clientX) < 70 &&
          Math.abs(((1 - screen.y) * innerHeight) / 2 - e.clientY) < 100
        ) {
          this.job.to = { ...target };
          return;
        }
      }
      // A touch above the horizon means "that way".
      const flat = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), hit) && hit.distanceTo(this.camera.position) < 60;
      this.job.to = flat ? { x: hit.x, z: hit.z } : { x: this.job.x + ray.ray.direction.x * 30, z: this.job.bounds.z0 };
    }
  }

  private pushed(): Spot | null {
    const { stick } = this;
    if (stick) return Math.hypot(stick.dx, stick.dy) > STICK * 0.25 ? { x: stick.dx, z: stick.dy } : null;
    const held = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
    const x = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    const z = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
    return x || z ? { x, z } : null;
  }

  advance(seconds: number, dt: number): void {
    const { job, crew } = this;
    const push = this.pushed();
    if (this.active) {
      if (job.mode === 'spray' && push) {
        const aim = job.aim ?? { x: job.x, y: 5 };
        job.aim = { x: aim.x + push.x * dt * 7, y: Math.max(0.5, aim.y - push.z * dt * 7) };
      }
      if (this.extra.waiting(job)) job.moving = false;
      const working = job.mode === 'act';
      const step = current(job);
      const count = job.count;
      const waiting = this.extra.waiting(job);
      this.extra.update(job, dt);
      const done = waiting ? null : stepJob(job, dt, push);
      if (working && job.count > count && step?.id === 'bags') this.bagToCart(job.count - 1);
      if (working && job.count > count && step?.id === 'load') this.bagToBelt(job.count - 1);
      if (done) this.finished(done);
      this.work(seconds);
    }
    if (!this.active) this.stick = null;
    this.ladder?.update(dt);
    const step = current(job);
    if (this.active && this.seen !== job.index) {
      this.seen = job.index;
      if (step) this.help(step);
    }
    const aboard = this.aboard();
    if (aboard) crew.position.copy(this.ladder!.standAt(-1));
    else crew.position.set(job.x, 0, job.z);
    if (job.moving) crew.face = job.face;
    if (aboard && job.mode !== 'act') crew.face = step?.id === 'save' && job.mode === 'watch' ? 0.4 : Math.PI;
    if (job.mode === 'act' && step) this.faceWork(step.id);
    if (job.mode === 'spray') crew.face = job.aim ? Math.atan2(job.aim.x - job.x, WALL_Z - job.z) : Math.PI;
    crew.play(
      job.moving
        ? 'run'
        : job.mode === 'act'
          ? step!.id === 'aid'
            ? 'kneel'
            : step!.id === 'bags' || step!.id === 'load'
              ? 'lift'
              : 'use'
          : job.mode === 'spray'
            ? 'hold'
            : 'idle',
      job.moving ? 1.05 : 1,
    );
    crew.update(dt);
    if (this.friend && this.follows) this.follow(this.friend);
    this.partner.update(dt);
    if (!this.aboard() && this.partner.position.distanceToSquared(crew.position) < 0.39) {
      const delta = this.partner.position.x < crew.position.x ? -1 : 1;
      this.partner.position.x += delta * Math.min(0.6, dt * 2.7);
    }
    for (const p of this.people) p.update(dt);
    if (this.friend) this.friend.update(dt);
    for (const update of this.updates) update(seconds, dt);
    this.flames.forEach((f, n) => {
      f.life = job.fires[n]!.life;
      f.update(seconds);
    });

    this.marker.visible = job.mode === 'walk' && !!step && !this.extra.waiting(job);
    if (step) this.marker.position.set(step.at.x, 0, step.at.z);
    this.marker.children[1]!.position.y = 2.5 + Math.sin(seconds * 4) * 0.22;
    this.marker.children[0]!.scale.setScalar(1 + Math.sin(seconds * 4) * 0.08);
  }
  frame(renderer: WebGLRenderer, seconds: number, dt: number, aspect: number): void {
    this.advance(seconds, dt);
    this.aimCamera(dt, aspect);
    useSky(renderer, this.scene, this.weather);
    renderer.render(this.scene, this.camera);
  }

  /** True from the moment the crew member steps into the bucket until it is down again. */
  private aboard(): boolean {
    const step = current(this.job);
    return !!this.ladder && (!!step?.aboard || (step?.id === 'bucket' && this.job.mode === 'watch'));
  }

  /** The head of whoever speaks, in pixels from the corner of the picture. Null when that is behind the camera. */
  headOf(who: Speaker): { x: number; y: number } | null {
    const one = this.speaker(who);
    const at = one ? one.getWorldPosition(new Vector3()) : new Vector3(3, -0.3, -2.4);
    at.y += 1.85;
    const seen = at.project(this.camera);
    if (seen.z > 1) return null;
    return { x: ((seen.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - seen.y) / 2) * this.canvas.clientHeight };
  }

  /** Makes them move their hands while they speak. */
  talk(who: Speaker, seconds: number): void {
    const one = this.speaker(who);
    if (one) one.talking = seconds;
  }

  private speaker(who: Speaker): Person | null {
    if (who === 'hero' || who === 'crew') return this.crew;
    if (who === 'partner' || who === 'loader') return this.partner;
    if (who === 'pilot') return this.pilot;
    return this.friend;
  }

  private aimCamera(dt: number, aspect: number): void {
    const { job } = this;
    const [eye, look] = [new Vector3(), new Vector3()];
    // A tall, narrow screen sees less to the sides, so it stands further back.
    const back = aspect < 1.15 ? 1.45 : 1;
    const bonus = this.extra.waiting(job) ? current(job)?.id : null;
    if (bonus === 'close') {
      eye.set(-4.6, 5.1, 14 * back);
      look.set(0.15, 1.8, 2.25);
    } else if (bonus === 'tool') {
      eye.set(2, 5.6, 12 * back);
      look.set(6.2, 1, -1);
    } else if (bonus === 'hose' || bonus === 'spray') {
      eye.set(-1, 4.2, 6 * back);
      look.set(-4, 1, -3.4);
    } else if (job.mode === 'spray') {
      eye.set(2.6, 3.2, 8.4 * back);
      look.set(3.2, 6.5, WALL_Z);
    } else if (this.aboard()) {
      const { x, y, z } = this.ladder!.bucket.position.clone().applyMatrix4(this.truck!.matrixWorld);
      // Near the bucket when somebody has to be helped, and further back to see the ladder work.
      const close = current(job)?.id === 'save' && job.mode !== 'watch';
      eye.set(x + (close ? 1.8 : 3.4), y * 0.7 + (close ? 3 : 2.6), z + (close ? 6 : 11) * back);
      look.set(x + (close ? 0.2 : -1.2), y * 0.85 + 0.9, z - 1);
      if (this.bucketView) {
        eye.set(x + 0.72, y + 1.58, z + 0.65);
        look.copy(this.balcony!).add(new Vector3(0, 0.95, 0));
      }
    } else if (job.kind === 'airport') {
      const watching = job.mode === 'watch';
      // Follow the baggage car while it fetches more bags.
      const car = watching && current(job)?.id === 'bags' ? 7 : 0;
      eye.set(watching ? -9.5 + car : job.x * 0.75 - 2.2, watching ? 3.6 : 4.1, (watching ? 13.5 : job.z + 8.2) * back);
      look.set(watching ? -9.2 + car * 1.3 : job.x * 0.85 - 1, 1.7, watching ? 0 : job.z - 3);
    } else {
      eye.set(job.x * 0.72, 4.1, job.z + 8.3 * back);
      look.set(job.x * 0.82 + 0.5, 1.75, job.z - 3.4);
    }
    const ease = this.settled ? 1 - Math.exp(-dt * 3.2) : 1;
    this.settled = true;
    this.eye.lerp(eye, ease);
    this.look.lerp(look, ease);
    // Wide enough to see from the firefighter up to the highest flame.
    this.camera.fov += ((job.mode === 'spray' ? 55 : 46) - this.camera.fov) * ease;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.look);
  }

  /** Sounds while something is being done. */
  private work(seconds: number): void {
    const { job } = this;
    const busy = job.mode === 'spray' ? !!job.aim : job.mode === 'act' && current(job)?.id === 'door';
    if (!busy || seconds - this.lastWork < 0.16) return;
    this.lastWork = seconds;
    if (job.mode === 'spray') sounds.water();
    else sounds.cut();
  }

  private faceWork(id: StepId): void {
    const compartment: [number, number] = [-8.35, -2];
    const at: Partial<Record<StepId, [number, number]>> = {
      open: compartment,
      hose: compartment,
      tool: compartment,
      tank: compartment,
      aid: [SEAT.x, SEAT.z],
      seat: [SEAT.x, SEAT.z],
      help: [2.9, -3],
      door: [2.9, -3],
      bucket: [BUCKET.x, BUCKET.z],
      save: [-1.25, WALL_Z],
      off: [DOOR.x, 1],
      close: [DOOR.x, 1],
      on: [-16, 3],
      ramp: [-5, 0],
      bags: [-5, 0],
      load: [-5, 0],
    };
    const [x, z] = at[id] ?? [this.job.x, -9];
    this.crew.face = Math.atan2(x - this.crew.position.x, z - this.crew.position.z);
  }

  /** What the partner does while the child has a step to do. They always do a part of the same work. */
  private help(step: Step): void {
    const { partner } = this;
    const to = (path: Spot[], move?: string, face?: number) => partner.go(path, move, face);
    const up = Math.PI;
    switch (step.id) {
      case 'open':
        to([{ x: -6.7, z: 0.6 }], 'idle', -2.1);
        break;
      case 'hose':
        to([{ x: -9.9, z: 0.9 }, PUMP], 'use', up);
        break;
      case 'spray':
        to(
          [
            { x: -7, z: 1 },
            { x: 0.9, z: -0.7 },
          ],
          'hold',
          2.75,
        );
        break;
      case 'tool':
        this.bringCones();
        break;
      case 'door':
        to([{ x: 5.4, z: -0.5 }], 'idle', -2.6);
        break;
      case 'help':
        to([{ x: 4.3, z: -0.7 }], 'use', -2.7);
        break;
      case 'tank':
        to([{ x: -2, z: 0.6 }, CONTROLS], 'use', up);
        this.ladder?.moveTo(new Vector3(BUCKET.x, 0.1, BUCKET.z));
        break;
      case 'bucket':
        to([CONTROLS], 'use', up);
        break;
      case 'seat':
        this.bringFirstAid();
        this.ladder?.fold();
        break;
      case 'off':
        to([{ x: -3.9, z: 2.4 }], 'idle', 0);
        break;
      case 'ramp':
      case 'bags':
      case 'load':
        to([{ x: -3.9, z: 2 }], 'use', -Math.PI / 2);
        break;
      case 'on':
        to(
          [
            { x: -3.9, z: 5.6 },
            { x: -10.6, z: 5.9 },
          ],
          'idle',
          2.4,
        );
        break;
      case 'close':
        to([{ x: -9.4, z: 4.8 }], 'idle', 2.2);
        break;
    }
  }

  private bringCones(): void {
    const { partner } = this;
    partner.go([...CONES.map(([x, z]) => ({ x: x - 0.4, z: z + 0.6 })), { x: 5.4, z: -0.4 }], 'idle', -2.6);
    CONES.forEach(([x, z], n) => {
      const cone = cones([[0, 0]]);
      cone.position.set(x, 0, z);
      cone.visible = false;
      this.scene.add(cone);
      this.updates.push(() => {
        if (partner.path.length < CONES.length + 1 - n) cone.visible = true;
      });
    });
  }

  private bringFirstAid(): void {
    const { partner } = this;
    const bag = firstAidBag();
    const hand = partner.hand('L');
    bag.position.set(0, 0.16, 0);
    bag.rotation.x = Math.PI;
    hand.add(bag);
    partner.go(
      [
        { x: -2.4, z: 0 },
        { x: -3.3, z: -3 },
      ],
      'kneel',
      -0.9,
    );
    this.updates.push(() => {
      if (partner.path.length || !bag.parent || bag.parent === this.scene) return;
      this.scene.add(bag);
      bag.position.set(-3.75, 0, -2.75);
      bag.rotation.set(0, 0.6, 0);
    });
  }

  private follow(friend: Person): void {
    const far = Math.hypot(this.job.x - friend.position.x, this.job.z - friend.position.z);
    if (far > 1.35) {
      const via = {
        ...this.job,
        x: friend.position.x,
        z: friend.position.z,
        to: { x: this.job.x, z: this.job.z },
        mode: 'walk' as const,
        index: 0,
      };
      // The friend finds the way with the same rules.
      stepJob(via, 0.05);
      const [dx, dz] = [via.x - friend.position.x, via.z - friend.position.z];
      const size = Math.hypot(dx, dz) || 1;
      friend.speed = 2.7;
      friend.path = [{ x: friend.position.x + (dx / size) * 0.4, z: friend.position.z + (dz / size) * 0.4 }];
    } else {
      friend.path = [];
      friend.play('idle');
      friend.face = Math.atan2(this.job.x - friend.position.x, this.job.z - friend.position.z);
    }
  }

  /** What changes in the scene when a step is done. */
  private finished(id: string): void {
    if (id !== 'aid') sounds.tank();
    switch (id) {
      case 'open':
        return;
      case 'hose':
        return this.takeHose();
      case 'tool':
        return this.takeTool();
      case 'tank':
        return this.wearTank();
      case 'bucket':
        this.ladder?.moveTo(new Vector3(this.balcony!.x, this.balcony!.y, this.balcony!.z + 1.55));
        return;
      case 'save':
        return this.comeDown();
      case 'spray':
        for (const f of this.flames) f.life = 0;
        this.dropTools();
        return;
      case 'door':
        return this.dropTools();
      case 'help':
        if (!this.friend) this.meetFriend('man', { x: 2.7, z: -1.75 }, { x: 2.2, z: -0.9 });
        this.follows = true;
        return;
      case 'seat':
        this.takeOffTank();
        return this.sitDown();
      case 'aid':
        return this.bandage();
      case 'off':
        sounds.chime();
        return this.getOff();
      case 'ramp':
        return this.bagsDown();
      case 'bags':
        if (this.job.steps.some((s) => s.id === 'load')) this.fetchBags();
        return;
      case 'on':
        return this.getOn();
    }
  }

  private tankOn: Object3D[] = [];
  /** Only for smoke. It comes off again once everybody is down. */
  private wearTank(): void {
    const { crew } = this;
    crew.updateMatrixWorld(true);
    const spine = crew.bone('DEF-spine003');
    for (const [part, x, y, z] of [
      [airTank(), 0, 1.16, -0.2],
      [straps(), 0, 1.2, 0.2],
    ] as const) {
      part.position.set(x, y, z);
      crew.add(part);
      crew.updateMatrixWorld(true);
      spine.attach(part);
      this.tankOn.push(part);
    }
    this.stored.tank?.removeFromParent();
  }

  private takeOffTank(): void {
    for (const part of this.tankOn) part.removeFromParent();
    this.tankOn = [];
  }

  /** The friend steps from the balcony into the bucket, and the ladder brings both of them down. */
  private comeDown(): void {
    const friend = this.friend!;
    const from = friend.position.clone();
    friend.rest = { move: 'idle', face: 0.3 };
    let t = 0;
    let sent = false;
    this.updates.push((_, dt) => {
      if (this.follows || !this.aboard()) {
        if (t >= 1 && !this.follows) {
          friend.position.set(BUCKET.x + 0.9, 0, BUCKET.z + 1.1);
          this.follows = true;
          t = -1;
        }
        return;
      }
      t = Math.min(1, t + dt * 0.8);
      friend.position.lerpVectors(from, this.ladder!.standAt(1), t);
      friend.play(t < 1 ? 'walk' : 'idle');
      if (t < 1 || sent) return;
      sent = true;
      this.ladder!.moveTo(new Vector3(BUCKET.x, 0.1, BUCKET.z));
    });
  }

  private meetFriend(name: PersonName, from: Spot, to: Spot): void {
    this.friend = new Person(name, from.x, from.z).walkTo(to);
    this.scene.add(this.friend);
  }

  private sitDown(): void {
    this.follows = false;
    const friend = this.friend!;
    friend.speed = 1.6;
    friend.walkTo({ x: SEAT.x + 0.55, z: SEAT.z });
    let seated = false;
    this.updates.push(() => {
      if (seated || friend.path.length) return;
      seated = true;
      friend.position.copy(SEAT);
      friend.face = Math.PI / 2;
      friend.play('sit');
    });
  }

  private bandage(): void {
    const wrap = new Mesh(new CylinderGeometry(0.062, 0.056, 0.13, 16), paint('#fbfbf8', 0.95));
    const arm = this.friend!.getObjectByName('DEF-forearmR');
    wrap.position.y = 0.12;
    arm?.add(wrap);
  }

  private held: Object3D[] = [];
  private dropTools(): void {
    for (const o of this.held) {
      o.removeFromParent();
      o.traverse((p) => {
        if (p instanceof Mesh) p.geometry.dispose();
      });
    }
    this.held = [];
  }

  private takeHose(): void {
    const mouth = tubeAt(0.05, 0.036, 0.1, '#1c1d1f', 0.6);
    mouth.position.y = 0.2;
    const nozzle = new Group().add(tubeAt(0.028, 0.034, 0.3, '#b98a2c', 0.3), mouth);
    nozzle.position.set(0, 0.09, 0.05);
    nozzle.rotation.x = 0.1;
    this.crew.hand('R').add(nozzle);
    const cloth = new MeshStandardMaterial({ color: '#b8a67c', roughness: 0.95 });
    const hose = new Mesh(new HoseGeometry(), cloth);
    hose.castShadow = true;
    hose.frustumCulled = false;
    const water = new Water();
    this.scene.add(hose, water);
    this.held = [nozzle, hose, water];
    const [tip, outlet] = [new Vector3(), new Vector3(-9.2, 0.98, -0.92)];
    this.stored.hose?.removeFromParent();
    this.updates.push((seconds) => {
      if (!hose.parent) return;
      nozzle.getWorldPosition(tip);
      const { x, z } = this.job;
      const flat =
        tip.distanceTo(outlet) > 0.6
          ? [
              outlet,
              new Vector3(-9.1, 0.35, -0.35),
              new Vector3(-8.4, 0.06, 0.5),
              new Vector3((x - 8.4) / 2, 0.06, Math.max(z, -0.4) + 1.1),
              new Vector3(x - 0.5, 0.08, z + 0.7),
              new Vector3(x - 0.18, 0.75, z + 0.2),
              tip.clone(),
            ]
          : [outlet, tip.clone()];
      hose.geometry.bend(flat, this.job.aim ? 1 : 0);
      const { aim } = this.job;
      water.visible = this.job.mode === 'spray' && !!aim;
      if (aim) water.update(seconds, tip, new Vector3(aim.x, aim.y, WALL_Z + 0.15));
    });
  }

  private takeTool(): void {
    const tool = cutters();
    tool.position.set(0, 0.08, 0.05);
    this.crew.hand('R').add(tool);
    this.held = [tool];
    this.stored.tool?.removeFromParent();
  }

  private truck: Object3D | null = null;
  /** What is still in the compartment. */
  private stored: { hose?: Object3D; tool?: Object3D; tank?: Object3D } = {};

  /** Fills the tall compartment, and rolls its door up once the child has opened it. */
  private compartment(truck: Group): void {
    // In the truck's own measures. The near side is at -x.
    const put = (o: Object3D, x: number, y: number, z: number, turn = 0) => {
      o.position.set(x, y, z);
      o.rotation.y = turn;
      truck.add(o);
      return o;
    };
    const spare = airTank();
    put(spare, -0.72, 1.14, 0.42, Math.PI / 2);
    this.stored = {
      hose: put(hoseRoll(), -0.88, 1.7, -0.18, -Math.PI / 2),
      tool: put(cutters(), -0.88, 0.86, -0.28, -Math.PI / 2),
      tank: put(airTank(), -0.72, 1.14, 0.12, Math.PI / 2),
    };
    const door = truck.children.filter((o) => o.name === 'door1');
    const top = 2.06;
    let open = 0;
    this.updates.push((_, dt) => {
      const opening = this.job.index > 0 || this.job.mode === 'act';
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

  private street(kind: Exclude<StopKind, 'airport'>): void {
    const { weather } = this;
    const night = weather === 'night';
    const look = { night, glass: shopGlass(night) };
    const row = new Group();
    const parts = new Group();
    const rand = random(this.level * 7 + (kind === 'crash' ? 2 : 1));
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
    this.scene.add(
      row,
      ground('asphalt', 90, 40, 7, 0, 0, 15.4, { normal: true, roughness: wet }),
      ground('paving', 90, 3.6, 5, 0, 0.12, -6.2, { normal: true, roughness: wet + 0.05 > 1 ? 0.9 : wet }),
    );
    const extras = new Group();
    extras.add(box(90, 0.16, 0.3, paint('#b7b1a5', 0.9), 0, 0.06, -4.5));
    const line = paint('#cfd0cc', 0.85);
    for (let x = -40; x < 40; x += 5) extras.add(box(2.4, 0.02, 0.13, line, x, 0.012, 2.4));
    extras.add(hydrant(-1.4, -5.2));
    this.scene.add(bake(extras), trees([new Vector3(11.5, 0.12, -5.3), new Vector3(-13.5, 0.12, -5.3)], 4));
    const lamps = new Group();
    streetLamp(lamps, 1, -13, night);
    const lamp = bake(lamps);
    lamp.rotation.y = Math.PI / 2;
    lamp.position.set(24, 0, 3.8);
    this.scene.add(lamp);

    const truck = VEHICLES.truck();
    truck.scale.setScalar(0.98);
    truck.position.copy(TRUCK_AT);
    truck.rotation.y = Math.PI / 2;
    this.scene.add(truck);
    this.truck = truck;
    this.compartment(truck);
    const [red, blue] = [new PointLight('#ff2a1a', 0, 16, 1.6), new PointLight('#2a4bff', 0, 16, 1.6)];
    red.position.set(-10.5, 3.6, -0.6);
    blue.position.set(-5.4, 2.6, -0.6);
    this.scene.add(red, blue);
    this.updates.push((seconds) => {
      const on = prefs.steady ? 1 : Math.floor(seconds * 3.2) % 2;
      red.intensity = on ? (night ? 40 : 11) : 0;
      blue.intensity = on ? 0 : night ? 40 : 11;
    });
    if (night) {
      const lampLight = new PointLight('#ffd9a0', 70, 26, 1.5);
      lampLight.position.set(1.5, 7, 3.5);
      this.scene.add(lampLight);
    }
    this.watchers(kind);
    if (kind === 'crash') return this.crash();
    this.updates.push(helperLine(this.scene, this.partner, this.job));
    this.fire();
    if (kind === 'rescue') this.stuck();
  }

  /** Neighbours who watch from a safe place. */
  private watchers(kind: Exclude<StopKind, 'airport'>): void {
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
    this.people = spots.map(([name, x, z]) => new Person(name, x, z, kind === 'crash' ? -1.1 : -2.2));
    this.scene.add(...this.people);
  }

  private fire(): void {
    this.flames = this.job.fires.map((fire, n) => {
      const flame = new Flame(2, n + 1, 4);
      flame.position.set(fire.x, fire.y - 0.15, WALL_Z + 0.3);
      this.scene.add(flame);
      this.updates.push(dampWindow(this.scene, fire, WALL_Z));
      return flame;
    });
    const glowing = new PointLight('#ff7a24', 60, 18, 1.5);
    glowing.position.set(3.4, 6.4, WALL_Z + 2.2);
    this.scene.add(glowing);
    this.updates.push((seconds) => {
      const left = this.job.fires.reduce((sum, f) => sum + f.life, 0) / this.job.fires.length;
      glowing.intensity = left * (55 + Math.sin(seconds * 13) * 9 + Math.sin(seconds * 31) * 6);
    });
  }

  /** Somebody on a balcony, away from the flames but with no way down. */
  private stuck(): void {
    const { x, y } = this.job.balcony!;
    this.balcony = new Vector3(x, y, WALL_Z + 0.65);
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
    this.scene.add(bake(parts), smoke);
    this.updates.push((seconds) => smoke.update(seconds, 0.4));
    this.friend = new Person('woman', x, WALL_Z + 0.75, 0.2);
    this.friend.position.y = y;
    this.friend.talking = 4;
    this.scene.add(this.friend);
    this.updates.push(legs(this.scene, this.job));
    if (this.activity === 'pet') {
      const pet = cat();
      pet.position.set(0.48, 0, 0.33);
      this.friend.add(pet);
      this.updates.push((t, dt) => {
        if (!this.extra.petSafe) {
          pet.rotation.y = Math.sin(t * 1.4) * 0.42;
          return;
        }
        pet.position.y = Math.min(0.88, pet.position.y + dt);
        pet.position.x = Math.max(0.19, pet.position.x - dt * 0.39);
      });
    }
    this.ladder = new Ladder(this.truck!);
    let next = 0;
    this.updates.push((seconds) => {
      if (!this.ladder!.moving || seconds < next) return;
      next = seconds + 0.26;
      sounds.motor();
    });
  }

  private crash(): void {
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
    if (this.activity === 'storm') {
      const log = stormDamage(this.scene);
      this.updates.push((_, dt) => {
        if (this.extra.cleared) log.position.x = Math.min(16, log.position.x + dt * 4);
      });
    }
    this.scene.add(one, two, smoke);
    this.updates.push((seconds) => smoke.update(seconds, 0.55));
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
    this.scene.add(bake(bits));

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
    this.scene.add(hole, door);
    const sparks = new Smoke(6, 0.09, '#ffd27a');
    sparks.position.set(3.45, 0.7, side + 0.1);
    this.scene.add(sparks);
    let open = 0;
    this.updates.push((seconds, dt) => {
      const cutting = this.job.mode === 'act' && current(this.job)?.id === 'door';
      sparks.update(seconds * 9, cutting ? 1 : 0);
      if (this.job.index > this.job.steps.findIndex((s) => s.id === 'door')) open = Math.min(1, open + dt * 1.6);
      door.rotation.y = -1.25 * open * (2 - open) + (cutting ? Math.sin(seconds * 40) * 0.012 : 0);
    });
  }

  private planeDoor = 0;
  private bags: Mesh[] = [];
  /** The middle of the baggage cart. */
  private cart = new Vector3(-2.5, 0.62, 4.3);
  private pilot: Person | null = null;
  private belt = new BeltLoader();
  /** How each bag moves now. Null when it lies still. */
  private bagMoves: (((dt: number) => boolean) | null)[] = [];

  private airport(): void {
    const { scene } = this;
    this.updates.push(apron(scene, this.level));
    const white = paint('#dcdedd', 0.9);
    const yellow = paint('#d8a51c', 0.9);
    scene.add(
      ground('asphalt', 190, 140, 9, 0, 0, -10, { normal: true, color: '#d9dbdd', roughness: this.weather === 'rain' ? 0.3 : 0.93 }),
      ground('grass', 300, 90, 12, 0, -0.02, -115, { color: '#a9c27c' }),
      terminal(-26, -9, -Math.PI / 2),
      terminal(20, -62, 0),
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
    scene.add(far, third, plane, ...bridges);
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
    scene.add(stairs());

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
    this.bags = BAGS[0].map((colour) => {
      const bag = suitcase(colour);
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
  private bagsDown(): void {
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

  private bagToCart = (n: number): void => this.lift(n, this.cartSpot(n), Math.PI / 2, null);

  private bagToBelt(n: number): void {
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
  private fetchBags(): void {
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

  private getOff(): void {
    for (let n = 0; n < howManyPeople(this.level); n++) {
      this.passenger(FOLK[n % FOLK.length]!, { ...DOOR, z: DOOR.z - 0.7 }, 0.7 + n * 1.15, [
        { ...DOOR, z: DOOR.z + 0.55 },
        { x: DOOR.x, y: 0, z: STAIR_END },
        { x: DOOR.x - 0.5, z: 4.7 },
        { x: -12, z: 5 + (n % 2) * 0.6 },
        { x: -18.6, z: 2 + (n % 3) },
      ]);
    }
  }

  private getOn(): void {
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

  dropShadows = (): void => withoutShadows(this.scene);
  isNear = (): boolean => isNear(this.job);

  close(): void {
    this.stops.abort();
    disposeScene(this.scene);
  }
}

/** A glowing ring on the ground with an arrow over it. */
function makeMarker(): Group {
  const bright = new MeshBasicMaterial({
    color: '#ffd21f',
    transparent: true,
    opacity: 0.95,
    side: DoubleSide,
    toneMapped: false,
    depthWrite: false,
  });
  const ring = new Group();
  const [outer, inner] = [
    new Mesh(new RingGeometry(0.62, 0.8, 40).rotateX(-Math.PI / 2), bright),
    new Mesh(new RingGeometry(0, 0.6, 40).rotateX(-Math.PI / 2), bright.clone()),
  ];
  inner.material.opacity = 0.28;
  ring.add(outer, inner);
  ring.position.y = 0.16;
  const arrow = new Mesh(
    new ConeGeometry(0.3, 0.55, 20).rotateX(Math.PI),
    new MeshStandardMaterial({ color: '#ffc400', emissive: '#ffb300', emissiveIntensity: 0.9, roughness: 0.4 }),
  );
  return new Group().add(ring, arrow);
}

/** Boarding stairs on wheels, from the ground up to the door. */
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
