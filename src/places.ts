/** The streets, the sky, and what waits at each stop. */
import {
  type BufferGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry,
  RepeatWrapping, SphereGeometry, SRGBColorSpace, BoxGeometry,
} from 'three';
import { bake, glow } from './bake.ts';
import type { Weather } from './levels.ts';
import { box, lettering, paint, TRAFFIC } from './models.ts';
import type { SkinId, StopKind } from './skins.ts';
import { random } from './traffic.ts';

/** Pieces that come round again and again as the player moves. `gap` is the length of each. */
export type Place = { pieces: Group[]; gap: number; fixed: Group };

const KERB_LINE = 8.6;
const WALL_LINE = 12.4;

function picture(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

const WALLS = [
  { wall: '#8d4434', trim: '#c9b79c', glass: '#26313d', wide: false }, { wall: '#b79a78', trim: '#8f7658', glass: '#2b3946', wide: false },
  { wall: '#6d3327', trim: '#a5988a', glass: '#222c37', wide: false }, { wall: '#8f979e', trim: '#737b83', glass: '#31485c', wide: true },
  { wall: '#c8bda8', trim: '#9c8f78', glass: '#2d3a46', wide: false },
];
const FACE_HEIGHT = 13;

/** Four floors of windows. At night some are lit. */
function wallMaterial(style: (typeof WALLS)[number], n: number, night: boolean): MeshLambertMaterial {
  const rand = random(n + 1);
  const lit = Array.from({ length: 16 }, () => rand() < 0.4);
  const draw = (pen: CanvasRenderingContext2D, lights: boolean) => {
    pen.fillStyle = lights ? '#000' : style.wall;
    pen.fillRect(0, 0, 256, 256);
    if (!lights) for (let y = 0; y < 256; y += 8) {
      pen.fillStyle = `rgba(0,0,0,${0.03 + (y % 16) * 0.004})`;
      pen.fillRect(0, y, 256, 2);
    }
    for (let i = 0; i < 16; i++) {
      const [x, y] = [(i % 4) * 64, Math.floor(i / 4) * 64];
      const w = style.wide ? 54 : 30;
      const left = x + (64 - w) / 2;
      if (lights) {
        if (!lit[i]) continue;
        pen.fillStyle = i % 3 ? '#ffce7a' : '#ffe6b0';
        pen.fillRect(left, y + 14, w, 38);
        continue;
      }
      pen.fillStyle = style.trim;
      pen.fillRect(left - 4, y + 9, w + 8, 47);
      pen.fillStyle = style.glass;
      pen.fillRect(left, y + 14, w, 38);
      pen.fillStyle = style.trim;
      pen.fillRect(left, y + 31, w, 3);
      pen.fillStyle = 'rgba(255,255,255,.12)';
      pen.fillRect(left, y + 14, w / 2, 17);
    }
  };
  const material = new MeshLambertMaterial({ map: picture(256, 256, (pen) => draw(pen, false)) });
  if (night) {
    material.emissiveMap = picture(256, 256, (pen) => draw(pen, true));
    material.emissive.set('#ffffff');
  }
  return material;
}

/** A box whose picture repeats at a fixed size instead of stretching. */
function wallBox(w: number, h: number, l: number): BufferGeometry {
  const shape = new BoxGeometry(w, h, l);
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    const across = face < 2 ? l : w;
    const flat = face === 2 || face === 3;
    uv.setXY(i, flat ? 0.01 : (uv.getX(i) * Math.round(across / 2.5)) / 4, flat ? 0.01 : (uv.getY(i) * Math.round(h / (FACE_HEIGHT / 4))) / 4);
  }
  return shape;
}

const flat = (color: string) => new MeshLambertMaterial({ color });
function ground(width: number, length: number, color: string, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(new PlaneGeometry(width, length).rotateX(-Math.PI / 2), flat(color));
  mesh.position.set(x, y, z);
  return mesh;
}

