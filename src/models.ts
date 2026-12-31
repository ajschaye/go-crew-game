import { kit, liveries } from './crew.ts';
import {
  BoxGeometry,
  CanvasTexture,
  type ColorRepresentation,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three';
import { vehicle, type VehicleName } from './assets.ts';
import { bake } from './bake.ts';
import type { Kind } from './levels.ts';
import type { SkinId } from './skins.ts';

export const paint = (color: ColorRepresentation, roughness = 0.8, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });
const WHITE = paint('#f1f2f3', 0.4);

export function box(w: number, h: number, l: number, material: Material, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, l), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Words painted on a flat surface. */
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

/** The crew's own vehicles. The front points to -z and the wheels stand on y = 0. */
export const VEHICLES: Record<SkinId, () => Group> = {
  truck: () => vehicle('truck', ['red', 'white', 'yellow']),
  plane: () => vehicle('plane', ['trim', 'white'], liveries[kit.wear.color]),
};

const CAR_COLOURS = ['#1d2126', '#d9dcdf', '#7d868f', '#1f3d66', '#6f1a22', '#c9c4b8', '#3c4a40'];
const TAXI = '#f2ae00';

function car(kind: Kind, look: number): Group {
  const name: VehicleName = look % 3 === 0 ? 'taxi' : look % 7 === 1 ? 'van' : look % 2 ? 'suv' : 'sedan';
  const colour = name === 'taxi' ? TAXI : name === 'van' ? ['#e4e5e4', '#6b4a2e'][look % 2]! : CAR_COLOURS[look % CAR_COLOURS.length]!;
  const g = vehicle(name, ['paint'], colour);
  // Blinking lights warn that something is not moving, or is about to change lanes.
  if (kind === 'slow') g.traverse((o) => o.name === 'blink' && (o.name = 'lamp'));
  return g;
}

let envelopes: MeshStandardMaterial[] | undefined;
const balloonColours = [
  ['#c8412b', '#f3c14b'],
  ['#2f6b3a', '#efe9d6'],
  ['#5b3f86', '#f0b62f'],
  ['#1b6fa8', '#eef0f2'],
] as const;

/** The cloth of a hot-air balloon: coloured strips with seams, and a band in the middle. */
function cloth([one, two]: readonly [string, string]): MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const pen = canvas.getContext('2d')!;
  const strip = 1024 / 16;
  for (let n = 0; n < 16; n++) {
    pen.fillStyle = n % 2 ? one : two;
    pen.fillRect(n * strip, 0, strip, 512);
    // Each strip bulges between its seams.
    const bulge = pen.createLinearGradient(n * strip, 0, (n + 1) * strip, 0);
    for (const [at, dark] of [
      [0, 0.4],
      [0.18, 0.05],
      [0.5, 0],
      [0.82, 0.05],
      [1, 0.4],
    ] as const)
      bulge.addColorStop(at, `rgba(0,0,0,${dark})`);
    pen.fillStyle = bulge;
    pen.fillRect(n * strip, 0, strip, 512);
  }
  pen.fillStyle = one;
  pen.fillRect(0, 205, 1024, 60);
  pen.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = 0; y < 512; y += 32) pen.fillRect(0, y, 1024, 1.5);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, roughness: 0.7, side: DoubleSide });
}

function hotAirBalloon(look: number): Group {
  envelopes ??= balloonColours.map(cloth);
  const g = new Group();
  const side = [
    [0.42, 0],
    [0.62, 0.35],
    [1.05, 1.05],
    [1.42, 1.8],
    [1.58, 2.5],
    [1.52, 3.1],
    [1.25, 3.65],
    [0.75, 4.05],
    [0.25, 4.2],
    [0.01, 4.22],
  ] as const;
  const envelope = new Mesh(
    new LatheGeometry(
      side.map(([x, y]) => new Vector2(x, y)),
      40,
    ),
    envelopes[look % envelopes.length]!,
  );
  envelope.position.y = 1.75;
  envelope.castShadow = true;
  const [wicker, rope] = [paint('#7a5230', 0.95), paint('#2b2a28')];
  g.add(
    box(0.8, 0.6, 0.8, wicker, 0, 0.35, 0),
    box(0.88, 0.09, 0.88, paint('#4d3019', 0.9), 0, 0.67, 0),
    box(0.2, 0.2, 0.2, paint('#8b8f94', 0.4), 0, 1.45, 0),
  );
  for (const x of [-0.36, 0.36]) for (const z of [-0.36, 0.36]) g.add(box(0.025, 1.1, 0.025, rope, x, 1.2, z));
  return bake(g).add(envelope);
}

