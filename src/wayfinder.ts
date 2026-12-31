import { Vector3, type PerspectiveCamera } from 'three';
import { current, heading, isNear, type Job, type Spot } from './job.ts';

type Bounds = { left: number; top: number; right: number; bottom: number };
type Point = { x: number; y: number };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Follow the walker. The bearing is always the direction to travel, even when
 * the button itself needs to be moved clear of the HUD or the screen edge. */
export function arrowAt(from: Point, next: Point, area: Bounds, reach: number) {
  const dx = next.x - from.x,
    dy = next.y - from.y;
  const angle = Math.atan2(dy, dx);
  const distance = Math.hypot(dx, dy);
  const ahead = Math.min(distance * 0.5, reach);
  // For short walks keep the arrow beside the route, clear of the boots and ring.
  const beside = clamp(1.65 - distance / reach, 0, 1) * reach * 0.8;
  const side = dx < 0 ? -1 : 1;
  const x = from.x + ahead * Math.cos(angle) + side * beside * Math.sin(angle);
  const y = from.y + ahead * Math.sin(angle) - side * beside * Math.cos(angle);
  return { x: clamp(x, area.left, area.right), y: clamp(y, area.top, area.bottom), angle };
}

/** A tappable arrow and a dotted route above the scenery. Use the same
 * obstacle corners as tap-to-walk, even when the child steers manually. */
export class Wayfinder {
  readonly button = document.createElement('button');
  readonly layer = document.createElement('div');
  private point = new Vector3();
  private trail = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  private route: Spot[] = [];
  private lastGoal?: Spot;
  private x = NaN;
  private z = NaN;
  private prior = '';
  constructor(walk: () => void) {
    this.button.type = 'button';
    this.layer.className = 'way-area';
    this.button.className = 'way-arrow';
    this.button.setAttribute('aria-label', 'Walk to the yellow circle');
    this.button.append(document.createElement('span'));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(this.trail);
    this.layer.append(svg, this.button);
    this.button.onclick = walk;
    this.layer.hidden = true;
  }
  hide() {
    if (!this.layer.hidden) this.layer.hidden = true;
  }
  private screen(at: Spot, camera: PerspectiveCamera) {
    const p = this.point.set(at.x, 0.16, at.z).applyMatrix4(camera.matrixWorldInverse);
    if (p.z >= -camera.near) return { x: innerWidth * (0.5 + Math.atan2(p.x, Math.max(0.01, p.z)) / Math.PI), y: innerHeight * 1.5 };
    p.applyMatrix4(camera.projectionMatrix);
    return { x: (p.x + 1) * innerWidth * 0.5, y: (1 - p.y) * innerHeight * 0.5 };
  }
  update(job: Job, camera: PerspectiveCamera, actor: Spot) {
    const step = current(job);
    if (!step || job.mode !== 'walk' || isNear(job)) return this.hide();
    if (this.layer.hidden) this.layer.hidden = false;
    if (this.lastGoal !== step.at || this.x !== job.x || this.z !== job.z) {
      this.route.length = 0;
      heading(job, step.at, this.route);
      this.x = job.x;
      this.z = job.z;
      this.lastGoal = step.at;
    }
    const rect = this.layer.getBoundingClientRect();
    const start = this.screen(actor, camera);
    const points = this.route.map((p) => this.screen(p, camera));
    const arrow = arrowAt(start, points[0]!, rect, clamp(innerHeight * 0.125, 56, 90));
    const transform =
      'translate(' + Math.round(arrow.x - rect.left) + 'px,' + Math.round(arrow.y - rect.top) + 'px) translate(-50%,-50%)';
    const turn = 'rotate(' + arrow.angle.toFixed(3) + 'rad)';
    const path = [start, ...points].map((p) => Math.round(p.x) + ',' + Math.round(p.y)).join(' ');
    if (this.prior !== transform + turn + path) {
      this.button.style.transform = transform;
      this.button.firstElementChild!.setAttribute('style', 'transform:' + turn);
      this.trail.setAttribute('points', path);
      this.prior = transform + turn + path;
    }
  }
}
