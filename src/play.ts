import type { WebGLRenderer } from 'three';
import { sounds, speak } from './audio.ts';
import { button, h, heading } from './dom.ts';
import { type Drive, leaveStop, newDrive, step } from './drive.ts';
import type { Steering } from './input/steering.ts';
import type { Settings } from './save.ts';
import { DriveView } from './scene.ts';
import { LEVELS, SKINS, type SkinId, stopKind, STOPS } from './skins.ts';

const STRAIGHT_MS = 1200;
const JOB_MS = 1700;
const SIGNAL_EVERY = 9;
const NO_TILT = 'No tilt here. Hold the left or right side of the screen to steer.';

type Options = {
  skin: SkinId; level: number; settings: Settings; steering: Steering; ui: HTMLElement;
  won: () => void; next: () => void; home: () => void;
};

/** One visit to a level: getting ready, driving, the stops, pausing, and the end. */
export class Play {
  drive: Drive;
  private o: Options;
  private view: DriveView;
  private driving = false;
  /** Changes whenever the drive starts or stops, so a start that was interrupted knows to give up. */
  private run = 0;
  private toldGoal = false;
  private signalAt = 0;
  private screenLock: WakeLockSentinel | undefined;
  private notice = h('p', { class: 'notice' });
  private lives = h('output', { class: 'status lives' });
  private goal = h('output', { class: 'status goal' });
  private hud: HTMLElement;
  private panel = h('div', { class: 'panel small' });

  constructor(o: Options) {
    this.o = o;
    this.drive = newDrive(o.level);
    this.view = new DriveView(o.skin, o.level, this.drive.level.weather);
    this.notice.setAttribute('role', 'status');
    this.hud = h('div', { class: 'hud' }, this.lives, this.goal, button('Stop', () => this.pause(), { class: 'red' }));
    o.ui.replaceChildren(this.hud, this.notice, this.panel);
    this.say('');
  }

  /** Call this straight from a tap, because iOS only asks for tilt permission then. */
  async go(): Promise<void> {
    const { steering, skin } = this.o;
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
      this.tell(this.toldGoal ? 'GO!' : SKINS[skin].collect, mine);
    } else {
      this.say(NO_TILT);
    }
    void speak(this.toldGoal ? 'Go!' : SKINS[skin].collect);
    this.toldGoal = true;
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
    this.ask([heading('Stopped'), button('Go!', () => void this.go(), { class: 'red big' }), this.homeButton()]);
  }

  /** Leaves the level for good. */
  close(): void {
    this.stop();
    this.view.dispose();
  }

  frame(renderer: WebGLRenderer, seconds: number, elapsed: number, aspect: number): void {
    const { steering, settings, skin } = this.o;
    // The sensor can start late. Tilt takes over as soon as it does.
    if (steering.mode === 'tilt' && this.notice.textContent === NO_TILT) this.say('');
    if (this.driving) {
      const { drive } = this;
      // A long pause between frames must not jump the vehicle through another.
      const now = step(drive, steering.value, Math.min(elapsed, 0.05));
      if (now.hit) sounds.bump();
      if (now.tank) sounds.tank();
      if (now.full) {
        void speak('You got it all!');
        this.tell('You got it all!', this.run);
      }
      if (drive.time > this.signalAt && drive.traffic.cars.some((c) => c.kind === 'pull' && drive.distance > c.turnStart && drive.distance < c.turnEnd)) {
        this.signalAt = drive.time + SIGNAL_EVERY;
        sounds[SKINS[skin].signal]();
      }
      if (settings.hits && drive.hits >= settings.hits) this.lose();
      else if (now.stopped) this.arrive();
    }
    this.showStatus();
    this.view.draw(renderer, this.drive, seconds, elapsed, aspect);
  }

  private showStatus(): void {
    const { drive, o: { settings, level, skin } } = this;
    const hearts = settings.hits ? '❤️'.repeat(Math.max(0, settings.hits - drive.hits)) : '';
    set(this.lives, [`Level ${level}`, hearts, settings.timer ? `⏱ ${Math.floor(drive.time)}` : ''].filter(Boolean).join('  '));
    const need = drive.level.tanks;
    const have = Math.min(need, drive.tanks);
    const stops = drive.level.stops > 1 ? `  Stop ${drive.leg} of ${drive.level.stops}` : '';
    set(this.goal, `${SKINS[skin].tank} ${'●'.repeat(have)}${'○'.repeat(need - have)}${stops}`);
    if (this.goal.ariaLabel !== `${have} of ${need} tanks`) this.goal.ariaLabel = `${have} of ${need} tanks`;
  }

  /** Stage 3 replaces this one tap with a scene to walk around in. */
  private arrive(): void {
    this.stop();
    const job = STOPS[stopKind(this.o.skin, this.o.level, this.drive.leg)];
    const act = button(job.act, () => {
      this.view.finishJob();
      sounds.tank();
      const mine = this.run;
      this.panel.hidden = true;
      setTimeout(() => {
        if (mine !== this.run) return;
        leaveStop(this.drive);
        if (this.drive.phase === 'finished') this.win();
        else this.ask([heading('Good job!'), button('Go!', () => void this.go(), { class: 'red big' })], true);
      }, JOB_MS);
    }, { class: 'red big' });
    this.ask([heading(job.title), act], true);
    void speak(job.title);
  }

  private win(): void {
    sounds.win();
    this.o.won();
    const shown = this.o.settings.timer ? `You did it! ${Math.round(this.drive.time)} seconds` : 'You did it!';
    const next = this.o.level < LEVELS ? [button('Next', this.o.next, { class: 'red big' })] : [];
    this.ask([heading('You did it!', shown), ...next, this.homeButton()]);
    void speak('You did it!');
  }

  private lose(): void {
    this.stop();
    const { miss } = SKINS[this.o.skin];
    const again = button('Try again', () => {
      this.view.dispose();
      this.drive = newDrive(this.o.level);
      this.view = new DriveView(this.o.skin, this.o.level, this.drive.level.weather);
      this.signalAt = 0;
      void this.go();
    }, { class: 'red big' });
    this.ask([heading('Crash!'), button(miss, () => {}, { class: 'words' }), again, this.homeButton()]);
    void speak('Crash!');
  }

  private homeButton = () => button('Home', this.o.home, { class: 'plain' });

  /** `low` keeps the panel at the bottom, so that the stop can be seen. */
  private ask(parts: Node[], low = false): void {
    this.panel.replaceChildren(...parts);
    this.panel.classList.toggle('low', low);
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

  private tell(text: string, run: number): void {
    this.say(text);
    setTimeout(() => run === this.run && this.notice.textContent === text && this.say(''), 1600);
  }

  private say(text: string): void {
    this.notice.textContent = text;
    this.notice.hidden = !text;
  }
}

/** Changes the text only when it is different, because this runs on every frame. */
function set(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
