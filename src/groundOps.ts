import { Group, type Scene } from 'three';
import { box, lettering, paint } from './models.ts';
import { bake, glow } from './bake.ts';
import { navy, silver, glass, gold, cylinder, white } from './depot.ts';
import { goods } from './avenue.ts';
import { bus } from './district.ts';
import { Person } from './person.ts';
import { calm } from './crew.ts';
import type { Assignment } from './bonus.ts';
import { current, type Job } from './job.ts';

export const airports = ['regional', 'regional', 'island', 'island', 'metro', 'island', 'metro', 'alpine', 'hub', 'hub'] as const;
export function rampTeam(scene: Scene, job: Job, level: number, extra: Assignment, plane: Group, stairs: Group) {
  const style = airports[level - 1],
    land = new Group();
  const x = -17;
  land.add(
    cylinder(silver, 1.21, 11, x, 5.5, -18, 0.94),
    cylinder(navy, 1.78, 1.4, x, 10.5, -18, 2.9, 8),
    cylinder(glass, 2.7, 1.56, x, 11.9, -18, 3.3, 8),
    cylinder(white, 3.6, 0.51, x, 12.85, -18, 3.4, 8),
    cylinder(silver, 0.075, 3, x, 14, -18),
    cylinder(glow('#ff593a'), 0.14, 0.29, x, 15.6, -18),
  );
  if (style === 'island') {
    land.add(box(190, 0.1, 23, paint('#16839f'), 0, 0.03, -37));
    for (let i = 0; i < 9; i++) {
      const px = -29 + i * 6;
      land.add(cylinder(gold, 0.14, 5, px, 2.5, -26));
      for (let s = 0; s < 5; s++) {
        const leaf = box(0.7, 0.16, 3.9, paint('#287248'), px, 4.97, -26);
        leaf.rotation.y = s * 0.7;
        leaf.rotation.x = 0.14;
        land.add(leaf);
      }
    }
  }
  if (style === 'alpine')
    for (let i = 0; i < 9; i++) {
      const px = 17 * i - 67,
        y = 23 + 12 * Math.sin(i * 8);
      land.add(cylinder(silver, 18, y, px, y / 2, -68, 0, 8), cylinder(white, 6.4, y * 0.36, px, y * 0.825, -68, 0, 8));
    }
  if (style === 'regional')
    land.add(box(18, 4.8, 8, white, -3, 2.4, -22), box(19, 0.57, 8.7, navy, -3, 5, -22), box(17, 2, 0.11, glass, -3, 3, -17.96));
  for (let i = 0; i < 35; i++) land.add(box(0.11, 0.11, 0.11, glow(i % 3 ? '#4fc3ff' : '#fff7b3'), i * 2 - 34, 0.11, -11));
  const radar = box(3.5, 0.56, 0.28, white, x, 13.8, -18);
  const shuttle = bus(false),
    catering = goods(1);
  const meals = lettering('GO CREW  •  MEALS', '#132961', 2.38, 0.32);
  meals.rotation.y = -Math.PI / 2;
  meals.position.set(-1.02, 2.32, 0.84);
  catering.add(meals);
  shuttle.rotation.y = -Math.PI / 2;
  catering.rotation.y = Math.PI / 2;
  const guide = new Person('loader', -10.3, 1.5, 1.8);
  const wands = [-1, 1].map((s) => {
    const baton = cylinder(glow('#ff633b'), 0.046, 0.51, 0, 0.21, 0);
    guide.hand(s === 1 ? 'L' : 'R').add(baton);
    return baton;
  });
  scene.add(bake(land), guide, radar, shuttle, catering, stairs);
  const start = stairs.position.clone();
  const distance = level >= 4 ? 3 : 0;
  let parked = 0,
    moved = 0;
  return (t: number, dt: number) => {
    radar.rotation.y = calm() ? 0 : t * 1.2;
    shuttle.position.set(((t * 4) % 86) - 43, 0, -13);
    catering.position.set(36 - ((t * 2.2) % 74), 0, -15.5);
    if (extra.parked || !extra.waiting(job) || job.index > 0) parked = Math.min(1, parked + dt * 1.5);
    if (!extra.needsStairs || extra.stairsReady) moved = Math.min(1, moved + dt * 1.27);
    const offset = distance * (1 - parked) ** 2;
    plane.position.x = offset;
    stairs.position.x = start.x - 2.7 * (1 - moved);
    guide.visible = (current(job)?.id === 'off' && extra.waiting(job)) || job.mode === 'done' || extra.departing;
    if (guide.visible) {
      guide.gesture = job.mode === 'done' ? 'wave' : 'point';
      guide.update(dt);
      wands.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.46 + 0.82 * Math.sin(t * 5))));
    }
  };
}
