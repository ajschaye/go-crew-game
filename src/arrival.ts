import { passBy } from './footwork.ts';
import type { Wayfinder } from './wayfinder.ts';
import { RescueCamera } from './rescueCamera.ts';
import { Airfield, DOOR } from './airfield.ts';
import { flurry, FLURRY_FALL } from './district.ts';
import { Assignment } from './bonus.ts';
import { equipment } from './equipment.ts';
import { partnerActions } from './partner.ts';
import { calm, type Trip } from './crew.ts';
/** The scene at a stop, where the child walks a crew member around. The rules are in job.ts. */
import {
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  type WebGLRenderer,
  type Object3D,
} from 'three';
import { sounds } from './audio.ts';
import { Flame } from './effects.ts';
import { BUCKET, current, isNear, type Job, newJob, type Spot, type StepId, stepJob } from './job.ts';
import { Ladder } from './ladder.ts';
import type { Weather } from './levels.ts';
import { paint } from './models.ts';
import { Person } from './person.ts';
import type { Speaker } from './phrases.ts';
import { drops, disposeScene, withoutShadows, withShadows } from './scene.ts';
import type { SkinId, StopKind } from './skins.ts';
import { lightUp, useSky } from './sky.ts';

import { streetCall, WALL_Z } from './streetCall.ts';
/** The back step of the truck, where people can sit. */
const SEAT = new Vector3(-4.72, 0.2, -2);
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
  private safe = false;
  private marker: Group;
  private updates: ((seconds: number, dt: number) => void)[] = [];
  private canvas: HTMLCanvasElement;
  private weather: Weather;
  private keys = new Set<string>();
  private touching: number | null = null;
  private framing = new RescueCamera();
  private stops = new AbortController();
  private flames: Flame[] = [];
  private lastWork = 0;
  private level: number;

  bucketView = false;
  wide = false;
  pointToCircle(guide: Wayfinder) {
    if (!this.active || this.extra.waiting(this.job)) return guide.hide();
    this.camera.updateMatrixWorld();
    guide.update(this.job, this.camera, this.crew.position);
  }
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
      walkButton,
      activity,
      season,
      leg = 1,
    }: {
      leg?: number;
      hard?: boolean;
      thumb?: boolean;
      walkButton?: HTMLButtonElement;
      season?: Trip['season'];
      activity?: Trip['activity'];
    } = {},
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
      this.updates.push((t) => snow.position.set(-3 + Math.sin(t), (-t * 2) % FLURRY_FALL, 9));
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
    if (kind === 'airport')
      this.airfield = new Airfield(this.scene, this.job, this.people, this.updates, this.level, this.weather, this.extra);
    else {
      const call = streetCall(kind, this.scene, this.job, this.partner, level, weather, activity, this.extra, this.updates);
      this.truck = call.truck;
      this.tools = equipment(this.scene, this.crew, this.job, call.stored, this.updates);
      this.friend = call.friend;
      this.ladder = call.ladder;
      this.flames = call.flames;
      this.people = call.people;
      this.balcony = call.balcony;
    }
    this.help = partnerActions(this.scene, this.partner, this.ladder, this.updates);
    this.listen(walkButton);
  }

  private listen(walkButton?: HTMLButtonElement): void {
    const { signal } = this.stops;
    const { canvas } = this;
    let dragged = false;
    const down = (e: PointerEvent) => {
      if (!this.active) return;
      if (this.tapEquipment(e) || this.extra.waiting(this.job)) return;
      this.touching = e.pointerId;
      if (this.thumb && this.job.mode !== 'spray') {
        dragged = false;
        this.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } else this.point(e);
    };
    const move = (e: PointerEvent) => {
      if (this.touching !== e.pointerId || !this.active) return;
      const { stick } = this;
      if (!stick) return this.point(e);
      const [dx, dy] = [e.clientX - stick.x, e.clientY - stick.y];
      const distance = Math.hypot(dx, dy);
      if (distance > STICK * 0.25) dragged = true;
      const size = Math.max(STICK, distance);
      Object.assign(stick, { dx: (dx / size) * STICK, dy: (dy / size) * STICK });
    };
    canvas.addEventListener('pointerdown', down, { signal });
    canvas.addEventListener('pointermove', move, { signal });
    // A thumb drag may start right on the arrow. Only a tap should start automatic walking.
    if (this.thumb && walkButton) {
      walkButton.addEventListener('pointerdown', down, { signal });
      walkButton.addEventListener('pointermove', move, { signal });
      walkButton.addEventListener(
        'click',
        (e) => {
          if (dragged && e.detail > 0) e.stopImmediatePropagation();
        },
        { signal, capture: true },
      );
    }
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
  activate?: () => void;
  private demoUntil = 0;
  private restoreMove = 'idle';
  private entry = 0;
  private assistance = new Vector3();
  private rail = new Vector3();
  showHow(id: StepId) {
    if (!this.demoUntil) this.restoreMove = this.partner.rest.move;
    this.demoUntil = 1.9;
    this.partner.attention = this.crew;
    this.partner.rest.face = Math.atan2(
      this.crew.position.x - this.partner.position.x,
      this.crew.position.z - this.partner.position.z,
    );
    this.partner.rest.move = id === 'bags' || id === 'load' ? 'lift' : id === 'aid' ? 'kneel' : 'use';
  }
  private hitPoint = new Vector3();
  private touchRay = new Raycaster();
  private touchXY = new Vector2();
  private impact = new Vector3();
  private wallPlane = new Plane(new Vector3(0, 0, 1), -WALL_Z);
  /** Shared by the hit test and dialogue layout so a caption cannot
   * intercept taps on the equipment or person needing help. */
  toolPoint(): { x: number; y: number } | undefined {
    const job = this.job,
      step = current(job);
    const project = (x: number, y: number, z: number) => {
      const p = this.hitPoint.set(x, y, z).project(this.camera);
      return { x: ((p.x + 1) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2 };
    };
    if (this.extra.waiting(job)) {
      const target = this.extra.location(job);
      return target && project(...target);
    }
    if (!step || !this.isNear() || !this.activate || (job.hard && (step.id === 'bags' || step.id === 'load'))) return;
    const targets: Partial<Record<StepId, [number, number, number]>> = {
      off: [DOOR.x, DOOR.y + 0.8, DOOR.z],
      close: [DOOR.x, DOOR.y + 0.8, DOOR.z],
      ramp: [-5, 1.45, 1.15],
      on: [-10.5, 1, 4.65],
      door: [3.2, 0.85, -1.6],
      help: [3.22, 1.15, -1.65],
      save: [this.balcony?.x ?? -1.25, (this.balcony?.y ?? 4) + 1, this.balcony?.z ?? WALL_Z],
      bucket: [BUCKET.x, 1, BUCKET.z],
      aid: [SEAT.x, 1, SEAT.z],
    };
    const target = targets[step.id] ?? ([step.at.x, 1.28, step.at.z - 0.5] as [number, number, number]);
    return project(...target);
  }
  private tapEquipment(e: PointerEvent) {
    const point = this.toolPoint();
    if (!point || Math.abs(point.x - e.clientX) >= 82 || Math.abs(point.y - e.clientY) >= 82) return false;
    if (this.extra.waiting(this.job)) return this.extra.tapTool(this.job);
    this.activate?.();
    return true;
  }
  private point(e: PointerEvent): void {
    const ray = this.touchRay;
    ray.setFromCamera(
      this.touchXY.set((e.offsetX / this.canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / this.canvas.clientHeight) * 2),
      this.camera,
    );
    const hit = this.impact;
    if (this.job.mode === 'spray') {
      if (ray.ray.intersectPlane(this.wallPlane, hit)) this.job.aim = { x: hit.x, y: Math.max(0.3, hit.y) };
    } else if (this.job.mode === 'walk') {
      const target = current(this.job)?.at;
      if (target) {
        const screen = this.hitPoint.set(target.x, 1, target.z).project(this.camera);
        if (
          Math.abs(((screen.x + 1) * innerWidth) / 2 - e.clientX) < 70 &&
          Math.abs(((1 - screen.y) * innerHeight) / 2 - e.clientY) < 100
        ) {
          if (
            e.type === 'pointerdown' &&
            this.isNear() &&
            !this.extra.waiting(this.job) &&
            !(this.job.hard && ['bags', 'load'].includes(current(this.job)!.id))
          )
            this.activate?.();
          else this.job.to = { ...target };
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
      if (dt > 0 && job.mode === 'watch' && (step?.id === 'bucket' || step?.id === 'save'))
        sounds.hydraulics(step.id === 'bucket' ? -0.36 : 0.23);
      if (dt > 0 && job.mode === 'spray' && job.aim) sounds.pumping();
      if (dt > 0 && job.mode === 'watch' && (step?.id === 'ramp' || step?.id === 'bags')) sounds.rollingCart();
      const count = job.count;
      const waiting = this.extra.waiting(job);
      this.extra.update(job, dt);
      const done = waiting ? null : stepJob(job, dt, push);
      if (working && job.count > count && (step?.id === 'bags' || step?.id === 'load')) sounds.conveyor();
      if (working && job.count > count && step?.id === 'bags') this.airfield!.bagToCart(job.count - 1);
      if (working && job.count > count && step?.id === 'load') this.airfield!.bagToBelt(job.count - 1);
      if (done) this.finished(done);
      this.work(seconds);
    }
    if (!this.active) this.stick = null;
    this.ladder?.update(dt);
    const step = current(job);
    if (this.active && this.seen !== job.index) {
      this.demoUntil = 0;
      this.seen = job.index;
      if (step) this.help(step);
    }
    const aboard = this.aboard();
    if (aboard) crew.position.copy(this.ladder!.standAt(-1));
    else crew.position.set(job.x, 0, job.z);
    // Step down from the curb-side cab, without delaying the first tap.
    this.entry = job.moving || job.index !== 0 || calm() || job.kind === 'airport' ? 1 : Math.min(1, this.entry + dt * 0.68);
    if (this.entry < 1) {
      const u = this.entry * this.entry * (3 - 2 * this.entry);
      crew.position.set(
        -11.09 + (job.x + 11.09) * u,
        0.67 * Math.max(0, 1 - 5 * this.entry),
        -0.91 + (job.z + 0.91) * Math.min(1, this.entry * 2),
      );
      crew.face = 1.36 * Math.min(1, this.entry * 3);
    }
    if (job.moving) crew.face = job.face;
    if (aboard && job.mode !== 'act') crew.face = step?.id === 'save' && job.mode === 'watch' ? 0.4 : Math.PI;
    if (job.mode === 'act' && step) this.faceWork(step.id);
    if (job.mode === 'spray') crew.face = job.aim ? Math.atan2(job.aim.x - job.x, WALL_Z - job.z) : Math.PI;
    // The job is done, so they turn to the child and wave.
    crew.gesture = job.mode === 'done' ? 'wave' : 'idle';
    if (job.mode === 'done') crew.face = 0;
    crew.play(
      job.moving || this.entry < 1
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
    if (this.partner.attention && !this.partner.attention.userData.fixed && !(this.partner.attention as Person).talking)
      this.partner.attention = undefined;
    if (this.crew.attention && !(this.crew.attention as Person).talking) this.crew.attention = undefined;
    if (this.friend)
      this.friend.gesture =
        job.mode === 'done'
          ? 'wave'
          : aboard && step?.id === 'save' && job.mode === 'watch'
            ? 'hold'
            : this.balcony && !this.follows && !this.safe
              ? 'wave'
              : 'idle';
    if (this.demoUntil > 0) {
      this.demoUntil = Math.max(0, this.demoUntil - dt);
      if (!this.demoUntil) this.partner.rest.move = this.restoreMove;
    }
    this.partner.gesture =
      this.demoUntil > 0
        ? 'idle'
        : job.mode === 'done'
          ? 'wave'
          : job.mode === 'walk' && job.time > 4 && !this.isNear()
            ? 'point'
            : 'idle';
    if (this.partner.gesture === 'point' && step)
      this.partner.rest.face = Math.atan2(step.at.x - this.partner.position.x, step.at.z - this.partner.position.z);
    this.partner.update(dt);
    if (!this.aboard() && this.partner.position.distanceToSquared(crew.position) < 0.39) {
      const delta = this.partner.position.x < crew.position.x ? -1 : 1;
      this.partner.position.x += delta * Math.min(0.6, dt * 2.7);
    }
    for (const p of this.people) {
      if (!p.visible) continue;
      const queued =
        job.kind === 'airport' &&
        p.path.length &&
        this.people.some((other) => {
          if (p === other || !other.visible || !other.path.length || p.position.distanceToSquared(other.position) > 0.52) return false;
          const point = p.path[0]!;
          return (
            (point.x - p.position.x) * (other.position.x - p.position.x) +
              (point.z - p.position.z) * (other.position.z - p.position.z) >
            0.03
          );
        });
      if (!queued && p.path.length) {
        passBy(p, crew, dt);
        passBy(p, this.partner, dt);
        for (const other of this.people) if (!other.path.length) passBy(p, other, dt);
      }
      p.update(queued ? 0 : dt);
    }
    if (this.friend) {
      this.friend.concern = !this.follows && !this.safe && job.mode !== 'done' && !aboard;
      this.friend.update(dt);
      if (this.follows && this.friend.position.distanceTo(crew.position) < 1.29 && job.mode !== 'act') {
        this.assistance.lerpVectors(this.friend.position, crew.position, 0.5);
        this.assistance.y += 0.98;
        crew.reachFor('L', this.assistance);
        this.friend.reachFor('R', this.assistance);
      }
    }
    for (const update of this.updates) update(seconds, dt);
    this.flames.forEach((f, n) => {
      f.visible = !!job.fires[n];
      if (!f.visible) return;
      f.life = job.fires[n]!.life;
      f.update(seconds);
    });

    this.marker.visible = job.mode === 'walk' && !!step && !this.extra.waiting(job);
    if (step) this.marker.position.set(step.at.x, 0, step.at.z);
    const pulse = calm() ? 0 : Math.sin(seconds * 4);
    this.marker.children[0]!.scale.setScalar(1 + pulse * 0.08);
  }
  frame(renderer: WebGLRenderer, seconds: number, dt: number, aspect: number): void {
    this.advance(seconds, dt);
    this.framing.update(
      dt,
      aspect,
      this.camera,
      this.job,
      this.extra,
      this.aboard(),
      this.ladder,
      this.truck,
      this.balcony,
      this.bucketView,
      this.wide,
    );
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
    if (one) {
      one.talking = seconds;
      for (const listener of [this.partner, this.crew, this.friend])
        if (listener) listener.attention = listener !== one ? one : undefined;
    }
  }

  private speaker(who: Speaker): Person | null {
    if (who === 'hero' || who === 'crew') return this.crew;
    if (who === 'partner' || who === 'loader') return this.partner;
    if (who === 'pilot') return this.airfield?.pilot ?? null;
    return this.friend;
  }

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
        return this.tools!.takeHose();
      case 'tool':
        return this.tools!.takeTool();
      case 'tank':
        return this.tools!.wearTank();
      case 'bucket':
        this.ladder?.moveTo(new Vector3(this.balcony!.x, this.balcony!.y, this.balcony!.z + 1.55));
        return;
      case 'save':
        return this.comeDown();
      case 'spray':
        for (const f of this.flames) f.life = 0;
        this.tools!.dropTools();
        return;
      case 'door':
        // The driver is there as soon as the door is open, sitting sideways on the seat.
        this.friend = new Person('man', 3, -1.86);
        this.friend.rest = { move: 'sit', face: 0 };
        this.scene.add(this.friend);
        return this.tools!.dropTools();
      case 'help':
        // On the balcony calls nobody has to be helped out of a car.
        if (this.job.kind === 'crash') this.friend?.go([{ x: 2.2, z: -0.9 }]);
        this.follows = true;
        return;
      case 'seat':
        this.tools!.takeOffTank();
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
          friend.rest.move = 'idle';
          t = -1;
        }
        return;
      }
      t = Math.min(1, t + dt * 0.8);
      const dest = this.ladder!.standAt(1, this.rail);
      const step = current(this.job);
      const out =
        step?.id === 'save' && this.job.mode === 'watch'
          ? Math.max(0, Math.min(1, (this.job.time - (step.watch ?? 7) + 0.96) / 0.96))
          : 0;
      friend.position.lerpVectors(from, dest, t * t * (3 - 2 * t));
      friend.position.y += Math.sin(t * Math.PI) * 0.16;
      if (t < 1) {
        this.assistance.lerpVectors(this.crew.position, friend.position, 0.5);
        this.assistance.y += 1.17;
        this.crew.reachFor('L', this.assistance);
        friend.reachFor('R', this.assistance);
      } else if (out > 0) {
        const s = out * out * (3 - 2 * out);
        friend.position.x += (BUCKET.x + 0.9 - friend.position.x) * s;
        friend.position.z += (BUCKET.z + 1.1 - friend.position.z) * s;
        friend.position.y = friend.position.y * (1 - s) + 0.09 * Math.sin(out * Math.PI);
        this.assistance.lerpVectors(this.partner.position, friend.position, 0.5);
        this.assistance.y += 1.08;
        this.partner.reachFor('R', this.assistance);
        friend.reachFor('L', this.assistance);
      } else {
        const bucket = this.ladder!.bucket;
        friend.reachFor('R', bucket.localToWorld(this.rail.set(0.16, 1, 0.47)));
        friend.reachFor('L', bucket.localToWorld(this.rail.set(0.62, 1, 0.47)));
      }
      // Through `rest`, because the person settles into that on every frame.
      friend.rest.move = t < 1 || out > 0 ? 'walk' : 'idle';
      if (t < 1 || sent) return;
      sent = true;
      this.partner.go(
        [
          { x: -3.3, z: 1.06 },
          { x: BUCKET.x + 1.74, z: BUCKET.z + 1.14 },
        ],
        'use',
        -1.58,
      );
      this.ladder!.moveTo(new Vector3(BUCKET.x, 0.1, BUCKET.z));
    });
  }

  private sitDown(): void {
    this.follows = false;
    this.safe = true;
    const friend = this.friend!;
    friend.speed = 1.6;
    friend.rest = { move: 'idle' };
    friend.walkTo({ x: SEAT.x + 0.55, z: SEAT.z });
    let seated = false;
    this.updates.push(() => {
      if (seated || friend.path.length) return;
      seated = true;
      friend.position.copy(SEAT);
      friend.rest = { move: 'sit', face: Math.PI / 2 };
    });
  }

  private bandage(): void {
    const wrap = new Mesh(new CylinderGeometry(0.062, 0.056, 0.13, 16), paint('#fbfbf8', 0.95));
    const arm = this.friend!.getObjectByName('DEF-forearmR');
    wrap.position.y = 0.12;
    arm?.add(wrap);
  }

  private truck: Object3D | null = null;
  private tools?: ReturnType<typeof equipment>;
  private help: ReturnType<typeof partnerActions>;
  dropShadows = (): void => withoutShadows(this.scene);
  restoreShadows = (): void => withShadows(this.scene);
  isNear = (): boolean => isNear(this.job);

  close(): void {
    this.stops.abort();
    disposeScene(this.scene);
  }
}

/** The matching arrow lives in the HUD so it can never be occluded. */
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
  return new Group().add(ring);
}
