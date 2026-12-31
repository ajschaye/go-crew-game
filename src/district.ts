import {
  Group,
  Mesh,
  Vector3,
  TorusGeometry,
  Points,
  PointsMaterial,
  Float32BufferAttribute,
  BufferGeometry,
  MeshBasicMaterial, Color } from 'three';
import { trail } from './discovery.ts';
import { extraBlock } from './avenue.ts';
import { bake, glow } from './bake.ts';
import { box, lettering, paint, TRAFFIC } from './models.ts';
import { cat, cylinder, navy, white, gold, red, glass, rubber, silver, oval } from './depot.ts';
import { Smoke } from './effects.ts';
import { random } from './traffic.ts';
import type { Season } from './crew.ts';

export function bus(school: boolean) {
  const g = new Group();
  const paintwork = school ? gold : white;
  g.add(
    box(2.04, 2.3, 5, paintwork, 0, 1.56, 0),
    box(2.06, 0.9, 5.02, glass, 0, 1.88, 0),
    box(2.08, 0.25, 5.04, school ? rubber : navy, 0, 1.22, 0),
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) g.add(box(0.05, 1, 0.066, paintwork, side * 1.031, 1.82, -2.45 + i * 0.82));
    for (const z of [-1.51, 1.51]) {
      const tire = cylinder(rubber, 0.42, 0.21, side * 0.98, 0.42, z);
      tire.rotation.z = Math.PI / 2;
      g.add(tire);
      const rim = cylinder(silver, 0.24, 0.215, side * 0.98, 0.42, z);
      rim.rotation.z = Math.PI / 2;
      g.add(rim);
    }
    g.add(box(0.2, 0.17, 0.06, glow('#ff3017'), side * 0.8, 0.77, 2.51));
  }
  const line = lettering(school ? 'SCHOOL BUS' : 'M 12', school ? '#172128' : '#ffcc44', 1.32, 0.21);
  line.position.set(0, 2.52, 2.53);
  g.add(line);
  return bake(g);
}

function cart() {
  const g = new Group();
  g.add(
    box(1.05, 0.72, 1.98, red, 0, 0.62, 0),
    box(1.13, 0.07, 2.08, silver, 0, 1.01, 0),
    box(0.8, 0.36, 0.86, glass, 0, 1.22, -0.5),
    box(0.86, 0.05, 0.92, silver, 0, 1.42, -0.5),
    cylinder(navy, 0.04, 2.35, 0, 1.2, 0),
  );
  // Buns behind the glass, bottles on the counter, and a painted sign on both long sides.
  for (let i = 0; i < 3; i++) g.add(oval(gold, 0, 1.12, -0.76 + i * 0.26, 0.3, 0.07, 0.09));
  g.add(cylinder(red, 0.05, 0.24, 0.3, 1.16, 0.4), cylinder(gold, 0.05, 0.24, 0.3, 1.16, 0.56));
  for (const s of [-1, 1]) {
    const sign = lettering('HOT DOGS', '#fff3c8', 1.6, 0.36);
    sign.position.set(s * 0.535, 0.66, 0);
    sign.rotation.y = (s * Math.PI) / 2;
    g.add(sign);
  }
  for (const z of [-0.64, 0.64]) {
    const wheel = cylinder(rubber, 0.24, 1.08, 0, 0.24, z);
    wheel.rotation.z = Math.PI / 2;
    g.add(wheel);
  }
  g.add(cylinder(red, 1.36, 0.64, 0, 2.32, 0, 0.06, 8), cylinder(gold, 1.37, 0.17, 0, 1.98, 0, 1.37, 8));
  return g;
}

export function commuter(n: number) {
  const figure = new Group();
  const coat = paint(['#853a33', '#24517a', '#d69034', '#187958'][n % 4]!);
  const skin = paint(n % 2 ? '#a26948' : '#dda980');
  figure.add(
    oval(skin, 0, 1.54, 0, 0.142, 0.194, 0.148),
    oval(rubber, 0, 1.65, -0.02, 0.15, 0.105, 0.15),
    cylinder(coat, 0.2, 0.64, 0, 1.06, 0, 0.23, 9),
  );
  for (const s of [-1, 1]) {
    const limb = cylinder(navy, 0.091, 0.77, s * 0.104, 0.42, s * 0.086);
    limb.rotation.x = 0.23 * s;
    figure.add(limb, oval(rubber, 0.1 * s, 0.075, s * 0.17 + 0.04, 0.094, 0.071, 0.156));
    const arm = cylinder(coat, 0.076, 0.55, 0.252 * s, 1.095, 0);
    arm.rotation.z = s * 0.15;
    figure.add(arm, oval(skin, 0.3 * s, 0.785, 0, 0.075, 0.1, 0.078));
  }
  return figure;
}

