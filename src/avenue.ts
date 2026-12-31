import { repair } from './road.ts';
import { Box3, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Material, type Object3D } from 'three';
import { bake, glow } from './bake.ts';
import { box, lettering, paint, TRAFFIC } from './models.ts';
import { oval, navy, white, red, gold, silver, glass, rubber, cylinder } from './depot.ts';
import { calm, prefs } from './crew.ts';
import { signalDelay, type Car } from './traffic.ts';

// Collision coordinates are measured along and across the road. Project each
// lane, vehicle and pickup into the same curved world with the truck at z=0.
export function bends(level: number) {
  const amount = { value: 0 },
    phase = { value: 0 },
    rate = 0.013 + level * 0.00087;
  const copies = new Map<Material, Material>();
  /** Steam is made of sprites, which the shader cannot bend, so the whole vent moves. */
  const vents: { vent: Object3D; block: Object3D; x: number }[] = [];
  const offset = (ahead: number) => amount.value * (Math.sin(phase.value + ahead * rate) - Math.sin(phase.value));
  function curved(m: Material) {
    let copy = copies.get(m);
    if (!copy) {
      copy = m.clone();
      copy.customProgramCacheKey = () => 'avenue-' + level;
      copy.onBeforeCompile = (shader) => {
        shader.uniforms.roadPhase = phase;
        shader.uniforms.roadWidth = amount;
        shader.vertexShader =
          'uniform float roadPhase;uniform float roadWidth;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `
          #include <project_vertex>
          float roadZ=(modelMatrix*vec4(transformed,1.)).z;
          float shift=roadWidth*(sin(roadPhase-roadZ*${rate.toFixed(6)})-sin(roadPhase));
          mvPosition.xyz+=mat3(viewMatrix)*vec3(shift,0.,0.);
          gl_Position=projectionMatrix*mvPosition;
        `,
          );
      };
      copies.set(m, copy);
    }
    return copy;
  }
  return {
    add: (root: Object3D) =>
      root.traverse((o) => {
        if (o.name === 'vent') vents.push({ vent: o, block: root, x: o.position.x });
        if (o instanceof Mesh && !o.userData.bent) {
          o.userData.bent = true;
          o.material = Array.isArray(o.material) ? o.material.map(curved) : curved(o.material);
        }
      }),
    update: (distance: number) => {
      phase.value = distance * rate + level;
      amount.value = calm() ? 0 : Math.min(1, Math.max(0, (distance - 20) / 32)) * (3.7 + 0.16 * level);
      for (const { vent, block, x } of vents) vent.position.x = x + offset(-(block.position.z + vent.position.z));
    },
    offset,
    heading: (ahead: number) => -Math.atan(amount.value * rate * Math.cos(phase.value + ahead * rate)),
  };
}
export function extraBlock(block: Group, parts: Group, piece: number, level: number, little: boolean, night: boolean) {
  const s = piece % 2 ? 1 : -1;
  const busStop = new Group();
  busStop.add(box(0.14, 2.98, 3.5, glass, 0, 1.62, 0), box(1.74, 0.16, 3.95, navy, -s * 0.7, 3.11, 0));
  for (const z of [-1.68, 1.68]) busStop.add(box(0.12, 2.88, 0.12, silver, -s * 1.48, 1.57, z));
  const sign = lettering('BUS', '#fff', 1.1, 0.42);
  sign.position.set(-s * 0.72, 2.72, 1.84);
  busStop.add(box(1.38, 0.58, 0.1, navy, -s * 0.72, 2.72, 1.77), sign);
  busStop.position.set(s * 11.94, 0, -43);
  parts.add(busStop);
  // Reduce repeated details on distant blocks, retaining silhouettes and route markings.
  const details = block.children.slice().filter((o) => o instanceof Group || o.name === 'shopDetail');
  const parked = TRAFFIC.truck('slow', piece * 3 + 1);
  parked.position.set(-s * 7.7, 0, -34);
  block.add(parked);
  const flag = new Group();
  for (let n = 0; n < 7; n++) flag.add(box(1.8, 0.155, 0.04, n % 2 ? white : red, 0.9, -n * 0.15, 0));
  flag.add(box(0.74, 0.62, 0.094, navy, 0.36, -0.23, 0));
  flag.position.set(-11.82, 5.8, -18);
  // The park on level 4 has no wall to hang it from.
  if (level !== 4) {
    block.add(flag);
    parts.add(box(2.2, 0.075, 0.075, silver, -11.4, 5.89, -18));
  }
  const patch = paint('#555358');
  for (let n = 0; n < 4; n++) {
    const crack = box(0.045, 0.017, 1.3, patch, 2.26 + n * 0.28, 0.026, -26 + n * 1.16);
    crack.rotation.y = 0.26 + 0.24 * (n % 2 ? -1 : 1);
    parts.add(crack);
  }
  parts.add(box(repair.width, 0.014, repair.length, patch, repair.x, 0.028, -repair.ahead));
  for (const side of [-1, 1]) {
    // Only where there are buildings: not over the park or the water.
    const built = !((side === 1 && (level === 7 || level === 9)) || (side === -1 && level === 4));
    for (let n = 0; n < 5 && built; n++) {
      const z = -14.8 - n * 2.5;
      const lit = night && n % 3 !== piece % 3;
      parts.add(
        box(0.09, 1.62, 1.12, lit ? glow('#ffca79') : glass, side * 12.29, 5.06, z),
        box(0.11, 1.61, 0.25, lit ? red : silver, side * 12.24, 5.06, z + 0.4),
        box(0.14, 0.42, 0.7, navy, side * 12.2, 4.5, z),
      );
    }
    if (night)
      for (let n = 0; n < 3; n++) {
        const spot = new Mesh(
          new PlaneGeometry(4.6, 7),
          new MeshBasicMaterial({ color: '#ffda88', transparent: true, opacity: 0.095, depthWrite: false }),
        );
        spot.rotation.x = -Math.PI / 2;
        spot.position.set(side * 6.39, 0.053, -20 - n * 18);
        block.add(spot);
      }
  }
  if (level === 8) {
    for (let n = 0; n < 3; n++) {
      const x = s * 12.18,
        z = -17 - 15 * n;
      parts.add(box(0.16, 6.8, 13, paint('#994f3d'), x, 3.5, z), box(0.22, 4.35, 7, navy, x - s * 0.1, 2.31, z));
      for (let j = 0; j < 11; j++) parts.add(box(0.09, 0.05, 6.8, silver, x - s * 0.25, 0.38 + j * 0.38, z));
      const text = lettering('DEPOT 0' + (n + 1), '#fff7bc', 4.9, 0.78);
      text.position.set(x - s * 0.22, 5.35, z);
      text.rotation.y = (-s * Math.PI) / 2;
      parts.add(text);
    }
  }
  if (level === 7 || level === 9) {
    parts.add(box(52, 0.24, 55, paint('#157092'), 37, -0.19, -38));
    for (let i = 0; i < 14; i++) parts.add(cylinder(navy, 0.08, 1.2, 11.6, 0.7, -13 - i * 4));
    parts.add(box(0.12, 0.11, 54, silver, 11.6, 1.25, -38));
    for (let i = 0; i < 6; i++) parts.add(box(4, 7 + i * 2, 8, glass, 47, 3.5 + i, -18 - 8 * i));
  }
  if (level === 4) {
    parts.add(box(30, 0.23, 54, paint('#649451'), -25, 0.04, -38));
    for (let i = 0; i < 12; i++) {
      const x = -14 - (i % 3) * 3,
        z = -14 - 4 * i;
      parts.add(cylinder(patch, 0.27, 4, x, 2, z), cylinder(paint(i % 2 ? '#3a773c' : '#609637'), 2.6, 6, x, 5, z, 0.12, 9));
    }
  }
  if (level <= 2) {
    for (let k = 0; k < 3; k++)
      for (let j = 0; j < 4; j++)
        parts.add(box(1.76 - j * 0.32, 0.22, 1.4, patch, s * (11.49 + 0.16 * j), 0.25 + 0.22 * j, -16 - 17 * k));
  }
  const dog = new Group(),
    tan = paint('#d78b49');
  dog.add(
    oval(tan, 0, 0.39, 0, 0.23, 0.22, 0.41),
    oval(tan, 0, 0.67, 0.31, 0.22, 0.22, 0.23),
    oval(navy, 0, 0.64, 0.55, 0.074, 0.06, 0.077),
  );
  for (const side of [-1, 1]) {
    dog.add(oval(rubber, side * 0.18, 0.64, 0.28, 0.079, 0.21, 0.11), oval(navy, side * 0.099, 0.73, 0.49, 0.031, 0.037, 0.037));
    for (const j of [-1, 1]) dog.add(cylinder(tan, 0.052, 0.31, side * 0.135, 0.19, j * 0.23));
  }
  const pup = bake(dog);
  block.add(pup);
  const tail = cylinder(tan, 0.048, 0.41, 0, 0.56, -0.39);
  pup.add(tail);
  const gull = new Group();
  for (const side of [-1, 1]) gull.add(box(0.68, 0.052, 0.24, white, side * 0.31, 0, 0));
  block.add(gull);
  // Cross-street drivers see a red light while the truck passes.
  const light = box(0.49, 0.46, 0.12, glow('#f64c38'), -s * 10.53, 3.45, -8.2);
  block.add(light);
  parts.add(cylinder(navy, 0.075, 3.3, -s * 10.53, 1.74, -8.2));
  const train = new Group();
  if (level === 6 || little) {
    for (let i = 0; i < 3; i++)
      train.add(
        box(7, 2.4, 2.42, silver, 7.32 * i, 0, 0),
        box(6.8, 0.77, 2.49, navy, 7.32 * i, 0.34, 0),
        box(6.9, 0.21, 2.56, red, 7.32 * i, -0.26, 0),
      );
    block.add(train);
  }
  const p = new Vector3();
  return (t: number, walker: Group, taxi: Group) => {
    const nearby = block.position.z > -75;
    parked.visible = nearby;
    for (const o of details) o.visible = nearby;
    pup.visible = nearby;
    pup.position.copy(walker.position);
    pup.position.x += s * 0.81;
    pup.rotation.y = walker.rotation.y;
    tail.rotation.z = 0.49 * Math.sin(t * 11);
    flag.rotation.y = 0.38 * Math.sin(t * 3);
    flag.scale.x = 0.87 + 0.13 * Math.cos(t * 4);
    gull.position.set(16 * Math.sin(t * 0.55 + piece), 7.1 + Math.sin(t), -21);
    gull.children.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(10 * t) * 0.62));
    const crossing = block.position.z - 5.5;
    const progress = Math.min(1, Math.max(0, (crossing + 120) / 62));
    light.material instanceof MeshBasicMaterial && light.material.color.set(progress < 0.83 ? '#29f9a4' : '#f64c38');
    if (piece % 2) {
      // Turn onto the far curb lane, outside the path reserved for the player.
      const turn = (Math.min(1, Math.max(0, (progress - 0.38) / 0.33)) * Math.PI) / 2;
      const start = Math.max(0, 0.38 - progress) * 33;
      const exit = Math.max(0, progress - 0.71) * 42;
      taxi.rotation.y = s * (Math.PI / 2 - turn);
      taxi.position.copy(p.set(s * (12.3 + start - 4.55 * Math.sin(turn)), 0, -5.5 - 5 * (1 - Math.cos(turn)) - exit));
    } else {
      taxi.rotation.y = (s * Math.PI) / 2;
      taxi.position.copy(p.set(s * (26 - 52 * progress), 0, -5.5));
    }
    train.position.set(37 - ((t * 11 + piece * 20) % 98), 10.4, -39);
  };
}
export function goods(kind: number) {
  const g = new Group(),
    color = kind === 0 ? gold : kind === 1 ? white : red;
  g.add(
    box(1.92, 0.45, 4.45, navy, 0, 0.57, 0),
    box(1.91, 1.42, 1.72, color, 0, 1.23, -1.36),
    box(1.96, 0.66, 1.76, glass, 0, 1.48, -1.36),
    box(2, 0.12, 1.84, color, 0, 1.92, -1.36),
  );
  for (const s of [-1, 1]) {
    for (const z of [-1.4, 1.46]) {
      const tire = cylinder(rubber, 0.44, 0.31, s * 0.91, 0.44, z);
      tire.rotation.z = Math.PI / 2;
      g.add(tire);
    }
    g.add(box(0.15, kind === 0 ? 0.94 : 0.48, 2.66, color, s * 0.93, 1, 0.86));
  }
  g.add(box(1.98, 0.56, 0.14, color, 0, 1, 2.14));
  if (kind === 1) g.add(box(1.98, 2.02, 2.73, white, 0, 1.74, 0.85), box(1.99, 0.36, 2.74, red, 0, 1.67, 0.85));
  if (!kind) for (let i = 0; i < 5; i++) g.add(oval(silver, 0.53 * Math.sin(i), 1.32, 0.3 * i, 0.42, 0.46, 0.51));
  return bake(g);
}
export function signals(model: Group) {
  const lights = new Group();
  // Buses and vans are longer than cars, so the lamps go on whatever the back is.
  // Measured in the model's own space, wherever it stands and whatever its size.
  model.updateWorldMatrix(true, true);
  const back = new Box3().setFromObject(model).applyMatrix4(model.matrixWorld.clone().invert()).max.z + 0.01;
  for (const s of [-1, 1])
    lights.add(
      box(0.19, 0.16, 0.08, glow('#ffb02f'), s * 0.75, 0.94, back),
      box(0.24, 0.09, 0.08, glow('#ff2a12'), s * 0.54, 0.94, back),
    );
  model.add(lights);
  return (c: Car, d: number, t: number) => {
    const stopping = signalDelay(c, d + 5) > 0;
    const move = c.from !== c.to && d >= c.turnStart - 12 && d <= c.turnEnd;
    const parked = c.kind === 'pull' && d > c.turnEnd;
    lights.visible = stopping || move || parked || c.kind === 'stuck';
    for (const [n, l] of lights.children.entries())
      l.visible =
        n % 2
          ? c.kind === 'pull'
            ? d >= c.meet - 25
            : stopping || c.kind === 'stuck' || d < c.turnStart + 7
          : !stopping && !parked && (prefs.steady || Math.sin(t * 9) > 0) && (c.kind === 'stuck' || n < 2 === c.from > c.to);
  };
}
