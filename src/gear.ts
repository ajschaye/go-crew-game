/** Things that people hold, wear and work with at a stop. */
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, TorusGeometry, Vector3 } from 'three';
import { bake } from './bake.ts';
import { box, paint } from './models.ts';

export function tubeAt(r0: number, r1: number, length: number, colour: string, roughness: number): Mesh {
  return new Mesh(new CylinderGeometry(r0, r1, length, 14), paint(colour, roughness, 0.5));
}

/** The bottle, its frame and the straps. The wearer's back is at z = 0, and they look towards +z. */
export function airTank(): Group {
  const g = new Group();
  const [bottle, dark] = [paint('#e0b41f', 0.35), paint('#1d1f22', 0.7)];
  const tank = new Mesh(new CapsuleGeometry(0.085, 0.36, 6, 16), bottle);
  tank.position.set(0, 0, -0.13);
  const valve = new Mesh(new CylinderGeometry(0.03, 0.03, 0.09, 10), paint('#c8ccd0', 0.3, 0.8));
  valve.position.set(0, -0.31, -0.13);
  g.add(tank, valve, box(0.24, 0.5, 0.03, dark, 0, 0, -0.02));
  for (const y of [-0.12, 0.12]) {
    const band = new Mesh(new CylinderGeometry(0.09, 0.09, 0.035, 16), dark);
    band.position.set(0, y, -0.13);
    g.add(band);
  }
  return bake(g);
}

/** Two straps over the shoulders, for the front of the wearer. */
export function straps(): Group {
  const g = new Group();
  const yellow = paint('#2b2d31', 0.8);
  for (const x of [-0.115, 0.115]) g.add(box(0.045, 0.4, 0.02, yellow, x, 0, 0));
  g.add(box(0.28, 0.035, 0.022, yellow, 0, -0.1, 0.002));
  return bake(g);
}

/** Hydraulic cutters. */
export function cutters(): Group {
  const tool = new Group();
  const [red, steel] = [paint('#b3161c', 0.4), paint('#9aa0a6', 0.3, 0.8)];
  tool.add(box(0.13, 0.36, 0.13, red, 0, 0.1, 0), box(0.05, 0.05, 0.26, paint('#1d1e20'), 0, 0.12, 0.12));
  for (const side of [-1, 1]) {
    const blade = box(0.035, 0.3, 0.06, steel, side * 0.05, 0.4, 0);
    blade.rotation.z = -side * 0.28;
    tool.add(blade);
  }
  return bake(tool);
}

export function hoseRoll(): Group {
  const g = new Group();
  const cloth = paint('#c9b684', 0.95);
  for (const [r, thick] of [[0.2, 0.05], [0.115, 0.045]] as const) g.add(new Mesh(new TorusGeometry(r, thick, 10, 24), cloth));
  const end = tubeAt(0.04, 0.04, 0.12, '#b98a2c', 0.3);
  end.position.set(0.2, -0.16, 0.02);
  return bake(g.add(end));
}

export function firstAidBag(): Group {
  const g = new Group();
  const [red, white] = [paint('#c0191f', 0.7), paint('#ffffff', 0.7)];
  g.add(box(0.46, 0.3, 0.24, red, 0, 0.15, 0), box(0.16, 0.05, 0.01, white, 0, 0.16, 0.125), box(0.05, 0.16, 0.01, white, 0, 0.16, 0.125), box(0.2, 0.03, 0.03, paint('#1d1f22'), 0, 0.33, 0));
  return bake(g);
}

export function suitcase(colour: string): Mesh {
  const [dark, bag] = [paint('#1b1c1e', 0.8), new Mesh(new BoxGeometry(0.62, 0.42, 0.26), paint(colour, 0.6))];
  const strap = new Mesh(new BoxGeometry(0.06, 0.43, 0.27), dark);
  strap.position.x = 0.14;
  const grip = new Mesh(new TorusGeometry(0.07, 0.016, 8, 14, Math.PI), dark);
  grip.position.y = 0.21;
  bag.add(strap, grip);
  bag.castShadow = true;
  return bag;
}

/** A small case on wheels, pulled by its long handle. Goes beside somebody who faces +z. */
export function trolley(colour: string): Group {
  const g = new Group();
  const [metal, dark] = [paint('#b9bec3', 0.3, 0.7), paint('#17181a', 0.9)];
  g.add(box(0.32, 0.46, 0.2, paint(colour, 0.5), 0, 0.3, 0));
  for (const x of [-0.1, 0.1]) g.add(box(0.018, 0.42, 0.018, metal, x, 0.72, -0.06), box(0.05, 0.08, 0.08, dark, x, 0.04, -0.05));
  g.add(box(0.24, 0.03, 0.03, dark, 0, 0.93, -0.06));
  const made = bake(g);
  made.rotation.x = 0.32;
  made.position.set(-0.3, 0, -0.42);
  return made;
}

/** The two ends of the belt: at the ground, and at the hold of the plane. */
export const BELT = { x: -5, low: { y: 0.82, z: 3.05 }, high: { y: 2.42, z: -1.55 } };
const FLAT = 0.06;