const TRIMS = ['#a3151b', '#1f7a4a', '#d06a00', '#5b3f86'];
function otherPlane(kind: Kind, look: number): Group {
  if (kind === 'stuck') return hotAirBalloon(look);
  const g = vehicle('plane', ['trim', 'white'], TRIMS[look % TRIMS.length]!);
  hideGear(g);
  g.scale.setScalar(0.72);
  return new Group().add(g);
}

/** The wheels fold away in the air. */
export const hideGear = (plane: Group, hidden = true): void => plane.traverse((o) => o.name === 'gear' && (o.visible = !hidden));

/** The other vehicles of each game. `look` picks a colour and shape. */
// Single inexpensive silhouette per distant vehicle. Never used at collision distance.
export function distant(skin: SkinId, kind: Kind, look: number) {
  const shell = new Group();
  if (skin === 'plane') {
    if (kind === 'stuck')
      shell.add(
        new Mesh(new CylinderGeometry(1.49, 0.71, 3.5, 7).translate(0, 3.6, 0), paint(balloonColours[look % 4]![0])),
        box(0.88, 0.8, 0.88, paint('#a46220'), 0, 0.5, 0),
      );
    else
      shell.add(
        box(1.1, 0.98, 6, WHITE, 0, 1, 0),
        box(7.4, 0.17, 1.13, WHITE, 0, 1, 0),
        box(0.18, 1.44, 1.31, paint(TRIMS[look % 4]!), 0, 1.89, 2.6),
      );
  } else {
    const bus = look % 8 === 0 && look % 11 !== 0,
      large = bus || look % 11 === 0 || (look % 7 === 1 && look % 3 !== 0);
    const colour = bus
      ? look % 16 === 0
        ? TAXI
        : '#d9e4ee'
      : look % 11 === 0
        ? '#eca444'
        : look % 3 === 0
          ? TAXI
          : large
            ? '#d9dcdf'
            : CAR_COLOURS[look % 7]!;
    shell.add(
      box(1.9, large ? 2.25 : 1.05, bus ? 6 : 4.5, paint(colour), 0, large ? 1.39 : 0.74, 0),
      box(1.68, 0.54, bus ? 6.05 : 2.58, paint('#304454'), 0, large ? 1.93 : 1.34, 0.17),
    );
  }
  const proxy = bake(shell);
  proxy.children.forEach((c) => (c.castShadow = false));
  return proxy;
}
export const TRAFFIC: Record<SkinId, (kind: Kind, look: number) => Group> = { truck: car, plane: otherPlane };

/** A drum to collect: blue for water, orange for fuel. */
function tank(colour: string, sign: string): Group {
  const g = new Group();
  const side = [
    [0, 0],
    [0.56, 0],
    [0.62, 0.05],
    [0.62, 0.4],
    [0.655, 0.43],
    [0.655, 0.47],
    [0.62, 0.5],
    [0.62, 0.85],
    [0.655, 0.88],
    [0.655, 0.92],
    [0.62, 0.95],
    [0.62, 1.28],
    [0.6, 1.34],
    [0.56, 1.34],
    [0.54, 1.3],
    [0, 1.3],
  ] as const;
  const drum = new Mesh(
    new LatheGeometry(
      side.map(([x, y]) => new Vector2(x, y)),
      32,
    ),
    new MeshStandardMaterial({ color: colour, roughness: 0.32, metalness: 0.25, emissive: colour, emissiveIntensity: 0.35 }),
  );
  drum.position.y = 0.4;
  drum.castShadow = true;
  const cap = new Mesh(new CylinderGeometry(0.1, 0.1, 0.08, 14), WHITE);
  cap.position.set(0.3, 1.74, 0);
  g.add(cap);
  if (sign === 'FUEL') {
    const handle = paint('#ff941c', 0.34);
    g.add(box(0.92, 0.13, 0.24, handle, 0, 2, 0));
    for (const s of [-1, 1]) g.add(box(0.14, 0.31, 0.24, handle, s * 0.39, 1.87, 0));
  } else {
    const drop = new Mesh(
      new LatheGeometry([new Vector2(0, 0), new Vector2(0.18, 0.06), new Vector2(0.22, 0.19), new Vector2(0, 0.61)], 16),
      WHITE,
    );
    drop.position.y = 1.75;
    g.add(drop);
  }
  const baked = bake(g).add(drum);
  for (const turn of [0, Math.PI]) {
    const words = lettering(sign, '#ffffff', 1, 0.34);
    words.position.set(Math.sin(turn) * 0.67, 1.08, Math.cos(turn) * 0.67);
    words.rotation.y = turn;
    baked.add(words);
  }
  return baked;
}
export const TANKS: Record<SkinId, () => Group> = { truck: () => tank('#0f62b8', 'WATER'), plane: () => tank('#d9480f', 'FUEL') };