/** An avenue. Each piece is one block with a crossing at its near end. */
function city(night: boolean): Place {
  const gap = 66;
  const cross = 11;
  const walls = WALLS.map((style, n) => wallMaterial(style, n, night));
  const [stone, iron, steel, wood, leaf] = [paint('#c9c6bf', 0), paint('#23272c', 20), paint('#7d858d'), paint('#6b4a30', 0), paint('#4d7a3a', 0)];
  const shops = ['#a32020', '#1f5a46', '#274b7a', '#d38a1c', '#5b3a6e'].map((c) => paint(c, 5));
  const shopGlass = night ? glow('#ffd98a') : paint('#33444f', 120);
  const lamp = night ? glow('#ffe2a0') : paint('#e9e6da');

  const pieces = Array.from({ length: 3 }, (_, piece) => {
    const rand = random(piece + 40);
    const parts = new Group();
    const block = new Group();
    for (const side of [-1, 1]) {
      parts.add(box(WALL_LINE - KERB_LINE + 14, 0.18, gap - cross, stone, side * (KERB_LINE + 9), 0.09, -cross - (gap - cross) / 2));
      let z = -cross;
      while (z > -gap + 1) {
        const length = Math.min(gap + z, 10 + Math.floor(rand() * 3) * 2.5);
        const tall = rand() < 0.3;
        const height = (FACE_HEIGHT / 4) * (tall ? 9 + Math.floor(rand() * 7) : 4 + Math.floor(rand() * 3));
        const style = tall ? 3 : Math.floor(rand() * walls.length);
        const house = new Mesh(wallBox(11, height, length - 0.15), walls[style]!);
        house.position.set(side * (WALL_LINE + 5.5), height / 2 + 3.2, z - length / 2);
        block.add(house);
        const front = side * (WALL_LINE + 0.05);
        const shop = shops[Math.floor(rand() * shops.length)]!;
        parts.add(
          box(11, 3.3, length - 0.1, iron, side * (WALL_LINE + 5.5), 1.65, z - length / 2),
          box(0.12, 1.9, length - 2, shopGlass, front, 1.45, z - length / 2),
          box(1.3, 0.12, length - 1.4, shop, side * (WALL_LINE - 0.6), 2.75, z - length / 2),
          box(0.15, 0.6, length - 1.4, shop, front, 3.1, z - length / 2),
          box(0.5, 0.35, length, stone, side * (WALL_LINE + 0.1), height + 3.3, z - length / 2),
        );
        if (!tall && rand() < 0.65) {
          // Fire escape.
          for (let y = 5.6; y < height + 1; y += FACE_HEIGHT / 4) {
            parts.add(box(0.9, 0.07, 4, steel, side * (WALL_LINE - 0.45), y, z - length / 2), box(0.05, 0.7, 4, iron, side * (WALL_LINE - 0.88), y + 0.4, z - length / 2));
            const stair = box(0.3, 0.06, 3.9, steel, side * (WALL_LINE - 0.45), y - 1.6, z - length / 2);
            stair.rotation.x = 0.75;
            parts.add(stair);
          }
        }
        if (rand() < 0.45) {
          // Water tower.
          const [x, y] = [side * (WALL_LINE + 4), height + 3.2];
          const drum = new Mesh(new CylinderGeometry(1.2, 1.2, 2.2, 12), wood);
          drum.position.set(x, y + 2.7, z - length / 2);
          const roof = new Mesh(new ConeGeometry(1.35, 0.9, 12), iron);
          roof.position.set(x, y + 4.2, z - length / 2);
          parts.add(drum, roof);
          for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) parts.add(box(0.12, 1.7, 0.12, iron, x + a, y + 0.8, z - length / 2 + b));
        }
        z -= length;
      }
      for (let n = 0; n < 3; n++) {
        const at = -cross - 9 - n * 18;
        parts.add(
          box(0.14, 6, 0.14, steel, side * (KERB_LINE + 0.5), 3, at), box(2.2, 0.1, 0.12, steel, side * (KERB_LINE - 0.5), 6, at),
          box(0.8, 0.12, 0.3, lamp, side * (KERB_LINE - 1.4), 5.92, at),
          box(0.22, 1.9, 0.22, wood, side * (KERB_LINE + 0.8), 1, at - 8),
        );
        const tree = new Mesh(new SphereGeometry(1.35, 9, 7), leaf);
        tree.position.set(side * (KERB_LINE + 0.8), 3.1, at - 8);
        tree.scale.y = 1.2;
        parts.add(tree);
      }
      const hydrant = new Mesh(new CylinderGeometry(0.2, 0.24, 0.8, 10), paint('#b3261e'));
      hydrant.position.set(side * (KERB_LINE + 0.6), 0.55, -cross - 3);
      parts.add(hydrant);
      // Traffic light over the crossing, green for the crew.
      parts.add(
        box(0.18, 6.4, 0.18, iron, side * (KERB_LINE + 0.4), 3.2, -cross), box(3.4, 0.14, 0.14, iron, side * (KERB_LINE - 1.3), 6.3, -cross),
        box(0.42, 1.2, 0.35, paint('#e0a800'), side * (KERB_LINE - 2.9), 5.9, -cross), box(0.26, 0.26, 0.1, glow('#2fe06b'), side * (KERB_LINE - 2.9), 5.5, -cross + 0.2),
      );
    }
    const white = paint('#dfe2e4', 0);
    for (let x = -KERB_LINE + 0.8; x < KERB_LINE; x += 1.25) for (const z of [-1.2, -cross + 1.4]) parts.add(box(0.62, 0.02, 2, white, x, 0.02, z));
    for (let z = -cross - 3; z > -gap; z -= 6.5) for (const x of [-3, 0, 3]) parts.add(box(0.14, 0.02, 2.6, white, x, 0.02, z));
    for (const x of [-6.2, 6.2]) parts.add(box(0.12, 0.02, gap - cross - 2, white, x, 0.02, -cross - (gap - cross) / 2));
    return block.add(bake(parts));
  });
  const fixed = new Group().add(ground(70, 400, night ? '#25282e' : '#3d4147', 0, 0, -150));
  return { pieces, gap, fixed };
}

