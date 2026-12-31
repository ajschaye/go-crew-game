import { blockLife } from './blocks.ts';
import { BLOCK_LENGTH } from './road.ts';
import { Person } from './person.ts';
import { calm, prefs } from './crew.ts';
import { AdditiveBlending } from 'three';
import { dressBlock, landscape } from './district.ts';
import type { Season } from './crew.ts';
/** The streets, the sky, and what waits at each stop. */
import {
  type BufferGeometry,
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture, WALLS } from './assets.ts';
import { bake, glow } from './bake.ts';
import { Flame, Smoke } from './effects.ts';
import type { Weather } from './levels.ts';
import { box, lettering, paint, TRAFFIC } from './models.ts';
import type { SkinId, StopKind } from './skins.ts';
import { random } from './traffic.ts';

/** Pieces that come round again and again as the player moves. `gap` is the length of each. */
export type Place = { pieces: Group[]; gap: number; animate?: (t: number) => void };

const KERB_LINE = 8.6;
const WALL_LINE = 12.4;
/** One picture of a wall covers four floors and four windows. */
const FACE_WIDTH = 10;
const FACE_HEIGHT = 13;
export const FLOOR = FACE_HEIGHT / 4;
const SHOP_HEIGHT = 3.4;

const walls = new Map<string, MeshStandardMaterial>();
/** A wall with real windows. At night some of them are lit. */
export function wallMaterial(style: number, night: boolean): MeshStandardMaterial {
  const name = WALLS[style % WALLS.length]!;
  const key = `${name}${night}`;
  let material = walls.get(key);
  if (!material) {
    const numbers = texture(`${name}-r`);
    material = new MeshStandardMaterial({
      map: texture(name),
      normalMap: texture(`${name}-n`),
      roughnessMap: numbers,
      metalnessMap: numbers,
      roughness: 1,
      metalness: 1,
    });
    if (night) Object.assign(material, { emissiveMap: texture(`${name}-l`), emissiveIntensity: 1.5 }).emissive.set('#ffffff');
    walls.set(key, material);
  }
  return material;
}

/** A box whose picture keeps its size instead of stretching. */
export function wallBox(w: number, h: number, l: number): BufferGeometry {
  const shape = new BoxGeometry(w, h, l);
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    const across = face < 2 ? l : w;
    const roof = face === 2 || face === 3;
    uv.setXY(
      i,
      roof ? 0.002 : (uv.getX(i) * Math.round((across / FACE_WIDTH) * 4)) / 4,
      roof ? 0.002 : (uv.getY(i) * Math.round((h / FACE_HEIGHT) * 4)) / 4,
    );
  }
  return shape;
}

