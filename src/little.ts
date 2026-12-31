import {prefs} from './crew.ts';
/**
 * An endless drive for the smallest children. There is nothing to read, nothing to lose and no end. Balloons pop, and every
 * few of them there is a rainbow to go through. Only a grown-up who holds the button gets out.
 */
import type { WebGLRenderer } from 'three';
import { ambience, quiet, sounds, speak } from './audio.ts';
import { keepAwake } from './awake.ts';
import { h } from './dom.ts';
import { newDrive, step } from './drive.ts';
import type { Steering } from './input/steering.ts';
import { LITTLE_LEVEL } from './levels.ts';
import type { Phrase } from './phrases.ts';
import { DriveView } from './scene.ts';
import { holdButton } from './screens.ts';
import type { SkinId } from './skins.ts';

const FOR_A_RAINBOW = 6;
const CHEERS: Phrase[] = ['Yay!', 'Wheee!', 'Good job!'];
/** Gentler than the usual steering, because small hands wave the tablet about. */
const HORN_EVERY = 0.6;

type Options = { skin: SkinId; steering: Steering; ui: HTMLElement; canvas: HTMLCanvasElement; catchUp: number; home: () => void };

export class Little {
  drive;
  readonly arrival = null;
  get phaseName(){return 'Little '+this.o.skin}
 private o: Options;
  private view: DriveView;
  private row = h('div', { class: 'balloons', label: 'Balloons' });
  private got = 0;
  private cheers = 0;
  private hornAt = 0;
  private now = 0;
  private stops = new AbortController();
  private closed = false;

  constructor(o: Options) {
    this.o = o;
    // Another road each time, because the same child will ask for this again and again.
    this.drive = newDrive(1, 1 + Math.floor(Math.random() * 900), { ...LITTLE_LEVEL, airborne: o.skin === 'plane' });
    this.view = new DriveView(o.skin, 1, LITTLE_LEVEL.weather, true);
    o.ui.replaceChildren(h('div', { class: 'hud' }, this.row, holdButton('Grown-ups: hold', o.home)));
    this.showRow();
    // A tap anywhere is the horn.
    o.canvas.addEventListener('pointerdown', (event) => {
      if(this.view.tapBalloon(this.drive,event.clientX,event.clientY))this.pop();
      if (this.now < this.hornAt) return;
      this.hornAt = this.now + HORN_EVERY;this.view.beep(this.now);
      if (o.skin === 'truck') sounds.horn();
      else sounds.chime();
    }, { signal: this.stops.signal });
  }

  async go(): Promise<void> {
    const { steering } = this.o;
    void speak('Get the balloons!');
    void keepAwake(true);
    await steering.start();
    // Straight ahead is however the child holds it a moment later. There is nobody to ask for a better grip.
    if (!this.closed && steering.mode === 'tilt') await steering.centreOver(1000);
  }

  frame(renderer: WebGLRenderer, seconds: number, elapsed: number, aspect: number): void {
    const { skin, steering, catchUp } = this.o;
    this.now = seconds;
    for (let left = Math.min(elapsed, catchUp); left > 0; left -= 0.05) {
      const target=this.drive.traffic.tanks.find(t=>!t.got&&t.at>this.drive.distance);
      const now = step(this.drive, prefs.assist&&target?{by:'place',amount:target.x/5}:steering.value, Math.min(left, 0.05));
      if (now.tank) this.pop();
      if (now.hit) {
        sounds.pop();
        void speak('Beep beep!');
      }
    }
    ambience({ tune: 'toddler', siren: skin === 'truck' ? 0.45 : 0, engine: { kind: skin, speed: 0.35, loud: 0.7 } }, seconds);
    this.view.draw(renderer, this.drive, seconds, aspect);
  }

  private pop(): void {
    this.got += 1;
    sounds.pop();
    sounds.sparkle();
    this.view.pop(this.got % FOR_A_RAINBOW === 0);
    if (this.got % FOR_A_RAINBOW === 0) void speak('Wow, a rainbow!');
    else if (this.got % 2 === 0) void speak(CHEERS[this.cheers++ % CHEERS.length]!);
    this.showRow();
  }

  private showRow(): void {
    const have = this.got % FOR_A_RAINBOW;
    this.row.textContent = '🎈'.repeat(have) + '⚪'.repeat(FOR_A_RAINBOW - have) + '🌈';
  }

  /** The drive never waits, but a turned screen needs a new idea of what is straight. */
  pause(): void {
    this.o.steering.releaseAll();
    if (this.o.steering.mode === 'tilt') void this.o.steering.centreOver(1000);
  }

  dropShadows = (): void => this.view.dropShadows();
  restoreShadows = (): void => this.view.restoreShadows();

  close(): void {
    this.closed = true;
    this.stops.abort();
    void keepAwake(false);
    quiet();
    this.view.dispose();
  }
}
