import { Vector3, type Object3D, type PerspectiveCamera } from 'three';
import { calm } from './crew.ts';
import { WALL_Z } from './streetCall.ts';
import { current, type Job } from './job.ts';
import type { Assignment } from './bonus.ts';
import type { Ladder } from './ladder.ts';
export class RescueCamera {
  private look = new Vector3();
  private eye = new Vector3();
  private settled = false;
  private targetEye = new Vector3();
  private targetLook = new Vector3();
  private endTime = 0;
  update(
    dt: number,
    aspect: number,
    camera: PerspectiveCamera,
    job: Job,
    extra: Assignment,
    aboard: boolean,
    ladder: Ladder | null,
    truck: Object3D | null,
    balcony: Vector3 | null,
    bucketView: boolean,
  ) {
    const eye = this.targetEye,
      look = this.targetLook;
    // A tall, narrow screen sees less to the sides, so it stands further back.
    const back = aspect < 1.15 ? Math.max(1.45, 0.87 / aspect) : 1;
    const bonus = extra.waiting(job) ? current(job)?.id : null;
    if (job.mode === 'done' && job.kind === 'fire') {
      eye.set(2.8, 3.3, 6.8 * back);
      look.set(3.65, 1.55, -5);
    } else if (job.mode === 'done' && job.kind === 'crash') {
      eye.set(0, 4.4, 12 * back);
      look.set(0.4, 1, -0.55);
    } else if (bonus === 'ramp') {
      eye.set(-5.85, 3.45, 12 * back);
      look.set(-5.85, 1.5, 4.7);
    } else if (bonus === 'close') {
      eye.set(-4.6, 5.1, 14 * back);
      look.set(0.15, 1.8, 2.25);
    } else if (bonus === 'tool') {
      eye.set(2, 5.6, 12 * back);
      look.set(6.2, 1, -1);
    } else if (bonus === 'hose' || bonus === 'spray') {
      eye.set(-1, 4.2, 6 * back);
      look.set(-4, 1, -3.4);
    } else if (job.mode === 'spray') {
      eye.set(2.6, 3.2, (job.risk ? 12.6 : 9.5) * back);
      look.set(2.9, job.risk ? 7.2 : 6.5, WALL_Z);
    } else if (aboard) {
      const { x, y, z } = ladder!.bucket.position.clone().applyMatrix4(truck!.matrixWorld);
      // Near the bucket when somebody has to be helped, and further back to see the ladder work.
      const close = current(job)?.id === 'save' && job.mode !== 'watch';
      eye.set(x + (close ? 1.8 : 3.4), y * 0.7 + (close ? 3 : 2.6), z + (close ? 6 : 11) * back);
      look.set(x + (close ? 0.2 : -1.2), y * 0.85 + 0.9, z - 1);
      if (bucketView) {
        eye.set(x + 0.72, y + 1.58, z + 0.65);
        look.copy(balcony!).add(new Vector3(0, 0.95, 0));
      }
    } else if (job.kind === 'airport') {
      const watching = job.mode === 'watch';
      // Follow the baggage car while it fetches more bags.
      const car = watching && current(job)?.id === 'bags' ? 7 : 0;
      eye.set(watching ? -9.5 + car : job.x * 0.75 - 2.2, watching ? 3.6 : 4.1, (watching ? 13.5 : job.z + 8.2) * back);
      look.set(watching ? -9.2 + car * 1.3 : job.x * 0.85 - 1, 1.7, watching ? 0 : job.z - 3);
    } else {
      eye.set(job.x * 0.72, 4.1, job.z + 8.3 * back);
      look.set(job.x * 0.82 + 0.5, 1.75, job.z - 3.4);
    }
    if (job.mode === 'done' && !extra.waiting(job) && !calm()) {
      this.endTime = Math.min(2.8, this.endTime + dt);
      const pan = this.endTime / 2.8;
      eye.x -= pan * 1.55;
      eye.y += 0.33 * pan;
      eye.z -= 0.83 * pan;
    }
    const ease = this.settled ? 1 - Math.exp(-dt * 3.2) : 1;
    this.settled = true;
    this.eye.lerp(eye, ease);
    this.look.lerp(look, ease);
    // Wide enough to see from the firefighter up to the highest flame.
    camera.fov += ((job.mode === 'spray' ? 55 : 46) - camera.fov) * ease;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.position.copy(this.eye);
    camera.lookAt(this.look);
  }
}