/** A flat piece of ground. `size` is how far the picture reaches before it starts again. */
export function ground(
  name: string,
  w: number,
  l: number,
  size: number,
  x: number,
  y: number,
  z: number,
  more: { color?: string; normal?: boolean; roughness?: number } = {},
): Mesh {
  const shape = new PlaneGeometry(w, l, 1, l === BLOCK_LENGTH || l === BLOCK_LENGTH - 11 ? 14 : 1)
    .rotateX(-Math.PI / 2)
    .translate(x, 0, z);
  const spots = shape.getAttribute('position');
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, spots.getX(i) / size, spots.getZ(i) / size);
  const material = new MeshStandardMaterial({ map: texture(name), roughness: more.roughness ?? 0.92, color: more.color ?? '#ffffff' });
  // The picture of the road is darker than a road in the sun.
  if (name === 'asphalt') material.color.multiplyScalar(1.9);
  if (more.normal) material.normalMap = texture(`${name}-n`);
  const mesh = new Mesh(shape, material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

let leaf: MeshStandardMaterial | undefined;
/** A street tree: a trunk with branches, and sprays of leaves around them. All its leaves are one mesh. */
export function trees(spots: Vector3[], seed: number): Group {
  const rand = random(seed);
  leaf ??= new MeshStandardMaterial({ map: texture('leaves'), alphaTest: 0.45, side: DoubleSide, roughness: 0.8 });
  const bark = paint('#54463a', 0.95);
  const wood = new Group();
  const sprays: BufferGeometry[] = [];
  for (const spot of spots) {
    const tall = 2.3 + rand() * 0.5;
    const trunk = new Mesh(new CylinderGeometry(0.09, 0.15, tall, 9), bark);
    trunk.position.copy(spot).y += tall / 2;
    wood.add(trunk);
    const middle = spot.clone().setY(spot.y + tall + 0.95);
    for (let n = 0; n < 5; n++) {
      const turn = (n / 5) * Math.PI * 2 + rand();
      const branch = new Mesh(new CylinderGeometry(0.03, 0.07, 1.5, 6).translate(0, 0.75, 0), bark);
      branch.position.copy(spot).y += tall - 0.12;
      branch.rotation.set(Math.cos(turn) * 0.65, 0, Math.sin(turn) * 0.65);
      wood.add(branch);
    }
    for (let n = 0; n < 24; n++) {
      const out = new Vector3(rand() - 0.5, (rand() - 0.42) * 0.9, rand() - 0.5).normalize();
      const size = 1.35 + rand() * 0.6;
      const spray = new PlaneGeometry(size, size).rotateX((rand() - 0.5) * 2.4).rotateY(rand() * Math.PI);
      const at = middle.clone().addScaledVector(out, 0.55 + rand() * 0.6);
      spray.translate(at.x, at.y, at.z);
      // Light the leaves as one round crown, not as flat cards.
      const normals = spray.getAttribute('normal');
      const p = new Vector3();
      for (let i = 0; i < 4; i++) {
        p.fromBufferAttribute(spray.getAttribute('position'), i).sub(middle).normalize();
        normals.setXYZ(i, p.x, p.y + 0.35, p.z);
      }
      sprays.push(spray);
    }
  }
  const crown = new Mesh(mergeGeometries(sprays), leaf);
  crown.castShadow = crown.receiveShadow = true;
  return bake(wood).add(crown);
}

type Look = { night: boolean; glass: MeshStandardMaterial };
const STONE = paint('#b7b1a5', 0.9);
const IRON = paint('#1f2226', 0.55, 0.4);
const STEEL = paint('#5c636a', 0.5, 0.5);
const SHOPS = ['#6f1d1d', '#1d4a3a', '#1f3a5f', '#8a5a14', '#3f2a4d', '#22262b'];
const NAMES = ['PIZZA', 'DELI', 'BAGELS', 'BOOKS', 'FLOWERS', 'TOYS', 'COFFEE', 'BAKERY'];

let lastShop = 0;
/** Never the same shop twice in a row. */
function shopName(rand: () => number): string {
  const pick = Math.floor(rand() * NAMES.length);
  lastShop = pick === lastShop ? (pick + 3) % NAMES.length : pick;
  return NAMES[lastShop]!;
}

/**
 * One building on the left (-1) or right (1). `front` is its street wall, and `z` its near corner. Plain parts go into
 * `parts`, to be joined later. The rest go into `block`.
 */
function building(
  block: Group,
  parts: Group,
  side: number,
  front: number,
  z: number,
  length: number,
  floors: number,
  style: number,
  look: Look,
  rand: () => number,
): void {
  const height = floors * FLOOR;
  const deep = 11;
  const middle = z - length / 2;
  const x = side * (front + deep / 2);
  const house = new Mesh(wallBox(deep, height, length), wallMaterial(style, look.night));
  house.position.set(x, SHOP_HEIGHT + height / 2, middle);
  house.castShadow = house.receiveShadow = true;
  house.name = 'highRise';
  block.add(house);
  const top = SHOP_HEIGHT + height;
  const shop = paint(SHOPS[Math.floor(rand() * SHOPS.length)]!, 0.55);
  const at = side * front;
  // Shop front: posts, a low wall, a door, glass, and a sign over it.
  parts.add(
    box(deep, SHOP_HEIGHT, length - 0.1, shop, x + side * 0.35, SHOP_HEIGHT / 2, middle),
    box(0.4, 0.45, length - 0.1, shop, at + side * 0.2, 0.22, middle),
  );
  const pane = new Mesh(new BoxGeometry(0.06, 2, length - 0.8), look.glass);
  pane.position.set(at + side * 0.3, 1.5, middle);
  pane.name = 'shopDetail';
  block.add(pane);
  for (let p = 0; p <= Math.round(length / 2.5); p++)
    parts.add(box(0.45, 2.7, 0.22, shop, at + side * 0.18, 1.35, z - 0.12 - p * ((length - 0.24) / Math.round(length / 2.5))));
  parts.add(
    box(0.5, 0.75, length - 0.1, shop, at + side * 0.15, 2.95, middle),
    box(0.62, 0.12, length, STONE, at + side * 0.1, SHOP_HEIGHT, middle),
  );
  parts.add(box(0.12, 2.1, 1, paint('#2a2017', 0.6), at + side * 0.12, 1.1, z - length + 1.2));
  if (rand() < 0.6) {
    const sign = lettering(shopName(rand), '#f6ecd2', 3.2, 0.55);
    sign.position.set(at - side * 0.12, 2.96, middle);
    sign.rotation.y = (-side * Math.PI) / 2;
    sign.name = 'shopDetail';
    block.add(sign);
  } else {
    // Striped awning.
    const stripes = Math.floor((length - 1.4) / 0.4);
    for (let n = 0; n < stripes; n++) {
      const strip = box(1.35, 0.04, 0.4, n % 2 ? shop : paint('#e9e4d8', 0.9), at - side * 0.6, 2.62, z - 0.9 - n * 0.4);
      strip.rotation.z = side * 0.42;
      parts.add(strip);
    }
  }
  // Cornice.
  for (const [out, up, thick] of [
    [0.18, 0, 0.3],
    [0.34, 0.26, 0.2],
    [0.5, 0.42, 0.14],
  ] as const)
    parts.add(box(out * 2, thick, length + 0.05, style === 3 ? STEEL : STONE, at, top + up, middle));
  if (style !== 3)
    for (let d = 0.6; d < length - 0.3; d += 0.8) parts.add(box(0.5, 0.3, 0.16, STONE, at - side * 0.12, top + 0.12, z - d));
  parts.add(box(deep, 0.2, length - 0.2, paint('#3a3b3d'), x, top + 0.1, middle));
  if (style !== 3 && rand() < 0.6) fireEscape(parts, side, front, middle, floors);
  if (style !== 3 && rand() < 0.6) {
    // Air conditioners in some windows.
    for (let n = 0; n < 3; n++)
      parts.add(
        box(
          0.5,
          0.36,
          0.6,
          paint('#c9c7c0', 0.6),
          at - side * 0.2,
          SHOP_HEIGHT + Math.floor(rand() * floors) * FLOOR + 0.82,
          z - 1.25 - Math.floor(rand() * (length / 2.5)) * 2.5,
        ),
      );
  }
  if (rand() < 0.5) waterTower(parts, side * (front + 4), top + 0.2, middle);
}

function fireEscape(parts: Group, side: number, front: number, z: number, floors: number): void {
  const x = side * (front - 0.5);
  for (let n = 1; n < floors; n++) {
    const y = SHOP_HEIGHT + n * FLOOR + 0.28;
    for (let k = 0; k < 6; k++) parts.add(box(0.05, 0.04, 4.4, IRON, side * (front - 0.1 - k * 0.17), y, z));
    parts.add(
      box(0.05, 0.05, 4.4, IRON, side * (front - 0.98), y + 0.9, z),
      box(0.05, 0.05, 4.4, IRON, side * (front - 0.98), y + 0.45, z),
    );
    for (let k = 0; k <= 11; k++) parts.add(box(0.025, 0.9, 0.025, IRON, side * (front - 0.98), y + 0.45, z - 2.2 + k * 0.4));
    if (n + 1 < floors) {
      for (const d of [-0.28, 0.28]) {
        const rail = box(0.05, 0.1, 4.5, IRON, x + d, y + FLOOR / 2, z);
        rail.rotation.x = (n % 2 ? 1 : -1) * 0.8;
        parts.add(rail);
      }
      for (let k = 0; k < 11; k++)
        parts.add(box(0.55, 0.03, 0.16, IRON, x, y + 0.2 + (k * FLOOR) / 11, z + (n % 2 ? -1 : 1) * (-1.5 + k * 0.29) * -1));
    }
  }
}

function waterTower(parts: Group, x: number, y: number, z: number): void {
  const wood = paint('#6e4f36', 0.95);
  const drum = new Mesh(new CylinderGeometry(1.2, 1.25, 2.3, 18), wood);
  drum.position.set(x, y + 3, z);
  const roof = new Mesh(new ConeGeometry(1.4, 1, 18), IRON);
  roof.position.set(x, y + 4.65, z);
  parts.add(drum, roof);
  for (const h of [2.1, 2.7, 3.3, 3.9]) {
    const hoop = new Mesh(new CylinderGeometry(1.26, 1.26, 0.05, 18), IRON);
    hoop.position.set(x, y + h, z);
    parts.add(hoop);
  }
  for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) parts.add(box(0.12, 1.9, 0.12, IRON, x + a, y + 0.95, z + b));
}

