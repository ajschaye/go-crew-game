import { Group, Mesh, CylinderGeometry, SphereGeometry, type Material } from 'three';
import { box, lettering, paint } from './models.ts';
import { bake, glow } from './bake.ts';

export function cylinder(m: Material, r: number, h: number, x: number, y: number, z: number, top = r, n = 18) {
  const obj = new Mesh(new CylinderGeometry(top, r, h, n), m);
  obj.position.set(x, y, z);
  return obj;
}
export function oval(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  // Hands, shoes and paws are too small for anybody to count their corners, and there are hundreds of them in a street.
  const small = Math.max(w, h, d) < 0.6;
  const obj = new Mesh(new SphereGeometry(1, small ? 12 : 20, small ? 8 : 12), m);
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}
export const navy = paint('#153047'),
  white = paint('#f0f3ed'),
  silver = paint('#a0b3c4'),
  red = paint('#d32320'),
  gold = paint('#ffb22c'),
  glass = paint('#345772'),
  rubber = paint('#19212d');
export function depot(airport: boolean) {
  const g = new Group();
  const trim = airport ? navy : red;
  const facade = airport ? silver : paint('#963e31');
  const light = glow('#fff6cc');
  g.add(
    box(17, 8, 0.5, facade, 0, 4, -6),
    box(17, 0.26, 10, navy, 0, 7.8, -2),
    box(16, 5, 0.2, navy, 0, 2.5, -5.68),
    box(17, 0.7, 0.38, trim, 0, 6.08, -5.5),
  );
  for (let i = -8; i <= 8; i += 2) {
    g.add(box(0.12, 7.8, 0.45, white, i, 3.9, -5.45), box(1.8, 1.16, 0.23, glass, i, 6.97, -5.6));
    if (airport) for (let j = 0; j < 3; j++) g.add(box(1.8, 1.5, 0.23, glass, i, 1 + j * 1.62, -5.5));
  }
  for (const x of [-8, 8]) {
    g.add(
      box(0.68, 7.9, 8.6, facade, x, 3.95, -1.5),
      box(0.79, 0.72, 8.7, trim, x, 1.12, -1.48),
      box(0.82, 0.28, 8.76, white, x, 1.63, -1.48),
      box(0.75, 7.75, 0.3, white, x, 3.88, 2.87),
    );
    for (let i = 0; i < 6; i++) g.add(box(0.94, 0.2, 0.1, i % 2 ? rubber : gold, x, 0.2 + i * 0.2, 3.07));
  }
  for (let i = 0; i < 4; i++) {
    const z = -5 + i * 2.45;
    g.add(box(16, 0.23, 0.21, silver, 0, 7.56, z));
    for (const x of [-4, 4]) g.add(box(3, 0.08, 0.24, light, x, 7.39, z));
  }
  g.add(box(16, 1.35, 0.5, trim, 0, 7.12, 2.95), box(16, 0.09, 0.6, white, 0, 6.5, 2.95));
  const sign = lettering(airport ? 'HANGAR   02' : 'ENGINE   01', '#ffffff', 6, 0.74);
  sign.position.set(0, 7.12, 3.22);
  g.add(sign);
  for (const side of [-1, 1]) {
    const x = side * (airport ? 6.45 : 4.2);
    g.add(box(0.1, 0.015, 16, gold, x, 0.012, 3), box(1.7, 2, 0.78, trim, side * 6.6, 1, -4.74));
    for (let i = 0; i < 6; i++) g.add(box(1.58, 0.033, 0.15, white, side * 6.6, 0.38 + i * 0.27, -4.32));
    for (let i = 0; i < 5; i++) g.add(box(0.16, 0.012, 0.85, white, x - side * 0.48, 0.013, 4 + i * 1.5));
    for (let i = 0; i < 4; i++) {
      const pole = cylinder(i % 2 ? gold : red, 0.17, 1.12, side * (4.6 + i * 0.42), 0.56, -4.72);
      g.add(pole, cylinder(white, 0.14, 0.1, pole.position.x, 1.14, -4.72));
    }
  }
  return bake(g);
}

export function cat() {
  const g = new Group(),
    fur = paint('#e38a39');
  g.add(
    oval(fur, 0, 0.26, 0, 0.19, 0.21, 0.33),
    oval(fur, 0, 0.49, 0.2, 0.21, 0.19, 0.17),
    oval(white, 0, 0.45, 0.34, 0.12, 0.08, 0.045),
  );
  for (const x of [-0.11, 0.11]) {
    g.add(cylinder(fur, 0.095, 0.2, x, 0.65, 0.19, 0.008, 3), oval(rubber, x, 0.53, 0.344, 0.028, 0.04, 0.021));
    for (const z of [-0.22, 0.18]) g.add(cylinder(white, 0.052, 0.17, x, 0.085, z));
  }
  const tail = cylinder(fur, 0.046, 0.51, 0.14, 0.42, -0.36);
  tail.rotation.z = -0.45;
  g.add(tail);
  return bake(g);
}