/** Each city block owns a small set of animated objects. Coordinates never enter the playing lanes. */
export function dressBlock(block: Group, parts: Group, piece: number, level: number, season: Season, little: boolean, night = false) {
  const side = piece % 2 ? 1 : -1;
  if (piece % 2 === 0) {
    const stand = new Group();
    stand.add(box(1.74, 2.2, 1.23, navy, 0, 1.27, 0), box(2, 0.19, 1.5, red, 0, 2.45, 0));
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        stand.add(
          box(0.42, 0.5, 0.069, j ? white : gold, (i - 1) * 0.5, 0.89 + j * 0.62, 0.64),
          box(0.27, 0.068, 0.03, navy, (i - 1) * 0.5, 0.97 + j * 0.62, 0.684),
        );
    const news = lettering('NEWS', '#ffffff', 1.42, 0.35);
    news.position.set(0, 2.08, 0.63);
    stand.add(news);
    // Between the stoops of the brownstones, where there are any.
    stand.position.set(-side * 10.52, 0.16, -20.9);
    stand.rotation.y = side * 0.63;
    parts.add(stand);
  }
  const stall = cart();
  stall.position.set(side * 10.74, 0.18, -37);
  parts.add(stall);
  for (const signSide of [-1, 1]) {
    const street = lettering(23 + level * 3 + piece + ' ST', '#ffffff', 1.56, 0.48);
    street.position.set(signSide * 9.1, 3.86, -10.83);
    parts.add(box(2, 0.62, 0.12, paint('#136d51'), signSide * 9.1, 3.85, -10.92), street);
    for (let n = 0; n < 4; n++) {
      const person = commuter(piece + n);
      person.position.set(signSide * (10.2 + (n % 2) * 0.8), 0.18, -14 - n * 14.5);
      person.rotation.y = -signSide * 1.07;
      parts.add(person);
    }
    // Slats over the drain and a park bench.
    for (let i = 0; i < 7; i++) parts.add(box(0.42, 0.012, 0.054, rubber, signSide * 8.09, 0.011, -23 + i * 0.095));
    const bench = paint('#81492c');
    for (const dz of [-1, 1]) parts.add(box(0.41, 0.46, 0.073, navy, signSide * 11.64, 0.42, -43 + dz));
    parts.add(box(0.63, 0.095, 2.49, bench, signSide * 11.64, 0.67, -43), box(0.08, 0.55, 2.49, bench, signSide * 11.94, 0.98, -43));
    if (level === 2 || level === 5 || level === 8) {
      for (let i = 0; i <= 6; i++) parts.add(box(0.12, 4.1, 0.12, silver, signSide * 9.86, 2.22, -40 - i * 3.5));
      parts.add(
        box(2.63, 0.27, 21, paint('#196746'), signSide * 11.1, 4.16, -50.5),
        box(0.25, 0.89, 21, paint('#116154'), signSide * 9.81, 4.6, -50.5),
      );
    }
    if (season === 'Holiday' || season === 'Winter') parts.add(box(0.6, 0.24, 54, white, signSide * 8.83, 0.25, -38.5));
    if (season === 'Holiday') {
      for (let i = 0; i < 26; i++)
        parts.add(
          box(0.18, 0.27, 0.25, glow(i % 2 ? '#ff6d56' : '#ffde86'), signSide * 11.56, 3.47 + Math.sin(i) * 0.36, -13 - 2 * i),
        );
    }
  }
  if (level === 6 || level === 9 || level === 10 || little) {
    const gantry = paint(level === 9 ? '#ae5945' : '#364956');
    for (const x of [-9.69, 9.69]) parts.add(box(0.61, 9, 0.66, gantry, x, 4.5, -32), box(0.61, 9, 0.66, gantry, x, 4.5, -48));
    for (let i = 0; i <= 8; i++) {
      parts.add(box(21, 0.48, 0.48, gantry, 0, 8.4, -32 - i * 2));
      if (i % 2 === 0)
        parts.add(
          box(
            14,
            0.06,
            0.24,
            glow(little ? ['#f84955', '#ffc632', '#63f494', '#6acdff', '#b886ff'][i / 2]! : '#fff7cb'),
            0,
            8.09,
            -32 - i * 2,
          ),
        );
    }
    parts.add(box(21, 0.44, 17, gantry, 0, 8.91, -40));
  }
  const taxi = TRAFFIC.truck('slow', piece * 3);
  taxi.rotation.y = Math.PI / 2;
  taxi.position.set(17, 0, -5.5);
  const vent = new Smoke(3, 0.58, '#eeeef2', piece);
  vent.name = 'vent';
  vent.position.set(-side * 8.09, 0.06, -23);
  const pet = cat();
  pet.position.set(-side * 9.85, 0.19, -53);
  pet.rotation.y = side * 1.23;
  if (little) pet.scale.setScalar(2.1);
  const walker = commuter(piece + 2);
  const limbs = walker.children.slice(3);
  if (level === 10 && piece === 2) {
    for (const s of [-1, 1]) {
      parts.add(box(0.46, 8.45, 16.4, navy, s * 9.12, 4.2, -40));
      for (let n = 0; n < 8; n++) parts.add(box(0.14, 0.32, 1, glow('#ffcb66'), s * 8.85, 2.6, -33 - n * 2));
    }
  }
  if (level === 9) {
    for (const side of [-1, 1]) {
      const mast = box(0.53, 14, 0.86, red, side * 9.49, 7, -40);
      parts.add(mast, box(0.22, 0.36, 48, red, side * 9.49, 1.65, -40));
      for (const s of [-1, 1]) {
        const cable = box(0.16, 0.16, 25.5, white, side * 9.41, 7.85, -40 + s * 11);
        cable.rotation.x = s * 0.49;
        parts.add(cable);
        for (let n = 1; n <= 6; n++)
          parts.add(box(0.068, 11.95 - n * 1.68, 0.069, white, side * 9.42, 7.64 - n * 0.84, -40 + s * 3.1 * n));
      }
    }
  }
  const update = extraBlock(block, parts, piece, level, little, night);
  // Outside the stoops and the stand, and inside the trees.
  walker.position.x = -side * (piece % 2 === 0 ? 9.15 : 11.47);
  block.add(taxi, vent, pet, walker);
  return (seconds: number) => {
    if (!block.visible) return;
    const walk = (seconds + piece * 4) % 26;
    walker.position.z = -17 - (walk < 13 ? walk : 26 - walk) * 1.48;
    walker.position.y = 0.18 + 0.023 * Math.cos(seconds * 12);
    walker.rotation.y = walk < 13 ? Math.PI : 0;
    for (const [i, obj] of limbs.entries()) {
      const swing = (i < 4 ? 1 : -1) * Math.sin(seconds * 6) * 0.38;
      if (i % 4 === 0) {
        obj.rotation.x = swing;
        obj.position.z = -Math.sin(swing) * 0.38;
      }
      if (i % 4 === 1) obj.position.z = 0.05 - Math.sin(swing) * 0.73;
      if (i % 4 === 2) {
        obj.rotation.x = -swing;
        obj.position.z = Math.sin(swing) * 0.27;
      }
      if (i % 4 === 3) obj.position.z = Math.sin(swing) * 0.56;
    }
    update(seconds, walker, taxi);
    if (Math.abs(walker.position.z + block.position.z) < 17) {
      // The arm turns about the shoulder, and the hand stays at the end of it.
      const up = 0.62 + 0.36 * Math.sin(seconds * 7);
      limbs[2]!.rotation.set(0, 0, up);
      limbs[2]!.position.set(-0.22 - 0.27 * Math.sin(up), 1.34 + 0.27 * Math.cos(up), 0);
      limbs[3]!.position.set(-0.22 - 0.58 * Math.sin(up), 1.34 + 0.58 * Math.cos(up), 0);
    } else {
      limbs[2]!.rotation.z = -0.15;
      limbs[2]!.position.x = -0.252;
      limbs[2]!.position.y = 1.095;
      limbs[3]!.position.y = 0.785;
      limbs[3]!.position.x = -0.3;
    }
    vent.update(seconds, 0.39);
    pet.position.y = 0.19 + Math.max(0, Math.sin(seconds * 2)) * 0.18;
  };
}

