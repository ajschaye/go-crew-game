import type { WebGLRenderer } from 'three';
import { sounds, speak } from './audio.ts';
import { button, h, heading } from './dom.ts';
import { type Drive, isFinished, newDrive, step } from './drive.ts';
import type { Steering } from './input/steering.ts';
import type { Settings } from './save.ts';
import { DriveView } from './scene.ts';
import { LEVELS, SKINS, type SkinId } from './skins.ts';

const STRAIGHT_MS = 1200;
const NO_TILT = 'No tilt here. Hold the left or right side of the screen to steer.';

type Options = {
  skin: SkinId; level: number; settings: Settings; steering: Steering; ui: HTMLElement;
  won: () => void; next: () => void; home: () => void;
};

/** One visit to a level: getting ready, driving, pausing, and the end. */
export class Play {
  drive: Drive;
  private view: DriveView;
  private driving = false;
  /** Changes whenever the drive starts or stops, so a start that was interrupted knows to give up. */
  private run = 0;
  private screenLock: WakeLockSentinel | undefined;
  private notice = h('p', { class: 'notice' });
  private status = h('output', { class: 'status' });
  private hud: HTMLElement;
  private panel = h('div', { class: 'panel small' });

  private o: Options;

  constructor(o: Options) {
    this.o = o;
    this.drive = newDrive(o.level);
    this.view = new DriveView(o.skin, this.drive);
    this.notice.setAttribute('role', 'status');
    this.hud = h('div', { class: 'hud' }, this.status, button('Stop', () => this.pause(), { class: 'red' }));
    o.ui.replaceChildren(this.hud, this.notice, this.panel);
    this.say('');
  }

  /** Call this straight from a tap, because iOS only asks for tilt permission then. */
  async go(): Promise<void> {
    const { steering } = this.o;
    const mine = ++this.run;
    this.panel.hidden = true;
    this.hud.hidden = false;
    this.say('Get ready...');
    await steering.start();
    if (mine !== this.run) return;
    if (steering.mode === 'tilt') {
      // The device is often tipped by the tap, so straight ahead is measured just after it.
      this.say('Hold it straight...');
      while (!(await steering.centreOver(STRAIGHT_MS))) {
        if (mine !== this.run) return;
        this.say('Lift the screen up to face you.');
      }
      if (mine !== this.run) return;
      this.say('GO!');
      setTimeout(() => mine === this.run && this.say(''), 700);
    } else {
      this.say(NO_TILT);
    }
    speak('Go!');
    this.driving = true;
    // Tilting does not count as touching, so without this the screen would dim in the middle of a drive.
    try {
      const lock = await navigator.wakeLock?.request('screen');
      if (mine === this.run) this.screenLock = lock;
      else void lock?.release();
    } catch {
      // Low power mode can refuse. The game still works.
    }
  }

  pause(): void {
    if (!this.panel.hidden) return;
    this.stop();
    this.ask('Stopped', button('Go', () => void this.go(), { class: 'red big' }), this.homeButton());
  }

  /** Leaves the level for good. */
  close(): void {
    this.stop();
    this.view.dispose();
  }

  frame(renderer: WebGLRenderer, elapsed: number, aspect: number): void {
    const { steering, settings } = this.o;
    // The sensor can start late. Tilt takes over as soon as it does.
    if (steering.mode === 'tilt' && this.notice.textContent === NO_TILT) this.say('');
    if (this.driving) {
      const before = this.drive.hits;
      // A long pause between frames must not jump the vehicle through an obstacle.
      step(this.drive, steering.value, Math.min(elapsed, 0.05));
      if (this.drive.hits > before) sounds.bump();
      if (settings.hits && this.drive.hits >= settings.hits) this.lose();
      else if (isFinished(this.drive)) this.win();
    }
    const lives = settings.hits ? '❤️'.repeat(Math.max(0, settings.hits - this.drive.hits)) : '';
    this.status.textContent = [`Level ${this.o.level}`, lives, settings.timer ? `⏱ ${Math.floor(this.drive.time)}` : '']
      .filter(Boolean).join('  ');
    this.view.draw(renderer, this.drive, aspect);
  }

  private win(): void {
    this.stop();
    sounds.win();
    this.o.won();
    const words = this.o.settings.timer ? `You did it! ${Math.round(this.drive.time)} seconds` : 'You did it!';
    const next = this.o.level < LEVELS ? [button('Next', this.o.next, { class: 'red big' })] : [];
    this.ask(words, ...next, this.homeButton());
    speak(words);
  }

  private lose(): void {
    this.stop();
    const again = button('Try again', () => {
      this.view.dispose();
      this.drive = newDrive(this.o.level);
      this.view = new DriveView(this.o.skin, this.drive);
      void this.go();
    }, { class: 'red big' });
    this.ask('Crash!', h('p', {}, SKINS[this.o.skin].miss), again, this.homeButton());
    speak('Crash! Try again.');
  }

  private homeButton = () => button('Home', this.o.home, { class: 'plain' });

  private ask(words: string, ...parts: Node[]): void {
    this.panel.replaceChildren(heading(words), ...parts);
    this.panel.hidden = false;
    this.hud.hidden = true;
    this.say('');
  }

  private stop(): void {
    this.run++;
    this.driving = false;
    this.o.steering.releaseAll();
    void this.screenLock?.release();
    this.screenLock = undefined;
  }

  private say(text: string): void {
    this.notice.textContent = text;
    this.notice.hidden = !text;
  }
}