const lampGlow = (night: boolean) => (night ? glow('#ffdf9a') : paint('#dcdcd4', 0.4));

function streetLamp(parts: Group, side: number, z: number, night: boolean): void {
  parts.add(
    box(0.13, 6, 0.13, STEEL, side * (KERB_LINE + 0.5), 3, z),
    box(0.3, 0.7, 0.3, STEEL, side * (KERB_LINE + 0.5), 0.35, z),
    box(2.2, 0.09, 0.1, STEEL, side * (KERB_LINE - 0.5), 5.95, z),
    box(0.85, 0.13, 0.3, STEEL, side * (KERB_LINE - 1.4), 5.95, z),
    box(0.7, 0.04, 0.22, lampGlow(night), side * (KERB_LINE - 1.4), 5.87, z),
  );
}

function hydrant(x: number, z: number): Group {
  const g = new Group();
  const red = paint('#a02019', 0.5);
  for (const [r0, r1, h, y] of [
    [0.17, 0.2, 0.08, 0.04],
    [0.13, 0.14, 0.5, 0.33],
    [0.17, 0.17, 0.07, 0.6],
    [0.05, 0.15, 0.18, 0.72],
  ] as const) {
    const ring = new Mesh(new CylinderGeometry(r0, r1, h, 14), red);
    ring.position.set(x, y + 0.18, z);
    g.add(ring);
  }
  const caps = new Mesh(new CylinderGeometry(0.075, 0.075, 0.46, 12).rotateZ(Math.PI / 2), STEEL);
  caps.position.set(x, 0.62, z);
  return g.add(caps);
}

export const shopGlass = (night: boolean) =>
  new MeshStandardMaterial({
    color: night ? '#5c4626' : '#141b20',
    roughness: 0.08,
    metalness: 0.4,
    emissive: night ? '#ffbe63' : '#000000',
    emissiveIntensity: night ? 0.75 : 0,
  });

