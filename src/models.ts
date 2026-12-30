import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, type ColorRepresentation, ConeGeometry, CylinderGeometry, ExtrudeGeometry,
  Group, type Material, Mesh, MeshBasicMaterial, MeshPhongMaterial, PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace,
} from 'three';
import { bake, glow } from './bake.ts';
import type { Kind } from './levels.ts';
import type { SkinId } from './skins.ts';

export const paint = (color: ColorRepresentation, shininess = 30) => new MeshPhongMaterial({ color, shininess });
const RED = paint('#c4161c', 80);
const WHITE = paint('#f4f5f7', 60);
const SILVER = paint('#b9c0c9', 90);
const GLASS = paint('#1b2836', 120);
const RUBBER = paint('#17181b', 5);
const NAVY = paint('#1d4f91', 70);

export function box(w: number, h: number, l: number, material: Material, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, l), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Words painted on the side of something. */
export function lettering(words: string, colour: string, width: number, height: number): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = colour;
  pen.font = `800 ${canvas.height * 0.9}px system-ui, sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, 256, canvas.height / 2, 500);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true }));
}

/** Puts a copy of `sign` on the left and right of a vehicle. */
function onBothSides(to: Group, make: () => Mesh, x: number, y: number, z: number): void {
  for (const side of [-1, 1]) {
    const sign = make();
    sign.position.set(side * x, y, z);
    sign.rotation.y = (side * Math.PI) / 2;
    to.add(sign);
  }
}

/** A quint: a pumper with its own ladder. The front points to -z and the wheels stand on y = 0. */
function truck(): Group {
  const g = new Group();
  g.add(
    // Cab, with a white roof.
    box(2.1, 1.25, 2, RED, 0, 1.2, -2.5), box(2.02, 0.7, 1.7, GLASS, 0, 2.1, -2.45), box(2.1, 0.16, 2, WHITE, 0, 2.52, -2.5),
    box(1.7, 0.5, 0.06, SILVER, 0, 1.05, -3.52), box(2.2, 0.3, 0.35, WHITE, 0, 0.6, -3.55),
    // Pump panel, then the body with its roller doors.
    box(2.02, 1.5, 0.7, SILVER, 0, 1.35, -1.12), box(2.1, 1.65, 3.9, RED, 0, 1.45, 1.2),
    box(2.14, 0.16, 6.3, WHITE, 0, 0.85, 0), box(2, 0.25, 6.2, RUBBER, 0, 0.55, 0),
    // Turntable and ladder.
    box(1.1, 0.3, 1.1, SILVER, 0, 2.4, 2.2),
  );
  for (const side of [-1, 1]) {
    for (const z of [-0.2, 0.9, 2]) g.add(box(0.03, 0.75, 0.9, SILVER, side * 1.06, 1.75, z));
    for (const z of [-2.95, -2.05]) g.add(box(0.05, 0.6, 0.1, RED, side * 1.02, 2.1, z));
    g.add(box(0.1, 0.14, 5.7, SILVER, side * 0.38, 2.78, -0.3), box(0.06, 0.06, 5.7, SILVER, side * 0.38, 3.0, -0.3));
    g.add(box(0.75, 0.16, 0.3, side < 0 ? RED : NAVY, side * 0.45, 2.68, -3.2));
    g.add(box(0.35, 0.2, 0.05, WHITE, side * 0.75, 0.95, -3.54), box(0.25, 0.25, 0.05, NAVY, side * 0.85, 1.9, 3.17));
  }
  for (let z = -3; z <= 2.4; z += 0.45) g.add(box(0.76, 0.07, 0.07, SILVER, 0, 2.78, z));
  const tyre = new CylinderGeometry(0.52, 0.52, 0.42, 24).rotateZ(Math.PI / 2);
  const hub = new CylinderGeometry(0.26, 0.26, 0.45, 16).rotateZ(Math.PI / 2);
  for (const x of [-0.92, 0.92]) for (const z of [-2.55, 1.2, 2.35]) {
    for (const [shape, material] of [[tyre, RUBBER], [hub, SILVER]] as const) {
      const wheel = new Mesh(shape, material);
      wheel.position.set(x, 0.52, z);
      g.add(wheel);
    }
  }
  onBothSides(g, () => lettering('GO CREW', '#ffffff', 2.4, 0.34), 1.08, 1.13, 1.05);
  return g;
}

/** A small passenger jet, pointing to -z. `trim` is the colour of its tail, stripe and engines. */
function plane(trim = NAVY, name = 'GO CREW'): Group {
  const g = new Group();
  const y = 1.5;
  const body = new Mesh(new CapsuleGeometry(0.78, 5.4, 12, 28).rotateX(Math.PI / 2), WHITE);
  body.position.y = y;
  const tail = new Mesh(new ConeGeometry(0.72, 2.2, 24).rotateX(Math.PI / 2 - 0.12), WHITE);
  tail.position.set(0, y + 0.15, 3.7);
  g.add(body, tail);

  const wing = (points: [number, number][], thick: number, material: MeshPhongMaterial) =>
    new Mesh(new ExtrudeGeometry(new Shape().setFromPoints(points.map(([a, b]) => ({ x: a, y: b }) as never)), { depth: thick, bevelEnabled: false }), material);
  const engine = new CapsuleGeometry(0.3, 0.7, 8, 18).rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const main = wing([[0.4, -1], [3.9, 0.9], [3.9, 1.5], [0.4, 0.9]], 0.12, SILVER);
    main.rotation.x = Math.PI / 2;
    main.position.y = y - 0.3;
    main.scale.x = side;
    const rear = wing([[0.1, 3.2], [1.5, 4.1], [1.5, 4.5], [0.1, 4.3]], 0.08, SILVER);
    rear.rotation.x = Math.PI / 2;
    rear.position.y = y + 0.4;
    rear.scale.x = side;
    const pod = new Mesh(engine, trim);
    pod.position.set(side * 1.7, y - 0.68, -0.25);
    g.add(main, rear, pod);
    for (let z = -2.1; z <= 2.4; z += 0.42) g.add(box(0.05, 0.22, 0.18, GLASS, side * 0.75, y + 0.2, z));
    g.add(box(0.04, 0.12, 5, trim, side * 0.775, y - 0.08, 0.1));
  }
  const fin = wing([[-3, 0.5], [-4.2, 2.1], [-4.7, 2.1], [-4.5, 0.4]], 0.1, trim);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(-0.05, y, 0);
  const windscreen = new Mesh(new SphereGeometry(0.72, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.98, 0.75), GLASS);
  windscreen.position.set(0, y + 0.12, -2.95);
  g.add(fin, windscreen);
  if (name) onBothSides(g, () => lettering(name, '#1d4f91', 1.6, 0.24), 0.8, y + 0.47, 0.2);
  return g;
}

export const VEHICLES: Record<SkinId, () => Group> = { truck: () => bake(truck()), plane: () => bake(plane()) };

const AMBER = glow('#ffb020');
const LAMP = glow('#fff3c4');
const BRAKE = glow('#e02222');

function car(kind: Kind, look: number): Group {
  const g = new Group();
  const taxi = look % 3 === 0;
  const van = look % 7 === 1;
  const colours = ['#2f3640', '#e8eaed', '#7f8c99', '#274b7a', '#8c1f28', '#1f5a46'];
  const body = paint(taxi ? '#f7b500' : van ? '#8a5a33' : colours[look % colours.length]!, 90);
  const high = van ? 1.5 : 0.55;
  g.add(box(1.8, 0.62, 4.5, body, 0, 0.68, 0), box(1.7, 0.16, 4.3, RUBBER, 0, 0.36, 0));
  if (van) g.add(box(1.8, high, 3, body, 0, 1.7, 0.7), box(1.7, 0.85, 1, GLASS, 0, 1.35, -1.2), box(1.8, 0.1, 1.1, body, 0, 1.82, -1.2));
  else g.add(box(1.6, high, 2.3, GLASS, 0, 1.25, 0.2), box(1.62, 0.1, 1.9, body, 0, 1.57, 0.2));
  if (taxi && !van) {
    g.add(box(0.7, 0.24, 0.25, LAMP, 0, 1.74, 0.1));
    for (const side of [-1, 1]) for (let z = -1.6; z < 1.8; z += 0.5) g.add(box(0.02, 0.13, 0.25, RUBBER, side * 0.91, 0.8, z));
  }
  const tyre = new CylinderGeometry(0.36, 0.36, 0.26, 14).rotateZ(Math.PI / 2);
  for (const x of [-0.82, 0.82]) for (const z of [-1.4, 1.45]) {
    const wheel = new Mesh(tyre, RUBBER);
    wheel.position.set(x, 0.36, z);
    g.add(wheel);
  }
  for (const side of [-1, 1]) g.add(box(0.36, 0.16, 0.05, BRAKE, side * 0.65, 0.82, 2.26), box(0.36, 0.16, 0.05, LAMP, side * 0.65, 0.78, -2.26));
  return withLights(bake(g), kind, 0.72, 0.98, 2.27);
}

/** Blinking lights warn that something is not moving, or is about to change lanes. */
function withLights(g: Group, kind: Kind, x: number, y: number, z: number): Group {
  if (kind === 'slow') return g;
  const lights = new Group();
  for (const side of [-1, 1]) lights.add(box(0.34, 0.2, 0.08, AMBER, side * x, y, z));
  const blink = bake(lights);
  blink.name = 'blink';
  return g.add(blink);
}

function hotAirBalloon(look: number): Group {
  const g = new Group();
  const colours = [['#e4572e', '#ffd166'], ['#3a7d44', '#f4f1de'], ['#6a4c93', '#ffca3a'], ['#1982c4', '#f4f5f7']] as const;
  const [one, two] = colours[look % colours.length]!;
  for (let n = 0; n < 10; n++) {
    const slice = new Mesh(new SphereGeometry(1.35, 4, 16, (n * Math.PI) / 5, Math.PI / 5), paint(n % 2 ? one : two));
    slice.scale.y = 1.15;
    slice.position.y = 2.7;
    g.add(slice);
  }
  g.add(box(0.7, 0.5, 0.7, paint('#7a4e2b'), 0, 0.35, 0));
  for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) g.add(box(0.04, 1, 0.04, RUBBER, x, 1.05, z));
  return bake(g);
}

function otherPlane(kind: Kind, look: number): Group {
  if (kind === 'stuck') return hotAirBalloon(look);
  const trims = ['#c4161c', '#2a8f5b', '#e07a00', '#6a4c93'];
  return withLights(bake(plane(paint(trims[look % trims.length]!, 70), '')), kind, 3.8, 1.3, 1.3);
}

/** The other vehicles of each game. `look` picks a colour and shape. */
export const TRAFFIC: Record<SkinId, (kind: Kind, look: number) => Group> = { truck: car, plane: otherPlane };

/** A tank to collect: a blue water drum or an orange fuel drum, with a ring that is easy to see. */
function tank(colour: string, sign: string): Group {
  const g = new Group();
  const drum = new Mesh(new CylinderGeometry(0.62, 0.62, 1.25, 20), paint(colour, 90));
  drum.position.y = 1.15;
  g.add(drum);
  for (const y of [0.6, 1.15, 1.7]) {
    const hoop = new Mesh(new CylinderGeometry(0.66, 0.66, 0.1, 20), WHITE);
    hoop.position.y = y;
    g.add(hoop);
  }
  const baked = bake(g);
  for (const turn of [0, Math.PI]) {
    const words = lettering(sign, '#ffffff', 1, 0.36);
    words.position.set(Math.sin(turn) * 0.68, 1.4, Math.cos(turn) * 0.68);
    words.rotation.y = turn;
    baked.add(words);
  }
  return baked;
}
export const TANKS: Record<SkinId, () => Group> = { truck: () => tank('#1976d2', 'WATER'), plane: () => tank('#e8590c', 'FUEL') };
