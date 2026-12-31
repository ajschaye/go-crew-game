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
  if (level === 8) {
    const siding = paint('#635e59');
    gear.add(box(14, 3.41, 0.22, siding, 3.75, 1.69, z + 0.13));
    for (let i = 0; i < 8; i++) gear.add(box(5.2, 0.072, 0.24, rim, 7.39, 0.27 + i * 0.32, z + 0.24));
    const sign = lettering('HARBOR   WAREHOUSE', '#ffdf90', 7, 0.56);
    sign.position.set(3.75, 3.04, z + 0.32);
    gear.add(sign);
  }
  if (level === 10) {
    gear.add(box(5.7, 0.37, 1.81, rim, 4.3, 12.58, z + 0.67), box(2.1, 2.48, 1.23, ash, 6.36, 13.82, z + 0.35));
    for (let i = 0; i < 7; i++) gear.add(box(1.83, 0.11, 0.11, rim, 6.36, 13 + i * 0.26, z + 1.03));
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
    const recess = f.y < 2 ? 0.53 : 0.09;
    flame.position.set(f.x, f.y - 0.08, z + recess + 0.24);
    // A shadow box has its own jambs, lintel, flooring and furniture. The flame
    // starts behind the sill and leans out of the opening.
    const frame = paint(level === 8 ? '#514f48' : '#9d644f');
    const face = z + recess;
    for (const s of [-1, 1])
      gear.add(
        box(0.11, 2.08, 0.64, frame, f.x + s * 0.85, f.y + 0.95, face + 0.37),
        box(0.19, 1.83, 0.11, ash, f.x + s * 0.69, f.y + 0.98, face + 0.25),
      );
    gear.add(
      box(1.84, 0.09, 0.72, rim, f.x, f.y + 1.98, face + 0.37),
      box(1.84, 0.1, 0.85, rim, f.x, f.y - 0.045, face + 0.39),
      box(0.65, 0.42, 0.21, ash, f.x - 0.36, f.y + 0.24, face + 0.22),
    );
    flame.rotation.x = 0.16;
    scene.add(flame);
    gear.add(box(1.53, 2, 0.08, ash, f.x, f.y + 0.93, face + 0.04));
    const hot = box(1.29, 0.78, 0.09, glow('#fa6b1d'), f.x, f.y + 0.39, face + 0.14);
    const cue = lettering('✓', '#b5ffde', 1, 1);
    cue.position.set(f.x, f.y + 1, face + 0.86);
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
    // The partner goes on to another window once one is nearly out. On hard they help less.
    const enough = job.hard ? 0.7 : 0.35;
    const fire = job.fires.find((f) => f.life > enough) ?? target;
    if (!fire || (!job.aim && job.time < 4)) return;
    stream.visible = true;
    aim.set(fire.x, fire.y + 0.74, z + 0.35);
    stream.update(t, tip, aim);
    // The partner cools the window, leaving the last part to the child.
    if (fire.life > enough) fire.life = Math.max(enough, fire.life - dt * 0.125);
  });
  return flames;
}