/** An avenue. Each piece is one block with a crossing at its near end. */
function city(weather: Weather, route = 1, season: Season = 'Summer', little = false): Place {
  const updates: ((t: number) => void)[] = [];
  const gap = BLOCK_LENGTH;
  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = poolCanvas.height = 64;
  const ctx = poolCanvas.getContext('2d')!,
    gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'white');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const pools = new MeshBasicMaterial({
    map: new CanvasTexture(poolCanvas),
    color: '#ffe196',
    opacity: 0.38,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const cross = 11;
  const night = weather === 'night' || weather === 'dusk';
  const look: Look = { night, glass: shopGlass(night) };
  const wet = weather === 'rain' ? 0.28 : 0.93;
  const line = paint('#cfd0cc', 0.85);
  const pieces = Array.from({ length: little ? 6 : 4 }, (_, piece) => {
    const level = little ? [1, 2, 5, 4, 7, 9][piece]! : route;
    const rand = random(piece + 40 + level * 15);
    const parts = new Group();
    const block = new Group();
    block.add(ground('asphalt', KERB_LINE * 2, gap, 7, 0, 0, -gap / 2, { normal: true, roughness: wet }));
    const spots: Vector3[] = [];
    for (const side of [-1, 1]) {
      const long = gap - cross;
      block.add(ground('asphalt', 40, cross + 1, 7, side * (KERB_LINE + 20), 0, -cross / 2, { normal: true, roughness: wet }));
      block.add(
        ground('paving', 6, long, 5, side * (KERB_LINE + 3), 0.18, -cross - long / 2, {
          normal: true,
          roughness: weather === 'rain' ? 0.4 : 0.9,
        }),
      );
      parts.add(box(0.3, 0.2, long, STONE, side * (KERB_LINE + 0.05), 0.1, -cross - long / 2));
      for (const end of [-cross - 0.15, -gap + 0.15]) parts.add(box(6, 0.2, 0.3, STONE, side * (KERB_LINE + 3), 0.09, end));
      let z = -cross;
      while (z > -gap + 1 && !((side === 1 && (level === 7 || level === 9)) || (side === -1 && level === 4))) {
        const length = Math.min(gap + z, 10 + Math.floor(rand() * 3) * 2.5);
        const tall = rand() < (level === 5 || level === 10 ? 0.82 : level <= 2 ? 0.1 : 0.28);
        building(
          block,
          parts,
          side,
          WALL_LINE,
          z,
          length,
          tall ? 9 + Math.floor(rand() * 7) : 4 + Math.floor(rand() * 3),
          tall ? 3 : [0, 1, 2, 4][Math.floor(rand() * 4)]!,
          look,
          rand,
        );
        z -= length;
      }
      for (let n = 0; n < 3; n++) {
        const at = -cross - 9 - n * 18;
        streetLamp(parts, side, at, night);
        if (night) {
          const pool = new Mesh(new PlaneGeometry(7.4, 10.6).rotateX(-Math.PI / 2), pools);
          pool.position.set(side * (KERB_LINE - 1.8), 0.038, at);
          block.add(pool);
        }
        spots.push(new Vector3(side * (KERB_LINE + 0.95), 0.15, at - 8));
        parts.add(box(1.1, 0.04, 1.1, paint('#3b2c20', 1), side * (KERB_LINE + 0.95), 0.18, at - 8));
      }
      parts.add(hydrant(side * (KERB_LINE + 0.7), -cross - 3));
      const bin = new Mesh(new CylinderGeometry(0.33, 0.28, 0.9, 14), IRON);
      bin.position.set(side * (KERB_LINE + 0.8), 0.63, -cross - 5);
      parts.add(bin);
      // Traffic light over the crossing, green for the crew.
      const x = side * (KERB_LINE - 2.9);
      parts.add(
        box(0.16, 6.6, 0.16, STEEL, side * (KERB_LINE + 0.4), 3.3, -cross),
        box(3.5, 0.12, 0.12, STEEL, side * (KERB_LINE - 1.3), 6.4, -cross),
        box(0.42, 1.2, 0.34, paint('#c98f0a', 0.5), x, 5.85, -cross),
        box(0.27, 0.27, 0.03, paint('#3a0f0d'), x, 6.22, -cross + 0.18),
        box(0.27, 0.27, 0.03, paint('#3d2c08'), x, 5.85, -cross + 0.18),
        box(0.27, 0.27, 0.03, glow('#3dff86'), x, 5.48, -cross + 0.18),
      );
    }
    block.add(trees(spots, piece + 5));
    for (let x = -KERB_LINE + 0.8; x < KERB_LINE; x += 1.25)
      for (const z of [-1.2, -cross + 1.4]) parts.add(box(0.62, 0.02, 2, line, x, 0.012, z));
    for (let z = -cross - 3; z > -gap; z -= 6.5)
      for (const x of [-3, 0, 3]) {
        const worn = rand() > 0.57;
        parts.add(box(worn ? 0.11 : 0.14, 0.02, worn ? 1.63 : 2.6, line, x, 0.012, z + (worn ? 0.48 : 0)));
        if (worn) parts.add(box(0.105, 0.019, 0.68, line, x + 0.016, 0.012, z - 0.93));
      }
    for (const x of [-6.2, 6.2]) parts.add(box(0.12, 0.02, gap - cross - 2, line, x, 0.012, -cross - (gap - cross) / 2));
    const cover = new Mesh(new CylinderGeometry(0.42, 0.42, 0.03, 20), paint('#3b3d40', 0.6, 0.5));
    cover.position.set(1.4, 0.008, -34);
    parts.add(cover);
    updates.push(blockLife(block, parts, piece, level, night, little));
    updates.push(dressBlock(block, parts, piece, level, season, little, night));
    const facades = block.children.filter((item): item is Mesh => item instanceof Mesh && item.name === 'highRise');
    const skyline = new Group();
    for (const house of facades) {
      const volume = new Mesh(house.geometry, paint(night ? '#343b51' : '#867d77'));
      volume.position.copy(house.position);
      skyline.add(volume);
    }
    const low = bake(skyline);
    block.add(low);
    updates.push(() => {
      const far = block.position.z < (prefs.quality === 'Speed' ? -52 : -82);
      low.visible = far;
      for (const house of facades) house.visible = !far;
    });
    return block.add(bake(parts));
  });
  return { pieces, gap, animate: (t) => updates.forEach((fn) => fn(t)) };
}

const clouds = new Map<string, SpriteMaterial[]>();
/** Four pictures of a cloud, bright on top and grey below. */
function cloudPictures(weather: Weather): SpriteMaterial[] {
  let found = clouds.get(weather);
  if (found) return found;
  const [light, dark] = {
    dusk: ['152,154,202', '86,91,148'],
    dawn: ['255,245,226', '227,181,162'],
    sunset: ['255,192,122', '126,101,128'],
    day: ['255,255,255', '168,184,204'],
    night: ['72,88,128', '30,38,66'],
    rain: ['176,186,195', '104,114,124'],
  }[weather] as [string, string];
  found = Array.from({ length: 4 }, (_, seed) => {
    const rand = random(seed + 300);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const pen = canvas.getContext('2d')!;
    const heaps = Array.from({ length: 6 }, () => ({ x: 110 + rand() * 290, high: 40 + rand() * 75, wide: 45 + rand() * 45 }));
    for (let n = 0; n < 520; n++) {
      const heap = heaps[n % heaps.length]!;
      const turn = rand() * Math.PI;
      const far = Math.sqrt(rand());
      const x = heap.x + Math.cos(turn) * heap.wide * far;
      const y = 178 - Math.sin(turn) * heap.high * far;
      const r = 12 + rand() * 22 * (1 - far * 0.4);
      const shade = Math.min(1, Math.max(0, (y - 95) / 95)) * 0.8 + rand() * 0.15;
      const mixed = light
        .split(',')
        .map((v, i) => Math.round(Number(v) * (1 - shade) + Number(dark.split(',')[i]) * shade))
        .join(',');
      const blob = pen.createRadialGradient(x, y, 0, x, y, r);
      blob.addColorStop(0, `rgba(${mixed},.34)`);
      blob.addColorStop(1, `rgba(${mixed},0)`);
      pen.fillStyle = blob;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0.95 });
  });
  clouds.set(weather, found);
  return found;
}

