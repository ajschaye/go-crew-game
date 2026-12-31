import { Vector3, type PerspectiveCamera } from 'three';
import { current, isNear, type Job } from './job.ts';

type Bounds = { left: number; top: number; right: number; bottom: number };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keep the whole arrow inside the playable area. Aim at the ring from above,
 * or turn toward it from the nearest edge when it is outside the safe area. */
export function arrowAt(x: number, y: number, area: Bounds, reach: number) {
  const { left, top, right, bottom } = area;
  const cx = clamp(x, left, right);
  let cy = clamp(y - reach, top, bottom);
  if (Math.hypot(x - cx, y - cy) < reach * 0.78) cy = clamp(y + reach, top, bottom);
  // At a side edge point directly out, with a diagonal at a corner.
  if (x < left - reach || x > right + reach) cy = clamp(y, top, bottom);
  return { x: cx, y: cy, angle: Math.atan2(y - cy, x - cx) };
}

/** Render on top of the canvas so neither the truck nor a wall can hide the arrow. */
export class Wayfinder {
  readonly button = document.createElement('button');
  readonly layer = document.createElement('div');
  private point = new Vector3();
  private prior = '';
  constructor(walk: () => void) {
    this.button.type = 'button';
    this.layer.className = 'way-area';
    this.button.className = 'way-arrow';
    this.button.setAttribute('aria-label', 'Walk to the yellow circle');
    this.button.append(document.createElement('span'));
    this.layer.append(this.button);
    this.button.onclick = walk;
    this.layer.hidden = true;
  }
  hide() {
    if (!this.layer.hidden) this.layer.hidden = true;
  }
  update(job: Job, camera: PerspectiveCamera) {
    const step = current(job);
    if (!step || job.mode !== 'walk' || isNear(job)) return this.hide();
    const p = this.point.set(step.at.x, 0.16, step.at.z).applyMatrix4(camera.matrixWorldInverse);
    // A target behind the camera is back toward the bottom, never mirrored.
    if (p.z >= -camera.near) {
      p.x = innerWidth * (0.5 + Math.atan2(p.x, Math.max(0.01, p.z)) / Math.PI);
      p.y = innerHeight * 1.5;
    } else {
      p.applyMatrix4(camera.projectionMatrix);
      p.x = (p.x + 1) * innerWidth * 0.5;
      p.y = (1 - p.y) * innerHeight * 0.5;
    }
    if (this.layer.hidden) this.layer.hidden = false;
    const rect = this.layer.getBoundingClientRect();
    const arrow = arrowAt(p.x, p.y, rect, Math.min(54, Math.max(36, innerHeight * 0.07)));
    const transform =
      'translate(' + Math.round(arrow.x - rect.left) + 'px,' + Math.round(arrow.y - rect.top) + 'px) translate(-50%,-50%)';
    const turn = 'rotate(' + arrow.angle.toFixed(3) + 'rad)';
    if (this.prior !== transform + turn) {
      this.button.style.transform = transform;
      this.button.firstElementChild!.setAttribute('style', 'transform:' + turn);
      this.prior = transform + turn;
    }
  }
}
