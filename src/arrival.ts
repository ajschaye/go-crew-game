import { Airfield, DOOR } from './airfield.ts';
import { flurry } from './district.ts';
import { Assignment } from './bonus.ts';
import { HoseGeometry } from './hose.ts';
import { type Trip } from './crew.ts';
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
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  type WebGLRenderer,
  ConeGeometry,
  type Object3D,
} from 'three';
import type { PersonName } from './assets.ts';
import { sounds } from './audio.ts';
import { Flame, Water } from './effects.ts';
import { airTank, cutters, firstAidBag, straps, tubeAt } from './gear.ts';
import { BUCKET, current, isNear, type Job, newJob, type Spot, type Step, type StepId, stepJob } from './job.ts';
import { Ladder } from './ladder.ts';
import type { Weather } from './levels.ts';
import { paint } from './models.ts';
import { Person } from './person.ts';
import type { Speaker } from './phrases.ts';
import { cones } from './places.ts';
import { drops, disposeScene, withoutShadows } from './scene.ts';
import type { SkinId, StopKind } from './skins.ts';
import { lightUp, useSky } from './sky.ts';

import { streetCall, WALL_Z } from './streetCall.ts';
/** The back step of the truck, where people can sit. */
const SEAT = new Vector3(-4.72, 0.2, -2);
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
export class Arrival {
  job: Job;
  extra: Assignment;
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.1, 300);
  private crew: Person;
  /** The helper who looks after themselves: a second firefighter, or the one who loads bags. */
  private airfield?: Airfield;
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
      leg = 1,
    }: { leg?: number; hard?: boolean; thumb?: boolean; season?: Trip['season']; activity?: Trip['activity'] } = {},
  ) {
    this.job = newJob(kind, level, last, hard);
    this.extra = new Assignment(this.scene, this.job, level, activity, leg, season);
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
    if (kind === 'airport') this.airfield = new Airfield(this.scene, this.job, this.people, this.updates, this.level, this.weather);
    else {
      const call = streetCall(kind, this.scene, this.job, this.partner, level, weather, activity, this.extra, this.updates);
      this.truck = call.truck;
      this.stored = call.stored;
      this.friend = call.friend;
      this.ladder = call.ladder;
      this.flames = call.flames;
      this.people = call.people;
      this.balcony = call.balcony;
    }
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
      if (working && job.count > count && step?.id === 'bags') this.airfield!.bagToCart(job.count - 1);
      if (working && job.count > count && step?.id === 'load') this.airfield!.bagToBelt(job.count - 1);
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
    if (who === 'pilot') return this.airfield?.pilot ?? null;
    return this.friend;
  }

  private aimCamera(dt: number, aspect: number): void {
    const { job } = this;
    const [eye, look] = [new Vector3(), new Vector3()];
    // A tall, narrow screen sees less to the sides, so it stands further back.
    const back = aspect < 1.15 ? 1.45 : 1;
    const bonus = this.extra.waiting(job) ? current(job)?.id : null;
    if (bonus === 'ramp') {
      eye.set(-5.85, 3.45, 12 * back);
      look.set(-5.85, 1.5, 4.7);
    } else if (bonus === 'close') {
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
        return this.airfield!.getOff();
      case 'ramp':
        return this.airfield!.bagsDown();
      case 'bags':
        if (this.job.steps.some((s) => s.id === 'load')) this.airfield!.fetchBags();
        return;
      case 'on':
        return this.airfield!.getOn();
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
  private stored: ReturnType<typeof streetCall>['stored'] = {};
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
