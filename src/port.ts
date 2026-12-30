import { type Object3D, Group, Mesh, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute, TorusGeometry } from 'three';
import { glow } from './bake.ts';
import { box, paint } from './models.ts';
import { cylinder, navy, gold, white, red, silver, rubber } from './depot.ts';
import { random } from './traffic.ts';

/** Piling caps, moored sailboats, a harbor light, a gantry crane and a suspension bridge. */
export function waterfront(port: Group) {
  const timber = paint('#594436'),
    canvas = paint('#f7e8c9');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const z = 8 - i * 5.7;
      if (i % 3 === 0) {
        for (const x of [13.5, 16, 18.5]) {
          port.add(cylinder(timber, 0.21, 2, s * x, 0.39, z), cylinder(white, 0.23, 0.22, s * x, 1.39, z));
        }
      }
      if (i % 6 === 1) {
        const boat = new Group();
        const hull = cylinder(white, 1.14, 0.91, 0, 0.45, 0, 1.35);
        hull.scale.z = 2.3;
        const band = cylinder(i === 1 ? navy : red, 1.32, 0.14, 0, 0.77, 0, 1.35);
        band.scale.z = 2.31;
        boat.add(
          hull,
          band,
          box(1.44, 0.58, 1.9, navy, 0, 1, 0),
          box(1.56, 0.12, 2, white, 0, 1.3, 0),
          cylinder(silver, 0.067, 7, 0, 4, -0.4),
          box(0.1, 0.15, 2.7, canvas, 0, 2, 1),
        );
        for (let j = 0; j < 14; j++) boat.add(box(0.065, 0.36, 2.6 - j * 0.18, canvas, 0, 2.25 + j * 0.36, 1 - j * 0.09));
        boat.position.set(s * 16, 0, z);
        port.add(boat);
      }
    }
    for (const z of [-28, -95]) {
      for (let n = 0; n < 5; n++) port.add(cylinder(n % 2 ? red : white, 2 - 0.21 * n, 2, s * 20, 1 + 2 * n, z, 1.79 - 0.21 * n));
      port.add(
        cylinder(navy, 1.65, 0.27, s * 20, 10.1, z),
        cylinder(glow('#fff2a2'), 0.98, 1.2, s * 20, 10.8, z),
        cylinder(red, 1.52, 1, s * 20, 11.9, z, 0.08),
      );
    }
    for (const z of [-66, -128]) {
      port.add(box(2.1, 22, 2.2, navy, s * 14, 11, z), box(1.26, 4, 2.2, navy, s * 14, 23, z), box(48, 1.36, 6, silver, 0, 11, z));
      for (let i = 0; i < 14; i++) {
        const h = 2 + 10 * (i / 14) ** 2;
        port.add(cylinder(navy, 0.065, h, s * i, 11 + h / 2, z), box(1.14, 0.16, 0.35, navy, s * i, 11 + h, z));
      }
    }
  }
  const crane = new Group();
  for (const x of [-3, 3]) crane.add(box(0.5, 17, 0.62, gold, x, 8.5, 0));
  crane.add(box(22, 0.4, 0.56, gold, -4, 16.75, 0), box(22, 0.4, 0.56, gold, -4, 15.24, 0), box(2.2, 1.52, 2, navy, -2, 14.3, 0));
  for (let i = 0; i < 18; i++) {
    const strut = box(0.16, 1.99, 0.52, gold, -14 + i * 1.19, 16, 0);
    strut.rotation.z = i % 2 ? 0.71 : -0.71;
    crane.add(strut);
  }
  crane.add(cylinder(rubber, 0.046, 7, -9, 11.6, 0), box(3.59, 1.85, 2.6, red, -9, 7.24, 0));
  crane.position.set(22, 0, -47);
  port.add(crane);
}

/** Two spreading wakes, or concentric sprays under the rotor, in one draw. */
export function wash(root: Object3D, heli: boolean) {
  const rng = random(89);
  const seeds = Array.from({ length: 390 }, () => [rng(), rng(), rng()] as const);
  const geometry = new BufferGeometry(),
    points = new Float32BufferAttribute(seeds.length * 3, 3);
  const mat = new PointsMaterial({ color: '#e1f8ff', transparent: true, size: 0.13, opacity: 0.75, depthWrite: false });
  const foam = new Points(geometry.setAttribute('position', points), mat);
  foam.frustumCulled = false;
  root.add(foam);
  return (t: number, x: number, still: boolean) => {
    mat.opacity = !heli && still ? 0 : 0.67;
    if (!mat.opacity) return;
    seeds.forEach(([phase, angle, noise], n) => {
      const f = (phase + t * (heli ? 0.74 : 0.56)) % 1;
      const r = 1 + f * 3 + noise * 0.6;
      const h = 0.17 + Math.sin(f * Math.PI) * noise * 0.36;
      if (heli) points.setXYZ(n, x + Math.sin(angle * 6.28) * r, h, Math.cos(angle * 6.28) * r);
      else points.setXYZ(n, x + (n % 2 ? 1 : -1) * (1.21 + f * 1.6 + angle * 0.47), h, f * 7 - 0.72);
    });
    points.needsUpdate = true;
  };
}
export function buoy() {
  const ring = new Group();
  ring.add(new Mesh(new TorusGeometry(0.44, 0.096, 9, 36), paint('#ff651a')));
  for (let i = 0; i < 4; i++) {
    const band = new Mesh(new TorusGeometry(0.44, 0.1, 9, 6, 0.31), white);
    band.rotation.z = (i * Math.PI) / 2;
    ring.add(band);
  }
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}
