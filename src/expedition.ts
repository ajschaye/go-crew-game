import { Walkabout } from './walkabout.ts';
import { companionSeat, finishDeck } from './cab.ts';
import { instruments } from './vehicles.ts';
import {
  Group,
  Mesh,
  HemisphereLight,
  PointLight,
  PerspectiveCamera,
  Raycaster,
  Scene,
  TorusGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { bake, glow } from './bake.ts';
import { buoy, wash, waterfront } from './port.ts';
import { boatModel, heliModel } from './fleet.ts';
import { box, lettering, paint, VEHICLES } from './models.ts';
import { cat, cylinder, depot, gold, navy, red, silver, white } from './depot.ts';
import { Person } from './person.ts';
import { lightUp, useSky } from './sky.ts';
import { seaSurface } from './tide.ts';
import { Drill } from './drill.ts';
import { MarineEquipment } from './marine.ts';
import { Highlights } from './replay.ts';
import { patrols, directions, heading, taskName, type Call } from './patrol.ts';
import { drops, disposeScene, withoutShadows, withShadows } from './scene.ts';
import { airTank, hoseRoll, suitcase, trolley } from './gear.ts';
import type { Expedition } from './base.ts';
import { h } from './dom.ts';
import { tags } from './missions.ts';
import { action } from './controls.ts';
import { ambience, quiet, radio, sounds } from './audio.ts';
import type { Steering } from './input/steering.ts';
import { random } from './traffic.ts';
import { calm } from './crew.ts';
import { keepAwake } from './awake.ts';

type Options = {
  where: Expedition;
  canvas: HTMLCanvasElement;
  ui: HTMLElement;
  steering: Steering;
  home: () => void;
  route: number;
  hard: boolean;
  again: (route: number) => void;
  rescued: (call: Call) => void;
  complete: (photo?: string) => void;
};
/** Side missions have their own rules, so a harbor rescue cannot change campaign progress. */
export class Outing {
  drive = { x: 0 };
  arrival = null;
  private scene = new Scene();
  private camera = new PerspectiveCamera(52, 1, 0.1, 260);
  get phaseName() {
    return this.o.where;
  }
  private o: Options;
  private craft = new Group();
  private target = new Group();
  private water?: ReturnType<typeof seaSurface>;
  private walking: Person | null = null;
  private visitors: Person[] = [];
  private get visitor() {
    return this.visitors[Math.min(this.stage, 2)]!;
  }
  private get course() {
    return patrols[this.o.route - 1]!;
  }
  private get call() {
    return this.course.calls[Math.min(2, this.stage)]!;
  }
  private equipment?: MarineEquipment;
  private rain?: ReturnType<typeof drops>;
  private highlights = new Highlights();
  private nextSound = 0;
  private raft = new Group();
  private drift = 0;
  private beacon = new Group();
  private world = new Group();
  private sign = h('div', { class: 'status' });
  private task = h('div', { class: 'task' });
  private panel = h('div', { class: 'panel small' });
  private signal = new AbortController();
  private paused = false;
  private ended = false;
  private clock = 0;
  private stage = 0;
  private get label() {
    return (this.stage + this.o.route) % tags.length;
  }
  private choosing = false;
  private reached = false;
  private rescueTime = 0;
  private rotor?: Group;
  private cable = new Group();
  private ring = buoy();
  private foam?: ReturnType<typeof wash>;

  private tail?: Group;
  private drill?: Drill;
  private room?: Walkabout;
  private visit = 0;
  private points: Vector3[] = [];
  private collected = new Set<number>();
  private goal = new Vector3(0, 0, 4);
  private cockpit = false;
  private forward = 0;
  private get heli() {
    return this.o.where === 'helicopter';
  }
  constructor(o: Options) {
    this.o = o;
    lightUp(this.scene, this.course.weather, { side: 18, ahead: 28, behind: 12 }, 155);
    this.sign.classList.add('repeat');
    this.sign.onclick = () => radio(this.sign.textContent ?? '');
    this.panel.hidden = true;
    this.task.classList.add('outing');
    const hud = h(
      'div',
      { class: 'hud' },
      action('Back', o.home, 'plain'),
      this.sign,
      action('Stop', () => this.pause(), 'red'),
    );
    o.ui.replaceChildren(hud, this.task, this.panel);
    this.scene.add(this.world, this.craft, this.target);
    if (o.where === 'station' || o.where === 'terminal') this.visitDepot(o.where === 'terminal');
    else this.harbor();
    void keepAwake(true);
  }
  private tell(words: string) {
    this.sign.textContent = words;
    radio(words);
  }
  private seated = false;
  private seat?: (on: boolean, dt?: number) => void;
  private lookingRight = false;
  private glance = 0;
  private visitDepot(airport: boolean) {
    const g = this.world;
    const floor = box(200, 0.2, 160, paint('#748593'), 0, -0.1, 0);
    floor.receiveShadow = true;
    const building = depot(airport);
    building.position.z = -2;
    g.add(building, floor);
    const ride = airport ? VEHICLES.plane() : VEHICLES.truck();
    if (!airport) finishDeck(ride);
    ride.rotation.y = Math.PI / 2;
    ride.position.z = airport ? -3.22 : -2;
    if (airport) ride.scale.setScalar(0.79);
    g.add(ride);
    this.scene.add(this.camera);
    const show = instruments(this.camera, !airport);
    const state = { sideSpeed: 0, speed: 0, level: { speed: 1, weather: 'day' as const } };
    const interior = new Group();
    const partner = new Person(airport ? 'pilot' : 'partner');
    const otherSeat = companionSeat(!airport);
    const ownSeat = companionSeat(!airport);
    otherSeat.position.set(1.16, 0, 0.02);
    partner.position.set(1.16, -0.99, -0.34);
    partner.sitInCab(-2.04);
    const lining = paint('#354456');
    const rim = paint(airport ? '#dde2eb' : '#ae2328');
    interior.add(
      box(0.12, 0.78, 1.79, lining, 1.62, -0.69, -0.37),
      box(0.15, 0.083, 1.79, rim, 1.62, -0.3, -0.37),
      box(0.16, 0.12, 1.79, lining, 1.62, 0.56, -0.37),
      box(0.1, 0.93, 0.09, lining, 1.62, 0.11, -1.2),
      box(0.1, 0.93, 0.19, lining, 1.62, 0.11, 0.44),
      box(2.7, 1.84, 0.06, lining, 0.65, -0.16, 0.58),
      box(2.7, 0.05, 1.99, lining, 0.65, 0.62, -0.36),
    );
    const dome = new PointLight('#ffdfbf', 1.7, 2.8, 1.4);
    dome.position.set(0.29, 0.39, -0.83);
    interior.add(otherSeat, ownSeat, partner, dome, new HemisphereLight('#fff6ed', '#d6e7ff', 1.48));
    interior.traverse((part) => {
      part.castShadow = false;
      part.receiveShadow = false;
    });
    this.camera.add(interior);
    this.seat = (on, dt = 0) => {
      if (!on) {
        this.lookingRight = false;
        this.glance = 0;
      }
      const turn = this.lookingRight ? 1.32 : 0;
      this.glance += (turn - this.glance) * (calm() ? 1 : 1 - Math.exp(-dt * 7));
      interior.visible = on;
      interior.rotation.y = this.glance;
      partner.gesture = this.lookingRight ? 'wave' : 'idle';
      if (on) partner.update(dt);
      ride.visible = !on;
      show(state, this.clock, on, 0, this.glance);
    };
    this.seat(false);
    const items = airport ? [suitcase('#e94136'), trolley('#fab527'), suitcase('#2465c0')] : [airTank(), hoseRoll(), cat()];
    this.walking = new Person(airport ? 'crew' : 'firefighter', 0, 4);
    this.scene.add(this.walking);
    const search = new Group();
    g.add(search);
    const training = () => {
      this.visit = 0;
      this.seated = false;
      this.seat?.(false);
      this.task.hidden = false;
      this.panel.hidden = true;
      this.ended = false;
      this.o.steering.releaseAll();
      void keepAwake(true);
      search.visible = false;
      this.drill = new Drill(
        g,
        this.walking!,
        airport,
        this.o.hard,
        this.task,
        (s) => this.tell(s),
        (s) => this.finish(s),
      );
    };
    this.train = action(airport ? 'Load the carts' : 'Target practice', training, 'chip', airport ? '🧳' : '🎯');
    this.tell('Find all three • 0 / 3');
    const labels = airport ? ['Bag', 'Cart', 'Lost bag'] : ['Air tank', 'Hose', 'Cat'];
    items.forEach((obj, i) => {
      const x = (i - 1) * 5.1,
        z = i === 1 ? 1.4 : 2;
      obj.position.set(x, i === 1 && airport ? 0 : 0.48, z);
      search.add(obj);
      search.add(box(2.45, 0.66, 0.05, navy, x, 1.62, z - 0.055));
      const word = lettering(labels[i]!, '#fff', 2, 0.43);
      word.position.set(x, 1.62, z);
      const ring = new Mesh(new TorusGeometry(0.85, 0.055, 6, 36), glow('#ffc700'));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.07, z);
      ring.name = 'ring' + i;
      search.add(word, ring);
      this.points.push(new Vector3(x, 0, z + 0.65));
    });
    this.o.canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (this.paused || this.ended) return;
        if (this.room) return this.room.tap(e.clientX, e.clientY, this.camera, this.walking!);
        if (this.drill) return this.drill.tap(e.clientX, e.clientY, this.camera);
        const point = new Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
        const ray = new Raycaster();
        ray.setFromCamera(point, this.camera);
        if (this.seated) {
          this.seated = false;
          this.seat?.(false);
          this.tell('Find all three • ' + this.collected.size + ' / 3');
          return;
        }
        if (ray.intersectObject(ride).length && !ray.intersectObject(search).length) {
          this.seated = true;
          this.seat?.(true);
          this.tell('Tap to step out');
          return;
        }
        const pos = ray.intersectObject(floor)[0]?.point;
        if (!pos) return;
        const nearest = this.points.find((p) => Math.abs(p.x - pos.x) < 1.5 && pos.z < 3.9);
        if (nearest) this.goal.copy(nearest);
        else this.goal.set(Math.max(-6, Math.min(6, pos.x)), 0, Math.max(1.4, Math.min(5, pos.z)));
        this.walking!.walkTo(this.goal);
      },
      { signal: this.signal.signal },
    );
    this.task.append(
      this.train,
      action(
        airport ? 'Cockpit' : 'Climb in',
        () => {
          this.seated = !this.seated;
          this.seat?.(this.seated);
          this.tell(this.seated ? 'Tap to step out' : 'Find all three • ' + this.collected.size + ' / 3');
        },
        'chip',
        airport ? '✈️' : '🚒',
      ),
    );
    this.task.append(
      action(
        'Look around',
        () => {
          if (this.seated) {
            this.lookingRight = !this.lookingRight;
            if (this.lookingRight) radio(airport ? 'Hello, captain!' : 'Ready, partner!');
          } else this.visit = 1 - this.visit;
        },
        'chip',
        '👀',
      ),
    );
    const rooms = new Map<string, Walkabout>();
    const explore = (kind: 'station' | 'terminal' | 'cabin') => {
      const saved = Array.from(this.task.childNodes);
      const old = this.walking!.position.clone();
      const actor = this.walking!;
      const wasSeated = this.seated;
      this.seat?.(false);
      this.seated = false;
      const room = (this.room = rooms.get(kind) ?? new Walkabout(kind));
      rooms.set(kind, room);
      room.group.visible = true;
      this.scene.add(room.group);
      this.world.visible = false;
      actor.position.set(0, 0, 2.76);
      actor.go([], 'idle', Math.PI);
      this.tell('Tap to walk. Pick something to inspect.');
      const exit = () => {
        room.choose(-1, actor);
        this.room = undefined;
        room.group.visible = false;
        this.world.visible = true;
        actor.position.copy(old);
        actor.go([]);
        this.seated = wasSeated;
        this.seat?.(this.seated);
        this.task.replaceChildren(...saved);
        this.tell(this.seated ? 'Tap to step out' : 'Find all three • ' + this.collected.size + ' / 3');
      };
      this.task.replaceChildren(
        action('Outside', exit, 'chip', '‹'),
        ...room.names.map((name, i) => action(name, () => room.choose(i, actor), 'chip', ['①', '②', '③'][i])),
      );
    };
    this.task.append(
      action(airport ? 'Terminal' : 'Gear room', () => explore(airport ? 'terminal' : 'station'), 'chip', airport ? '🎫' : '🧰'),
    );
    if (airport) this.task.append(action('Cabin', () => explore('cabin'), 'chip', '💺'));
  }
  private train?: HTMLButtonElement;
  private harbor() {
    const g = this.world;
    this.water = seaSurface(this.course.weather === 'rain');
    g.add(this.water.surface);
    const night = this.course.weather === 'night';
    const lit = glow('#ffdd8c');
    const port = new Group(),
      rng = random(247);
    for (const side of [-1, 1]) {
      port.add(box(25, 1, 210, navy, side * 33, -0.1, -80));
      for (let i = 0; i < 32; i++) {
        const tall = 3 + rng() * 29,
          x = side * (25 + rng() * 9),
          z = 8 - i * 5.7;
        port.add(box(5, tall, 5, paint(['#627e98', '#c39076', '#d4c8b9'][i % 3]!), x, tall / 2, z));
        for (let j = 1; j < tall; j += 1.6) {
          for (let k = -1; k <= 1; k++) {
            const window = night && (i * 17 + k + Math.round(j * 4)) % 5 < 2 ? lit : navy;
            port.add(box(0.1, 0.72, 1.15, window, x - side * 2.51, j, z + k * 1.55));
          }
        }
        if (i % 3 === 0) {
          port.add(
            box(1.6, 1.2, 1.6, navy, x, tall + 0.56, z),
            cylinder(silver, 0.08, 3, x, tall + 1.5, z),
            box(0.19, 0.21, 0.19, glow('#ff5543'), x, tall + 3.03, z),
          );
        }
        if (i % 3 === 0) port.add(box(8, 0.55, 1.6, paint('#9a7153'), side * 17, 0.45, z));
      }
      for (let j = 0; j < 15; j++) {
        const x = side * 9,
          z = 5 - j * 10;
        port.add(cylinder(side === 1 ? red : gold, 0.52, 1, x, 0.42, z, 0.27), cylinder(white, 0.28, 0.2, x, 0.8, z));
      }
      for (let i = 0; i < 70; i++)
        port.add(box(0.2 + rng() * 1.2, 0.025, 0.075, paint('#75bdc8'), side * rng() * 20, 0.104, 10 - rng() * 152));
    }
    waterfront(port);
    g.add(bake(port));
    this.foam = wash(this.scene, this.heli);
    this.scene.add(this.ring);
    this.craft.add(this.heli ? heliModel() : boatModel());
    this.rotor = this.craft.getObjectByName('rotor') as Group;
    this.tail = this.craft.getObjectByName('tailRotor') as Group;
    const rope = cylinder(this.heli ? navy : gold, 0.035, 1, 0, -0.5, 0);
    this.cable.position.set(this.heli ? 1.09 : 0, this.heli ? 0 : 1, this.heli ? 0 : -2.22);
    this.cable.add(rope);
    this.cable.visible = false;
    this.craft.add(this.cable);
    const raft = new Mesh(new TorusGeometry(1, 0.24, 10, 32), paint('#f15812'));
    raft.rotation.x = -Math.PI / 2;
    this.raft.add(raft, cylinder(navy, 0.95, 0.16, 0, 0, 0));
    this.target.add(this.raft);
    this.visitors = [new Person('woman'), new Person('grandpa'), new Person('man')];
    this.target.add(...this.visitors);
    this.equipment = new MarineEquipment(this.scene, this.target, this.course.weather === 'night');
    if (this.course.weather === 'rain') this.scene.add((this.rain = drops()));
    this.beacon.add(new Mesh(new TorusGeometry(1.24, 0.09, 8, 32), glow('#ffcf23')));
    this.beacon.position.y = 3.4;
    this.target.add(this.beacon);
    this.next();
    void this.o.steering.start().then(() => {
      if (!this.signal.signal.aborted && this.o.steering.mode === 'tilt') void this.o.steering.centreOver(700);
    });
  }
  private next() {
    this.cockpit = false;
    this.target.visible = true;
    this.reached = false;
    this.rescueTime = 0;
    this.forward = 0;
    this.drift = 0;
    this.target.position.set(heading(this.course, this.stage, 0, this.heli), 0.27, -38);
    this.equipment!.setCall(this.call, this.label);
    this.choosing = false;
    this.raft.visible = this.call === 'raft' || this.call === 'pet';
    this.visitors.forEach((v) => (v.visible = false));
    this.world.position.z = this.stage * 34;
    this.beacon.position.y = 2.9;
    this.visitor!.talking = 4;
    this.visitor!.position.set(0, 0, 0);
    this.visitor!.visible = this.call === 'raft';
    this.beacon.visible = true;
    this.tell(directions[this.call] + ' • ' + (this.stage + 1) + ' / 3');
    this.task.replaceChildren(
      action(
        'View',
        () => {
          this.cockpit = !this.cockpit;
        },
        'chip',
        '👀',
      ),
    );
  }
  private seaFrame(dt: number) {
    if (this.rain) {
      this.rain.position.y = -((this.clock * 33) % 12);
      if (dt && this.clock > this.nextSound) {
        sounds.rain();
        this.nextSound = this.clock + 1.05;
      }
    }
    const t = this.clock,
      x = this.drive;
    const steer = this.o.steering.value;
    const move = steer.by === 'place' ? Math.max(-1, Math.min(1, (steer.amount * 5 - x.x) * 2)) : steer.amount;
    if (!this.rescueTime && !this.choosing) x.x = Math.min(5.5, Math.max(-5.5, x.x + move * dt * 6));
    this.forward = Math.min(34, this.forward + dt * (this.o.hard ? 6.4 : 4.8));
    if (!this.rescueTime && !this.ended && !calm() && this.forward < 34) {
      this.drift += dt;
      this.target.position.x = heading(this.course, this.stage, this.drift, this.heli);
    }
    this.world.position.z = Math.min(2, this.stage) * 34 + this.forward;
    this.foam?.(calm() ? 0 : t, x.x, this.forward === 34);
    const at = this.target.position;
    at.z = this.forward - (this.call === 'fire' || this.call === 'supply' ? 39.5 : 38);
    at.y = 0.26 + (calm() ? 0 : Math.sin(t * 3) * 0.06);
    const dy = this.heli ? 5.1 : 0.04;
    this.craft.position.set(x.x, dy + (calm() ? 0 : Math.sin(t * 2) * 0.07), 0);
    this.craft.rotation.z = calm() || this.rescueTime ? 0 : -move * 0.085;
    this.craft.rotation.y = calm() || this.rescueTime ? 0 : -move * 0.11;
    this.beacon.rotation.y = calm() ? 0 : Math.sin(t * 2) * 0.4;
    this.visitor!.update(dt);
    if (this.rotor) {
      this.rotor.rotation.y = calm() ? 0 : t * 23;
      this.tail!.rotation.x = calm() ? 0 : t * 35;
    }
    this.water!.update(calm() ? 0 : t);
    const gap = at.x - x.x;
    if (this.forward === 34 && !this.rescueTime && !this.paused && !this.choosing && !this.ended) {
      const ready = Math.abs(gap) < (this.o.hard ? 1.04 : 1.68);
      if (this.reached !== ready) {
        this.reached = ready;
        this.task.replaceChildren();
        if (ready)
          this.task.append(
            action(
              taskName(this.call, this.heli),
              () => {
                if (this.paused || this.ended) return;
                const begin = () => {
                  this.choosing = false;
                  this.rescueTime = 0.001;
                  this.task.replaceChildren();
                  sounds.gear();
                };
                if (this.call !== 'supply') {
                  begin();
                  return;
                }
                this.choosing = true;
                const mark = tags[this.label]!;
                this.tell('Find the ' + mark + ' crate');
                this.task.replaceChildren(
                  ...tags.map((tag) =>
                    action(
                      tag,
                      () => {
                        if (this.paused || this.ended) return;
                        if (tag === mark) begin();
                        else {
                          sounds.bump();
                          this.tell('Find the ' + mark + ' crate');
                        }
                      },
                      'act',
                    ),
                  ),
                );
              },
              'red big',
            ),
          );
      }
      const prompt = ready
        ? this.call === 'raft'
          ? 'Help them aboard!'
          : taskName(this.call, this.heli)
        : gap < 0
          ? '◀  Left'
          : 'Right  ▶';
      if (this.sign.textContent !== prompt) this.tell(prompt);
    }
    if (!this.ended)
      this.equipment!.update(at, this.craft.position, this.heli, t, Math.min(1, this.rescueTime / 3), this.visitor.position);
    if (this.rescueTime && !this.ended) {
      const u = Math.min(1, (this.rescueTime += dt) / 3);
      const lift = Math.max(0, (u - 0.4) / 0.6);
      this.beacon.visible = false;
      // The boat hauls the ring to its bow. The winch lifts clear before moving in.
      const dst = new Vector3(-gap + (this.heli ? 1.18 : 0), dy - at.y + (this.heli ? -0.5 : 0.76), this.heli ? 4 : 1.6);
      this.visitor!.position.copy(dst).multiplyScalar(lift);
      const cast = Math.min(1, u / 0.4);
      const end = new Vector3(gap, at.y - this.craft.position.y + 0.8, at.z)
        .add(this.visitor!.position)
        .sub(this.cable.position)
        .multiplyScalar(cast);
      if (!this.heli && (this.call === 'raft' || this.call === 'pet')) {
        end.y += Math.sin(cast * Math.PI) * 1.15;
        this.ring.visible = true;
        this.ring.position.copy(this.craft.position).add(this.cable.position).add(end);
      }
      this.cable.visible = this.call === 'raft' || this.call === 'pet';
      this.cable.scale.y = end.length();
      this.cable.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), end.normalize());
      if (u === 1) {
        this.cable.visible = this.ring.visible = this.visitor!.visible = false;
        this.target.visible = false;
        sounds.win();
        this.o.rescued(this.call);
        this.stage++;
        if (this.stage === 3) this.finish(this.o.route === 1 ? 'All three safe!' : 'Patrol complete!');
        else this.next();
      }
    }
    if (this.rescueTime) this.cockpit = false;
    this.craft.visible = !this.cockpit;
    const approach = Math.max(0, (this.forward - 21) / 13);
    this.camera.position.set(
      this.cockpit ? x.x : x.x * 0.62 + approach * 5.8,
      dy + (this.cockpit ? 2 : 6.9 + approach * 2.6),
      this.cockpit ? 1.1 : 11,
    );
    this.camera.lookAt(x.x * 0.85, this.cockpit ? 0 : 1, this.cockpit ? -6 : -7 + approach * 4.1);
    ambience(
      {
        tune: this.paused || this.ended ? null : 'plane',
        engine: {
          kind: this.heli ? 'helicopter' : 'boat',
          speed: this.forward === 34 ? 0.15 : 0.55,
          loud: this.paused || this.ended ? 0 : 0.7,
        },
      },
      t,
    );
  }
  private finish(words: string) {
    this.sign.textContent = '★ ★ ★';
    void keepAwake(false);
    this.ended = true;
    this.panel.hidden = false;
    this.task.hidden = true;
    this.highlights.cut();
    this.o.complete(this.highlights.photo);
    const bonus = this.train && !this.drill ? [this.train] : [];
    const next = this.o.route + 1;
    this.panel.replaceChildren(
      h('h1', {}, words),
      ...bonus,
      ...(!this.walking && next <= patrols.length ? [action('Next', () => this.o.again(next), 'red big', '▶')] : []),
      ...(this.highlights.photo ? [action('Replay', () => this.highlights.show(this.o.ui), 'chip', '▶')] : []),
      action('Again', () => this.o.again(this.o.route), 'chip', '↻'),
      action('Crew Base', this.o.home, 'plain'),
    );
    radio(words);
    sounds.win();
  }
  frame(renderer: WebGLRenderer, _seconds: number, elapsed: number, aspect: number) {
    const dt = this.paused || this.ended ? 0 : Math.min(0.1, elapsed);
    this.clock += dt;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    if (this.walking) {
      const pos = this.walking.position;
      this.walking.update(dt);
      this.drive.x = pos.x;
      this.camera.position.set(this.visit ? pos.x * 0.83 : 0, this.visit ? 3.6 : 7.4, this.visit ? 8 : Math.max(12.8, 14 / aspect));
      this.camera.lookAt(this.visit ? pos.x * 0.83 : 0, 1.1, 0.5);
      if (this.room) {
        this.room.update(dt, this.walking, this.camera, (s) => this.tell(s));
      } else if (this.seated) {
        this.seat?.(true, dt);
        this.camera.position.set(-1, 2, -2);
        const heading = -2.03 + this.glance;
        this.camera.lookAt(-1 + 10 * Math.sin(heading), 1.36, -2 + 10 * Math.cos(heading));
      } else if (this.drill) {
        this.camera.position.set(0, 5.7, Math.max(12.4, 14 / aspect));
        this.camera.lookAt(0, 1.22, 2.34);
        this.drill.update(this.clock, dt);
      } else
        this.points.forEach((p, i) => {
          if (this.collected.has(i) || p.distanceTo(pos) > 0.62) return;
          this.collected.add(i);
          this.world.getObjectByName('ring' + i)!.visible = false;
          sounds.tank();
          this.tell(
            'Found • ' +
              this.collected.size +
              ' / 3 · ' +
              (this.o.where === 'terminal'
                ? ['Bag for the belt', 'Cart for bags', 'Lost bag found']
                : ['Air for breathing', 'Hose for water', 'Cat is safe'])[i],
          );
          if (this.collected.size === 3) this.finish('You found them all!');
        });
    } else this.seaFrame(dt);
    useSky(renderer, this.scene, this.course.weather);
    renderer.render(this.scene, this.camera);
    if (dt && !this.ended) this.highlights.capture(this.o.canvas, this.clock, renderer.info.render.frame);
  }
  pause() {
    if (this.ended || this.paused) return;
    void keepAwake(false);
    this.highlights.cut();
    this.paused = true;
    this.o.steering.releaseAll();
    this.panel.hidden = false;
    this.task.hidden = true;
    this.panel.replaceChildren(
      action(
        'Go!',
        () => {
          void keepAwake(true);
          if (!this.walking && this.o.steering.mode === 'tilt') void this.o.steering.centreOver(650);
          this.paused = false;
          this.panel.hidden = true;
          this.task.hidden = false;
        },
        'red big',
      ),
      action('Crew Base', this.o.home),
    );
  }
  close() {
    this.highlights.dispose();
    this.signal.abort();
    this.o.steering.releaseAll();
    quiet();
    void keepAwake(false);
    disposeScene(this.scene);
  }
  dropShadows() {
    withoutShadows(this.scene);
  }
  restoreShadows() {
    withShadows(this.scene);
  }
}