export const SKY_DEPTH = 34;

/** Clouds beside the way, with fields, woods, roads and small towns far below. */
function sky(weather: Weather, route = 1, season: Season = 'Summer', little = false): Place {
  const updates: ((t: number) => void)[] = [];
  const gap = 60;
  const night = weather === 'night' || weather === 'dusk';
  const pictures = cloudPictures(weather);
  const pieces = Array.from({ length: 5 }, (_, piece) => {
    const level = little ? [1, 4, 10, 8, 5][piece]! : route;
    const rand = random(piece + 70);
    const group = new Group();
    const area = land(piece, gap, night, level, season);
    for (let n = 0; n < (weather === 'rain' ? 12 : 7); n++) {
      const cloud = new Sprite(pictures[Math.floor(rand() * 4)]);
      const size = 14 + rand() * 14;
      cloud.scale.set(size * (rand() < 0.5 ? -1 : 1), size / 2, 1);
      cloud.position.set((n % 2 ? 1 : -1) * (19 + rand() * 26), rand() * 17 - 12, -rand() * gap);
      group.add(cloud);
      // A projected copy of the very same cloud texture travels with each low bank.
      const base = cloud.position.x;
      const shade =
        n < 4
          ? new Mesh(
              new PlaneGeometry(size, size * 0.54).rotateX(-Math.PI / 2),
              new MeshBasicMaterial({
                map: cloud.material.map,
                transparent: true,
                depthWrite: false,
                opacity: 0.26,
                color: '#0b1725',
              }),
            )
          : null;
      if (shade) {
        shade.position.set(base, 0.23, cloud.position.z);
        area.add(shade);
      }
      updates.push((t) => {
        const drift = calm() ? 0 : Math.sin(t * (weather === 'rain' ? 0.19 : 0.084) + n + piece) * 8;
        cloud.position.x = base + drift;
        if (shade) shade.position.x = cloud.position.x + 4;
      });
    }
    if (piece === 2 || piece === 4) {
      const mist = new Sprite(pictures[0]!.clone());
      mist.material.opacity = 0.21;
      mist.material.depthWrite = false;
      mist.scale.set(28, 9, 1);
      mist.position.set(0, 1, -33);
      group.add(mist);
      updates.push((t) => {
        mist.position.x = 4 * Math.sin(t * 0.24);
      });
    }

    updates.push(landscape(area, level, piece, season, little));
    return group.add(area);
  });
  return { pieces, gap, animate: (t) => updates.forEach((fn) => fn(t)) };
}

