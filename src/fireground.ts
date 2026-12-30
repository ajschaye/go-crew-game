import { Group, Mesh, PointLight, Scene, Vector3, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import { bake, glow } from './bake.ts';
import { box, paint, lettering } from './models.ts';
import { navy, gold, red, oval } from './depot.ts';
import { Flame, Water } from './effects.ts';
import { dampWindow } from './incident.ts';
import { HoseGeometry } from './hose.ts';
import { prefs, calm } from './crew.ts';
import { Person } from './person.ts';
import { radio, sounds } from './audio.ts';
import type { Job } from './job.ts';

export function bakery() {
  const front = new Group(),
    green = paint('#125b55'),
    cream = paint('#ffedc2');
  front.add(box(11.9, 3.22, 0.18, green, 0, 1.68, 0));
  for (const x of [-4.5, -2.25, 2.25, 4.5]) {
    front.add(box(2.08, 1.7, 0.06, navy, x, 1.44, 0.12));
    for (const y of [0.78, 1.35]) {
      front.add(box(2, 0.06, 0.36, cream, x, y, 0.23));
      for (let k = -1; k <= 1; k++) front.add(oval(y < 1 ? gold : cream, x + k * 0.63, y + 0.16, 0.29, 0.26, 0.15, 0.16));
    }
  }
  for (let i = 0; i < 30; i++) {
    const a = box(0.4, 0.09, 1.15, i % 2 ? cream : red, -5.8 + 0.4 * i, 2.53, 0.58);
    a.rotation.x = 0.3;
    front.add(a, box(0.4, 0.26, 0.06, i % 2 ? cream : red, -5.8 + 0.4 * i, 2.26, 1.1));
  }
  front.add(
    box(1.8, 2.34, 0.09, cream, 0, 1.24, 0.16),
    box(1.57, 2.14, 0.08, navy, 0, 1.22, 0.23),
    box(0.08, 0.52, 0.09, gold, 0.57, 1.1, 0.33),
  );
  const label = lettering('BAKER STREET   •   BAKERY', '#fff4cd', 8, 0.64);
  label.position.set(0, 3.02, 0.18);
  front.add(label);
  return bake(front);
}

export function fireground(
  scene: Scene,
  job: Job,
  partner: Person,
  level: number,
  z: number,
  updates: ((t: number, dt: number) => void)[],
) {
  const gear = new Group(),
    ash = paint('#28171b'),
    rim = paint('#726461');
  const home = level === 1 && job.kind === 'fire';
  if (home) {
    const shop = bakery();
    shop.position.set(3.75, 0, z + 0.49);
    scene.add(shop);
  }
  const owner = job.kind === 'fire' ? new Person('woman', 3.75, z + 1.2) : null;
  if (owner) {
    owner.visible = false;
    scene.add(owner);
  }
  const windows = job.risk ? [...job.fires, job.risk] : job.fires;
  const count = windows.length,
    embers = new Float32BufferAttribute(count * 12 * 3, 3);
  const sparks = new Points(
    new BufferGeometry().setAttribute('position', embers),
    new PointsMaterial({ color: '#ffb63d', size: 0.056, depthWrite: false }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const flames = windows.map((f, i) => {
    const size = 1.63 + 0.25 * ((level + i) % 4);
    const flame = new Flame(size, level * 11 + i, level >= 7 ? 6 : 4);
    flame.position.set(f.x, f.y - 0.08, z + 0.42);
    scene.add(flame);
    gear.add(box(1.53, 2, 0.08, ash, f.x, f.y + 0.93, z + 0.13), box(1.85, 0.11, 0.45, rim, f.x, f.y - 0.03, z + 0.24));
    const hot = box(1.29, 0.78, 0.09, glow('#fa6b1d'), f.x, f.y + 0.39, z + 0.21);
    const cue = lettering('✓', '#b5ffde', 1, 1);
    cue.position.set(f.x, f.y + 1, z + 0.49);
    scene.add(cue, hot);
    updates.push(dampWindow(scene, f, z));
    let prev = 1,
      when = -2;
    updates.push((t) => {
      if (f === job.risk && !job.spread) {
        hot.visible = cue.visible = false;
        return;
      }
      if (!f.life && prev) {
        when = t;
        sounds.sizzle(f.x / 10);
      }
      prev = f.life;
      cue.visible = !f.life && t - when < 1.6;
      hot.visible = f.life > 0;
      hot.scale.y = f.life;
      flame.scale.set(0.56 + 0.44 * f.life, 0.32 + 0.68 * f.life, 1);
      for (let n = 0; n < 12; n++) {
        const u = (n * 0.08333 + t * 0.67) % 1;
        embers.setXYZ(
          12 * i + n,
          f.x + 0.55 * Math.sin(n * 49 + t * 2) + u * 0.55,
          f.life > 0 ? f.y + 0.24 + u * 3.15 : -9,
          z + 0.61 + 0.23 * Math.cos(n),
        );
      }
    });
    return flame;
  });
  scene.add(bake(gear));
  const light = new PointLight('#ff7425', 45, 18, 1.5);
  light.position.set(3, 5, z + 2.4);
  scene.add(light);
  const hose = new Mesh(new HoseGeometry(), gold),
    stream = new Water(),
    tip = new Vector3(),
    aim = new Vector3();
  hose.frustumCulled = false;
  scene.add(hose, stream);
  const line = [
    new Vector3(-7.3, 0.89, -0.91),
    new Vector3(-6, 0.08, 0.34),
    new Vector3(-2.2, 0.07, 1.15),
    new Vector3(0.44, 0.1, 0.42),
    tip,
  ];
  const point = lettering('▼', '#ffeb72', 1.1, 1.1);
  point.visible = false;
  scene.add(point);
  let assisted = false,
    sound = 0;
  updates.push((t, dt) => {
    sparks.visible = !calm() && !prefs.steady;
    embers.needsUpdate = true;
    const heat = job.fires.reduce((sum, f) => sum + f.life, 0) / count;
    light.intensity = heat * (58 + (prefs.steady ? 0 : 9 * Math.sin(t * 9)));
    if (dt && heat && t > sound) {
      sounds.crackle(heat);
      sound = t + 0.63;
    }
    if (owner) {
      if (!heat && !owner.visible) {
        owner.visible = true;
        owner.go([{ x: 3.75, z: -4.55 }], 'talk', 0);
        owner.talking = 4;
      }
      if (owner.visible) {
        owner.gesture = 'wave';
        owner.update(dt);
      }
    }
    hose.visible = job.mode === 'spray' && !partner.path.length;
    stream.visible = false;
    const target = job.fires.find((f) => f.life > 0);
    const help = job.mode === 'spray' && !!target && (job.missedSpray ?? 0) > 1.8;
    point.visible = help;
    if (help && target) {
      point.position.set(target.x, target.y + 2.36 + (calm() ? 0 : 0.16 * Math.sin(t * 4)), z + 0.9);
      if (!assisted) radio('Move your finger to the fire under the arrow. Hold it there.');
    }
    assisted = help;
    if (!hose.visible) return;
    partner.hand('R').getWorldPosition(tip);
    hose.geometry.bend(line, 1);
    const fire = target;
    if (!fire || (!job.aim && job.time < 4)) return;
    stream.visible = true;
    aim.set(fire.x, fire.y + 0.74, z + 0.35);
    stream.update(t, tip, aim);
    // The partner cools the window, leaving the last part to the child.
    if (fire.life > 0.35 && !job.hard) fire.life = Math.max(0.35, fire.life - dt * 0.125);
  });
  return flames;
}
