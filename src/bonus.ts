import { freight } from './freight.ts';
import { assignments } from './routes.ts';
import { Person } from './person.ts';
import { matchingButtons } from './guidance.ts';
import type { Season, Trip } from './crew.ts';
import { Group, Mesh, type Scene, Vector3 } from 'three';
import { action } from './controls.ts';
import { radio, sounds } from './audio.ts';
import { tubeAt, suitcase } from './gear.ts';
import { cylinder, red, white, gold, navy } from './depot.ts';
import { box, lettering } from './models.ts';
import { HoseGeometry } from './hose.ts';
import { h } from './dom.ts';
import { current, type Job } from './job.ts';

type Extra = { at: number; label: string; icon: string; action: () => void; choices?: string[]; match?: string };
/** These hands-on assignments slot between existing tasks. */
export class Assignment {
  petSafe = false;
  cleared = false;
  private completed = new Set<Extra>();
  get sequence() {
    return this.completed.size;
  }
  parked = false;
  guideSteps = 0;
  get guided() {
    return this.guideSteps / 3;
  }
  escorted = false;
  private direct?: () => void;
  location(job: Job): [number, number, number] | undefined {
    const point: Record<string, [number, number, number]> = {
      'Fill the tank': [1.2, 1.15, 5.3],
      'Move the stairs': [-10.34, 1.42, 1.54],
      'Hook up the hose': [-1.76, 0.73, -5.2],
      'Start the pump': [-9.55, 0.9, -0.91],
      'Check the cones': [0.2, 0.4, 0.9],
      'Move the tree': [5.9, 0.5, -1],
      'Close the cargo door': [-5, 2.36, -1.55],
      'Give the all clear': [-10.3, 1.6, 1.5],
      'Check the windows': [3.75, 5, -8],
    };
    return point[this.active(job)?.label ?? ''];
  }
  tapTool(job: Job) {
    if (!this.active(job) || !this.direct || this.busy) return false;
    this.direct();
    return true;
  }
  needsStairs = false;
  stairsReady = false;
  departing = false;
  hatchClosed = false;
  private fueling = false;
  private events: Extra[] = [];
  private tools = new Group();
  private pulse = 0;
  private busy = false;
  private cart?: Group;
  private pump?: Group;
  private moving?: Group;
  private owner?: Person;
  private returned = false;
  private grip = new Vector3();
  private pipe?: Mesh<HoseGeometry>;
  private hydrate = false;
  private supply?: Mesh<HoseGeometry>;
  private supplyPath = [
    new Vector3(-9.55, 0.84, -0.85),
    new Vector3(-9, 0.14, 0.12),
    new Vector3(-5, 0.11, 0.4),
    new Vector3(-2.7, 0.11, -0.25),
    new Vector3(-2.18, 0.11, -4.65),
    new Vector3(-1.76, 0.74, -5.2),
  ];
  private filter = false;
  constructor(scene: Scene, job: Job, level: number, activity?: Trip['activity'], leg = 1, season?: Season) {
    const plan = assignments(level);
    scene.add(this.tools);
    const add = (id: string, extra: Omit<Extra, 'at'>) => {
      const at = job.steps.findIndex((s) => s.id === id);
      if (at >= 0) this.events.push({ at, ...extra });
    };
    if (job.kind === 'fire' && job.hard && level >= 7) {
      // The signs match each room. A wrong choice never restarts the mission.
      for (const [name, icon] of [
        ['shop', '🥐'],
        ['apartment', '🪟'],
        ['roof', '🏠'],
      ] as const) {
        this.events.push({
          at: job.steps.length,
          label: 'Check the ' + name + ' ' + icon,
          icon,
          choices: ['🪟', '🏠', '🥐'],
          match: icon,
          action: sounds.chime,
        });
      }
    }
    if (job.kind === 'fire' && plan.hydrant)
      this.events.push({
        at: job.steps.length,
        icon: '🔎',
        label: 'Check the windows',
        action: () => {
          sounds.chime();
          radio('All clear. Everybody is safe!');
        },
      });
    if (activity === 'pet')
      add('save', {
        label: 'Pick up the cat',
        icon: '🐈',
        action: () => {
          this.petSafe = true;
          sounds.chime();
        },
      });
    if (activity === 'family')
      add('aid', {
        label: 'Bring the family together',
        icon: '👨‍👧',
        action: () => {
          this.cleared = true;
          radio('Your family is here. You’re safe together!');
        },
      });
    if (activity === 'storm')
      add('tool', {
        label: 'Move the tree',
        icon: '🪵',
        action: () => {
          this.cleared = true;
          sounds.motor();
        },
      });
    if (job.kind === 'airport') {
      if (plan.parcel && season !== 'Holiday') {
        const cart = new Group();
        const items = [
          ['🧸', '🧢', '⚽'],
          ['🍎', '🥛', '🥪'],
          ['🎻', '🎺', '🥁'],
          ['🧣', '🧤', '🧥'],
          ['🐱', '🐶', '🐰'],
          ['🏀', '🛹', '🚲'],
        ];
        const group = (level - 5 + leg - 1) % items.length;
        const choices = items[group]!;
        const target = choices[(level + leg + Number(job.hard)) % 3]!;
        const labels = ['Return', 'Pack', 'Load', 'Find', 'Help', 'Load'];
        const name = labels[group] + ' ' + target;
        cart.add(box(2, 0.17, 1, navy, 0, 0.45, 0), box(1.62, 1.24, 0.78, gold, 0, 1.12, 0));
        for (const side of [-1, 1])
          for (const z of [-0.35, 0.35]) {
            const tire = cylinder(navy, 0.22, 0.15, side * 0.77, 0.22, z);
            tire.rotation.x = Math.PI / 2;
            cart.add(tire);
          }
        const tag = lettering(target, '#123865', 0.99, 0.99);
        tag.position.set(0, 1.15, 0.41);
        cart.add(tag, freight(target));
        cart.position.set(-5.85, 0, 6.4);
        cart.visible = false;
        this.cart = cart;
        this.tools.add(cart);
        add('ramp', { label: name, choices, match: target, icon: target, action: sounds.chime });
      }
      if (plan.fuel) {
        const ground = new Group();
        const front = box(2.3, 1.55, 2.3, gold, 0, 1.32, 0.7);
        ground.add(front, box(2.34, 0.61, 2.33, navy, 0, 1.57, 0.7), box(2.4, 0.32, 6.6, navy, 0, 0.66, -1.32));
        const tank = cylinder(white, 0.98, 4.15, 0, 1.72, -2.54);
        tank.rotation.x = Math.PI / 2;
        ground.add(tank);
        const word = lettering('FUEL', '#0a3477', 1.1, 0.36);
        word.position.set(0, 1.1, 1.875);
        ground.add(word);
        for (const x of [-1, 1])
          for (const z of [-3.6, -2.6, 0.9]) {
            const tire = cylinder(navy, 0.5, 0.44, x, 0.5, z);
            tire.rotation.z = Math.PI / 2;
            ground.add(tire);
          }
        ground.position.set(2.35, 0, 5.8);
        ground.rotation.y = -Math.PI / 2;
        ground.visible = false;
        this.tools.add(ground);
        this.pump = ground;
        add('close', {
          label: 'Fill the tank',
          icon: '⛽',
          action: () => {
            this.fueling = true;
            this.pipe = new Mesh(new HoseGeometry(), navy);
            this.pipe.frustumCulled = false;
            this.tools.add(this.pipe);
            sounds.motor();
          },
        });
      }
      if (level >= 3) {
        const parcel = new Group();
        parcel.add(suitcase('#e94232'));
        parcel.position.set(-5.75, 0.5, 4.9);
        parcel.visible = false;
        const number = lettering('★', '#ffffff', 0.35, 0.31);
        number.position.set(0, 0.15, 0.33);
        parcel.add(number);
        this.tools.add(parcel);
        this.moving = parcel;
        const owner = new Person('woman', -7.25, 4.15, 0.87);
        owner.visible = false;
        owner.gesture = 'wave';
        this.owner = owner;
        this.tools.add(owner);
        add('bags', {
          icon: '🧳',
          label: 'Find the star bag',
          choices: ['●', '★', '◆'],
          match: '★',
          action: () => {
            sounds.tank();
          },
        });
      }
      if (plan.gate)
        add('off', {
          icon: '🛬',
          label: 'Park at gate ' + level,
          match: String(level),
          choices: [String((level % 10) + 1), String(((level + 3) % 10) + 1), String(level)].sort(),
          action: () => {
            this.parked = !plan.guide || season === 'Holiday';
            sounds.brake();
          },
        });
      if (plan.guide && season !== 'Holiday') {
        for (let i = 0; i < 3; i++) {
          const last = i === 2;
          const arrow = last ? '✋' : '◀';
          add('off', {
            icon: arrow,
            label: last ? 'Stop at the line ✋' : 'Guide left ' + arrow + '  ' + (i + 1) + ' / 2',
            choices: ['◀', '✋', '▶'],
            match: arrow,
            action: () => {
              this.guideSteps = i + 1;
              this.parked = last;
              if (last) sounds.brake();
              else sounds.gear();
            },
          });
        }
      }
      if (season !== 'Holiday' && plan.stairs) {
        this.needsStairs = true;
        add('off', {
          icon: '🪜',
          label: 'Move the stairs',
          action: () => {
            sounds.gear();
            this.stairsReady = true;
          },
        });
      }
      if (plan.escort && season !== 'Holiday') {
        add('off', {
          icon: '🚌',
          label: 'Show passengers the bus 🚌',
          choices: ['✈️', '🚒', '🚌'],
          match: '🚌',
          action: () => {
            this.escorted = true;
            radio('Follow the crew to the bus.');
          },
        });
      }
      if (plan.inspect && season !== 'Holiday') {
        for (const [item, icon] of [
          ['wheel', '🛞'],
          ['wing', '✈️'],
        ] as const)
          add('close', {
            icon,
            label: 'Check the ' + item + ' ' + icon,
            choices: ['✈️', '🛞', '🧳'],
            match: icon,
            action: sounds.chime,
          });
      }
      if (season !== 'Holiday' && plan.cargoDoor) {
        add('close', {
          icon: '🧳',
          label: 'Close the cargo door',
          action: () => {
            this.hatchClosed = true;
            sounds.door();
          },
        });
        if (job.hard || level >= 6)
          add('close', {
            icon: '🚦',
            label: 'Give the all clear',
            ...(job.hard ? { choices: ['✋', '✓', '⚠'], match: '✓', label: 'All clear ✓' } : {}),
            action: () => {
              this.departing = true;
              sounds.chime();
            },
          });
      }
    } else if ((job.kind === 'fire' || job.kind === 'rescue') && plan.hydrant) {
      add('hose', {
        icon: '💧',
        label: 'Hook up the hose',
        action: () => {
          this.hydrate = true;
          sounds.gear();
        },
      });
      add('spray', {
        icon: '⚙',
        label: 'Start the pump',
        action: () => {
          this.filter = true;
          sounds.pump();
        },
      });
    } else if (job.kind === 'crash' && level >= 4) {
      add('door', { icon: '🦺', label: 'Check the cones', action: sounds.tank });
    }
  }
  private active(job: Job) {
    return this.events.find((e) => e.at === job.index && !this.completed.has(e));
  }
  waiting(job: Job) {
    return !!this.active(job);
  }
  choices(job: Job) {
    const e = this.active(job)!;
    const finish = () => {
      if (this.busy || this.completed.has(e)) return;
      this.busy = true;
      this.pulse = 0;
      e.action();
    };
    this.direct = e.match ? undefined : finish;
    const group = e.match
      ? matchingButtons(e.choices!, e.match, finish)
      : h('div', { class: 'sort' }, action(e.label, finish, 'red act', e.icon));
    const progress = h('progress', { label: e.label });
    progress.max = 1;
    progress.value = 0;
    this.indicator = progress;
    group.append(progress);
    radio(e.label);
    return { title: e.label, group };
  }
  private indicator?: HTMLProgressElement;
  update(job: Job, dt: number) {
    const assignment = this.active(job);
    if (this.cart) this.cart.visible = current(job)?.id === 'ramp' && !!assignment;
    if (this.pump) this.pump.visible = assignment?.label === 'Fill the tank';
    if (this.moving && this.owner) {
      const owner = this.owner;
      owner.visible = this.moving.visible = this.returned ? owner.path.length > 0 : current(job)?.id === 'bags' && !!assignment;
      if (owner.visible) {
        owner.update(dt);
        owner.hand('R').getWorldPosition(this.grip);
        this.grip.y = Math.max(0.33, this.grip.y - 0.28);
        if (this.returned) this.moving.position.copy(this.grip);
      }
    }
    if (!assignment || !this.busy) return;
    this.pulse = Math.min(1, this.pulse + dt * (this.fueling ? 0.52 : 1.05));
    if (this.indicator) this.indicator.value = this.pulse;
    if (this.cart?.visible) this.cart.position.x = -5.85 - 5 * this.pulse * this.pulse;
    if (this.moving?.visible && this.owner && !this.returned) {
      this.owner.gesture = 'hold';
      this.moving.position.set(-5.75, 0.5, 4.9).lerp(this.grip, this.pulse);
      this.moving.position.y += Math.sin(this.pulse * Math.PI) * 0.66;
      if (this.pulse === 1) {
        this.returned = true;
        this.owner.gesture = 'idle';
        this.owner.talking = 1;
        this.owner.go([
          { x: -12, z: 6.6 },
          { x: -19, z: 6.6 },
        ]);
        radio('My suitcase! Thank you!');
      }
    }
    if (this.pipe && this.fueling) {
      this.pipe.geometry.bend(
        [
          new Vector3(2.6, 0.93, 4.8),
          new Vector3(1.44, 0.11, 4.3),
          new Vector3(0.24, 0.12, 3.12),
          new Vector3(-0.4, 2.61 * this.pulse + 0.12, 1.2),
        ],
        this.pulse,
      );
      if (this.pulse === 1) this.pipe.visible = false;
    }
    if (this.hydrate && !this.supply) {
      this.supply = new Mesh(new HoseGeometry(), gold);
      this.supply.frustumCulled = false;
      this.tools.add(this.supply);
    }
    if (this.supply) {
      this.supply.geometry.bend(this.supplyPath, this.filter ? this.pulse : 0);
      this.supply.geometry.setDrawRange(0, Math.round(46 * (this.filter ? 1 : this.pulse)) * 48);
    }
    if (this.hydrate && !this.filter && this.tools.children.length === 1 && this.pulse > 0.92) {
      const coupling = tubeAt(0.124, 0.13, 0.24, '#c28d32', 0.47);
      coupling.rotation.z = Math.PI / 2;
      coupling.position.set(-1.61, 0.74, -5.2);
      this.tools.add(coupling, box(0.14, 0.24, 0.16, red, -1.47, 0.87, -5.2));
    }
    if (this.pulse === 1) {
      this.direct = undefined;
      this.completed.add(assignment);
      this.fueling = false;
      this.busy = false;
      sounds.tank();
    }
  }
}
