import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Scene, Vector3, type Object3D } from 'three';
import { HoseGeometry } from './hose.ts';
import { bake } from './bake.ts';
import { box, lettering, paint, VEHICLES } from './models.ts';
import { cylinder, gold, navy, red, silver, white } from './depot.ts';
import { Smoke } from './effects.ts';
import type { Fire, Job } from './job.ts';
import { routes } from './crew.ts';

function soot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(32, 58, 4, 32, 46, 34);
  fade.addColorStop(0, '#0c0b0c');
  fade.addColorStop(0.45, '#0c0b0cb0');
  fade.addColorStop(1, '#0c0b0c00');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}
/** Flame feedback stays attached to each actual target. */
export function dampWindow(scene: Scene, f: Fire, z: number) {
  const steam = new Smoke(4, 0.6, '#e6faff');
  steam.position.set(f.x, f.y + 0.48, z + 0.55);
  // Soot on the wall over the window, darkest at the top of the opening.
  const stain = new Mesh(new PlaneGeometry(2.5, 2.5), new MeshBasicMaterial({ map: soot(), transparent: true, opacity: 0, depthWrite: false }));
  stain.position.set(f.x, f.y + 2.65, z + 0.3);
  const runoff = new Group();
  for (let i = 0; i < 6; i++) {
    const h = f.y + 0.7;
    runoff.add(box(0.034 + i * 0.012, h, 0.025, paint('#67acc7'), f.x - 0.6 + i * 0.23, h * 0.5, z + 0.47));
  }
  const puddle = cylinder(white, 0.86, 0.015, f.x, 0.135, z + 1.26);
  puddle.material = paint('#547188', 0.09, 0.51);
  scene.add(stain, steam, runoff, puddle);
  let previous = 1,
    mist = 0;
  return (time: number, dt: number) => {
    mist = Math.max(0, mist - dt * 0.7);
    if (f.life < previous) mist = 0.82;
    runoff.visible = mist > 0.08;
    runoff.scale.y = 0.99 - 0.14 * Math.sin(time * 2);
    runoff.position.y = (1 - runoff.scale.y) * f.y;
    puddle.visible = f.life < 1;
    puddle.scale.x = 1.7 * (1 - f.life);
    previous = f.life;
    steam.update(time * 1.9, mist);
    stain.material.opacity = 0.25 + (1 - f.life) * 0.6;
  };
}

export function legs(scene: Scene, job: Job) {
  const stands: Group[] = [];
  for (const x of [-10.7, -5.95])
    for (const z of [-1, 1]) {
      const stand = new Group();
      stand.add(
        box(0.26, 0.19, 1.32, red, 0, 0.7, 0),
        cylinder(silver, 0.095, 0.58, 0, 0.37, z * 0.52),
        cylinder(navy, 0.27, 0.1, 0, 0.05, z * 0.52),
        box(0.28, 0.18, 0.32, gold, 0, 0.71, z * 0.52),
      );
      const leg = bake(stand);
      leg.position.set(x, 0, -2 + z * 1.22);
      leg.scale.z = 0.05;
      scene.add(leg);
      stands.push(leg);
    }
  return (_: number, dt: number) => {
    if (job.index === 0) return;
    for (const leg of stands) leg.scale.z = Math.min(1, leg.scale.z + dt * 0.88);
  };
}

export function dent(car: Group, impact = 0.2, force = 1) {
  car.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry = o.geometry.clone();
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i),
        y = pos.getY(i);
      const depth = Math.max(0, -z - 1.34) * Math.max(0, 1 - Math.abs(x - impact) * 0.74) * force;
      const fold = Math.sin(19 * x + 6 * z) * 0.062;
      pos.setXYZ(
        i,
        x + depth * (fold - impact * 0.13),
        y + depth * (0.13 + 0.15 * Math.cos(z * 17) + fold),
        z + depth * (0.44 + fold),
      );
    }
    o.geometry.computeVertexNormals();
  });
}

export function stormDamage(scene: Scene) {
  const tree = new Group();
  const log = cylinder(paint('#6b422b'), 0.3, 6, 0, 0.34, 0, 0.17);
  log.rotation.z = 1.49;
  tree.add(log);
  for (let i = 0; i < 7; i++) tree.add(cylinder(paint('#467441'), 0.85, 1.6, 2 + Math.sin(i * 4), 0.62, Math.cos(i * 2), 0.5, 8));
  const fallen = bake(tree);
  fallen.position.set(8, 0, -2.9);
  scene.add(fallen);
  return fallen;
}

export function apron(scene: Scene, level: number) {
  const sign = lettering(routes.plane[level - 1]!.toUpperCase(), '#fff', 13, 1.75);
  sign.position.set(-3, 8, -23);
  scene.add(sign, box(15, 2.25, 0.24, navy, -3, 8, -23.2));
  for (const x of [-10, 4]) scene.add(cylinder(silver, 0.12, 8, x, 4, -23.2));
  const flying = VEHICLES.plane();
  flying.rotation.y = -Math.PI / 2;
  const tanker = new Group();
  const tank = cylinder(white, 0.92, 4.5, 0, 1.46, 1);
  tank.rotation.x = Math.PI / 2;
  tanker.add(
    tank,
    box(2, 2.1, 1.7, gold, 0, 1.42, -2.1),
    box(2.02, 0.77, 1.72, navy, 0, 1.86, -2.1),
    box(2, 0.55, 6.5, navy, 0, 0.69, 0),
  );
  for (const x of [-1, 1])
    for (const z of [2, 1, -2]) {
      const tire = cylinder(navy, 0.46, 0.24, x, 0.46, z);
      tire.rotation.z = Math.PI / 2;
      tanker.add(tire);
    }
  const fuel = bake(tanker);
  fuel.rotation.y = Math.PI / 2;
  scene.add(fuel, flying);
  return (t: number) => {
    const d = (t * 6) % 138;
    flying.position.set(d - 69, 3 + d * 0.14, -54);
    // Half a lap behind the meal truck, in the same lane.
    fuel.position.set(44 - ((t * 2.2 + 34) % 68), 0, -15.5);
  };
}

export function helperLine(scene: Scene, partner: Object3D, job: Job) {
  const hose = new Mesh(new HoseGeometry(), paint('#cf9d44'));
  const path = [
    new Vector3(-1.4, 0.68, -5.2),
    new Vector3(-1.85, 0.1, -4.9),
    new Vector3(-3.7, 0.082, -4.63),
    new Vector3(-5.29, 0.082, -4.35),
    new Vector3(-6.9, 0.09, -3.47),
    new Vector3(-8.9, 0.11, -3.46),
    new Vector3(-9.55, 0.67, -3.18),
  ];
  hose.frustumCulled = false;
  hose.visible = false;
  scene.add(hose);
  let length = 0;
  return (_: number, dt: number) => {
    if (job.index < 1 || partner.position.y > 1 || length === 1 || !dt) return;
    length = Math.min(1, length + dt * 0.68);
    const along = length * (path.length - 1),
      index = Math.min(Math.floor(along), path.length - 2);
    const points = path.slice(0, index + 1);
    points.push(path[index]!.clone().lerp(path[index + 1]!, along - index));
    hose.geometry.bend(points, length);
    hose.visible = true;
  };
}
