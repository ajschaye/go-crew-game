import { Group, Scene, Vector3, type Object3D } from 'three';
import { box, paint } from './models.ts';
import { bake } from './bake.ts';
import { Smoke } from './effects.ts';
import { type Job } from './job.ts';
import { type Trip } from './crew.ts';
import { cat } from './depot.ts';
import { Person } from './person.ts';
import { sounds } from './audio.ts';
import { legs } from './incident.ts';
import { Ladder } from './ladder.ts';
/** Somebody on a balcony, away from the flames but with no way down. */
export function balconyCall(
  state: { friend: Person | null; ladder: Ladder | null; balcony: Vector3 | null },
  scene: Scene,
  job: Job,
  truck: Object3D,
  activity: Trip['activity'] | undefined,
  extra: { petSafe: boolean },
  updates: ((t: number, dt: number) => void)[],
  WALL_Z: number,
) {
  const { x, y } = job.balcony!;
  state.balcony = new Vector3(x, y, WALL_Z + 0.65);
  const parts = new Group();
  const high = y > 9;
  const shade = extra.petSafe || activity === 'pet' ? paint('#247c6a') : paint('#96403b');
  if (high || activity === 'pet') {
    const cover = box(3.1, 0.095, 1.67, shade, x, y + 2.56, WALL_Z + 0.81);
    cover.rotation.x = 0.12;
    parts.add(cover, box(3.1, 0.2, 0.07, shade, x, y + 2.38, WALL_Z + 1.6));
    for (const s of [-1, 1]) parts.add(box(0.07, 2.5, 0.07, shade, x + s * 1.21, y + 1.2, WALL_Z + 1));
  } else for (const s of [-1, 1]) parts.add(box(0.54, 0.37, 0.52, shade, x + s * 1.25, y + 0.18, WALL_Z + 0.66));
  const [slab, iron] = [paint('#aaa499', 0.9), paint('#1f2226', 0.55, 0.4)];
  parts.add(
    box(2.3, 0.16, 1.3, slab, x, y - 0.08, WALL_Z + 0.65),
    box(1.1, 2.1, 0.08, paint('#120f0d', 1), x, y + 1.05, WALL_Z + 0.03),
  );
  for (const end of [-1.1, 1.1])
    for (const high of y > 9 ? [0.22, 0.45, 0.68, 0.9] : [0.45, 0.9])
      parts.add(box(0.04, 0.04, 1.25, iron, x + end, y + high, WALL_Z + 0.65));
  // The front rail has a gap to step through.
  for (const side of [-0.85, 0.85])
    for (const high of [0.45, 0.9]) parts.add(box(0.5, 0.04, 0.04, iron, x + side, y + high, WALL_Z + 1.27));
  for (const post of [-1.1, -0.6, 0.6, 1.1]) parts.add(box(0.05, 0.9, 0.05, iron, x + post, y + 0.45, WALL_Z + 1.27));
  const smoke = new Smoke(6, 0.6, '#5b5653', 3);
  smoke.position.set(x + 0.1, y + 1.5, WALL_Z + 0.2);
  scene.add(bake(parts), smoke);
  updates.push((seconds) => smoke.update(seconds, 0.4));
  state.friend = new Person('woman', x, WALL_Z + 0.75, 0.2);
  state.friend.position.y = y;
  state.friend.talking = 4;
  scene.add(state.friend);
  updates.push(legs(scene, job));
  if (activity === 'pet') {
    const pet = cat();
    pet.position.set(0.48, 0, 0.33);
    state.friend.add(pet);
    updates.push((t, dt) => {
      if (!extra.petSafe) {
        pet.rotation.y = Math.sin(t * 1.4) * 0.42;
        return;
      }
      pet.position.y = Math.min(0.88, pet.position.y + dt);
      pet.position.x = Math.max(0.19, pet.position.x - dt * 0.39);
    });
  }
  state.ladder = new Ladder(truck!);
  let next = 0;
  updates.push((seconds) => {
    if (!state.ladder!.moving || seconds < next) return;
    next = seconds + 0.26;
    sounds.motor();
  });
}
