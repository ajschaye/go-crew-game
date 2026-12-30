import { Group, Mesh, TorusGeometry } from 'three';
import { bake, glow } from './bake.ts';
import { box, lettering, paint } from './models.ts';
import { cylinder, oval, white, red, gold, navy, glass, rubber, silver } from './depot.ts';

export function boatModel() {
  const g = new Group();
  for (const [height, material, y] of [
    [0.45, navy, 0.06],
    [0.48, red, 0.45],
    [0.12, white, 0.73],
  ] as const) {
    const hull = cylinder(material, 1.28, height, 0, y, 0, 1.36, 16);
    hull.scale.z = 2.3;
    g.add(hull);
  }
  g.add(
    box(1.79, 1.17, 2.3, white, 0, 1.32, -0.42),
    box(1.83, 0.69, 2.34, glass, 0, 1.72, -0.42),
    box(2.12, 0.17, 2.64, red, 0, 2.16, -0.42),
    box(0.11, 1.24, 0.11, navy, 0, 2.78, -0.39),
    box(1, 0.18, 0.22, white, 0, 3.31, -0.39),
    box(0.56, 0.13, 0.2, glow('#299bff'), 0, 2.35, 0.53),
  );
  for (const side of [-1, 1]) {
    const x = side * 1.15;
    for (const z of [-1.5, -0.65, 0.55]) g.add(box(0.08, 0.9, 0.1, white, side * 0.91, 1.68, z));
    for (const z of [-1.7, -0.8, 0, 0.8, 1.7]) {
      g.add(cylinder(silver, 0.038, 0.58, x, 0.98, z), oval(rubber, x * 1.1, 0.56, z, 0.135, 0.32, 0.135));
    }
    g.add(
      box(0.06, 0.07, 3.52, silver, x, 1.26, 0),
      box(0.1, 0.09, 1, white, side * 0.42, 1.73, 0.77),
      box(0.12, 0.13, 0.14, glow(side < 0 ? '#ff3e1e' : '#18fb7b'), side * 0.94, 2.3, -0.56),
    );
    const ring = new Mesh(new TorusGeometry(0.29, 0.067, 8, 24), paint('#f47721'));
    ring.position.set(side * 0.52, 1.17, 0.81);
    g.add(ring, cylinder(navy, 0.2, 0.81, side * 0.39, 0.68, 2.34));
  }
  const name = lettering('GO CREW', '#fff', 1.32, 0.29);
  name.position.set(0, 0.51, 3.12);
  g.add(name);
  return bake(g);
}

export function heliModel() {
  const g = new Group();
  g.add(
    oval(red, 0, 0.37, -0.5, 1.05, 1, 1.87),
    oval(glass, 0, 0.54, -1.02, 1.03, 0.83, 1.48),
    oval(white, 0, 0.08, -0.63, 1.09, 0.46, 1.76),
    oval(red, 0, 1.15, 0.07, 0.79, 0.51, 1.12),
    cylinder(navy, 0.13, 0.75, 0, 1.64, 0),
  );
  const tail = cylinder(red, 0.46, 4, 0, 0.56, 2.64, 0.145);
  tail.rotation.x = 1.45;
  const fin = box(0.13, 1.77, 0.62, red, 0, 1.12, 4.45);
  fin.rotation.x = 0.24;
  g.add(tail, fin, box(2, 0.09, 0.39, white, 0, 0.77, 3.83), box(0.13, 0.11, 0.18, glow('#ff4926'), 0, 2, 4.61));
  for (const s of [-1, 1]) {
    g.add(box(0.08, 0.11, 3.13, navy, s * 0.97, -0.91, -0.45), box(0.07, 0.91, 0.09, red, s * 1, 0.52, -0.91));
    for (const z of [-1.22, 0.31]) {
      const leg = cylinder(silver, 0.05, 0.91, s * 0.81, -0.52, z);
      leg.rotation.z = s * 0.4;
      g.add(leg);
    }
    const duct = cylinder(rubber, 0.2, 0.59, s * 0.45, 1.3, 0.9);
    duct.rotation.x = Math.PI / 2;
    g.add(duct);
    g.add(box(0.12, 0.13, 0.14, glow(s < 0 ? '#ff3e1e' : '#18fb7b'), s * 1, 0.84, -0.48));
  }
  const main = bake(g),
    blade = new Group();
  for (let i = 0; i < 4; i++) {
    const one = new Group();
    one.add(box(0.17, 0.048, 4.4, navy, 0, 0, 2.2), box(0.18, 0.05, 0.3, gold, 0, 0, 4.36));
    one.rotation.y = (i * Math.PI) / 2;
    blade.add(one);
  }
  const rotor = bake(blade);
  rotor.name = 'rotor';
  rotor.position.y = 1.97;
  const small = rotor.clone();
  small.scale.setScalar(0.14);
  small.rotation.z = Math.PI / 2;
  small.position.set(0.24, 1, 4.43);
  small.name = 'tailRotor';
  return main.add(rotor, small);
}
