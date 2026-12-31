import { Group, Vector2, Vector3, Plane, Raycaster, type PerspectiveCamera } from 'three';
import { bake } from './bake.ts';
import { box, paint, lettering } from './models.ts';
import { cylinder, oval, red, white, navy, gold, silver, glass } from './depot.ts';
import { cutters, hoseRoll, airTank, suitcase } from './gear.ts';
import { Person } from './person.ts';
import { sounds } from './audio.ts';

type Room = 'station' | 'terminal' | 'cabin';
type Station = { object: Group; name: string; sentence: string; point: Vector3; inspect: (f: number) => void };
const colors = [red, gold, white];
/** Open aisle, with all inspectable objects behind the counter. Tap any point to walk. */
export class Walkabout {
  readonly group = new Group();
  readonly guest: Person;
  private seated: Person[] = [];
  private spots: Station[] = [];
  private chosen?: Station;
  private phase = 0;
  private ray = new Raycaster();
  private ground = new Plane(new Vector3(0, 1, 0), 0);
  private touch = new Vector2();
  private goal = new Vector3();
  constructor(kind: Room) {
    const air = kind !== 'station',
      cabin = kind === 'cabin',
      shell = new Group();
    const blue = paint('#296493'),
      floor = paint(cabin ? '#566786' : '#bbcbd5');
    const trim = air ? blue : red;
    shell.add(box(15, 0.2, 10, floor, 0, -0.1, 1), box(15, 5.6, 0.2, white, 0, 2.8, -3.9), box(15, 0.28, 0.24, trim, 0, 3.3, -3.7));
    for (const side of [-1, 1]) {
      shell.add(box(0.2, 5.4, 9, white, 7.4 * side, 2.7, 0.4), box(0.14, 0.035, 6, gold, 6.56 * side, 0.01, 2));
    }
    for (let i = -3; i <= 3; i++) {
      shell.add(box(0.025, 0.014, 9.4, navy, i * 2, 0.002, 1), box(14.7, 0.014, 0.022, navy, 0, 0.002, i * 1.4 + 1.4));
      if (air) {
        shell.add(box(1.75, 2.6, 0.21, silver, i * 2, 1.86, -3.67), box(1.52, 2.32, 0.23, blue, i * 2, 1.88, -3.64));
        shell.add(oval(white, i * 2 - 0.15, 2.2, 0.01 - 3.48, 0.53, 0.13, 0.09));
        if (cabin) shell.add(box(1.56, 0.63, 1, white, i * 2, 3.72, -3.27), box(0.35, 0.07, 0.05, navy, i * 2, 3.65, -2.75));
      } else {
        shell.add(box(1.88, 3, 0.26, navy, i * 2, 1.5, -3.52));
        for (const d of [-1, 1]) {
          const x = i * 2 + d * 0.46;
          shell.add(box(0.88, 2.83, 0.33, red, x, 1.47, -3.48), box(0.08, 0.24, 0.12, silver, x + 0.28, 1.37, -3.25));
          for (let j = 0; j < 4; j++) shell.add(box(0.54, 0.05, 0.05, navy, x, 2.29 + j * 0.1, -3.28));
        }
      }
      if (cabin) {
        for (const z of [-2]) {
          const x = i * 1.96;
          shell.add(
            box(0.97, 0.32, 0.85, navy, x, 0.45, z),
            box(0.95, 1.24, 0.28, blue, x, 0.88, z - 0.39),
            box(0.76, 0.36, 0.31, white, x, 1.35, z - 0.38),
          );
          for (const k of [-1, 1]) shell.add(box(0.085, 0.12, 0.91, silver, x + k * 0.49, 0.77, z));
        }
      }
    }
    const title = lettering(
      cabin ? 'WELCOME   ABOARD' : air ? 'DEPARTURES     •     GATES  1 – 3' : 'ENGINE   01     •     GEAR   ROOM',
      air ? '#17406a' : '#962524',
      7,
      0.69,
    );
    title.position.set(0, 4.48, -3.56);
    shell.add(title);
    if (!cabin)
      for (let i = 0; i < 3; i++) {
        shell.add(box(3.61, 0.86, 1.16, trim, (i - 1) * 4.3, 0.43, -1.75), box(3.74, 0.12, 1.3, white, (i - 1) * 4.3, 0.92, -1.75));
      }
    this.group.add(bake(shell));
    this.guest = new Person(air ? 'pilot' : 'partner', 6.35, 0.28, -1.4);
    this.group.add(this.guest);
    if (cabin) {
      for (const [seat, who] of [
        [-2, 'woman'],
        [-1, 'boy'],
        [1, 'grandpa'],
        [2, 'man'],
      ] as const) {
        const rider = new Person(who, seat * 1.96, -2, 0);
        rider.position.y = 0.22;
        rider.sitInCab(0);
        this.seated.push(rider);
        this.group.add(rider);
      }
      for (const side of [-1, 1]) this.group.add(box(0.056, 0.015, 6.3, gold, side * 5.36, 0.026, 2.35));
      const mask = new Group();
      mask.add(oval(gold, 0, 0.12, 0, 0.23, 0.18, 0.15), cylinder(silver, 0.033, 0.5, 0, 0.47, 0));
      const vest = new Group();
      for (const n of [-1, 1])
        vest.add(box(0.29, 0.74, 0.22, gold, n * 0.18, 0.18, 0), box(0.29, 0.08, 0.26, white, n * 0.18, 0.24, 0));
      vest.add(box(0.71, 0.11, 0.25, navy, 0, -0.04, 0));
      const belt = new Group();
      for (const n of [-1, 1]) belt.add(box(0.61, 0.17, 0.08, navy, n * 0.42, 0, 0), box(0.24, 0.21, 0.12, silver, n * 0.12, 0, 0.08));
      this.add('Seat belt', 'Click! Keep your belt fastened when seated.', belt);
      this.add('Life vest', 'Your life vest is under the seat.', vest);
      this.add('Oxygen mask', 'The mask fits over your nose and mouth.', mask);
    } else if (air) {
      const pass = new Group();
      pass.add(box(1.46, 0.74, 0.09, white, 0, 0, 0), box(1.46, 0.21, 0.1, blue, 0, 0.28, 0));
      for (let i = 0; i < 10; i++) pass.add(box(i % 2 ? 0.08 : 0.03, 0.24, 0.03, navy, -0.55 + i * 0.08, -0.13, 0.06));
      const tower = new Group();
      tower.add(
        cylinder(white, 0.26, 0.97, 0, 0.35, 0),
        cylinder(glass, 0.46, 0.49, 0, 0.92, 0, 0.61),
        cylinder(red, 0.65, 0.11, 0, 1.23, 0),
      );
      this.add('Boarding pass', 'Your pass tells you where to board.', pass);
      this.add('Bag tag', 'The tag tells us where your bag goes.', suitcase('#d4412f'));
      this.add('Control tower', 'The tower helps pilots take turns on the runway.', tower);
    } else {
      this.add('Breathing pack', 'This tank holds clean air.', airTank());
      this.add('Hose reel', 'The hose carries water to the nozzle.', hoseRoll());
      this.add('Rescue cutters', 'Cutters help open a crumpled car door.', cutters());
    }
  }
  private add(name: string, sentence: string, tool: Group | ReturnType<typeof suitcase>) {
    const i = this.spots.length,
      x = (i - 1) * 4.3,
      object = new Group();
    object.position.set(x, 1.44, -1.65);
    object.add(tool);
    const label = lettering(name, '#ffffff', 2.64, 0.41);
    label.position.set(x, 2.74, -1.54);
    this.group.add(object, box(3.32, 0.65, 0.12, navy, x, 2.74, -1.62), label, cylinder(colors[i]!, 0.63, 0.032, x, 0.032, 0.72));
    this.spots.push({
      object,
      name,
      sentence,
      point: new Vector3(x, 0, 0.72),
      inspect: (f) => {
        tool.rotation.y = Math.sin(f * Math.PI) * 1.65;
        tool.scale.setScalar(1 + Math.sin(f * Math.PI) * 0.7);
        tool.position.y = 0.52 * Math.sin(f * Math.PI);
      },
    });
  }
  get names() {
    return this.spots.map((s) => s.name);
  }
  choose(i: number, actor: Person) {
    this.chosen?.inspect(0);
    this.phase = 0;
    this.chosen = this.spots[i];
    if (this.chosen) actor.go([this.chosen.point], 'idle', Math.PI);
  }
  tap(x: number, y: number, camera: PerspectiveCamera, actor: Person) {
    this.ray.setFromCamera(this.touch.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    for (const [i, s] of this.spots.entries())
      if (this.ray.intersectObject(s.object).length) {
        this.choose(i, actor);
        return;
      }
    if (!this.ray.ray.intersectPlane(this.ground, this.goal)) return;
    const i = this.spots.findIndex((s) => Math.abs(s.point.x - this.goal.x) < 1.65 && this.goal.z < 1.47);
    if (i >= 0) return this.choose(i, actor);
    this.choose(-1, actor);
    this.goal.set(Math.min(5.48, Math.max(-5.8, this.goal.x)), 0, Math.min(3.62, Math.max(-0.58, this.goal.z)));
    actor.go([this.goal]);
  }
  update(dt: number, actor: Person, camera: PerspectiveCamera, say: (message: string) => void) {
    const x = actor.position.x * (camera.aspect < 1 ? 0.92 : 0.36);
    camera.position.set(x, 4.6, Math.max(9, 12 / Math.max(0.99, camera.aspect)));
    camera.lookAt(x, 1.38, 0.22);
    for (const p of this.seated) {
      p.attention = actor;
      p.update(dt);
    }
    this.guest.attention = actor;
    this.guest.update(dt);
    if (!this.chosen || actor.path.length || !dt) return;
    if (!this.phase) {
      this.guest.talking = 2.2;
      this.guest.gesture = 'point';
      sounds.chime();
      say(this.chosen.sentence);
    }
    this.phase = Math.min(1, this.phase + dt * 0.44);
    this.chosen.inspect(this.phase);
    if (this.phase >= 1) {
      this.guest.gesture = 'idle';
      this.chosen = undefined;
    }
  }
}
