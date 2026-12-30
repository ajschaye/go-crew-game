import { type Feel, rollFrom, steerFrom } from './tilt.ts';

/** iOS adds this to the event class. Other browsers do not have it. */
type AsksFirst = { requestPermission?: () => Promise<'granted' | 'denied'> };

const SENSOR_WAIT_MS = 1500;

export type Mode = 'tilt' | 'touch';

/** Reads steering from tilt, or from holding a side of the screen when tilt is not available. */
export class Steering {
  mode: Mode = 'touch';
  feel: Feel = 'medium';
  beta = 0;
  gamma = 0;
  roll = 0;
  private centre = 0;
  private listening = false;
  private seen = false;
  private held = new Map<number, number>();
  private keys = new Set<string>();

  constructor(surface: HTMLElement) {
    const hold = (e: PointerEvent) => this.held.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
    const release = (e: PointerEvent) => this.held.delete(e.pointerId);
    surface.addEventListener('pointerdown', hold);
    surface.addEventListener('pointermove', (e) => this.held.has(e.pointerId) && hold(e));
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    // The arrow keys are for testing on a computer.
    addEventListener('keydown', (e) => this.keys.add(e.key));
    addEventListener('keyup', (e) => this.keys.delete(e.key));
  }

  /** Call this straight from a tap: iOS refuses to ask for permission at any other time. */
  async start(): Promise<Mode> {
    if (this.mode === 'tilt') return this.mode;
    if (!(await this.allowed())) return this.mode;
    if (!this.listening) {
      addEventListener('deviceorientation', this.read);
      this.listening = true;
    }
    if (await this.firstReading()) this.mode = 'tilt';
    return this.mode;
  }

  /** Makes the way the device is held now mean straight ahead. */
  recentre(): void {
    this.centre = this.roll;
  }

  releaseAll(): void {
    this.held.clear();
    this.keys.clear();
  }

  /** From -1 (full left) to 1 (full right). */
  get value(): number {
    const key = Number(this.keys.has('ArrowRight')) - Number(this.keys.has('ArrowLeft'));
    if (key) return key;
    if (this.mode === 'tilt') return steerFrom(this.roll, this.centre, this.feel);
    return [...this.held.values()].at(-1) ?? 0;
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
    if (e.beta === null || e.gamma === null) return;
    this.beta = e.beta;
    this.gamma = e.gamma;
    this.roll = rollFrom(e.beta, e.gamma, screenAngle());
    this.seen = true;
  };

  private async firstReading(): Promise<boolean> {
    const end = performance.now() + SENSOR_WAIT_MS;
    while (!this.seen && performance.now() < end) await new Promise((done) => setTimeout(done, 50));
    return this.seen;
  }
}

export const screenAngle = (): number => screen.orientation?.angle ?? 0;
