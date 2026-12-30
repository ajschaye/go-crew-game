import { Color } from 'three';
import { kit, uniforms } from './crew.ts';
import { AnimationMixer, type AnimationAction, Group, type Object3D, Mesh } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { person, type PersonName } from './assets.ts';

/** People are drawn a little smaller than life, to match the vehicles. */
export const PERSON_SIZE = 0.92;
const FADE = 0.22;
const TURN = 11;

/** Somebody who can walk about. Faces +z when `face` is 0. */
export class Person extends Group {
  face = 0;
  /** Places still to walk to, with the height of the ground there. */
  path: { x: number; y?: number; z: number }[] = [];
  speed = 1.5;
  /** What to do when there is nowhere to walk, and which way to look then. */
  rest: { move: string; face?: number } = { move: 'idle' };
  /** Moves the hands for this many seconds more. */
  talking = 0;
  private mixer: AnimationMixer;
  private actions = new Map<string, AnimationAction>();
  private now = '';
  private body: Object3D;

  constructor(name: PersonName, x = 0, z = 0, face = 0) {
    super();
    const { scene, animations } = person(name);
    this.body = clone(scene);
    this.body.scale.setScalar(PERSON_SIZE);
    this.body.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      if ((name === 'firefighter' || name === 'crew') && o.geometry.attributes.color) {
        o.geometry = o.geometry.clone();
        const a = o.geometry.attributes.color,
          p = o.geometry.attributes.position;
        const color = new Color(uniforms[kit.wear.suit]);
        for (let i = 0; i < a.count; i++) {
          const r = a.getX(i),
            g = a.getY(i),
            b = a.getZ(i);
          if (
            (p.getY(i) > 1.72 && r < 0.032 && b < 0.042) ||
            (g > 0.34 && r > 0.32 && b < 0.12) ||
            (name === 'crew' && b > r * 1.4 && b > 0.05)
          )
            a.setXYZ(i, color.r, color.g, color.b);
        }
      }
      // The outline used for hiding does not follow the moving limbs.
      o.frustumCulled = false;
    });
    this.add(this.body);
    this.mixer = new AnimationMixer(this.body);
    for (const clip of animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.position.set(x, 0, z);
    this.face = face;
    this.rotation.y = face;
    this.play('idle');
    // Nobody breathes in step.
    this.mixer.setTime(x * 1.7 + z + 10);
  }

  play(name: string, pace = 1): void {
    const next = this.actions.get(name) ?? this.actions.get('idle');
    if (!next) return;
    next.timeScale = pace;
    if (name === this.now) return;
    const before = this.actions.get(this.now);
    next.reset().play();
    next.timeScale = pace;
    if (before) before.crossFadeTo(next, FADE, false);
    this.now = name;
  }

  /** False for the one the child controls, whose moves are chosen elsewhere. */
  own = true;

  private settle(): void {
    if (this.rest.face !== undefined) this.face = this.rest.face;
    this.play(this.talking > 0 && this.rest.move === 'idle' ? 'talk' : this.rest.move);
  }

  bone(name: string): Object3D {
    return this.body.getObjectByName(name) ?? this.body;
  }

  hand(side: 'L' | 'R'): Object3D {
    return this.body.getObjectByName(`DEF-hand${side}`) ?? this.body;
  }

  walkTo(...path: { x: number; y?: number; z: number }[]): this {
    this.path = path;
    return this;
  }

  /** Walks somewhere, and does something once there. */
  go(path: { x: number; y?: number; z: number }[], move = 'idle', face?: number): this {
    this.rest = { move, face };
    return this.walkTo(...path);
  }

  update(dt: number): void {
    const goal = this.path[0];
    if (goal) {
      const [dx, dy, dz] = [goal.x - this.position.x, (goal.y ?? 0) - this.position.y, goal.z - this.position.z];
      const left = Math.hypot(dx, dy, dz);
      const move = Math.min(left, this.speed * dt);
      if (left < 0.03) this.path.shift();
      else this.position.add({ x: (dx / left) * move, y: (dy / left) * move, z: (dz / left) * move } as never);
      if (Math.hypot(dx, dz) > 0.05) this.face = Math.atan2(dx, dz);
      if (this.path.length) this.play(this.speed > 2.2 ? 'run' : 'walk', this.speed > 2.2 ? this.speed / 3.2 : this.speed / 1.35);
      else this.settle();
    } else if (this.own) {
      this.settle();
    }
    this.talking = Math.max(0, this.talking - dt);
    let turn = (this.face - this.rotation.y) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    this.rotation.y += turn * Math.min(1, dt * TURN);
    this.mixer.update(dt);
  }
}
