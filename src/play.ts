import type { WebGLRenderer } from 'three';
import { Arrival } from './arrival.ts';
import { loadPeople } from './assets.ts';
import { sounds, speak } from './audio.ts';
import { button, h, heading } from './dom.ts';
import { type Drive, leaveStop, newDrive, step } from './drive.ts';
import type { Steering } from './input/steering.ts';
import { current, press } from './job.ts';
import type { Settings } from './save.ts';
import { DriveView } from './scene.ts';
import { LEVELS, SKINS, type SkinId, stopKind, STOPS } from './skins.ts';

const STRAIGHT_MS = 1200;
const FADE_MS = 350;
/** Say again what to do when nothing has happened for this long. */
const REMIND_SECONDS = 9;
const SIGNAL_EVERY = 9;
const NO_TILT = 'No tilt here. Hold the left or right side of the screen to steer.';

type Options = {
  skin: SkinId; level: number; settings: Settings; steering: Steering; ui: HTMLElement; canvas: HTMLCanvasElement;
  won: () => void; next: () => void; home: () => void;
};

/** One visit to a level: getting ready, driving, the stops, pausing, and the end. */
export class Play {
  drive: Drive;
  /** The scene at a stop, while there is one. */
  arrival: Arrival | null = null;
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
  private curtain = h('div', { class: 'curtain' });
  private task: HTMLElement;
  private taskWord = '';
  private idle = 0;

  constructor(o: Options) {
    this.o = o;
    this.drive = newDrive(o.level);
    this.view = new DriveView(o.skin, o.level, this.drive.level.weather);
    this.notice.setAttribute('role', 'status');
    this.hud = h('div', { class: 'hud' }, this.lives, this.goal, button('Stop', () => this.pause(), { class: 'red' }));
    this.task = h('div', { class: 'task' });
    this.task.hidden = true;
    o.ui.replaceChildren(this.curtain, this.hud, this.task, this.notice, this.panel);
    // They are large, so they are fetched while the child is driving.
    void loadPeople().catch(() => {});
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
    const { arrival } = this;
    // On the way into or out of a stop there is nothing to pause, and the next panel waits for a tap anyway.
    if (arrival ? !arrival.active : this.drive.phase !== 'moving') return;
    this.stop();
    const again = () => {
      if (!arrival) return void this.go();
      this.panel.hidden = true;
      this.control();
    };
    this.ask([heading('Stopped'), button('Go!', again, { class: 'red big' }), this.homeButton()]);
  }

  /** Leaves the level for good. */
  close(): void {
    this.stop();
    this.arrival?.close();
    this.arrival = null;
    this.o.ui.classList.remove('at-stop');
    this.view.dispose();
  }

  /** For a device that is too slow to draw shadows. */
  dropShadows(): void {
    this.view.dropShadows();
    this.arrival?.dropShadows();
  }

  frame(renderer: WebGLRenderer, seconds: number, elapsed: number, aspect: number): void {
    const { steering, settings, skin } = this.o;
    if (this.arrival) {
      this.arrival.frame(renderer, seconds, Math.min(elapsed, 0.05), aspect);
      this.guide(elapsed);
      return;
    }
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
      else if (now.stopped) void this.arrive();
    }
    this.showStatus();
    this.view.draw(renderer, this.drive, seconds, aspect);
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

  /** Closes the curtain, makes a change behind it, and opens it again. False if the level was left meanwhile. */
  private async behindCurtain(change: () => Promise<void> | void): Promise<boolean> {
    const mine = this.run;
    this.curtain.classList.add('shut');
    await new Promise((done) => setTimeout(done, FADE_MS));
    if (mine === this.run) await change();
    this.curtain.classList.remove('shut');
    return mine === this.run;
  }

  private async arrive(): Promise<void> {
    this.stop();
    const { skin, level, canvas } = this.o;
    const kind = stopKind(skin, level, this.drive.leg);
    void speak(STOPS[kind]);
    this.hud.hidden = true;
    const mine = this.run;
    const there = await this.behindCurtain(async () => {
      for (;;) {
        try {
          await loadPeople();
          break;
        } catch {
          this.say('No internet. Trying again...');
          await new Promise((done) => setTimeout(done, 2000));
          if (mine !== this.run) return;
        }
      }
      if (mine !== this.run) return;
      this.say('');
      this.arrival = new Arrival(skin, kind, level, this.drive.leg >= this.drive.level.stops, this.drive.level.weather, canvas);
    });
    if (!there) return;
    const { control } = SKINS[skin];
    this.ask([heading(STOPS[kind]), button(control, () => {
      this.panel.hidden = true;
      this.control();
    }, { class: 'red big' })], true);
  }

  /** Lets the child walk the crew member. */
  private control(): void {
    this.arrival!.active = true;
    this.o.ui.classList.add('at-stop');
    this.hud.hidden = false;
    this.taskWord = '';
    this.idle = 0;
  }

  /** Shows and says what to do next, and offers the button once the crew member stands at the marker. */
  private guide(elapsed: number): void {
    const { arrival } = this;
    if (!arrival?.active) {
      this.task.hidden = true;
      return;
    }
    const { job } = arrival;
    const step = current(job);
    set(this.lives, `Level ${this.o.level}`);
    if (!step) {
      arrival.active = false;
      void this.jobDone();
      return;
    }
    const near = arrival.isNear();
    const key = `${job.index} ${job.mode} ${near}`;
    this.idle = job.moving || job.aim ? 0 : this.idle + elapsed;
    if (key !== this.taskWord) {
      const fresh = !this.taskWord.startsWith(`${job.index} `);
      this.taskWord = key;
      this.idle = 0;
      set(this.goal, step.word);
      if (fresh && job.mode === 'walk') void speak(step.word);
      const act = () => press(job);
      this.task.replaceChildren(...(near ? [button(step.word, act, { class: 'red big act' })] : []));
      if (job.mode === 'spray') this.say('Touch the fire!');
      else this.say(near || job.mode !== 'walk' ? '' : 'Tap where to go.');
      this.task.hidden = !near;
    }
    if (this.idle > REMIND_SECONDS && job.mode !== 'watch') {
      this.idle = 0;
      void speak(near || job.mode === 'spray' ? step.word : 'Go to the light');
    }
  }

  private async jobDone(): Promise<void> {
    this.task.hidden = true;
    this.hud.hidden = true;
    this.say('');
    sounds.win();
    void speak('Thank you!');
    const mine = this.run;
    await new Promise((done) => setTimeout(done, 1500));
    if (mine !== this.run) return;
    leaveStop(this.drive);
    if (this.drive.phase === 'finished') {
      this.win();
      return;
    }
    this.ask([heading('Good job!'), button('Go!', async () => {
      this.panel.hidden = true;
      const back = await this.behindCurtain(() => {
        this.arrival?.close();
        this.arrival = null;
        this.o.ui.classList.remove('at-stop');
      });
      if (back) void this.go();
    }, { class: 'red big' })], true);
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
    if (this.arrival) this.arrival.active = false;
    this.task.hidden = true;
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
