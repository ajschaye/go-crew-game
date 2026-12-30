/** The scene at a stop, where the child walks a crew member around. The rules are in job.ts. */
import {
  CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Plane, PointLight, Raycaster,
  RingGeometry, Scene, TorusGeometry, TubeGeometry, Vector2, Vector3, type WebGLRenderer, ConeGeometry, BoxGeometry, type Object3D,
} from 'three';
import type { PersonName } from './assets.ts';
import { vehicle } from './assets.ts';
import { bake } from './bake.ts';
import { sounds } from './audio.ts';
import { Flame, Smoke, Water } from './effects.ts';
import { current, howManyPeople, isNear, type Job, newJob, type Spot, stepJob } from './job.ts';
import type { Weather } from './levels.ts';
import { box, paint, VEHICLES } from './models.ts';
import { Person } from './person.ts';
import { building, cones, ground, hydrant, shopGlass, streetLamp, terminal, trees } from './places.ts';
import { disposeScene, withoutShadows } from './scene.ts';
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
const FOLK: PersonName[] = ['grandma', 'man', 'girl', 'woman', 'grandpa', 'boy'];

export class Arrival {
  job: Job;
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.1, 300);
  private crew: Person;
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
  /** Set while the child is in control. */
  active = false;

  constructor(skin: SkinId, kind: StopKind, level: number, last: boolean, weather: Weather, canvas: HTMLCanvasElement) {
    this.job = newJob(kind, level, last);
    this.canvas = canvas;
    this.weather = weather;
    this.level = level;
    const sun = lightUp(this.scene, weather, { side: 17, ahead: 20, behind: 16 }, 170);
    if (kind === 'airport') sun.position.x = -4;
    this.crew = new Person(skin === 'truck' ? 'firefighter' : 'crew', this.job.x, this.job.z, 0.6);
    this.crew.speed = 0;
    this.marker = makeMarker();
    this.scene.add(this.crew, this.marker);
    if (kind === 'airport') this.airport();
    else this.street(kind);
    this.listen();
  }

  private listen(): void {
    const { signal } = this.stops;
    const { canvas } = this;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this.touching = e.pointerId;
      this.point(e);
    }, { signal });
    canvas.addEventListener('pointermove', (e) => this.touching === e.pointerId && this.active && this.point(e), { signal });
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, (e) => {
      if (this.touching !== e.pointerId) return;
      this.touching = null;
      if (this.job.mode === 'spray') this.job.aim = null;
    }, { signal });
    addEventListener('keydown', (e) => this.keys.add(e.code), { signal });
    addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    addEventListener('blur', () => this.keys.clear(), { signal });
  }

  /** A touch on the ground says where to walk. With the hose on, it says where the water goes. */
  private point(e: PointerEvent): void {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((e.offsetX / this.canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / this.canvas.clientHeight) * 2), this.camera);
    const hit = new Vector3();
    if (this.job.mode === 'spray') {
      if (ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -WALL_Z), hit)) this.job.aim = { x: hit.x, y: Math.max(0.3, hit.y) };
    } else if (this.job.mode === 'walk') {
      // A touch above the horizon means "that way".
      const flat = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), hit) && hit.distanceTo(this.camera.position) < 60;
      this.job.to = flat ? { x: hit.x, z: hit.z } : { x: this.job.x + ray.ray.direction.x * 30, z: this.job.bounds.z0 };
    }
  }

  private pushed(): Spot | null {
    const held = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
    const x = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    const z = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
    return x || z ? { x, z } : null;
  }

  frame(renderer: WebGLRenderer, seconds: number, dt: number, aspect: number): void {
    const { job, crew } = this;
    const push = this.pushed();
    if (this.active) {
      if (job.mode === 'spray' && push) {
        const aim = job.aim ?? { x: job.x, y: 5 };
        job.aim = { x: aim.x + push.x * dt * 7, y: Math.max(0.5, aim.y - push.z * dt * 7) };
      }
      const working = job.mode === 'act';
      const step = current(job);
      const count = job.count;
      const done = stepJob(job, dt, push);
      if (working && job.count > count && step?.id === 'bags') this.moveBag(job.count - 1);
      if (done) this.finished(done);
      this.work(seconds);
    }
    crew.position.set(job.x, 0, job.z);
    if (job.moving) crew.face = job.face;
    const step = current(job);
    if (job.mode === 'act' && step) this.faceWork(step.id);
    if (job.mode === 'spray') crew.face = job.aim ? Math.atan2(job.aim.x - job.x, WALL_Z - job.z) : Math.PI;
    crew.play(job.moving ? 'run' : job.mode === 'act' ? (step!.id === 'aid' ? 'kneel' : step!.id === 'bags' ? 'lift' : 'use') : job.mode === 'spray' ? 'hold' : 'idle', job.moving ? 1.05 : 1);
    crew.update(dt);
    if (this.friend && this.follows) this.follow(this.friend);
    for (const p of this.people) p.update(dt);
    if (this.friend) this.friend.update(dt);
    for (const update of this.updates) update(seconds, dt);
    this.flames.forEach((f, n) => {
      f.life = job.fires[n]!.life;
      f.update(seconds);
    });

    this.marker.visible = job.mode === 'walk' && !!step;
    if (step) this.marker.position.set(step.at.x, 0, step.at.z);
    this.marker.children[1]!.position.y = 2.5 + Math.sin(seconds * 4) * 0.22;
    this.marker.children[0]!.scale.setScalar(1 + Math.sin(seconds * 4) * 0.08);

    this.aimCamera(dt, aspect);
    useSky(renderer, this.scene, this.weather);
    renderer.render(this.scene, this.camera);
  }

  private aimCamera(dt: number, aspect: number): void {
    const { job } = this;
    const [eye, look] = [new Vector3(), new Vector3()];
    // A tall, narrow screen sees less to the sides, so it stands further back.
    const back = aspect < 1.15 ? 1.45 : 1;
    if (job.mode === 'spray') {
      eye.set(2.6, 3.2, 8.4 * back);
      look.set(3.2, 6.5, WALL_Z);
    } else if (job.kind === 'airport') {
      const watching = job.mode === 'watch';
      eye.set((watching ? -9.5 : job.x * 0.75 - 2.2), watching ? 3.6 : 4.1, (watching ? 13.5 : job.z + 8.2) * back);
      look.set(watching ? -9.2 : job.x * 0.85 - 1, 1.7, watching ? 0 : job.z - 3);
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

  private faceWork(id: string): void {
    const at: Record<string, [number, number]> = {
      hose: [-6, -2], tool: [-6, -2], aid: [SEAT.x, SEAT.z], seat: [SEAT.x, SEAT.z], help: this.job.kind === 'fire' ? [0.4, WALL_Z] : [2.9, -3],
      door: [2.9, -3], off: [DOOR.x, 1], close: [DOOR.x, 1], on: [-16, 3], bags: [-5, -3],
    };
    const [x, z] = at[id] ?? [this.job.x, -9];
    this.crew.face = Math.atan2(x - this.job.x, z - this.job.z);
  }

  private follow(friend: Person): void {
    const far = Math.hypot(this.job.x - friend.position.x, this.job.z - friend.position.z);
    if (far > 1.35) {
      const via = { ...this.job, x: friend.position.x, z: friend.position.z, to: { x: this.job.x, z: this.job.z }, mode: 'walk' as const, index: 0 };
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
    sounds.tank();
    switch (id) {
      case 'hose': return this.takeHose();
      case 'tool': return this.takeTool();
      case 'spray':
        for (const f of this.flames) f.life = 0;
        this.dropTools();
        if (current(this.job)?.id === 'help') this.meetFriend('woman', { x: 0.4, z: WALL_Z + 0.4 }, { x: 0.4, z: -6.6 });
        return;
      case 'door': return this.dropTools();
      case 'help':
        if (!this.friend) this.meetFriend('man', { x: 2.7, z: -1.75 }, { x: 2.2, z: -0.9 });
        this.follows = true;
        return;
      case 'seat': return this.sitDown();
      case 'aid': return this.bandage();
      case 'off': return this.getOff();
      case 'on': return this.getOn();
    }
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
    for (const o of this.held) o.removeFromParent();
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
    const hose = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(), new Vector3(0, 0, 1)]), 1, 0.05, 8), cloth);
    hose.castShadow = true;
    hose.frustumCulled = false;
    const water = new Water();
    this.scene.add(hose, water);
    this.held = [nozzle, hose, water];
    const [tip, outlet] = [new Vector3(), new Vector3(-4.7, 0.95, -1.5)];
    this.updates.push((seconds) => {
      if (!hose.parent) return;
      nozzle.getWorldPosition(tip);
      const { x, z } = this.job;
      const flat = tip.distanceTo(outlet) > 0.6
        ? [outlet, new Vector3(-4.2, 0.4, -1.4), new Vector3(-3.5, 0.06, -1), new Vector3((x - 3.5) / 2, 0.06, Math.max(z, -1) + 0.9), new Vector3(x - 0.5, 0.08, z + 0.7), new Vector3(x - 0.18, 0.75, z + 0.2), tip.clone()]
        : [outlet, tip.clone()];
      hose.geometry.dispose();
      hose.geometry = new TubeGeometry(new CatmullRomCurve3(flat), 46, 0.05, 8);
      const { aim } = this.job;
      water.visible = this.job.mode === 'spray' && !!aim;
      if (aim) water.update(seconds, tip, new Vector3(aim.x, aim.y, WALL_Z + 0.15));
    });
  }

  private takeTool(): void {
    // Hydraulic cutters.
    const tool = new Group();
    const [red, steel] = [paint('#b3161c', 0.4), paint('#9aa0a6', 0.3, 0.8)];
    tool.add(box(0.13, 0.36, 0.13, red, 0, 0.1, 0), box(0.05, 0.05, 0.26, paint('#1d1e20'), 0, 0.12, 0.12));
    for (const side of [-1, 1]) {
      const blade = box(0.035, 0.3, 0.06, steel, side * 0.05, 0.4, 0);
      blade.rotation.z = -side * 0.28;
      tool.add(blade);
    }
    const baked = bake(tool);
    baked.position.set(0, 0.08, 0.05);
    this.crew.hand('R').add(baked);
    this.held = [baked];
  }

  private street(kind: 'fire' | 'crash'): void {
    const { weather } = this;
    const night = weather === 'night';
    const look = { night, glass: shopGlass(night) };
    const row = new Group();
    const parts = new Group();
    const rand = random(this.level * 7 + (kind === 'fire' ? 1 : 2));
    // Buildings are made for the right side of a street. Turned round, they stand across the view.
    const front = -WALL_Z;
    building(row, parts, 1, front, 10, 12.5, 4, kind === 'fire' ? 0 : 4, look, rand);
    building(row, parts, 1, front, -2.5, 12.5, 5, 1, look, rand);
    building(row, parts, 1, front, -15, 15, 6, 2, look, rand);
    building(row, parts, 1, front, 22.5, 12.5, 5, 4, look, rand);
    building(row, parts, 1, front, 35, 12.5, 11, 3, look, rand);
    row.add(bake(parts));
    row.rotation.y = Math.PI / 2;
    const wet = weather === 'rain' ? 0.28 : 0.93;
    this.scene.add(row,
      ground('asphalt', 90, 40, 7, 0, 0, 15.4, { normal: true, roughness: wet }), ground('paving', 90, 3.6, 5, 0, 0.12, -6.2, { normal: true, roughness: wet + 0.05 > 1 ? 0.9 : wet }));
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
    const [red, blue] = [new PointLight('#ff2a1a', 0, 16, 1.6), new PointLight('#2a4bff', 0, 16, 1.6)];
    red.position.set(-10.5, 3.6, -0.6);
    blue.position.set(-5.4, 2.6, -0.6);
    this.scene.add(red, blue);
    this.updates.push((seconds) => {
      const on = Math.floor(seconds * 3.2) % 2;
      red.intensity = on ? (night ? 40 : 11) : 0;
      blue.intensity = on ? 0 : night ? 40 : 11;
    });
    if (night) {
      const lampLight = new PointLight('#ffd9a0', 70, 26, 1.5);
      lampLight.position.set(1.5, 7, 3.5);
      this.scene.add(lampLight);
    }
    this.watchers(kind);
    if (kind === 'fire') this.fire();
    else this.crash();
  }

  /** Neighbours who watch from a safe place. */
  private watchers(kind: 'fire' | 'crash'): void {
    const spots: [PersonName, number, number][] = kind === 'fire' ? [['grandpa', 9.4, -3.4], ['girl', 10.2, -2.9]] : [['grandma', 8.6, -5.3], ['boy', 9.5, -5.1]];
    this.people = spots.map(([name, x, z]) => new Person(name, x, z, kind === 'fire' ? -2.2 : -1.1));
    this.scene.add(...this.people);
  }

  private fire(): void {
    this.flames = this.job.fires.map((fire, n) => {
      const flame = new Flame(2, n + 1, 4);
      flame.position.set(fire.x, fire.y - 0.15, WALL_Z + 0.3);
      this.scene.add(flame);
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

  private crash(): void {
    const one = vehicle('sedan', ['paint'], '#27507f');
    one.position.set(3.3, 0, -2.62);
    one.rotation.y = Math.PI / 2;
    const two = vehicle('suv', ['paint'], '#c9ccce');
    two.position.set(-0.55, 0, -3.8);
    two.rotation.y = -0.62;
    const smoke = new Smoke(8, 0.55, '#c3c8cc');
    smoke.position.set(1.1, 0.95, -2.7);
    this.scene.add(one, two, smoke, cones([[-2.6, 0.6], [0.2, 0.9], [5.9, 0.7], [7.2, -1.4]]));
    this.updates.push((seconds) => smoke.update(seconds, 0.55));
    // Bits of lamp and bumper on the road. None are red, which could look like blood.
    const bits = new Group();
    const rand = random(8);
    for (let n = 0; n < 26; n++) {
      const bit = box(0.05 + rand() * 0.1, 0.02, 0.04 + rand() * 0.08, paint(['#1b1c1e', '#e08a1e', '#d7dbde'][n % 3]!, 0.4), 0.7 + (rand() - 0.5) * 2.6, 0.02, -2 + (rand() - 0.5) * 2.6);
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
      if (this.job.index > 1) open = Math.min(1, open + dt * 1.6);
      door.rotation.y = -1.25 * open * (2 - open) + (cutting ? Math.sin(seconds * 40) * 0.012 : 0);
    });
  }

  private planeDoor = 0;
  private bags: Mesh[] = [];
  private cart = new Vector3(-2.5, 0.62, 4.3);

  private airport(): void {
    const { scene } = this;
    const white = paint('#dcdedd', 0.9);
    const yellow = paint('#d8a51c', 0.9);
    scene.add(
      ground('asphalt', 130, 60, 9, 0, 0, 0, { normal: true, color: '#d9dbdd', roughness: this.weather === 'rain' ? 0.3 : 0.93 }),
      ground('grass', 260, 90, 12, 0, -0.02, -75, { color: '#a9c27c' }), terminal(-25, -7, -Math.PI / 2),
    );
    const lines = new Group();
    lines.add(box(60, 0.015, 0.16, yellow, 6, 0.01, PLANE_Z), box(0.16, 0.015, 16, white, -14.8, 0.01, 2), box(0.16, 0.015, 9, yellow, -11, 0.01, PLANE_Z));
    for (let x = -15; x < 6; x += 1.4) lines.add(box(0.7, 0.015, 0.14, white, x, 0.01, 8));
    scene.add(bake(lines));
    const far = VEHICLES.plane();
    far.position.set(22, 0, -34);
    far.rotation.y = 1.1;
    far.scale.setScalar(PLANE_SIZE);
    const plane = VEHICLES.plane();
    plane.scale.setScalar(PLANE_SIZE);
    plane.position.set(0, 0, PLANE_Z);
    plane.rotation.y = Math.PI / 2;
    scene.add(far, plane);

    // The way in: a dark opening, and a door that slides forward along the body.
    const curve = (paintwork: MeshStandardMaterial, lift: number, wide: number) => {
      const shell = new CylinderGeometry(0.8 * PLANE_SIZE + lift, 0.8 * PLANE_SIZE + lift, wide, 24, 1, true, -0.36, 0.98).rotateZ(Math.PI / 2);
      return new Mesh(shell, paintwork);
    };
    const middle = 1.75 * PLANE_SIZE;
    const opening = curve(new MeshStandardMaterial({ color: '#2b2723', roughness: 1, emissive: '#ffcf8a', emissiveIntensity: 0.12, side: DoubleSide }), 0.03, 0.92);
    opening.position.set(DOOR.x, middle, PLANE_Z);
    const door = curve(new MeshStandardMaterial({ color: '#e9ebed', roughness: 0.35, side: DoubleSide }), 0.06, 0.98);
    door.position.copy(opening.position);
    const hold = curve(new MeshStandardMaterial({ color: '#1c1d1f', roughness: 1, side: DoubleSide }), 0.03, 1.5);
    hold.position.set(-5, middle, PLANE_Z);
    hold.rotation.x = 1.02;
    hold.scale.setScalar(1);
    scene.add(opening, door, hold);
    this.updates.push((_, dt) => {
      const want = this.job.index === 0 && this.job.mode !== 'watch' ? 0 : this.job.mode === 'done' ? 0 : 1;
      this.planeDoor += Math.sign(want - this.planeDoor) * Math.min(Math.abs(want - this.planeDoor), dt * 1.4);
      door.position.x = DOOR.x - this.planeDoor * 1.02;
      door.scale.setScalar(1);
    });
    scene.add(stairs());

    // Baggage cart, and the bags still in the plane.
    const cart = new Group();
    const [frame, tyre] = [paint('#d3a017', 0.5), paint('#151617', 0.9)];
    cart.add(box(2, 0.1, 1.2, frame, 0, 0.5, 0), box(0.08, 0.7, 1.2, frame, 0.98, 0.85, 0), box(0.08, 0.7, 1.2, frame, -0.98, 0.85, 0), box(0.9, 0.05, 0.06, frame, -1.4, 0.42, 0));
    for (const x of [-0.7, 0.7]) for (const z of [-0.5, 0.5]) {
      const wheel = new Mesh(new CylinderGeometry(0.22, 0.22, 0.12, 18).rotateX(Math.PI / 2), tyre);
      wheel.position.set(x, 0.22, z);
      cart.add(wheel);
    }
    const made = bake(cart);
    made.position.set(this.cart.x, 0, this.cart.z);
    scene.add(made, cones([[-10.8, 5.6], [-1, 0.4], [-11.2, 0.6]]));
    this.bags = ['#8c2f39', '#2c5f7c', '#3c3f45'].map((colour, n) => {
      const bag = new Mesh(new BoxGeometry(0.62, 0.42, 0.26), paint(colour, 0.6));
      const strap = new Mesh(new BoxGeometry(0.06, 0.43, 0.27), paint('#1b1c1e', 0.8));
      strap.position.x = 0.14;
      const grip = new Mesh(new TorusGeometry(0.07, 0.016, 8, 14, Math.PI), paint('#1b1c1e', 0.8));
      grip.position.y = 0.21;
      bag.add(strap, grip);
      bag.castShadow = true;
      bag.position.set(-5.4 + n * 0.42, middle - 1.42, PLANE_Z + 1);
      bag.visible = false;
      return bag;
    });
    scene.add(...this.bags);
    const pilot = new Person('pilot', -9.5, 3.7, 0.5);
    this.people.push(pilot);
    scene.add(pilot);
  }

  private moveBag(n: number): void {
    const bag = this.bags[n];
    if (!bag) return;
    bag.visible = true;
    const from = bag.position.clone();
    const to = new Vector3(this.cart.x - 0.55 + n * 0.55, this.cart.y + 0.18, this.cart.z);
    let t = 0;
    this.updates.push((_, dt) => {
      if (t >= 1) return;
      t = Math.min(1, t + dt * 1.1);
      bag.position.lerpVectors(from, to, t).y += Math.sin(t * Math.PI) * 1.1;
      bag.rotation.y = t * Math.PI * 0.5;
    });
  }

  private passenger(name: PersonName, start: { x: number; y?: number; z: number }, wait: number, path: { x: number; y?: number; z: number }[], hurry = 0): void {
    const p = new Person(name, start.x, start.z);
    p.position.y = start.y ?? 0;
    p.visible = false;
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
        { ...DOOR, z: DOOR.z + 0.55 }, { x: DOOR.x, y: 0, z: STAIR_END }, { x: DOOR.x - 0.5, z: 4.7 }, { x: -12, z: 5 + (n % 2) * 0.6 }, { x: -18.6, z: 2 + (n % 3) },
      ]);
    }
  }

  private getOn(): void {
    const folk = [...FOLK].reverse();
    for (let n = 0; n < howManyPeople(this.level); n++) {
      this.passenger(folk[n % folk.length]!, { x: -18.4, z: 2 + (n % 3) }, 0.1 + n * 1.05, [
        { x: -12, z: 4.9 + (n % 2) * 0.4 }, { x: DOOR.x - 0.3, z: 4.5 }, { x: DOOR.x, y: 0, z: STAIR_END }, { ...DOOR, z: DOOR.z + 0.55 }, { ...DOOR, z: DOOR.z - 0.7 },
      ], 0.6);
    }
  }

  dropShadows = (): void => withoutShadows(this.scene);
  isNear = (): boolean => isNear(this.job);

  close(): void {
    this.stops.abort();
    disposeScene(this.scene);
  }
}

