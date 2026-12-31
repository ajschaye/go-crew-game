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
    wide: boolean,
  ) {
    const eye = this.targetEye,
      look = this.targetLook;
    // A tall, narrow screen sees less to the sides, so it stands further back.
    const back = aspect < 1.15 ? Math.max(1.45, 0.87 / aspect) : 1;
    const bonus = extra.waiting(job) ? current(job)?.id : null;
    const step = current(job);
    const walking = step && !bonus && !aboard && (job.mode === 'walk' || job.mode === 'act');
    if (walking) {
      // Keep the feet and destination on either side of the optical axis.
      // Fit the full ring (including the nearer rim) inside the central 80%.
      const airport = job.kind === 'airport';
      const halfWidth = Math.abs(job.x - step.at.x) / 2;
      const halfDepth = Math.abs(job.z - step.at.z) / 2;
      const midX = (job.x + step.at.x) / 2;
      const midZ = (job.z + step.at.z) / 2;
      const aperture = Math.tan((23 * Math.PI) / 180) * aspect * 0.8;
      const range = Math.max(airport ? 15 : 10, (halfWidth + 1.1) / aperture + halfDepth + 1, 6 + 3.3 * halfDepth);
      const overview = wide && aspect >= 1;
      const center = airport ? -7 : -2.8;
      const depth = airport ? 4.9 : 0.45;
      // Lift and dolly back without changing the lens. Lock the overview on
      // the scene, tracking only when someone wanders beyond its edges.
      const distance = overview
        ? Math.max(airport ? 20 : 16, (airport ? 8 : 10) / aperture + 2, range * 1.15)
        : wide
          ? range * 1.34
          : range;
      const margin = Math.max(0, (distance - halfDepth - 1) * aperture - halfWidth - 1);
      const x = overview ? Math.max(midX - margin, Math.min(midX + margin, center)) : midX;
      const z = overview ? Math.max(midZ - 1.25, Math.min(midZ + 1.25, depth)) : midZ;
      // On the apron the aircraft doorway is four metres above the ring
      // and six metres behind it. A shallower angle keeps both in reach.
      const rise = airport ? (wide ? 0.45 : 0.31) : wide ? 0.62 : 0.46;
      look.set(x, Math.min(2.2, distance * (!airport && aspect > 1.85 ? 0.064 : 0.1)), z);
      eye.set(x, look.y + distance * rise, z + distance * Math.sqrt(1 - rise * rise));
    } else if (job.mode === 'done' && job.kind === 'fire') {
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
    } else if (bonus === 'door') {
      // The cones, with the child's firefighter and the car behind them.
      eye.set(1.6, 4.9, 11.5 * back);
      look.set(1.6, 0.9, -1);
    } else if (bonus === 'tool') {
      eye.set(2, 5.6, 12 * back);
      look.set(6.2, 1, -1);
    } else if (bonus === 'hose' || bonus === 'spray') {
      eye.set(-5.7, 5, Math.max(8.8, 12.2 / aspect - 2.25));
      look.set(-5.7, 1, -3);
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
        // Up at the person who waits, and on the way down out over the street.
        if (step?.id === 'save' && job.mode === 'watch') look.set(x + 9, Math.max(0.5, y - 2.5), z + 3);
        else look.copy(balcony!).add(new Vector3(0, 0.95, 0));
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
    if (wide && !walking && !(aboard && bucketView)) eye.sub(look).multiplyScalar(1.32).add(look);
    const ease = this.settled && !calm() ? 1 - Math.exp(-dt * (walking ? 5.8 : 3.2)) : 1;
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
