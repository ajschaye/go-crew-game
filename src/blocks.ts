import { tunnelBlock } from './road.ts';
import { Group, Mesh, MeshBasicMaterial } from 'three';
import { box, paint, lettering } from './models.ts';
import { bake, glow } from './bake.ts';
import { gold, white, navy, silver, glass, cylinder, oval } from './depot.ts';
import { prefs } from './crew.ts';
import { commuter } from './district.ts';

/** A recessed room with a sill, drawn curtains and furniture behind a pair of sashes. */
export function bayWindow(g: Group, lit: boolean, seed: number) {
  const walnut = paint('#6d3f35'),
    stone = paint('#d6bda2'),
    fabric = paint(['#cd6c5a', '#739eae', '#94ad84'][seed % 3]!);
  g.add(box(1.96, 2.22, 0.1, lit ? glow('#ffc980') : glass, 0, 0, 0));
  for (const s of [-1, 1]) g.add(box(0.1, 2.26, 0.72, stone, s * 0.92, 0, 0.36), box(0.31, 1.88, 0.1, fabric, s * 0.7, 0, 0.43));
  for (const s of [-1, 1]) g.add(box(2.05, 0.13, 0.85, stone, 0, s * 1.06, 0.36));
  g.add(box(0.048, 2.12, 0.05, navy, 0, 0, 0.72), box(1.9, 0.055, 0.05, navy, 0, 0.07, 0.72));
  const side = seed % 2 ? 1 : -1;
  g.add(
    box(1.04, 0.12, 0.41, walnut, 0, -0.52, 0.27),
    box(0.86, 0.45, 0.3, walnut, 0, -0.79, 0.23),
    cylinder(gold, 0.042, 0.44, side * 0.26, -0.28, 0.27),
    cylinder(lit ? glow('#fff6b4') : white, 0.2, 0.23, side * 0.26, -0.03, 0.27, 0.12, 8),
    box(0.31, 0.45, 0.09, navy, -side * 0.29, -0.24, 0.29),
  );
}

export function blockLife(block: Group, parts: Group, piece: number, level: number, night: boolean, little: boolean) {
  const side = piece % 2 ? -1 : 1;
  const fine = new Group();
  if (level <= 2 || level === 4) {
    const brick = paint(piece % 2 ? '#89503c' : '#a26144'),
      trim = paint('#deb795');
    for (let n = 0; n < 2; n++) {
      const row = new Group();
      row.position.set(12.08, 0, -18 - n * 9);
      row.rotation.y = -Math.PI / 2;
      row.add(
        box(8.92, 13, 0.38, brick, 0, 6.52, 0),
        box(8.97, 0.38, 0.84, trim, 0, 13, 0.19),
        box(1.97, 2.58, 0.22, navy, 1.8, 2.62, 0.35),
        box(1.54, 1.18, 0.06, glass, 1.8, 3.1, 0.51),
        oval(gold, 2.33, 2.33, 0.52, 0.07, 0.07, 0.09),
      );
      for (let j = 0; j < 7; j++) {
        const h = 0.21 * (j + 1);
        row.add(box(2.21, h, 0.28, trim, 1.8, h / 2, 2.21 - j * 0.27));
        for (const s of [-1, 1]) row.add(cylinder(navy, 0.04, 0.84, 1.8 + s, h + 0.42, 2.21 - j * 0.27));
      }
      for (const s of [-1, 1]) {
        const rail = box(0.08, 0.1, 2.32, navy, 1.8 + s, 1.68, 1.4);
        rail.rotation.x = 0.66;
        row.add(rail);
      }
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 3; k++) {
          if (!j && k === 2) continue;
          const window = new Group();
          window.position.set(-2.94 + k * 2.77, 1.78 + j * 3.04, 0.17);
          bayWindow(window, night && (j + k + n) % 3 !== 1, j + k + n);
          row.add(window);
        }
      fine.add(row);
    }
  }
  if (level === 5 || level === 2 || level === 10) {
    for (let i = 0; i < 6; i++) {
      const person = commuter(i + piece);
      person.position.set(side * (9.49 + 0.39 * (i % 2)), 0.18, -15 - i * 2.33);
      person.rotation.y = side * (i % 2 ? 1.51 : -1.38);
      fine.add(person);
    }
    const rack = new Group();
    rack.position.set(-12.03, 0, -21);
    rack.rotation.y = Math.PI / 2;
    rack.add(box(6.4, 2.35, 0.26, navy, 0, 1.41, 0));
    for (let y = 0; y < 3; y++)
      for (let k = 0; k < 9; k++)
        rack.add(box(0.52, 0.42, 0.34, [white, gold, glass][(y + k) % 3]!, k * 0.67 - 2.7, 0.62 + y * 0.62, 0.23));
    fine.add(rack);
  }
  const details = bake(fine);
  block.add(details);
  // A tiled underpass on the night route. Keep both exits clear and the camera below the roof.
  if (tunnelBlock(level, piece, little)) {
    const concrete = paint('#52677c');
    for (let i = 0; i < 10; i++) {
      const z = -16 - i * 4.8;
      parts.add(box(18, 0.36, 4.86, concrete, 0, 7.66, z));
      for (const s of [-1, 1]) {
        parts.add(
          box(0.32, 7.86, 4.88, concrete, s * 8.7, 3.8, z),
          box(0.41, 0.32, 4.88, gold, s * 8.7, 0.88, z),
          box(0.42, 0.28, 4.88, white, s * 8.7, 2.4, z),
          box(0.5, 6.95, 0.16, silver, s * 8.61, 3.55, z),
          box(1.2, 0.14, 2.7, glow(little ? ['#59eefa', '#ff9ecd', '#ffef61', '#82ff74'][i % 4]! : '#ffffd7'), s * 4.5, 7.38, z),
        );
      }
    }
    const name = lettering('HARBOR   TUNNEL', '#ffffff', 5.9, 0.62);
    name.position.set(0, 7.75, -13.15);
    parts.add(box(18, 1.14, 0.42, navy, 0, 7.84, -13.5), name);
  }
  const lit = glow('#fa4325');
  for (const x of [-5.7, 5.7]) block.add(box(0.29, 0.28, 0.05, lit, x, 6.22, -10.79));
  const green = glow('#33ff86');
  for (const x of [-5.7, 5.7]) block.add(box(0.29, 0.28, 0.05, green, x, 5.48, -10.79));
  const lamps = block.children.slice(-4) as Mesh[];
  return () => {
    details.visible = block.position.z > -(prefs.quality === 'Speed' ? 38 : 64);
    const stop = block.position.z < -52;
    for (const [i, lamp] of lamps.entries())
      if (lamp.material instanceof MeshBasicMaterial)
        lamp.material.color.set(i < 2 ? (stop ? '#fb4a38' : '#601418') : stop ? '#12422e' : '#33ff86');
  };
}