function tubeAt(r0: number, r1: number, length: number, colour: string, roughness: number): Mesh {
  return new Mesh(new CylinderGeometry(r0, r1, length, 14), paint(colour, roughness, 0.5));
}

/** A glowing ring on the ground with an arrow over it. */
function makeMarker(): Group {
  const bright = new MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.95, side: DoubleSide, toneMapped: false, depthWrite: false });
  const ring = new Group();
  const [outer, inner] = [new Mesh(new RingGeometry(0.62, 0.8, 40).rotateX(-Math.PI / 2), bright), new Mesh(new RingGeometry(0, 0.6, 40).rotateX(-Math.PI / 2), bright.clone())];
  inner.material.opacity = 0.28;
  ring.add(outer, inner);
  ring.position.y = 0.16;
  const arrow = new Mesh(new ConeGeometry(0.3, 0.55, 20).rotateX(Math.PI), new MeshStandardMaterial({ color: '#ffc400', emissive: '#ffb300', emissiveIntensity: 0.9, roughness: 0.4 }));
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
    for (let n = 0; n <= 6; n++) g.add(box(0.035, 0.9, 0.035, rail, x, DOOR.y * (1 - n / 6) + 0.42, top + ((STAIR_END - top) * n) / 6));
  }
  g.add(box(1.35, 0.08, 1, tread, 0, DOOR.y - 0.04, top - 0.45), box(1.5, 0.16, 3.2, steel, 0, 0.32, 1.2));
  for (const x of [-0.7, 0.7]) for (const z of [0, 2.3]) {
    const wheel = new Mesh(new CylinderGeometry(0.24, 0.24, 0.16, 16).rotateZ(Math.PI / 2), paint('#151617', 0.9));
    wheel.position.set(x, 0.24, z);
    g.add(wheel);
  }
  const made = bake(g);
  made.position.x = DOOR.x;
  return made;
}
