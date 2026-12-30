import { bake, glow } from './bake.ts';
import { oval, white } from './depot.ts';
/** Balloons, confetti and rainbows for the smallest children. */
import {
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { box, paint } from './models.ts';

const COLOURS = ['#e63946', '#ffb703', '#2a9d8f', '#3a86ff', '#ff70a6', '#8338ec'];

/** One big balloon on a string. */
export function balloon(look: number): Group {
  const g = new Group();
  const side = [
    [0, -0.95],
    [0.1, -0.93],
    [0.34, -0.72],
    [0.66, -0.25],
    [0.78, 0.2],
    [0.7, 0.6],
    [0.45, 0.88],
    [0, 1],
  ] as const;
  const colour = COLOURS[look % COLOURS.length]!;
  const skin = new Mesh(
    new LatheGeometry(
      side.map(([x, y]) => new Vector2(x, y)),
      28,
    ),
    new MeshStandardMaterial({ color: colour, roughness: 0.18, emissive: colour, emissiveIntensity: 0.25 }),
  );
  skin.position.y = 2;
  skin.castShadow = true;
  return g.add(skin, box(0.025, 1.1, 0.025, paint('#f4f4f4'), 0, 0.5, 0));
}

const BITS = 220;
type Bit = { at: Vector3; way: Vector3; spin: Quaternion; turn: Vector3; left: number };

export class Confetti extends InstancedMesh {
  private bits: Bit[] = [];
  private next = 0;
  private matrixScratch = new Matrix4();
  private spinScratch = new Quaternion();
  private sizeScratch = new Vector3();

  constructor() {
    super(new PlaneGeometry(0.24, 0.15), new MeshBasicMaterial({ side: DoubleSide, toneMapped: false }), BITS);
    this.frustumCulled = false;
    for (let n = 0; n < BITS; n++) {
      this.setMatrixAt(n, new Matrix4().makeScale(0, 0, 0));
      this.setColorAt(n, new Color(COLOURS[n % COLOURS.length]));
      this.bits.push({ at: new Vector3(), way: new Vector3(), spin: new Quaternion(), turn: new Vector3(1, 0, 0), left: 0 });
    }
  }

  burst(from: Vector3, count: number, force = 5): void {
    for (let n = 0; n < count; n++) {
      const bit = this.bits[this.next++ % BITS]!;
      bit.at.copy(from);
      bit.way
        .set(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.3)
        .normalize()
        .multiplyScalar(force * (0.4 + Math.random()));
      bit.turn.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      bit.left = 1.6 + Math.random() * 1.2;
    }
  }

  update(dt: number): void {
    const m = this.matrixScratch,
      size = this.sizeScratch,
      turned = this.spinScratch;
    this.bits.forEach((bit, n) => {
      if (bit.left <= 0) return;
      bit.left -= dt;
      // Paper falls slowly.
      bit.way.y -= 7 * dt;
      bit.way.multiplyScalar(Math.max(0, 1 - dt * 1.6));
      bit.at.addScaledVector(bit.way, dt);
      bit.spin.multiply(turned.setFromAxisAngle(bit.turn, dt * 7));
      this.setMatrixAt(n, m.compose(bit.at, bit.spin, size.setScalar(Math.max(0, Math.min(1, bit.left * 2)))));
    });
    this.instanceMatrix.needsUpdate = true;
  }
}

/** A rainbow to go through. */
export function rainbow(): Group {
  const g = new Group();
  const cloud = new Group();
  const colors = ['#ff4549', '#ff8828', '#ffdc34', '#61df74', '#35afff', '#9853ec'];
  colors.forEach((colour, n) => {
    for (const outer of [false, true]) {
      const arc = new Mesh(
        new TorusGeometry(outer ? 11.4 + n * 0.26 : 10.4 - n * 0.45, outer ? 0.14 : 0.23, 8, 64, Math.PI),
        new MeshBasicMaterial({ color: colour, transparent: true, opacity: outer ? 0.37 : 0.92, fog: false, toneMapped: false }),
      );
      g.add(arc);
    }
  });
  const shine = glow('#fff6ae');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) cloud.add(oval(white, side * (8.6 + i), 0.43, 0.18, 1.36, i === 2 ? 1.98 : 1 + 0.4 * (i % 2), 1.1));
    for (let i = 0; i < 6; i++) {
      const angle = 0.29 + i * 0.23;
      const x = side * 10.97 * Math.cos(angle),
        y = 10.97 * Math.sin(angle);
      cloud.add(box(0.12, 0.67, 0.14, shine, x, y, 0.27), box(0.53, 0.13, 0.14, shine, x, y, 0.27));
    }
  }
  return g.add(bake(cloud));
}
