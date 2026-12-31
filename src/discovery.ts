import { Group, MeshBasicMaterial, TorusGeometry, Mesh, Shape, ExtrudeGeometry } from 'three';
import { bake, glow } from './bake.ts';
import { box, paint } from './models.ts';
import { oval, cylinder, navy, white, red, gold, cat } from './depot.ts';
import { random } from './traffic.ts';
import { calm } from './crew.ts';

function fiesta() {
  const g = new Group();
  for (let i = 0; i < 4; i++) {
    const x = i * 5,
      y = (i % 2) * 6,
      z = -i * 3;
    g.add(
      oval([red, gold, white, paint('#309fea')][i]!, x, y, z, 2, 2.55, 2),
      cylinder(white, 0.83, 0.93, x, y - 2.55, z, 1.5),
      box(0.94, 0.68, 0.88, gold, x, y - 3.54, z),
    );
  }
  return bake(g);
}
/** Small landscape vignettes. Each tile wraps at 60 m. */
export function trail(land: Group, level: number, index: number, coast: boolean, snow: boolean) {
  const ground = new Group(),
    randomAt = random(level * 184 + index),
    stream = paint('#2e94ba'),
    desert = level === 10 && index >= 1 && index <= 3 && !snow;
  if (desert) {
    for (let i = 0; i < 11; i++) {
      const x = (i % 2 ? 1 : -1) * (39 + randomAt() * 31),
        z = -6 - randomAt() * 48;
      const h = 4 + randomAt() * 10;
      ground.add(cylinder(paint('#be6f3e'), 6, h, x, h * 0.5, z, 3, 7), cylinder(paint('#edac66'), 3.5, 0.7, x, h, z, 3.2, 7));
    }
    for (let i = 0; i < 14; i++) {
      const x = 42 + randomAt() * 25,
        z = -randomAt() * 60,
        m = paint('#447151');
      ground.add(cylinder(m, 0.31, 3.2, x, 1.6, z), box(1.7, 0.4, 0.43, m, x, 1.36, z), cylinder(m, 0.21, 1, x + 0.78, 1.81, z));
    }
  }
  if (index === 2) {
    // A different skyline marker for each route, with the central flight corridor clear.
    const g = new Group();
    if (coast) {
      const bands = level === 3 ? red : level === 4 ? gold : level === 6 ? navy : paint('#11805d');
      for (let j = 0; j < 6; j++) g.add(cylinder(j % 2 ? white : bands, 2 - j * 0.14, 2, 0, j * 2 + 1, 0, 1.86 - j * 0.14));
      g.add(
        cylinder(navy, 1.88, 0.5, 0, 12, 0),
        cylinder(glow('#fff8b1'), 1.31, 2, 0, 13, 0),
        cylinder(bands, 2.12, 1.6, 0, 14.6, 0, 0.2),
      );
      g.add(oval(paint('#96ab65'), 0, 0.32, 0, 5, 1, 5));
    } else if (level === 5 || level === 8) {
      for (let j = 0; j < 4; j++)
        g.add(box(7 - j, 5, 7 - j, level === 5 ? white : navy, 0, j * 5 + 2.5, 0), box(7.2 - j, 1, 7.2 - j, gold, 0, j * 5 + 4.5, 0));
      g.add(cylinder(white, 0.52, 7, 0, 23.5, 0, 0.05));
    } else if (level === 10) {
      for (let j = 0; j < 3; j++) g.add(cylinder(paint('#f9c878'), 10 - j * 2, 14 - j * 3, j * 13, 7 - j * 1.5, -j * 5, 0, 4));
    } else {
      const tint = level === 2 ? gold : level === 7 ? navy : red;
      g.add(box(12, 5, 9, tint, 0, 2.5, 0), cylinder(tint, 8, 4, 0, 7, 0, 0, 4), box(3, 4, 0.21, white, 0, 2, 4.54));
      for (const side of [-1, 1]) g.add(cylinder(white, 2, 9, side * 9, 4.5, 0), cylinder(tint, 2, 2, side * 9, 10, 0, 0.1));
    }
    g.position.set(coast ? 54 : 56, 0, -18);
    ground.add(g);
  }
  if (!coast && level !== 5) {
    for (let i = 0; i < 6; i++) {
      // Clear of the runway and of the airport building beside it.
      const x = 56 + randomAt() * 30,
        z = -8 - randomAt() * 44;
      ground.add(
        oval(
          paint(snow ? '#ebf6ff' : desert ? (i % 2 ? '#cc8545' : '#f1bd73') : i % 2 ? '#809b4a' : '#577b43'),
          x,
          0,
          z,
          14,
          1.4 + randomAt() * 5,
          9,
        ),
      );
    }
  }
  const river = (z: number) => -29 + 7 * Math.sin((z * Math.PI) / 30);
  for (let z = 0; z < 60; z += 2) {
    const a = river(z),
      b = river(z + 2),
      part = box(5, 0.11, Math.hypot(2, b - a) + 0.7, stream, (a + b) / 2, 0.101, -z - 1);
    part.rotation.y = Math.atan2(a - b, 2);
    ground.add(part);
  }
  if (index % 2 === 0) ground.add(oval(stream, -24, 0.11, -14, 5.8, 0.07, 8));
  // Highway and suspension bridge.
  ground.add(box(100, 0.32, 3.7, navy, -32, 0.32, -30));
  for (const x of [-35, -23]) {
    for (const z of [-31.76, -28.24]) ground.add(box(0.24, 3, 0.26, red, x, 1.74, z));
    ground.add(box(0.35, 0.28, 3.8, red, x, 3, -30));
    for (const side of [-1, 1]) {
      const wire = box(0.09, 6.55, 0.1, white, x + 3 * side, 1.8, -28.24);
      wire.rotation.z = side * 1.18;
      ground.add(wire);
    }
  }
  for (let i = -82; i < 17; i += 3) ground.add(box(1.6, 0.05, 0.1, white, i, 0.49, -30));
  const cars = new Group();
  for (let i = 0; i < 7; i++)
    cars.add(
      box(1.77, 0.57, 0.84, [red, white, gold][i % 3]!, i * 4.5, 0.82, -29.2),
      box(0.88, 0.35, 0.76, navy, i * 4.5, 1.22, -29.2),
    );
  const convoy = bake(cars);
  convoy.name = 'convoy';
  land.add(bake(ground), convoy);
  const sight = new Group();
  if (coast && index % 2 === 0) {
    sight.add(oval(navy, 0, 0, 0, 1.4, 1, 3.6), oval(white, 0, 0.65, -0.35, 0.65, 0.42, 1.05));
    for (const s of [-1, 1]) sight.add(oval(navy, s * 0.81, 0.46, 3.52, 1, 0.26, 0.56));
    sight.position.set(42, 0, -15);
    land.add(sight);
  } else if (index === 1) {
    sight.add(fiesta());
    sight.position.set(25, 20, -15);
    land.add(sight);
  }
  return (t: number) => {
    if (!land.parent?.visible) return;
    convoy.position.x = -81 + ((t * 7 + index * 12) % 70);

    if (coast && index % 2 === 0) {
      sight.position.z = -28 + 14 * Math.sin(t * 0.36 + index);
      sight.position.y = -0.3 + 0.68 * Math.cos(t * 1.6);
      sight.rotation.x = Math.sin(t * 1.6) * 0.33;
    } else if (index === 1) sight.position.y = 22 + Math.sin(t * 0.45) * 2;
  };
}

