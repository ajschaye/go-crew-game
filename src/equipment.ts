import { Group, Mesh, MeshStandardMaterial, Vector3, type Scene, type Object3D } from 'three';
import { airTank, cutters, straps, tubeAt } from './gear.ts';
import { current, type Job } from './job.ts';
import { Water } from './effects.ts';
import type { Person } from './person.ts';
import { HoseGeometry } from './hose.ts';
import { WALL_Z, type streetCall } from './streetCall.ts';

/** The shelf and the hand share scene coordinates while a piece of gear is lifted. */
export function equipment(
  scene: Scene,
  crew: Person,
  job: Job,
  stored: ReturnType<typeof streetCall>['stored'],
  updates: ((seconds: number, dt: number) => void)[],
) {
  const from = new Vector3(),
    grip = new Vector3();
  let lifting: Object3D | undefined;
  updates.push(() => {
    const step = current(job);
    if (job.mode !== 'act' || !step || (step.id !== 'hose' && step.id !== 'tank' && step.id !== 'tool')) return;
    const item = stored[step.id];
    if (!item) return;
    if (lifting !== item) {
      lifting = item;
      scene.attach(item);
      from.copy(item.position);
    }
    crew.hand('R').getWorldPosition(grip);
    const t = Math.min(1, job.time / step.secs);
    item.position.lerpVectors(from, grip, t * t * (3 - 2 * t));
    item.position.z += 0.28 * Math.sin(t * Math.PI);
    item.position.y += 0.11 * Math.sin(t * Math.PI);
  });
  let tankOn: Object3D[] = [];
  /** Only for smoke. It comes off again once everybody is down. */
  function wearTank(): void {
    crew.updateMatrixWorld(true);
    const spine = crew.bone('DEF-spine003');
    for (const [part, x, y, z] of [
      [airTank(), 0, 1.16, -0.2],
      [straps(), 0, 1.2, 0.2],
    ] as const) {
      part.position.set(x, y, z);
      crew.add(part);
      crew.updateMatrixWorld(true);
      spine.attach(part);
      tankOn.push(part);
    }
    if (stored.tank) stored.tank.visible = false;
  }

  function takeOffTank(): void {
    for (const part of tankOn) part.visible = false;
    tankOn = [];
  }

  let held: Object3D[] = [];
  function dropTools(): void {
    // Keep the hidden objects on the scene tree for a single disposal pass.
    for (const o of held) o.visible = false;
    held = [];
  }

  function takeHose(): void {
    const mouth = tubeAt(0.05, 0.036, 0.1, '#1c1d1f', 0.6);
    mouth.position.y = 0.2;
    const nozzle = new Group().add(tubeAt(0.028, 0.034, 0.3, '#b98a2c', 0.3), mouth);
    nozzle.position.set(0, 0.09, 0.05);
    nozzle.rotation.x = 0.1;
    crew.hand('R').add(nozzle);
    const cloth = new MeshStandardMaterial({ color: '#b8a67c', roughness: 0.95 });
    const hose = new Mesh(new HoseGeometry(), cloth);
    hose.castShadow = true;
    hose.frustumCulled = false;
    const water = new Water();
    scene.add(hose, water);
    held = [nozzle, hose, water];
    const [tip, outlet] = [new Vector3(), new Vector3(-9.2, 0.98, -0.92)];
    if (stored.hose) stored.hose.visible = false;
    const wall = new Vector3();
    const bend = new Vector3(),
      heel = new Vector3(),
      elbow = new Vector3();
    const long = [outlet, new Vector3(-9.1, 0.35, -0.35), new Vector3(-8.4, 0.06, 0.5), bend, heel, elbow, tip];
    const short = [outlet, tip];
    let pressure = 0;
    updates.push((seconds, dt) => {
      if (!hose.visible) return;
      pressure = Math.max(0, Math.min(1, pressure + dt * (job.aim ? 3 : -2)));
      nozzle.rotation.x = 0.1 + pressure * 0.038 * Math.sin(seconds * 29);
      nozzle.getWorldPosition(tip);
      const { x, z } = job;
      bend.set((x - 8.4) / 2, 0.06, Math.max(z, -0.4) + 1.1);
      heel.set(x - 0.5, 0.08, z + 0.7);
      elbow.set(x - 0.18, 0.75, z + 0.2);
      hose.geometry.bend(tip.distanceToSquared(outlet) > 0.36 ? long : short, pressure);
      const { aim } = job;
      water.visible = job.mode === 'spray' && !!aim;
      if (aim) water.update(seconds, tip, wall.set(aim.x, aim.y, WALL_Z + 0.15), pressure);
    });
  }

  function takeTool(): void {
    const tool = stored.tool ?? cutters();
    tool.rotation.set(0, 0, 0);
    tool.scale.setScalar(1);
    tool.position.set(0, 0.08, 0.05);
    crew.hand('R').add(tool);
    held = [tool];
  }

  return { dropTools, takeHose, takeTool, takeOffTank, wearTank };
}
