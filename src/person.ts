import { gait } from './footwork.ts';
import { voiceOpening } from './audio.ts';
import { direct, reach, expression, type Gesture } from './expression.ts';
import { Color, Vector3, CircleGeometry, MeshBasicMaterial } from 'three';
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
  gesture: Gesture = 'idle';
  attention?: Object3D;
  private poses: Vector3[] = [];
  private target = new Vector3();
  private mixer: AnimationMixer;
  private actions = new Map<string, AnimationAction>();
  private now = '';
  private previous = new Vector3();
  private stride = 1;
  private body: Object3D;

  private contact = new Mesh(
    new CircleGeometry(0.37, 16),
    new MeshBasicMaterial({ color: '#102035', transparent: true, opacity: 0.33, depthWrite: false }),
  );
  private facePose = 0;
  private jaw = 0;
  private lookAtSpeaker = 0;
  concern = false;
  constructor(name: PersonName, x = 0, z = 0, face = 0) {
    super();
    const { scene, animations } = person(name);
    this.body = clone(scene);
    this.body.scale.setScalar(PERSON_SIZE);
    this.body.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const pose = expression(o, name);
      if (pose) this.poses.push(pose);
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
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.scale.y = 0.66;
    this.contact.position.y = 0.031;
    this.add(this.contact, this.body);
    this.mixer = new AnimationMixer(this.body);
    for (const clip of animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.position.set(x, 0, z);
    this.face = face;
    this.rotation.y = face;
    this.play('idle');
    // Nobody breathes in step.
    this.mixer.setTime(x * 1.7 + z + 10);
  }

  /** The crew and pilot share their skeleton. Reuse the seated clip for the cab. */
  sitInCab(face: number): void {
    if (!this.actions.has('sit')) {
      const seat = person('pilot').animations.find((clip) => clip.name === 'sit');
      if (seat) this.actions.set('sit', this.mixer.clipAction(seat));
    }
    this.face = this.rotation.y = face;
    this.rest = { move: 'sit', face };
    this.play('sit');
    this.mixer.update(0.3);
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

  reachFor(side: 'L' | 'R', target: Vector3) {
    reach(this.bone('DEF-upper_arm' + side), this.bone('DEF-forearm' + side), this.hand(side), target, side === 'R' ? -1 : 1);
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
      else {
        const t = move / left;
        this.position.x += dx * t;
        this.position.y += dy * t;
        this.position.z += dz * t;
      }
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
    if ((this.now === 'walk' || this.now === 'run') && dt > 0) {
      const speed = this.position.distanceTo(this.previous) / dt;
      if (speed > 0 && speed < 6) {
        const target = gait(speed, this.now === 'run', turn);
        this.stride += (target - this.stride) * (1 - Math.exp(-dt * 14));
        const loop = this.actions.get(this.now);
        if (loop) loop.timeScale = this.stride;
      }
    }
    this.previous.copy(this.position);
    this.mixer.update(dt);
    const t = this.mixer.time;
    this.body.scale.y = PERSON_SIZE * (1 + 0.0035 * Math.sin(t * 2.7));
    const blink = Math.max(0, 1 - Math.abs((t % 3.87) - 2.1) / 0.089);
    this.contact.visible = this.position.y > -0.01 && this.position.y < 0.21 && this.rest.move !== 'sit';
    const expression = this.gesture === 'wave' ? 1 : this.concern ? -0.9 : this.gesture === 'hold' ? -0.27 : 0.28;
    this.facePose += (expression - this.facePose) * (1 - Math.exp(-dt * 6));
    const speech = this.talking > 0 ? (voiceOpening() ?? 0.48 + 0.31 * Math.sin(t * 18.2) + 0.18 * Math.sin(t * 27)) : 0;
    this.jaw += (speech - this.jaw) * (1 - Math.exp(-dt * 28));
    for (const pose of this.poses) pose.set(blink, this.facePose, this.jaw);
    let look = 0;
    if (this.attention) {
      const p = this.attention.position;
      const angle = Math.atan2(p.x - this.position.x, p.z - this.position.z) - this.rotation.y;
      look = 0.57 * Math.sin(angle);
    }
    this.lookAtSpeaker += (look - this.lookAtSpeaker) * (1 - Math.exp(-dt * 9));
    if (Math.abs(this.lookAtSpeaker) > 0.001) this.bone('DEF-head').rotateY(this.lookAtSpeaker);
    if (this.gesture !== 'idle' && !goal) {
      const wave = this.gesture === 'wave';
      const point = this.gesture === 'point';
      const up = this.bone('DEF-upper_armR'),
        fore = this.bone('DEF-forearmR');
      direct(
        up,
        fore,
        this.target.set(wave ? -0.7 : Math.sin(this.face), wave ? 0.32 : point ? -0.2 : -0.89, wave ? 0.3 : Math.cos(this.face)),
      );
      direct(
        fore,
        this.hand('R'),
        this.target.set(
          wave ? 0.47 * Math.sin(t * 6) : Math.sin(this.face),
          wave ? 1 : point ? 0.24 : 0.15,
          wave ? 0.1 : Math.cos(this.face),
        ),
      );
    }
  }
}