function land(piece: number, gap: number, night: boolean, level: number, season: Season): Group {
  const dunes = level === 10 && piece >= 1 && piece <= 3 && season !== 'Winter' && season !== 'Holiday';
  const coast = [3, 4, 6, 9].includes(level);
  const sand = ['#e9bc77', '#dca05f', '#edc182', '#dfac6c'];
  const rand = random(piece + 90);
  const group = new Group();
  group.name = 'land';
  const greens = ['#8fae66', '#b6bb6c', '#6f9a58', '#c9bd7a', '#87a55c', '#a99a63'];
  const fields: BufferGeometry[] = [];
  for (let x = -140; x < 140; x += 20)
    for (let z = 0; z < gap; z += 20) {
      const shape = new PlaneGeometry(20, 20, 5, 5).rotateX(-Math.PI / 2).translate(x + 10, 0, -z - 10);
      const uv = shape.getAttribute('uv');
      const spots = shape.getAttribute('position');
      const turned = rand() < 0.5;
      // Ploughed rows run one way or the other.
      for (let i = 0; i < spots.count; i++) {
        const u = spots.getX(i),
          v = spots.getZ(i);
        uv.setXY(i, u / (turned ? 30 : 7), v / (turned ? 7 : 30));
        // Keep the runway, roads and settlements level. Periodic ridges match across all five tile seams.
        if (coast && u > 0) continue;
        const a = ((piece * gap - v) * Math.PI * 2) / (gap * 5);
        const t = Math.min(1, Math.max(0, (Math.abs(u) - 68) / 35));
        spots.setY(i, t * t * (6 + 3 * Math.sin(5 * a + u * 0.057) + 2 * Math.cos(8 * a - u * 0.13)));
      }
      shape.computeVertexNormals();
      const palette = dunes ? sand : greens;
      const { r, g, b } = paint(palette[Math.floor(rand() * palette.length)]!).color;
      shape.setAttribute('color', new Float32BufferAttribute(Array.from({ length: spots.count }, () => [r, g, b]).flat(), 3));
      fields.push(shape);
    }
  const map = texture('grass');
  const soil = new Mesh(
    mergeGeometries(fields),
    new MeshStandardMaterial({ map, vertexColors: true, roughness: 1, color: night ? '#5f6a80' : '#ffffff' }),
  );
  group.add(soil);
  const parts = new Group();
  const homes = new Group();
  const [road, wood] = [paint('#77777a', 0.95), paint(night ? '#1c2a1d' : '#37552e', 1)];
  parts.add(
    box(280, 0.06, 2.4, road, 0, 0.03, -0.4),
    box(2, 0.06, gap, road, -60, 0.03, -gap / 2),
    box(2, 0.06, gap, road, 40, 0.03, -gap / 2),
  );
  const bush = new ConeGeometry(1.1, 3.4, 6);
  for (let x = -140; x < 140; x += 20)
    for (let z = 0; z < gap; z += 20) {
      // Hedges along the fields, small woods, and farm houses.
      if (dunes || Math.abs(x + 10) > 68 || (coast && x >= 30)) continue;
      const to = Math.abs(x + 10) < 65 ? homes : parts;
      if (rand() < 0.6) to.add(box(19, 0.7, 0.7, wood, x + 10, 0.35, -z - 0.3));
      if (rand() < 0.3)
        for (let n = 0; n < 14; n++) {
          const tree = new Mesh(bush, wood);
          tree.position.set(x + 3 + rand() * 14, 1.6, -z - 3 - rand() * 14);
          tree.scale.setScalar(0.7 + rand() * 0.6);
          to.add(tree);
        }
      if (rand() < 0.28)
        for (let n = 0; n < 3; n++) {
          const [hx, hz] = [x + 4 + rand() * 12, -z - 4 - rand() * 12];
          const roof = new Mesh(
            new CylinderGeometry(0, 1.75, 1, 4).rotateY(Math.PI / 4),
            paint(rand() < 0.5 ? '#7d3f30' : '#54555a', 0.9),
          );
          roof.position.set(hx, 2, hz);
          to.add(box(2.2, 1.5, 2.2, night ? glow('#e2b46c') : paint('#ded6c6', 0.9), hx, 0.75, hz), roof);
        }
    }
  const houses = homes.children.length ? bake(homes) : new Group();
  houses.name = 'houses';
  return group.add(bake(parts), houses);
}

export const PLACES: Record<SkinId, (weather: Weather, level?: number, season?: Season, little?: boolean) => Place> = {
  truck: city,
  plane: sky,
};

/** How far the ground is below the vehicle, going by the distance to the nearest stop. */
export const HEIGHTS: Record<SkinId, (fromStop: number) => number> = {
  truck: () => 0,
  plane: (fromStop) => {
    const t = Math.min(1, Math.max(0, (Math.abs(fromStop) - 12) / 75));
    return SKY_DEPTH * t * t * (3 - 2 * t);
  },
};