const SKY_DEPTH = 26;

/** Clouds beside the way, with fields and small towns far below. */
function sky(night: boolean, stormy: boolean): Place {
  const gap = 60;
  const white = paint(night ? '#5b6b8c' : stormy ? '#9aa7b5' : '#ffffff', 0);
  const pieces = Array.from({ length: 4 }, (_, piece) => {
    const rand = random(piece + 70);
    const parts = new Group();
    const puff = new SphereGeometry(1, 9, 7);
    for (let n = 0; n < (stormy ? 9 : 5); n++) {
      const side = n % 2 ? 1 : -1;
      const [x, y, z] = [side * (17 + rand() * 20), rand() * 15 - 11, -rand() * gap];
      for (let k = 0; k < 4; k++) {
        const ball = new Mesh(puff, white);
        const size = 1.6 + rand() * 1.6;
        ball.scale.set(size * 1.6, size * 0.8, size);
        ball.position.set(x + side * k * 2.2, y + rand(), z + rand() * 2);
        parts.add(ball);
      }
    }
    return new Group().add(bake(parts));
  });
  const land = Array.from({ length: 4 }, (_, piece) => {
    const rand = random(piece + 90);
    const parts = new Group();
    const near = new Group();
    const fields = (night ? ['#1d3326', '#22392a', '#2b3a22'] : ['#7fae57', '#9dbb5e', '#5f9a4e', '#c2b765']).map((c) => paint(c, 0));
    for (let x = -110; x < 110; x += 20) for (let z = 0; z < gap; z += 20) {
      parts.add(box(19.3, 0.4, 19.3, fields[Math.floor(rand() * fields.length)]!, x + 10, 0, -z - 10));
      if (rand() < 0.35) for (let n = 0; n < 4; n++) {
        const [hx, hz] = [x + 4 + rand() * 12, -z - 4 - rand() * 12];
        (Math.abs(hx) < 62 ? near : parts).add(box(1.8, 1.4, 1.8, paint('#e6dccb', 0), hx, 0.9, hz), box(2.1, 0.5, 2.1, night ? glow('#ffd98a') : paint('#a2452f', 0), hx, 1.8, hz));
      }
    }
    // Houses where the airport will be sink away before landing.
    const houses = bake(near);
    houses.name = 'houses';
    return bake(parts).add(houses);
  });
  // The land is part of each piece but sinks and rises by itself, for take-off and landing.
  pieces.forEach((piece, n) => {
    land[n]!.name = 'land';
    land[n]!.position.y = -SKY_DEPTH;
    piece.add(land[n]!);
  });
  return { pieces, gap, fixed: new Group() };
}

export const PLACES: Record<SkinId, (weather: Weather) => Place> = {
  truck: (weather) => city(weather === 'night'),
  plane: (weather) => sky(weather === 'night', weather === 'rain'),
};

/** How far the ground is below the vehicle, going by the distance to the nearest stop. */
export const HEIGHTS: Record<SkinId, (fromStop: number) => number> = {
  truck: () => 0,
  plane: (fromStop) => {
    const t = Math.min(1, Math.max(0, (Math.abs(fromStop) - 12) / 75));
    return SKY_DEPTH * t * t * (3 - 2 * t);
  },
};

const FLAMES = ['#ff5a1f', '#ff9a1f', '#ffd23f'].map(glow);
/** Things named `flame` flicker until the job at the stop is done. */
function flame(size: number, x: number, y: number, z: number): Group {
  const g = new Group();
  FLAMES.forEach((material, n) => {
    const tongue = new Mesh(new ConeGeometry(size * (0.55 - n * 0.14), size * (1.9 - n * 0.45), 9), material);
    // Each hotter tongue stands nearer the player, so all three colours show.
    tongue.position.set(-n * size * 0.24, size * (0.8 - n * 0.2), n * size * 0.24);
    g.add(tongue);
  });
  const baked = bake(g);
  baked.name = 'flame';
  baked.position.set(x, y, z);
  return baked;
}