export function landscape(land: Group, level: number, index: number, season: Season, tour = false) {
  const rand = random(130 * level + index),
    g = new Group();
  const coast = [3, 4, 6, 9].includes(level);
  const snow = level === 8 || season === 'Winter' || season === 'Holiday';
  const water = paint('#2384a6', 0.3);
  const ground = land.children[0] as Mesh;
  if (snow || season === 'Fall') {
    ground.material = (ground.material as MeshBasicMaterial).clone();
    const material = ground.material as MeshBasicMaterial;
    material.vertexColors = false;
    // The picture is of green grass, and would show through the snow.
    if (snow) material.map = null;
    material.color.set(snow ? '#eef3ff' : '#d89a46');
    if (snow && tour) {
      // On the little ones' tour the next land is green, so the grass fades into the snow and out again.
      const spots = ground.geometry.getAttribute('position');
      const colours = ground.geometry.getAttribute('color');
      const [white, grass] = [new Color('#eef3ff'), new Color('#59652f')];
      for (let i = 0; i < spots.count; i++) {
        const [x, z] = [spots.getX(i), -spots.getZ(i)];
        const ragged = 5 * Math.sin(x * 0.21) + 3 * Math.sin(x * 0.47);
        const edge = Math.min(z, 60 - z);
        const t = edge < 0.1 ? 0 : Math.min(1, Math.max(0, (edge + ragged) / 20));
        const c = grass.clone().lerp(white, t * t * (3 - 2 * t));
        colours.setXYZ(i, c.r, c.g, c.b);
      }
      material.vertexColors = true;
      material.color.set('#ffffff');
    }
  }
  if (coast) {
    g.add(box(112, 0.16, 60, water, 89, 0.08, -30), box(6, 0.15, 60, paint('#ead4a0'), 31, 0.075, -30));
    for (let i = 0; i < 4; i++) {
      const x = 48 + rand() * 55,
        z = -rand() * 60;
      g.add(oval(paint('#d5b581'), x, 0.36, z, 7, 1.4, 5), oval(paint('#649956'), x, 0.72, z, 6, 1.5, 4));
    }
  }
  const desert = level === 10 && index >= 1 && index <= 3 && !snow;
  const peaks = level === 7 || level === 8 || (level === 10 && !desert);
  if (peaks)
    for (let i = 0; i < 12; i++) {
      const x = (i % 2 ? 1 : -1) * (53 + rand() * 55),
        z = -rand() * 60,
        height = 8 + rand() * 22;
      g.add(
        cylinder(paint('#627778'), 23, height, x, height / 2, z, 0, 9),
        cylinder(white, 6, height * 0.26, x, height * 0.87 + 0.2, z, 0, 9),
      );
    }
  if (!desert && [5, 9, 10].includes(level))
    for (let i = 0; i < 30; i++) {
      const x = -39 - rand() * 55,
        z = -rand() * 60,
        height = 4 + rand() * 23;
      g.add(box(4, height, 5, i % 2 ? glass : silver, x, height / 2, z));
      for (let k = 1; k < height; k += 2.8) g.add(box(4.05, 0.35, 5.05, level === 10 ? glow('#ffe3b0') : navy, x, k, z));
    }
  const wheel = new Group();
  const moving = new Group();
  if (level === 2 || level === 1 || level === 7) {
    g.add(cylinder(white, 0.48, 9, -28, 4.5, -34, 0.18));
    for (let i = 0; i < 3; i++) {
      const blade = new Group();
      blade.add(box(0.43, 6, 0.2, white, 0, 3, 0), box(0.43, 1, 0.21, red, 0, 5.62, 0));
      blade.rotation.z = (i * 2 * Math.PI) / 3;
      wheel.add(blade);
    }
    wheel.position.set(-28, 9, -33.5);
    land.add(wheel);
  }
  if (coast) {
    moving.add(box(2.1, 1, 5, white, 0, 1, 0), box(1.7, 1, 2, red, 0, 2, 0), box(0.18, 2, 0.18, navy, 0, 3, 0));
    moving.position.x = 43;
  } else {
    g.add(box(2, 0.26, 60, navy, -19, 0.13, -30));
    for (let i = 0; i < 5; i++)
      moving.add(box(1.63, 1.45, 4.58, i ? white : red, 0, 1, i * 5), box(1.68, 0.5, 4, glass, 0, 1.2, i * 5));
    moving.position.x = -19;
  }
  const discover = trail(land, level, index, coast, snow);
  const model = bake(moving);
  land.add(bake(g), model);
  return (t: number) => {
    discover(t);
    wheel.rotation.z = t * 0.72;
    model.position.z = -28 - 17 * Math.sin(t * 0.45 + index);
  };
}

/** How far snow and leaves fall before the picture repeats. */
export const FLURRY_FALL = 11;
export function flurry(season: Season) {
  const autumn = season === 'Fall',
    r = random(27);
  const points = new Float32BufferAttribute(new Float32Array(690 * 3), 3);
  // The cloud falls 11 m and starts again. It is the same every 11 m, so nobody sees it start.
  for (let i = 0; i < points.count; i += 3) {
    const [x, y, z] = [r() * 37 - 18, r() * FLURRY_FALL - 7, 8 - r() * 52];
    for (let k = 0; k < 3; k++) points.setXYZ(i + k, x, y + k * FLURRY_FALL, z);
  }
  const cloud = new Points(
    new BufferGeometry().setAttribute('position', points),
    new PointsMaterial({ size: autumn ? 0.128 : 0.07, color: autumn ? '#f38619' : '#ffffff' }),
  );
  return cloud;
}

export function pickupRing(plane: boolean) {
  const ring = new Mesh(new TorusGeometry(1.26, 0.057, 7, 44), glow(plane ? '#ffd63e' : '#75faff'));
  ring.position.copy(new Vector3(0, 1.01, 0));
  return ring;
}