/** What can be seen of a stop from the road. The stop itself is in arrival.ts. */
export const STOP_PLACES: Record<StopKind, (weather: Weather, snow?: boolean) => { group: Group; update: (seconds: number) => void }> = {
  fire(weather) {
    const group = new Group();
    const parts = new Group();
    building(group, parts, 1, WALL_LINE - 1.4, -8, 12.5, 4, 0, { night: weather === 'night', glass: shopGlass(false) }, random(3));
    group.add(bake(parts));
    const flames = [
      [4.4, -10],
      [7.7, -12.5],
      [7.7, -17.5],
      [10.9, -9.5],
      [14, -12],
    ].map(([y, z], n) => {
      const flame = new Flame(2.4, n);
      flame.position.set(WALL_LINE - 1.9, y!, z!);
      return flame;
    });
    group.add(...flames);
    return { group, update: (seconds) => flames.forEach((f) => f.update(seconds)) };
  },
  rescue(weather) {
    const stop = STOP_PLACES.fire(weather);
    const witness = new Person('woman', WALL_LINE - 2.16, -14.98, -1.18);
    witness.gesture = 'wave';
    witness.position.y = 10.32;
    const balcony = new Group();
    balcony.add(box(1.88, 0.19, 3.52, STEEL, WALL_LINE - 2.05, 10.2, -15), box(0.12, 0.1, 3.58, STEEL, WALL_LINE - 2.93, 11.07, -15));
    for (let j = 0; j < 9; j++) balcony.add(box(0.05, 0.88, 0.07, STEEL, WALL_LINE - 2.93, 10.63, -16.6 + j * 0.4));
    stop.group.add(witness, bake(balcony));
    let last = 0;
    return {
      group: stop.group,
      update: (t: number) => {
        stop.update(t);
        witness.update(Math.min(0.1, t - last));
        last = t;
      },
    };
  },
  crash() {
    const group = new Group();
    const [one, two] = [TRAFFIC.truck('stuck', 2), TRAFFIC.truck('stuck', 5)];
    one.position.set(8, 0, -11);
    one.rotation.y = 0.9;
    two.position.set(9.4, 0.05, -14.8);
    two.rotation.set(0, -0.5, 0.05);
    const smoke = new Smoke(8, 0.7, '#b9bec3');
    smoke.position.set(8.4, 1.1, -13);
    group.add(
      one,
      two,
      smoke,
      cones([
        [6.4, -7.5],
        [6.2, -10],
        [6.2, -13],
        [6.6, -16.5],
      ]),
    );
    return { group, update: (seconds) => smoke.update(seconds, 0.6) };
  },
  airport(weather, snow = false) {
    const group = new Group();
    const parts = new Group();
    const white = paint('#dcdedd', 0.9);
    const roughness = weather === 'rain' ? 0.28 : 0.93;
    group.add(
      snow ? box(140, 0.02, 200, paint('#eef3ff', 0.9), 0, -0.36, -10) : ground('grass', 140, 200, 12, 0, -0.35, -10, { color: '#a9c27c' }),
      ground('asphalt', 20, 200, 9, 0, -0.03, -10, { normal: true, color: '#b9bcc0', roughness }),
      ground('asphalt', 26, 90, 9, 22, -0.02, -22, { normal: true, color: '#d4d6d8', roughness }),
    );
    for (let z = -100; z < 80; z += 11) parts.add(box(0.5, 0.03, 6, white, 0, 0, z));
    for (const x of [-9, 9]) parts.add(box(0.3, 0.03, 198, white, x, 0, -10));
    for (let x = -6; x <= 6; x += 2) if (x) parts.add(box(1, 0.03, 9, white, x, 0, 60));
    for (const x of [-9.6, 9.6])
      for (let i = 0; i < 33; i++) parts.add(box(0.19, 0.15, 0.23, glow(i % 4 ? '#ffefa3' : '#58e6ff'), x, 0.12, -95 + 5 * i));
    const bridge = jetBridge(3.5);
    bridge.position.set(24.5, 0, -30);
    bridge.rotation.y = -Math.PI / 2;
    group.add(terminal(30.5, -22, Math.PI / 2), bridge, bake(parts));
    const guides = Array.from({ length: 9 }, (_, i) => {
      const bar = box(1.47, 0.083, 0.21, glow('#fffebd'), 0, 0.061, 76 - i * 6);
      group.add(bar);
      return bar;
    });
    const jet = TRAFFIC.plane('slow', 2);
    // Turned to fly across first, and only then nose up or down.
    jet.rotation.order = 'YXZ';
    group.add(jet);
    return {
      group,
      update: (t: number) => {
        guides.forEach((lamp, i) => (lamp.visible = prefs.steady || calm() || i === Math.floor(t * 9) % 9));
        const phase = t % 23,
          landing = phase > 11.5;
        const x = (phase % 11.5) * 14 - 80;
        jet.position.set(x, Math.max(0, (landing ? -x : x) * 0.36), -57);
        jet.rotation.set(0, -Math.PI / 2, landing ? -0.094 : 0.16);
      },
    };
  },
};

export function cones(spots: [number, number][]): Group {
  const parts = new Group();
  const [orange, white] = [paint('#e8520c', 0.6), paint('#f3f3f0', 0.5)];
  for (const [x, z] of spots) {
    const cone = new Mesh(new CylinderGeometry(0.04, 0.24, 0.85, 18), orange);
    cone.position.set(x, 0.47, z);
    const band = new Mesh(new CylinderGeometry(0.105, 0.158, 0.22, 18), white);
    band.position.set(x, 0.55, z);
    parts.add(cone, band, box(0.62, 0.06, 0.62, orange, x, 0.03, z));
  }
  return bake(parts);
}

/** How wide the airport building is, and how far its front stands from its middle. */
const TERMINAL = { wide: 74, front: 6 };

