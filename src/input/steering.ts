import type { Steer } from '../drive.ts';
import { type Down, downFrom, type Feel, leanOf, pictureAngle, steerFrom, turned } from './tilt.ts';

/** iOS adds this to the event class. Other browsers do not have it. */
type AsksFirst = { requestPermission?: () => Promise<'granted' | 'denied'> };

const SENSOR_WAIT_MS = 1500;

export type Mode = 'tilt' | 'touch';

/** Reads steering from tilt, or from holding a side of the screen when tilt is not available. */
export class Steering {
  /** Becomes `tilt` at the first sensor reading, however late that comes. */
  touchOnly = false;
  mode: Mode = 'touch';
  feel: Feel = 'medium';
  beta = 0;
  gamma = 0;
  /** The way the picture was turned when the player last held it straight. */
  angle = 0;
  /** How far the browser's screen angle is from the sensor's. Null until the device has been held up once. */
  private correction: number | null = null;
  private down: Down = { x: 0, y: 0 };
  private centre = 0;
  private listening = false;
  private samples: Down[] | null = null;
  private held = new Map<number, number>();
  private keys = new Set<string>();

  constructor(surface: HTMLElement) {
    const hold = (e: PointerEvent) => this.held.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
    const release = (e: PointerEvent) => this.held.delete(e.pointerId);
    surface.addEventListener('pointerdown', (e) => {
      // A primary touch is the first finger down, so any finger still listed was lifted without telling the page.
      if (e.isPrimary) this.held.clear();
      this.held.delete(e.pointerId);
      hold(e);
    });
    surface.addEventListener('pointermove', (e) => this.held.has(e.pointerId) && hold(e));
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    // The arrow keys are for testing on a computer.
    addEventListener('keydown', (e) => this.keys.add(e.key));
    addEventListener('keyup', (e) => this.keys.delete(e.key));
  }

  /** Call this straight from a tap: iOS refuses to ask for permission at any other time. */
  private pending?: Promise<void>;
  private denied = false;
  start(): Promise<void> {
    return (this.pending ??= this.connect().finally(() => (this.pending = undefined)));
  }
  private async connect(): Promise<void> {
    if (this.touchOnly) {
      this.mode = 'touch';
      return;
    }
    if (this.tilting() || this.listening || this.denied) return;
    if (!(await this.allowed())) {
      this.denied = true;
      return;
    }
    addEventListener('deviceorientation', this.read);
    this.listening = true;
    const end = performance.now() + SENSOR_WAIT_MS;
    while (!this.tilting() && performance.now() < end) await sleep(50);
  }

  /**
   * Watches how the device is held for a moment and makes that mean straight ahead. Gives false when the device is too
   * flat to tell which way round it is.
   */
  async centreOver(ms: number): Promise<boolean> {
    const batch: Down[] = [];
    this.samples = batch;
    await sleep(ms);
    if (this.samples !== batch) return true;
    const seen = batch.length ? batch : [this.down];
    this.samples = null;
    return this.setStraight(seen);
  }

  releaseAll(): void {
    this.held.clear();
    this.keys.clear();
  }

  get lean(): number {
    return leanOf(turned(this.down, this.angle)) - this.centre;
  }

  get value(): Steer {
    const key = Number(this.keys.has('ArrowRight')) - Number(this.keys.has('ArrowLeft'));
    if (key) return { by: 'push', amount: key };
    if (this.mode === 'tilt') return { by: 'place', amount: steerFrom(this.lean, 0, this.feel) };
    return { by: 'push', amount: [...this.held.values()].at(-1) ?? 0 };
  }

  /** A method, because the mode can change while `start` is waiting. */
  private tilting(): boolean {
    return this.mode === 'tilt';
  }

  private setStraight(seen: Down[]): boolean {
    const mean = {
      x: seen.reduce((sum, d) => sum + d.x, 0) / seen.length,
      y: seen.reduce((sum, d) => sum + d.y, 0) / seen.length,
    };
    const measured = pictureAngle(mean);
    if (measured !== null) this.correction = measured - screenAngle();
    this.angle = (screenAngle() + (this.correction ?? 0) + 360) % 360;
    this.centre = leanOf(turned(mean, this.angle));
    return this.correction !== null;
  }

  private async allowed(): Promise<boolean> {
    if (typeof DeviceOrientationEvent === 'undefined') return false;
    const { requestPermission } = DeviceOrientationEvent as unknown as AsksFirst;
    if (!requestPermission) return true;
    try {
      return (await requestPermission.call(DeviceOrientationEvent)) === 'granted';
    } catch {
      return false;
    }
  }

  private read = (e: DeviceOrientationEvent) => {
    // A computer without a sensor sends one event with no angles.
    if (this.touchOnly || e.beta === null || e.gamma === null) return;
    this.beta = e.beta;
    this.gamma = e.gamma;
    const raw = downFrom(e.beta, e.gamma);
    // Smooth hand tremor without delaying deliberate turns or calibration.
    const smooth = this.mode === 'tilt' && !this.samples && Math.hypot(raw.x - this.down.x, raw.y - this.down.y) < 0.036;
    this.down = smooth ? { x: this.down.x * 0.58 + raw.x * 0.42, y: this.down.y * 0.58 + raw.y * 0.42 } : raw;
    this.samples?.push(this.down);
    if (this.mode === 'tilt') return;
    this.mode = 'tilt';
    this.setStraight([this.down]);
  };
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

export const screenAngle = (): number => screen.orientation?.angle ?? 0;
