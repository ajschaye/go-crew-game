import { Group, Mesh, TorusGeometry } from 'three';
import { bake } from './bake.ts';
import { box, paint } from './models.ts';
import { white, red, gold, silver, navy, cylinder, oval } from './depot.ts';

/** The same item travels on the trolley after the child matches its tag. */
export function freight(icon: string) {
  const g = new Group(),
    blue = paint('#269bdb'),
    brown = paint('#915830');
  function hoop(x: number, y: number, r: number) {
    const ring = new Mesh(new TorusGeometry(r, 0.036, 6, 20), navy);
    ring.position.set(x, y, 0);
    g.add(ring);
  }
  if (['🐱', '🐶', '🐰', '🧸'].includes(icon)) {
    const fur = icon === '🐰' ? white : icon === '🐱' ? gold : brown;
    g.add(
      oval(fur, 0, 0.29, 0, 0.25, 0.3, 0.2),
      oval(fur, 0, 0.64, 0, 0.29, 0.25, 0.22),
      oval(navy, 0, 0.59, 0.21, 0.062, 0.04, 0.035),
    );
    for (const s of [-1, 1])
      g.add(
        oval(navy, s * 0.104, 0.682, 0.207, 0.028, 0.034, 0.023),
        oval(fur, s * 0.21, icon === '🐶' ? 0.56 : 0.81, 0, 0.094, icon === '🐰' ? 0.24 : icon === '🐶' ? 0.19 : 0.11, 0.081),
        oval(fur, s * 0.19, 0.096, 0.13, 0.12, 0.098, 0.11),
      );
  } else if (icon === '🍎' || icon === '⚽' || icon === '🏀') {
    g.add(oval(icon === '🍎' ? red : icon === '⚽' ? white : paint('#fd7f27'), 0, 0.334, 0, 0.34, 0.34, 0.34));
    if (icon === '🍎') g.add(cylinder(brown, 0.028, 0.19, 0, 0.72, 0), oval(paint('#59b852'), 0.09, 0.76, 0, 0.11, 0.05, 0.04));
    else
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        g.add(oval(navy, 0.329 * Math.cos(a), 0.334, 0.329 * Math.sin(a), 0.065, 0.095, 0.065));
      }
  } else if (icon === '🚲' || icon === '🛹') {
    const bike = icon === '🚲';
    for (const s of [-1, 1]) hoop(0.41 * s, bike ? 0.22 : 0.11, bike ? 0.2 : 0.08);
    g.add(box(1.17, 0.09, 0.24, blue, 0, 0.23, 0));
    if (bike)
      g.add(
        box(0.074, 0.55, 0.1, silver, 0.41, 0.47, 0),
        box(0.22, 0.08, 0.13, navy, 0.41, 0.78, 0),
        box(0.08, 0.37, 0.09, silver, -0.26, 0.45, 0),
        box(0.31, 0.07, 0.18, navy, -0.26, 0.65, 0),
      );
  } else if (icon === '🥛' || icon === '🥁') {
    const milk = icon === '🥛';
    g.add(
      cylinder(milk ? white : red, milk ? 0.21 : 0.42, 0.57, 0, 0.3, 0),
      cylinder(milk ? blue : white, milk ? 0.17 : 0.44, 0.08, 0, 0.62, 0),
    );
    if (!milk) g.add(cylinder(white, 0.44, 0.08, 0, 0.04, 0), box(0.85, 0.06, 0.07, gold, 0.1, 0.71, 0.1));
  } else if (icon === '🎺' || icon === '🎻') {
    if (icon === '🎺') {
      const bell = cylinder(gold, 0.28, 0.87, 0, 0.375, 0, 0.065);
      bell.rotation.z = 1.57;
      g.add(bell, box(0.8, 0.1, 0.14, gold, 0, 0.11, 0));
      for (const x of [-0.16, 0, 0.16]) g.add(cylinder(gold, 0.044, 0.51, x, 0.33, 0));
    } else
      g.add(
        oval(brown, 0, 0.21, 0, 0.25, 0.21, 0.14),
        oval(brown, 0, 0.47, 0, 0.21, 0.17, 0.12),
        box(0.09, 0.7, 0.13, navy, 0, 0.58, 0.09),
      );
  } else if (icon === '🧢') g.add(oval(blue, 0, 0.15, 0, 0.4, 0.24, 0.4), oval(blue, 0.2, 0.07, 0.25, 0.39, 0.04, 0.34));
  else if (icon === '🧤') {
    for (const side of [-1, 1])
      g.add(
        oval(red, 0.21 * side, 0.32, 0, 0.16, 0.31, 0.13),
        oval(red, 0.38 * side, 0.23, 0, 0.1, 0.14, 0.12),
        box(0.33, 0.09, 0.22, white, 0.21 * side, 0.066, 0),
      );
  } else if (icon === '🧥')
    g.add(
      box(0.53, 0.72, 0.3, blue, 0, 0.37, 0),
      box(0.94, 0.45, 0.26, blue, 0, 0.51, 0),
      box(0.04, 0.72, 0.04, white, 0, 0.37, 0.16),
    );
  else
    for (let j = 0; j < 4; j++)
      g.add(
        box(
          1 - j * 0.032,
          0.11,
          0.62,
          icon === '🥪' ? [gold, red, paint('#56842b'), gold][j]! : j % 2 ? white : red,
          0,
          0.06 + j * 0.11,
          0,
        ),
      );
  const model = bake(g);
  model.position.y = 1.75;
  return model;
}
