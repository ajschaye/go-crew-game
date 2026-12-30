import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, type ColorRepresentation, ConeGeometry, CylinderGeometry, ExtrudeGeometry,
  Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace,
} from 'three';
import type { SkinId } from './skins.ts';

const paint = (color: ColorRepresentation, shininess = 30) => new MeshPhongMaterial({ color, shininess });
const RED = paint('#c4161c', 80);
const WHITE = paint('#f4f5f7', 60);
const SILVER = paint('#b9c0c9', 90);
const GLASS = paint('#1b2836', 120);
const RUBBER = paint('#17181b', 5);
const NAVY = paint('#1d4f91', 70);

export function box(w: number, h: number, l: number, material: MeshPhongMaterial, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, l), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Words painted on the side of something. */
function lettering(words: string, colour: string, width: number, height: number): Mesh {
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

/** A small passenger jet, pointing to -z. */
function plane(): Group {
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
    const pod = new Mesh(engine, NAVY);
    pod.position.set(side * 1.7, y - 0.68, -0.25);
    g.add(main, rear, pod);
    for (let z = -2.1; z <= 2.4; z += 0.42) g.add(box(0.05, 0.22, 0.18, GLASS, side * 0.75, y + 0.2, z));
    g.add(box(0.04, 0.12, 5, NAVY, side * 0.775, y - 0.08, 0.1));
  }
  const fin = wing([[-3, 0.5], [-4.2, 2.1], [-4.7, 2.1], [-4.5, 0.4]], 0.1, NAVY);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(-0.05, y, 0);
  const windscreen = new Mesh(new SphereGeometry(0.72, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.98, 0.75), GLASS);
  windscreen.position.set(0, y + 0.12, -2.95);
  g.add(fin, windscreen);
  onBothSides(g, () => lettering('GO CREW', '#1d4f91', 1.6, 0.24), 0.8, y + 0.47, 0.2);
  return g;
}

export const VEHICLES: Record<SkinId, () => Group> = { truck, plane };

function cone(): Group {
  const g = new Group();
  const top = new Mesh(new ConeGeometry(0.42, 1.3, 20), paint('#ff6a13'));
  top.position.y = 0.7;
  const band = new Mesh(new CylinderGeometry(0.2, 0.29, 0.26, 20), WHITE);
  band.position.y = 0.72;
  g.add(top, band, box(1, 0.08, 1, paint('#ff6a13'), 0, 0.04, 0));
  return g;
}

function balloon(): Group {
  const g = new Group();
  const skin = new Mesh(new SphereGeometry(0.75, 20, 16).scale(1, 1.15, 1), paint('#ff6a13', 90));
  skin.position.y = 1.7;
  g.add(skin, box(0.03, 1.1, 0.03, WHITE, 0, 0.35, 0));
  return g;
}

export const OBSTACLES: Record<SkinId, () => Group> = { truck: cone, plane: balloon };
