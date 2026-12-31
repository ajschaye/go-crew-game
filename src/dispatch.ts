import { InstancedMesh, Object3D, RingGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Scene } from 'three';
import { bake, glow } from './bake.ts';
import { box, lettering, paint } from './models.ts';
import { navy, red, silver, white, gold, rubber } from './depot.ts';
import { sounds } from './audio.ts';
import type { Drive } from './drive.ts';
import { prefs } from './crew.ts';

/** Open-ended drive-through bay. The road continues through the station without taking control away. */
export function engineHouse(scene: Scene) {
  const rack = new Group();
  for (const s of [-1, 1]) {
    rack.add(
      box(0.42, 8, 21, paint('#c7d1cb'), s * 7.14, 4, 2),
      box(0.5, 1.6, 21, red, s * 7.13, 1, 2),
      box(0.52, 0.14, 21, navy, s * 7.13, 2, 2),
      box(0.16, 6.8, 0.32, silver, s * 6.82, 3.4, -7.5),
    );
    for (let i = 0; i < 6; i++) {
      const z = -6 + i * 3.3;
      rack.add(box(0.48, 2.42, 1.77, navy, s * 6.64, 1.39, z), box(0.5, 2.31, 1.63, red, s * 6.61, 1.39, z));
      for (let j = 0; j < 4; j++) rack.add(box(0.12, 0.07, 1.23, silver, s * 6.35, 0.62 + j * 0.4, z));
      rack.add(box(0.22, 0.14, 2, glow('#fffee4'), s * 6.8, 4.5, z), box(0.12, 0.042, 2.44, gold, s * 5.9, 0.034, z));
    }
    for (let i = 0; i < 16; i++) rack.add(box(0.5, 0.25, 0.16, i % 2 ? gold : rubber, s * 6.74, i * 0.25 + 0.12, -7.29));
  }
  rack.add(box(14.4, 1.24, 0.34, red, 0, 6.66, -7.66), box(14.4, 0.21, 21, navy, 0, 7.96, 2));
  const label = lettering('GO CREW     •     ENGINE HOUSE', '#ffffff', 8, 0.78);
  label.position.set(0, 6.62, -7.47);
  rack.add(label);
  for (let z = -7; z < 13; z += 3) rack.add(box(13.8, 0.16, 0.21, white, 0, 7.77, z), box(9, 0.07, 0.28, glow('#fff4cc'), 0, 7.65, z));
  const shell = bake(rack),
    slats = new Group();
  for (let i = 0; i < 19; i++) {
    slats.add(box(13.6, 0.29, 0.15, i === 5 || i === 6 ? red : silver, 0, 0.16 + i * 0.32, 0));
  }
  const shutter = bake(slats);
  shutter.position.z = -7.62;
  const status = box(1.22, 0.32, 0.14, glow('#ff3020'), 0, 5.87, -7.4);
  shell.add(shutter, status);
  scene.add(shell);
  let opened = false;
  return (drive: Drive) => {
    shell.position.z = drive.distance;
    shell.visible = drive.distance < 21;
    if (!shell.visible) return;
    const f = Math.min(1, drive.time / 0.82);
    if (f > 0 && !opened) {
      opened = true;
      sounds.door();
    }
    shutter.position.y = 6 * f;
    shutter.scale.y = 1 - f * 0.995;
    status.material instanceof MeshBasicMaterial && status.material.color.set(f === 1 ? '#32ef85' : '#ff3020');
    // Past this point they would fill the screen on their way over the camera.
    if (drive.distance > 5) shutter.visible = status.visible = false;
  };
}

/** Wheel spray and soft shadows respond to the road surface and vehicle motion. */
export function wetRoad(scene: Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const ramp = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  ramp.addColorStop(0, 'white');
  ramp.addColorStop(1, 'transparent');
  ctx.fillStyle = ramp;
  ctx.fillRect(0, 0, 96, 96);
  const group = new Group(),
    texture = new CanvasTexture(canvas);
  for (const s of [-1, 1]) {
    const pool = new Mesh(
      new PlaneGeometry(2, 5),
      new MeshBasicMaterial({
        color: s === -1 ? '#fa1b10' : '#286eff',
        map: texture,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    pool.position.set(s * 0.86, 0.041, 5);
    pool.rotation.x = -Math.PI / 2;
    group.add(pool);
  }
  // One draw for the spreading ripples and one for the droplets thrown off them.
  const ripples = new InstancedMesh(
    new RingGeometry(0.455, 0.5, 14).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, color: '#a6cbe8' }),
    42,
  );
  const drops = new InstancedMesh(
    new PlaneGeometry(0.018, 0.042),
    new MeshBasicMaterial({ transparent: true, opacity: 0.78, color: '#edfaff', depthWrite: false }),
    126,
  );
  const sample = new Object3D();
  ripples.frustumCulled = drops.frustumCulled = false;
  scene.add(ripples, drops);
  const spray = new Smoke(12, 0.48, '#e0f3ff');
  spray.position.set(-0.9, 0.12, 2.6);
  const second = new Smoke(12, 0.48, '#e0f3ff');
  second.position.set(0.9, 0.12, 2.6);
  group.add(spray, second);
  scene.add(group);
  return (d: Drive, t: number, x = d.x, heading = 0) => {
    group.position.x = x;
    group.rotation.y = heading;
    for (let i = 0; i < ripples.count; i++) {
      const age = (t * 2.36 + i * 0.618) % 1;
      const x = 7 * Math.sin(i * 2.37),
        z = ((d.distance + i * 3.61) % 25) - 21;
      sample.position.set(x, 0.044, z);
      sample.scale.setScalar(0.04 + 0.43 * age);
      sample.updateMatrix();
      ripples.setMatrixAt(i, sample.matrix);
      const up = Math.min(1, age * 2.2);
      sample.scale.setScalar(1 - up);
      for (let k = 0; k < 3; k++) {
        const a = i + 2.094 * k;
        sample.position.set(x + 0.17 * up * Math.cos(a), 0.045 + 0.36 * up * (1 - up), z + 0.17 * up * Math.sin(a));
        sample.updateMatrix();
        drops.setMatrixAt(i * 3 + k, sample.matrix);
      }
    }
    ripples.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) {
      const o = group.children[i]!;
      (o as Mesh<PlaneGeometry, MeshBasicMaterial>).material.opacity = prefs.steady
        ? 0.38
        : 0.45 + 0.31 * Math.sin(t * 12 + i * Math.PI);
    }
    spray.update(t * 5, d.speed * 0.012);
    second.update(t * 5 + 0.18, d.speed * 0.012);
  };
}
import { CanvasTexture, AdditiveBlending } from 'three';
import { Smoke } from './effects.ts';
