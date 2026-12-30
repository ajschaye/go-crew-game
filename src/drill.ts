import { Group, Mesh, TorusGeometry, Vector3, type PerspectiveCamera } from 'three';
import { box, lettering } from './models.ts';
import { navy, white, silver, red, gold, cylinder } from './depot.ts';
import { baggageCar, suitcase } from './gear.ts';
import { HoseGeometry } from './hose.ts';
import { Water } from './effects.ts';
import { action } from './controls.ts';
import { sounds, radio } from './audio.ts';
import { h } from './dom.ts';
import type { Person } from './person.ts';

const shapes = ['★', '▲', '♥'] as const;
const names = ['star', 'triangle', 'heart'];
/** The target order changes each time, with no immediately repeated taps. */
export function order(n: number, random = Math.random) {
  const first = Math.floor(random() * 3);
  const delta = random() < 0.5 ? 1 : 2;
  return Array.from({ length: n }, (_, i) => (first + delta * i + Math.floor(i / 3) * delta) % 3);
}
/** Fireground target practice or dispatching bags to the correct cart. All actions are untimed. */
export class Drill {
  private circles: Group[] = [];
  private symbols = new Group();
  private water = new Water();
  private hose?: Mesh<HoseGeometry>;
  private hoseLine = [
    new Vector3(-3.15, 0.9, -1.1),
    new Vector3(-4.8, 0.1, -0.25),
    new Vector3(-5, 0.08, 3.6),
    new Vector3(-3, 0.09, 6),
    new Vector3(-0.8, 0.16, 6.3),
    new Vector3(),
  ];
  private bags: Mesh[] = [];
  private board: HTMLElement;
  private steps: number[];
  private step = 0;
  private time = 0;
  private last = -1;
  private done = false;
  private actions: HTMLButtonElement[] = [];
  private get wanted() {
    return this.steps[this.step]!;
  }
  private get cargo() {
    return this.bags.length > 0;
  }
  private crew: Person;
  private tell: (s: string) => void;
  private finish: (s: string) => void;
  constructor(
    group: Group,
    crew: Person,
    airport: boolean,
    hard: boolean,
    task: HTMLElement,
    tell: (s: string) => void,
    finish: (s: string) => void,
  ) {
    this.tell = tell;
    this.finish = finish;
    this.crew = crew;
    this.steps = order(hard ? 6 : 3);
    crew.position.set(0, 0, 5.9);
    crew.face = Math.PI;
    crew.path = [];
    crew.own = false;
    const colors = [gold, red, navy];
    for (let i = 0; i < 3; i++) {
      const goal = new Group();
      goal.position.set((i - 1) * 3.85, 0, 1.7);
      if (airport) goal.add(baggageCar(true), cylinder(silver, 0.06, 1.75, 0, 1, -0.42));
      else goal.add(cylinder(silver, 0.09, 1.8, 0, 0.9, 0), box(1.6, 0.15, 0.82, navy, 0, 0.08, 0));
      const plate = new Group();
      const disc = cylinder(airport ? colors[i]! : red, 1, 0.18, 0, 0, 0, 1, 32);
      disc.rotation.x = Math.PI / 2;
      const rim = new Mesh(new TorusGeometry(0.91, 0.048, 6, 40), white);
      rim.position.z = 0.106;
      const sign = lettering(shapes[i]!, '#ffffff', 1.24, 1.11);
      sign.position.z = 0.125;
      plate.add(disc, rim, sign);
      plate.position.set(0, 2.22, 0);
      goal.add(plate);
      this.circles.push(plate);
      group.add(goal);
      const button = action(shapes[i]!, () => this.choose(i), 'act');
      this.actions.push(button);
    }
    if (airport) {
      group.add(box(3.75, 0.16, 0.86, navy, 2.35, 0.7, 5.14));
      for (let n = 0; n < 15; n++) {
        const roller = cylinder(silver, 0.091, 0.84, 0.64 + n * 0.24, 0.84, 5.14);
        roller.rotation.x = Math.PI / 2;
        group.add(roller);
      }
      for (const x of [0.62, 3.96]) for (const z of [4.8, 5.48]) group.add(box(0.09, 0.73, 0.09, gold, x, 0.37, z));
      for (const index of this.steps) {
        const bag = suitcase(['#d5971b', '#cd2527', '#124277'][index]!);
        const tag = lettering(shapes[index]!, '#fff', 0.32, 0.3);
        tag.position.set(-0.074, 0, 0.144);
        bag.add(tag);
        bag.scale.setScalar(1.3);
        bag.visible = false;
        this.bags.push(bag);
        group.add(bag);
      }
    } else {
      this.symbols.add(new Mesh(new TorusGeometry(1.17, 0.09, 8, 40), gold));
      this.hose = new Mesh(new HoseGeometry(), gold);
      this.hose.frustumCulled = false;
      const nozzle = cylinder(navy, 0.093, 0.58, 0, 0.13, 0, 0.06);
      nozzle.rotation.x = Math.PI / 2;
      crew.hand('R').add(nozzle);
      group.add(this.symbols, this.water, this.hose);
    }
    this.board = h('div', { class: 'sort' }, ...this.actions);
    task.replaceChildren(this.board);
    this.prompt();
  }
  private prompt() {
    const i = this.wanted;
    if (this.cargo) {
      const bag = this.bags[this.step]!;
      bag.position.set(0.99, 1.21, 5.14);
      bag.visible = true;
    } else this.symbols.position.set((i - 1) * 3.85, 2.22, 1.84);
    this.crew.play(this.cargo ? 'idle' : 'hold');
    this.tell((this.cargo ? 'Match the bag ' : 'Spray the target ') + shapes[i] + ' · ' + (this.step + 1) + ' / ' + this.steps.length);
  }
  tap(x: number, y: number, camera: PerspectiveCamera) {
    this.circles.forEach((target, i) => {
      const point = target.getWorldPosition(new Vector3()).project(camera);
      if (Math.hypot(((point.x + 1) * innerWidth) / 2 - x, ((1 - point.y) * innerHeight) / 2 - y) < Math.min(88, innerWidth * 0.12))
        this.choose(i);
    });
  }
  private choose(i: number) {
    if (this.done || this.time > 0) return;
    if (i !== this.wanted) {
      sounds.bump();
      radio('Try the ' + names[this.wanted]);
      return;
    }
    this.time = 0.001;
    this.crew.face = Math.atan2((i - 1) * 3.85, -4.2);
    this.crew.play(this.cargo ? 'lift' : 'hold');
    this.actions.forEach((el) => (el.disabled = true));
    if (this.cargo) sounds.gear();
  }
  update(t: number, dt: number) {
    if (this.hose) {
      this.crew.hand('R').getWorldPosition(this.hoseLine[5]!);
      this.hose.geometry.bend(this.hoseLine, this.time ? 1 : 0);
    }
    if (this.done || !dt) return;
    const i = this.wanted;
    for (const [index, plate] of this.circles.entries()) {
      if (index !== i) plate.rotation.x = Math.max(0, plate.rotation.x - dt * 2);
    }
    if (!this.time) return;
    this.time = Math.min(1, this.time + dt * 0.89);
    const u = this.time;
    if (this.cargo) {
      const bag = this.bags[this.step]!;
      bag.position.set(
        0.99 * (1 - u) + ((i - 1) * 3.85 + (this.step < 3 ? -0.39 : 0.39)) * u,
        1.21 - 0.34 * u + 1.26 * Math.sin(u * Math.PI),
        5.14 - 3.44 * u,
      );
    } else {
      if (t - this.last > 0.27) {
        sounds.water();
        this.last = t;
      }
      this.water.visible = true;
      const tip = this.crew.hand('R').getWorldPosition(new Vector3());
      this.water.update(t, tip, this.symbols.position);
      this.circles[i]!.rotation.x = Math.max(0, u - 0.64) * 3.45;
    }
    if (u === 1) {
      this.time = 0;
      this.water.visible = false;
      this.step++;
      this.actions.forEach((el) => (el.disabled = false));
      sounds.tank();
      if (this.step === this.steps.length) {
        this.done = true;
        this.symbols.visible = false;
        this.crew.play('idle');
        this.finish(this.cargo ? 'All bags loaded!' : 'Targets clear!');
      } else this.prompt();
    }
  }
}