/** A belt loader: a low truck with a conveyor that lifts to the plane's hold. */
export class BeltLoader extends Group {
  /** From 0, lying flat, to 1, up at the hold. */
  raised = 0;
  private belt = new Group();
  private slats: Mesh[] = [];
  private length: number;
  private full: number;

  constructor() {
    super();
    const { low, high } = BELT;
    this.length = Math.hypot(high.y - low.y, high.z - low.z);
    this.full = Math.atan2(high.y - low.y, low.z - high.z);
    const [yellow, dark, tyre, steel] = [paint('#e0a81a', 0.5), paint('#26282b', 0.9), paint('#151617', 0.9), paint('#c9ced2', 0.4, 0.6)];
    const base = new Group();
    base.add(box(1.0, 0.34, 3.9, yellow, 0, 0.42, 0.9), box(0.42, 0.5, 0.7, yellow, -0.72, 0.5, 2), box(0.34, 0.08, 0.4, dark, -0.72, 0.8, 1.95), box(0.34, 0.4, 0.07, dark, -0.72, 1, 1.75));
    const wheel = new Mesh(new TorusGeometry(0.12, 0.02, 8, 18), dark);
    wheel.position.set(-0.72, 1.05, 2.3);
    base.add(wheel);
    for (const x of [-0.52, 0.52]) for (const z of [-0.5, 2.2]) {
      const w = new Mesh(new CylinderGeometry(0.27, 0.27, 0.2, 18).rotateZ(Math.PI / 2), tyre);
      w.position.set(x, 0.27, z);
      base.add(w);
    }
    const frame = new Group();
    const middle = -this.length / 2;
    frame.add(box(0.72, 0.07, this.length, dark, 0, 0, middle));
    for (const x of [-0.42, 0.42]) {
      frame.add(box(0.1, 0.18, this.length + 0.1, yellow, x, 0, middle), box(0.04, 0.04, this.length, steel, x, 0.34, middle));
      for (let n = 0; n <= 6; n++) frame.add(box(0.03, 0.3, 0.03, steel, x, 0.2, (-this.length * n) / 6));
    }
    this.belt.add(bake(frame));
    // Ribs that run along, so that everyone sees the belt move.
    const rib = paint('#54585d', 0.9);
    this.slats = Array.from({ length: 12 }, () => box(0.7, 0.015, 0.05, rib, 0, 0.043, 0));
    this.belt.add(...this.slats);
    this.belt.position.set(0, low.y, low.z);
    this.position.x = BELT.x;
    this.add(bake(base), this.belt);
    this.turn(0, 0);
  }

  /** `run` is how far the belt has moved, up to the plane when it grows. */
  turn(up: number, run: number): void {
    this.raised = up;
    this.belt.rotation.x = FLAT + (this.full - FLAT) * up;
    this.slats.forEach((slat, n) => (slat.position.z = -((((n / this.slats.length) * this.length + run) % this.length) + this.length) % this.length));
  }

  /** A place on the belt. `t` runs from 0 at the hold to 1 at the ground. */
  at(t: number): Vector3 {
    const { low, high } = BELT;
    return new Vector3(BELT.x, high.y + (low.y - high.y) * t + 0.25, high.z + (low.z - high.z) * t);
  }

  get lean(): number {
    return this.belt.rotation.x;
  }
}

/** The baggage car: a small tractor that pulls a flat cart. The middle of the cart is at x = 0. */
export function baggageCar(trailerOnly=false): Group {
  const g = new Group();
  const [frame, tyre, white, dark] = [paint('#d3a017', 0.5), paint('#151617', 0.9), paint('#e6e9eb', 0.45), paint('#24272b', 0.7)];
  g.add(box(2, 0.1, 1.2, frame, 0, 0.5, 0), box(0.08, 0.7, 1.2, frame, 0.98, 0.85, 0), box(0.08, 0.7, 1.2, frame, -0.98, 0.85, 0), box(0.8, 0.05, 0.06, dark, 1.35, 0.4, 0));
  if(!trailerOnly)g.add(
    box(1.9, 0.42, 1.05, white, 2.65, 0.5, 0), box(0.8, 0.22, 1, white, 3.2, 0.8, 0), box(0.5, 0.1, 0.9, dark, 2.25, 0.75, 0), box(0.1, 0.45, 0.9, dark, 2.02, 0.98, 0),
    box(1.45, 0.06, 1.1, paint('#1d4f91', 0.5), 2.45, 1.95, 0), box(0.04, 0.12, 0.2, paint('#fff3cf', 0.3), 3.61, 0.75, 0.32), box(0.04, 0.12, 0.2, paint('#fff3cf', 0.3), 3.61, 0.75, -0.32),
  );
  if(!trailerOnly)for (const x of [1.8, 3.1]) for (const z of [-0.48, 0.48]) g.add(box(0.05, 1.2, 0.05, dark, x, 1.35, z));
  for (const [x, r] of [[-0.7, 0.22], [0.7, 0.22], [2.1, 0.27], [3.2, 0.27]] as const) for (const z of [-0.5, 0.5]) {
    if(trailerOnly && x>1)continue;
    const wheel = new Mesh(new CylinderGeometry(r, r, 0.14, 18).rotateX(Math.PI / 2), tyre);
    wheel.position.set(x, r, z);
    g.add(wheel);
  }
  return bake(g);
}
