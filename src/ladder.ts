import { cylinder, red, silver } from './depot.ts';
import { Group, Mesh, type Object3D, Vector3 } from 'three';

/** In the truck's own measures: where the ladder turns, and where the bucket stands when it is folded away. */
const PIVOT = new Vector3(0, 2.6, 2.55);
const FOLDED = new Vector3(0, 2.64, -4.08);
/** From the end of the ladder to the middle of the bucket. */
const ARM = 0.78;
const FOLDED_LENGTH = PIVOT.z - FOLDED.z - ARM;
/** It turns only when lifted this high, so that it never sweeps through the truck. */
const LIFTED = 0.32;
const SPEEDS = { turn: 0.95, lift: 0.55, reach: 2.4 };

type Pose = { turn: number; lift: number; reach: number };

/** The truck's ladder. It is given a place for the bucket and moves there the way a real one does. */
export class Ladder {
  /** The floor of the bucket, in the scene. */
  bucket = new Group();
  moving = false;
  private turntable = new Group();
  private arm = new Group();
  private slide = new Group();
  private jacks = [-1, 1].map((s) => {
    const jack = new Group();
    jack.add(cylinder(red, 0.095, 0.89, 0, 0.44, 0), cylinder(silver, 0.069, 1, 0, 0.5, 0));
    jack.position.set(0.46 * s, -0.54, 0.07);
    return jack;
  });
  private pose: Pose = { turn: 0, lift: 0, reach: FOLDED_LENGTH };
  private goal: Pose = { ...this.pose };
  private truck: Object3D;

  /** `truck` must already stand where it stays. */
  constructor(truck: Object3D) {
    this.truck = truck;
    truck.updateMatrixWorld(true);
    const take = (name: string, to: Group, from: Vector3) => {
      for (const part of truck.children.filter((o) => o instanceof Mesh && o.name === name)) {
        part.position.sub(from);
        to.add(part);
      }
    };
    take('ladder1', this.arm, PIVOT);
    take('ladder2', this.slide, PIVOT);
    take('bucket', this.bucket, FOLDED);
    this.turntable.position.copy(PIVOT);
    this.turntable.add(...this.jacks);
    truck.add(this.turntable.add(this.arm.add(this.slide)), this.bucket);
    this.place();
  }

  /** Sends the bucket's floor to a place in the scene. */
  moveTo(place: Vector3): void {
    const way = this.truck.worldToLocal(place.clone()).sub(PIVOT);
    const flat = Math.hypot(way.x, way.z) - ARM;
    const turn = Math.atan2(-way.x, -way.z);
    // The short way round.
    const now = this.pose.turn;
    const by = Math.atan2(Math.sin(turn - now), Math.cos(turn - now));
    this.goal = { turn: now + by, lift: Math.atan2(way.y, flat), reach: Math.max(FOLDED_LENGTH, Math.hypot(way.y, flat)) };
  }

  /** Back on top of the truck. */
  fold(): void {
    this.moveTo(this.truck.localToWorld(FOLDED.clone()));
  }

  update(dt: number): void {
    const { pose, goal } = this;
    const near = (from: number, to: number, by: number) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), by * dt);
    const turning = Math.abs(goal.turn - pose.turn) > 0.02;
    if (turning) pose.lift = near(pose.lift, Math.max(LIFTED, goal.lift), SPEEDS.lift);
    if (turning && pose.lift >= LIFTED - 0.02) pose.turn = near(pose.turn, goal.turn, SPEEDS.turn);
    if (!turning) {
      pose.turn = goal.turn;
      pose.lift = near(pose.lift, goal.lift, SPEEDS.lift);
      pose.reach = near(pose.reach, goal.reach, SPEEDS.reach);
    }
    this.moving = turning || pose.lift !== goal.lift || pose.reach !== goal.reach;
    this.place();
  }

  private place(): void {
    const { turn, lift, reach } = this.pose;
    this.turntable.rotation.y = turn;
    this.arm.rotation.x = lift;
    for (const jack of this.jacks) {
      const dy = 0.54 + Math.sin(lift) * 1.23,
        dz = 0.07 + Math.cos(lift) * 1.23;
      jack.rotation.x = -Math.atan2(dz, dy);
      const piston = jack.children[1]!;
      piston.scale.y = Math.hypot(dy, dz);
      piston.position.y = piston.scale.y * 0.5;
    }
    this.slide.position.z = FOLDED_LENGTH - reach;
    // The bucket stays level however the ladder leans.
    const flat = Math.cos(lift) * reach + ARM;
    this.bucket.position.set(PIVOT.x - Math.sin(turn) * flat, PIVOT.y + Math.sin(lift) * reach, PIVOT.z - Math.cos(turn) * flat);
    this.bucket.rotation.y = turn;
  }

  /** Where somebody in the bucket stands. `side` goes from -1 to 1. */
  standAt(side: number, target = new Vector3()): Vector3 {
    return this.bucket.localToWorld(target.set(side * 0.36, 0.05, 0));
  }
}