export function star() {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5,
      r = i % 2 ? 0.47 : 1.09;
    const x = Math.sin(angle) * r,
      y = Math.cos(angle) * r;
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  }
  shape.closePath();
  const mesh = new Mesh(new ExtrudeGeometry(shape, { depth: 0.19, bevelThickness: 0.065, bevelSize: 0.055, bevelSegments: 2 }), gold);
  mesh.position.y = 2;
  return new Group().add(mesh, oval(navy, -0.23, 2.12, 0.275, 0.068, 0.12, 0.039), oval(navy, 0.23, 2.12, 0.275, 0.068, 0.12, 0.039));
}

export function festival(owner: Group | import('three').Scene) {
  const arches = new Group(),
    tunnel = new Group(),
    paw = new Group(),
    buddy = cat(),
    sky = fiesta();
  const colours = ['#fb5e7d', '#ffe265', '#8cffaf', '#54dbfa', '#bf9fff'];
  for (let i = 0; i < 8; i++) {
    const ring = new Mesh(new TorusGeometry(9.6, 0.185, 6, 36, Math.PI), glow(colours[i % 5]!));
    ring.position.z = -3 * i;
    arches.add(ring);
  }
  buddy.add(paw);
  paw.position.set(0.18, 0.27, 0.12);
  paw.add(oval(white, 0, 0.14, 0, 0.063, 0.18, 0.06));
  buddy.scale.setScalar(4);
  buddy.position.set(9.9, 0.2, -7);
  buddy.rotation.y = -0.57;
  tunnel.add(bake(arches), buddy);
  owner.add(tunnel, sky);
  const soap = new MeshBasicMaterial({ color: '#8df5ff', opacity: 0.33, transparent: true, depthWrite: false });
  const bubbles = Array.from({ length: 8 }, (_, i) => {
    const b = oval(soap, (i % 2 ? -1 : 1) * (3 + i * 0.71), 1, -i * 4, 0.45, 0.45, 0.45);
    b.add(oval(glow('#ffffff'), -0.31, 0.63, 0.7, 0.26, 0.115, 0.09));
    owner.add(b);
    return b;
  });
  let reply = -1;
  return {
    horn(t: number) {
      reply = t;
    },
    tick(distance: number, t: number) {
      tunnel.position.z = ((distance + 58) % 152) - 106;
      sky.position.set(-39, 11 + Math.sin(t * 0.61), (distance % 156) - 141);
      paw.rotation.z = -0.66 + Math.sin(t * 6) * 0.57;
      const wave = calm() ? 0 : Math.max(0, 1 - (t - reply) * 1.5);
      buddy.position.y = 0.2 + Math.sin(wave * Math.PI) * 1.2;
      bubbles.forEach((b, i) => {
        b.position.y = (i * 2.21 + t * 1.27) % 10;
        b.position.z = ((distance * 0.81 + i * 8) % 64) - 57;
        b.scale.setScalar(0.35 + 0.12 * Math.sin(i + t) + wave * 0.48);
      });
    },
  };
}
