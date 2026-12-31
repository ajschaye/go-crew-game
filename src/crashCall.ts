import { Group, Mesh, BoxGeometry, MeshStandardMaterial, Scene } from 'three';
import { box, paint } from './models.ts';
import { bake, glow } from './bake.ts';
import { Smoke } from './effects.ts';
import { current, type Job } from './job.ts';
import { prefs, type Trip } from './crew.ts';
import { dent, stormDamage } from './incident.ts';
import { vehicle } from './assets.ts';
import { random } from './traffic.ts';
import { gold, white, navy, cylinder } from './depot.ts';
import { Person } from './person.ts';
import { radio } from './audio.ts';
export function crashCall(
  scene: Scene,
  job: Job,
  level: number,
  activity: Trip['activity'] | undefined,
  extra: { cleared: boolean },
  updates: ((t: number, dt: number) => void)[],
) {
  const colour = ['#27507f', '#b83c2b', '#437161', '#63529a'][level % 4]!;
  const one = vehicle('sedan', ['paint'], colour);
  one.position.set(3.3, 0, -2.62);
  one.rotation.y = Math.PI / 2;
  const two = vehicle(level % 2 ? 'suv' : 'taxi', ['paint'], level % 2 ? '#c9ccce' : '#fbbb17');
  two.position.set(-0.55, 0, -3.8);
  two.rotation.y = -0.49 - (level % 4) * 0.11;
  const smoke = new Smoke(8, 0.55, '#c3c8cc');
  smoke.position.set(1.1, 0.95, -2.7);
  dent(one, ((level % 3) - 1) * 0.48, 0.72 + level * 0.052);
  dent(two, -0.4 + (level % 5) * 0.21, 0.78 + (level % 3) * 0.1);
  if (activity === 'family') {
    const parent = new Person('man', 5.6, -0.7, -1.5),
      child = new Person('girl', 6.25, -0.41, -1.5);
    scene.add(parent, child);
    child.gesture = 'wave';
    let joined = false;
    updates.push((_, dt) => {
      if (extra.cleared && !joined) {
        joined = true;
        parent.go(
          [
            { x: 4.9, z: 1.12 },
            { x: -1.35, z: 1.22 },
          ],
          'idle',
          -1.6,
        );
        child.go(
          [
            { x: 5.62, z: 1.87 },
            { x: -0.58, z: 1.9 },
          ],
          'idle',
          -1.6,
        );
      }
      parent.update(dt);
      child.update(dt);
    });
  }
  if (activity === 'storm') {
    const log = stormDamage(scene);
    updates.push((_, dt) => {
      if (extra.cleared) log.position.x = Math.min(16, log.position.x + dt * 4);
    });
  }
  scene.add(one, two, smoke);
  updates.push((seconds) => smoke.update(seconds, 0.55));
  // Bits of lamp and bumper on the road. None are red, which could look like blood.
  const bits = new Group();
  const rand = random(8);
  for (let n = 0; n < 26; n++) {
    const bit = box(
      0.05 + rand() * 0.1,
      0.02,
      0.04 + rand() * 0.08,
      paint(['#1b1c1e', '#e08a1e', '#d7dbde'][n % 3]!, 0.4),
      0.7 + (rand() - 0.5) * 2.6,
      0.02,
      -2 + (rand() - 0.5) * 2.6,
    );
    bit.rotation.y = rand() * 3;
    bits.add(bit);
  }
  scene.add(bake(bits));

  // The door: a panel on a hinge, with the dark inside of the car behind it.
  const skin = vehicle('sedan', ['paint'], colour).children.find((o) => o.userData.own === 'paint') as Mesh;
  const side = -1.655;
  const hole = new Mesh(new BoxGeometry(0.94, 0.62, 0.02), new MeshStandardMaterial({ color: '#08090a', roughness: 1 }));
  hole.position.set(3, 0.62, side - 0.035);
  const door = new Group();
  const panel = new Mesh(new BoxGeometry(0.98, 0.6, 0.05, 12, 8, 1), skin.material);
  panel.position.set(0.49, 0.62, 0);
  const handle = box(0.17, 0.03, 0.03, paint('#d5d8db', 0.2, 1), 0.82, 0.78, 0.035);
  door.add(panel, handle);
  door.traverse((o) => (o.castShadow = true));
  door.position.set(2.5, 0, side);
  scene.add(hole, door);
  const sparks = new Smoke(6, 0.09, '#ffd27a');
  sparks.position.set(3.45, 0.7, side + 0.1);
  scene.add(sparks);
  const metal = panel.geometry.getAttribute('position');
  const original = metal.array.slice();
  let folded = -1;
  const cutIndex = job.steps.findIndex((s) => s.id === 'door');
  let open = 0;
  updates.push((seconds, dt) => {
    const cutting = job.mode === 'act' && current(job)?.id === 'door';
    const step = job.steps[cutIndex]!;
    const bent =
      job.index > cutIndex
        ? 1
        : job.index < cutIndex
          ? 0
          : Math.min(1, (job.count + (cutting ? job.time / step.secs : 0)) / (step.times ?? 1));
    if (folded !== bent) {
      folded = bent;
      for (let i = 0; i < metal.count; i++) {
        const x = original[i * 3]!,
          y = original[i * 3 + 1]!;
        const crease = Math.max(0, 1 - Math.abs(x - 0.26 + y * 0.26) * 4.8);
        metal.setZ(i, original[i * 3 + 2]! + crease * (0.046 - 0.018 * (level % 3) - 0.18 * bent));
      }
      metal.needsUpdate = true;
      panel.geometry.computeVertexNormals();
    }
    sparks.position.y = 0.92 - bent * 0.55;
    sparks.update(seconds * 9, cutting ? 1 : 0);
    if (job.index > job.steps.findIndex((s) => s.id === 'door')) open = Math.min(1, open + dt * 1.6);
    door.rotation.y = -1.25 * open * (2 - open) + (cutting ? Math.sin(seconds * 40) * 0.012 : 0);
  });

  const hazards = new Group();
  for (const side of [-1, 1]) {
    hazards.add(box(0.12, 0.15, 0.2, glow('#ffae13'), 5.54, 0.66, -2.62 + side * 0.68));
  }
  scene.add(hazards);
  const rig = new Group();
  rig.add(
    box(2.25, 0.36, 6, navy, 0, 0.6, 0),
    box(2.18, 1.85, 2.04, gold, 0, 1.6, -1.93),
    box(2.2, 0.72, 2.05, navy, 0, 1.94, -1.93),
    box(1.55, 0.16, 0.29, glow('#ffad0a'), 0, 2.61, -1.94),
  );
  const beam = box(0.37, 0.38, 3.9, gold, 0, 1.67, 1.23);
  beam.rotation.x = -0.45;
  rig.add(beam, cylinder(navy, 0.035, 1.55, 0, 1.89, 2.9));
  for (const x of [-1, 1])
    for (const z of [-1.98, 1.89]) {
      const tire = cylinder(navy, 0.52, 0.4, x, 0.49, z);
      tire.rotation.z = Math.PI / 2;
      rig.add(tire, box(0.04, 0.4, 0.41, white, x * 1.21, 0.49, z));
    }
  const tow = bake(rig);
  tow.rotation.y = Math.PI / 2;
  tow.position.set(21, 0, 2.55);
  scene.add(tow);
  let reassured = false;
  updates.push((t, dt) => {
    hazards.visible = prefs.steady || Math.sin(t * 6) > 0.1;
    if (!reassured && job.mode === 'act' && current(job)?.id === 'door') {
      reassured = true;
      radio('We are here to help. You are safe.');
    }
    if (job.mode === 'done') tow.position.x = Math.max(5.7, tow.position.x - dt * 7.7);
    panel.rotation.z = 0.085 * (job.count + open);
  });
}