/** The airport building: a tall glass hall under a curved roof, with gates along it and the control tower behind. `turn` faces it. */
export function terminal(x: number, z: number, turn: number): Group {
  const g = new Group();
  const parts = new Group();
  const [wall, frame, blue, dark] = [paint('#cfd3d6', 0.7), paint('#eef0f1', 0.4), paint('#17417e', 0.4), paint('#33383d', 0.8)];
  const glass = new MeshStandardMaterial({ color: '#2b4d5f', roughness: 0.06, metalness: 0.6 });
  const { wide, front } = TERMINAL;
  // Ground floor, then the great hall over it.
  parts.add(
    box(wide, 4.2, 12, wall, 0, 2.1, 0),
    box(wide + 0.6, 0.5, 13.4, frame, 0, 4.4, 0.4),
    box(wide, 8, 11.6, wall, 0, 8.6, -0.2),
  );
  const hall = new Mesh(new BoxGeometry(wide - 1, 7.6, 0.2), glass);
  hall.position.set(0, 8.6, front - 0.1);
  g.add(hall);
  for (let n = -(wide / 2) + 1; n <= wide / 2 - 1; n += 3) parts.add(box(0.16, 7.8, 0.26, frame, n, 8.6, front));
  for (const y of [6.6, 8.6, 10.6]) parts.add(box(wide - 1, 0.12, 0.2, frame, 0, y, front));
  // Doors and lit windows of the ground floor.
  for (let n = -(wide / 2) + 4; n < wide / 2 - 2; n += 8) {
    parts.add(
      box(3, 3, 0.1, dark, n, 1.5, front + 0.02),
      box(0.1, 3, 0.14, frame, n, 1.5, front + 0.05),
      box(3.3, 0.2, 0.3, frame, n, 3.1, front + 0.05),
    );
    parts.add(box(2, 1, 0.08, glow('#ffe9b8'), n + 4, 2.4, front + 0.02));
  }
  // The roof is a wide wave that hangs over the front.
  const roof = new Mesh(
    new CylinderGeometry(20, 20, wide + 5, 36, 1, false, -0.47, 0.94).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2),
    frame,
  );
  roof.position.set(0, -4.6, 0.8);
  parts.add(roof, box(wide + 5.1, 0.35, 0.4, blue, 0, 13.2, 9.8));
  for (let n = -wide / 2 + 3; n <= wide / 2 - 3; n += 11.3) {
    const post = box(0.3, 9.4, 0.3, frame, n, 8.8, 8);
    post.rotation.x = 0.36;
    parts.add(post);
  }
  // Control tower.
  const tower = new Mesh(new CylinderGeometry(1.7, 2.6, 27, 24), wall);
  tower.position.set(16, 13.5, -11);
  const neck = new Mesh(new CylinderGeometry(4, 1.8, 2.6, 24), frame);
  neck.position.set(16, 27.8, -11);
  const cab = new Mesh(new CylinderGeometry(4.6, 3.8, 3.2, 16), glass);
  cab.position.set(16, 30.6, -11);
  const lid = new Mesh(new CylinderGeometry(4.9, 4.9, 0.5, 24), frame);
  lid.position.set(16, 32.4, -11);
  parts.add(tower, neck, lid, box(0.14, 4.5, 0.14, frame, 16, 34.6, -11), box(0.35, 0.35, 0.35, glow('#ff4b3a'), 16, 36.9, -11));
  g.add(cab, bake(parts));
  const sign = lettering('AIRPORT', '#17417e', 17, 2.8);
  sign.position.set(-8, 15.9, 6.4);
  g.add(sign);
  g.position.set(x, 0, z);
  g.rotation.y = -turn;
  return g;
}

/** The covered walkway from the building to a plane's door. It runs along +z from the building. */
export function jetBridge(length: number): Group {
  const g = new Group();
  const [white, dark, blue] = [paint('#dfe3e6', 0.5), paint('#23272b', 0.8), paint('#17417e', 0.4)];
  g.add(
    box(2.6, 2.6, length, white, 0, 5.6, length / 2),
    box(2.64, 0.3, length, blue, 0, 4.6, length / 2),
    box(3.4, 3, 2.4, white, 0, 5.6, length + 0.6),
    box(2, 2.2, 0.1, dark, 0, 5.5, length + 1.82),
  );
  for (let z = 2; z < length - 1; z += 2.4) for (const x of [-1.32, 1.32]) g.add(box(0.04, 0.9, 1.6, dark, x, 6, z));
  for (const x of [-0.9, 0.9]) g.add(box(0.3, 4.3, 0.3, dark, x, 2.2, length - 1));
  g.add(box(2.6, 0.7, 0.7, dark, 0, 0.36, length - 1));
  return bake(g);
}
/** A see-through patch of light on the road from the headlights. */
export function headlightBeam(): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  for (const x of [46, 82]) {
    const spot = pen.createRadialGradient(x, 92, 0, x, 92, 44);
    spot.addColorStop(0, 'rgba(255,240,200,.5)');
    spot.addColorStop(1, 'rgba(255,240,200,0)');
    pen.setTransform(1, 0, 0, 2, 0, -92);
    pen.fillStyle = spot;
    pen.fillRect(0, 0, 128, 128);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const beam = new Mesh(
    new PlaneGeometry(9, 20).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  beam.position.set(0, 0.06, -13);
  return beam;
}
export { building, streetLamp, hydrant };
