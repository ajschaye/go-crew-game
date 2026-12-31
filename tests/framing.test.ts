import { it, expect, vi } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { RescueCamera } from '../src/rescueCamera.ts';
import { newJob } from '../src/job.ts';
import type { Assignment } from '../src/bonus.ts';

vi.mock('../src/streetCall.ts', () => ({ WALL_Z: -8 }));
vi.mock('../src/crew.ts', () => ({ calm: () => false }));

for (const [width, height] of [
  [1024, 620],
  [1024, 768],
  [844, 390],
  [740, 340],
  [390, 844],
  [768, 1024],
] as const) {
  it('frames the full destination clear of controls at ' + width + ' by ' + height, () => {
    for (const kind of ['crash', 'rescue', 'fire', 'airport'] as const) {
      const job = newJob(kind, 10, false, true);
      const camera = new PerspectiveCamera(46, width / height);
      for (const step of job.steps) {
        if (step.aboard) continue;
        job.index = job.steps.indexOf(step);
        for (const wide of [false, true]) {
          const shot = new RescueCamera();
          shot.update(
            1 / 60,
            width / height,
            camera,
            job,
            { waiting: () => false } as unknown as Assignment,
            false,
            null,
            null,
            null,
            false,
            wide,
          );
          camera.updateMatrixWorld();
          const project = (x: number, z: number) => new Vector3(x, 0.16, z).project(camera);
          if (step.id === 'off' || step.id === 'close') {
            const door = new Vector3(-7.82, 3.92, -1.35).project(camera);
            expect(((1 - door.y) * height) / 2, 'aircraft door below HUD').toBeGreaterThan(70);
            expect(Math.abs(door.x)).toBeLessThan(0.91);
          }
          const hero = project(job.x, job.z);
          expect(Math.abs(hero.x)).toBeLessThan(0.94);
          for (let i = 0; i < 16; i++) {
            const angle = (i * Math.PI) / 8;
            const rim = project(step.at.x + 0.87 * Math.sin(angle), step.at.z + 0.87 * Math.cos(angle));
            const y = ((1 - rim.y) * height) / 2;
            const location = kind + ' ' + step.id + ' ' + (wide ? 'wide' : 'close');
            expect(Math.abs(rim.x), location).toBeLessThan(0.95);
            expect(y, location).toBeGreaterThan(64);
            expect(y, location).toBeLessThan(height - (height <= 575 ? 82 : 106));
          }
        }
        Object.assign(job, step.at);
      }
    }
  });
}