function fire(): Group {
  const g = new Group();
  const house = new Mesh(wallBox(6, 13, 12), wallMaterial(WALLS[0]!, 3, false));
  house.position.set(WALL_LINE + 2, 6.7, -14);
  g.add(house);
  for (const [y, z] of [[4.6, -17], [7.8, -13], [7.8, -17.3], [4.6, -11], [11, -15]] as const) g.add(flame(1.5, WALL_LINE - 1.2, y, z));
  g.add(flame(2.6, WALL_LINE + 1, 13, -14), flame(2, WALL_LINE, 13, -11), flame(2, WALL_LINE, 13, -17));
  const smoke = new Group();
  for (let n = 0; n < 7; n++) {
    const puff = new Mesh(new SphereGeometry(1.1 + n * 0.35, 9, 7), paint(n % 2 ? '#5a5f66' : '#6d737b', 0));
    puff.position.set((n % 2) * 0.9, n * 1.5, Math.sin(n) * 1.2);
    smoke.add(puff);
  }
  const baked = bake(smoke);
  baked.name = 'flame';
  baked.position.set(WALL_LINE + 1.5, 17.5, -14);
  g.add(baked);
  return g;
}

function crash(): Group {
  const g = new Group();
  const [one, two] = [TRAFFIC.truck('stuck', 0), TRAFFIC.truck('stuck', 4)];
  one.position.set(8.2, 0, -11);
  one.rotation.y = 0.9;
  two.position.set(9.2, 0.1, -14.6);
  two.rotation.set(0, -0.5, 0.06);
  g.add(one, two);
  const parts = new Group();
  const orange = paint('#ff6a13');
  for (const [x, z] of [[6.4, -7.5], [6.2, -10], [6.2, -13], [6.6, -16.5]] as const) {
    const cone = new Mesh(new ConeGeometry(0.32, 1, 14), orange);
    cone.position.set(x, 0.55, z);
    parts.add(cone, box(0.75, 0.08, 0.75, orange, x, 0.05, z));
  }
  g.add(bake(parts));
  // Smoke from a bonnet, not fire.
  const smoke = new Group();
  for (let n = 0; n < 4; n++) {
    const puff = new Mesh(new SphereGeometry(0.4 + n * 0.17, 9, 7), paint('#c7ccd1', 0));
    puff.position.set(n * 0.25, n * 0.75, 0);
    smoke.add(puff);
  }
  const baked = bake(smoke);
  baked.name = 'flame';
  baked.position.set(8.4, 1.3, -12.6);
  return g.add(baked);
}

function airport(): Group {
  const g = new Group();
  const parts = new Group();
  const [white, tar, grass, wall, glass] = [paint('#e8eaec', 0), paint('#4a4e54', 0), paint('#7fae57', 0), paint('#dfe4e8'), paint('#37596f', 120)];
  parts.add(box(120, 0.5, 190, grass, 0, -0.35, -10), box(20, 0.1, 190, tar, 0, -0.06, -10), box(26, 0.1, 44, tar, 21, -0.06, -14));
  for (let z = -100; z < 80; z += 11) parts.add(box(0.5, 0.04, 6, white, 0, 0.02, z));
  for (const x of [-9, 9]) parts.add(box(0.3, 0.04, 188, white, x, 0.02, -10));
  for (let x = -6; x <= 6; x += 2) if (x) parts.add(box(1, 0.04, 9, white, x, 0.02, 60));
  // Terminal with its windows, a jet bridge, and the control tower.
  parts.add(
    box(12, 7, 38, wall, 27, 3.5, -16), box(0.2, 3.4, 35, glass, 20.9, 4.2, -16), box(13.5, 0.6, 40, paint('#1d4f91'), 27, 7.3, -16),
    box(9, 2, 2.2, wall, 16.5, 3.4, -10), box(0.8, 2.6, 0.8, tar, 13.5, 1.2, -10),
    box(3, 15, 3, wall, 30, 7.5, -44), box(5, 2.4, 5, glass, 30, 16, -44), box(5.6, 0.4, 5.6, paint('#c4161c'), 30, 17.4, -44),
  );
  g.add(bake(parts));
  const sign = lettering('AIRPORT', '#1d4f91', 12, 1.8);
  sign.position.set(20.2, 8.6, -16);
  sign.rotation.y = -Math.PI / 2;
  return g.add(sign);
}

export const STOP_PLACES: Record<StopKind, () => Group> = { fire, crash, airport };
