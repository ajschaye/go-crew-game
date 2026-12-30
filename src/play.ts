import type { WebGLRenderer } from 'three';
import { Arrival } from './arrival.ts';
import { loadPeople } from './assets.ts';
import { ambience, quiet, sounds, speak } from './audio.ts';
import { keepAwake } from './awake.ts';
import { button, h, heading } from './dom.ts';
import { type Drive, leaveStop, newDrive, step } from './drive.ts';
import type { Steering } from './input/steering.ts';
import { current, press, type StepId } from './job.ts';
import { levelFor, type Mode } from './levels.ts';
import { type Line, LINES } from './phrases.ts';
import type { Settings } from './save.ts';
import { DriveView } from './scene.ts';
import { LEVELS, SKINS, type SkinId, stopKind, STOPS } from './skins.ts';

const STRAIGHT_MS = 1200;
const FADE_MS = 350;
/** Long enough to hear somebody say thank you. */
const THANKS_MS = 2800;
/** Say again what to do when nothing has happened for this long. */
const REMIND_SECONDS = 9;
/** What the crew member answers when the work begins. */
const ANSWERS: Partial<Record<StepId, Line>> = { open: 'Got it!', tool: 'Got it!', hose: 'Got it!', tank: 'Got it!', save: 'On my way!', off: 'Okay!', ramp: 'Okay!', on: 'Okay!' };
const NO_TILT = 'No tilt here. Hold the left or right side of the screen to steer.';

type Options = {
  skin: SkinId; level: number; mode: Mode; settings: Settings; steering: Steering; ui: HTMLElement; canvas: HTMLCanvasElement;
  /** Seconds that one frame may make up for. More than a blink only where the picture does not matter. */
  catchUp: number;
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
  private notice = h('p', { class: 'notice' });
  private lives = h('output', { class: 'status lives' });
  private goal = h('output', { class: 'status goal' });
  private hud: HTMLElement;
  private panel = h('div', { class: 'panel small' });
  private curtain = h('div', { class: 'curtain' });
  private task: HTMLElement;
  private taskWord = '';
  private idle = 0;
  /** What somebody in the scene is saying, over their head. */
  private bubble = h('button', { class: 'bubble' });
  private line: Line | null = null;
  private bubbleLeft = 0;
  /** A line that waits for the one before it. */
  private soon: { line: Line; wait: number } | null = null;
  private ring = h('div', { class: 'stick' }, h('div', {}));

  constructor(o: Options) {
    this.o = o;
    this.drive = this.fresh();
    this.view = new DriveView(o.skin, o.level, this.drive.level.weather);
    this.notice.setAttribute('role', 'status');
    this.hud = h('div', { class: 'hud' }, this.lives, this.goal, button('Stop', () => this.pause(), { class: 'red' }));
    this.task = h('div', { class: 'task' });
    this.task.hidden = true;
    this.bubble.type = 'button';
    this.bubble.hidden = this.ring.hidden = true;
    // A tap on the words says them again.
    this.bubble.addEventListener('click', () => this.line && this.talk(this.line));
    this.goal.addEventListener('click', () => {
      const step = this.arrival && current(this.arrival.job);
      if (step) void speak(step.word);
    });
    o.ui.replaceChildren(this.curtain, this.ring, this.bubble, this.hud, this.task, this.notice, this.panel);
    // They are large, so they are fetched while the child is driving.
    void loadPeople().catch(() => {});
    this.say('');
  }

  private fresh = (): Drive => newDrive(this.o.level, 1, levelFor(this.o.skin, this.o.mode, this.o.level));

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
    void keepAwake(true);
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
    quiet();
    this.view.dispose();
  }

  /** For a device that is too slow to draw shadows. */
  dropShadows(): void {
    this.view.dropShadows();
    this.arrival?.dropShadows();
  }

  frame(renderer: WebGLRenderer, seconds: number, elapsed: number, aspect: number): void {
    const { steering, settings, catchUp } = this.o;
    this.hum(seconds);
    if (this.arrival) {
      this.arrival.frame(renderer, seconds, Math.min(elapsed, Math.min(catchUp, 0.25)), aspect);
      this.guide(elapsed);
      this.showBubble(elapsed);
      this.showStick();
      return;
    }
    // The sensor can start late. Tilt takes over as soon as it does.
    if (steering.mode === 'tilt' && this.notice.textContent === NO_TILT) this.say('');
    if (this.driving) {
      const { drive } = this;
      // A long pause between frames must not jump the vehicle through another.
      let stopped = false;
      for (let left = Math.min(elapsed, catchUp); left > 0 && !stopped; left -= 0.05) {
        const now = step(drive, steering.value, Math.min(left, 0.05));
        if (now.hit) sounds.bump();
        if (now.tank) sounds.tank();
        if (now.full) {
          void speak('You got it all!');
          this.tell('You got it all!', this.run);
        }
        stopped = now.stopped || (!!settings.hits && drive.hits >= settings.hits);
      }
      if (settings.hits && drive.hits >= settings.hits) this.lose();
      else if (stopped) void this.arrive();
    }
    this.showStatus();
    this.view.draw(renderer, this.drive, seconds, aspect);
  }

  /** The siren is on for the whole drive, and stays on, further away, while the crew works. */
  private hum(seconds: number): void {
    const { skin } = this.o;
    const truck = skin === 'truck';
    const { arrival, drive, driving } = this;
    // Nothing but the engine while a panel asks something.
    const waiting = !this.panel.hidden;
    if (arrival) ambience({ tune: 'stop', siren: truck && !waiting ? 0.16 : 0, engine: { kind: skin, speed: 0, loud: 0.4 } }, seconds);
    else ambience({ tune: waiting ? null : skin, siren: truck && !waiting ? 1 : 0, engine: { kind: skin, speed: driving ? Math.min(1, drive.speed / 28) : 0, loud: waiting ? 0.4 : 1 } }, seconds);
  }

  /** Somebody in the scene says a line. */
  private talk(line: Line): void {
    this.line = line;
    this.bubble.textContent = line;
    this.bubbleLeft = 4.5;
    this.arrival?.talk(LINES[line], 2.5);
    void speak(line).then((length) => {
      if (this.line !== line || !length) return;
      this.bubbleLeft = Math.max(3, length + 1.6);
      this.arrival?.talk(LINES[line], length);
    });
  }

  private showBubble(elapsed: number): void {
    const { soon, bubble, line } = this;
    if (soon && (soon.wait -= elapsed) <= 0) {
      this.soon = null;
      this.talk(soon.line);
    }
    this.bubbleLeft -= elapsed;
    const head = line && this.bubbleLeft > 0 && this.panel.hidden ? this.arrival!.headOf(LINES[line]) : null;
    bubble.hidden = !head;
    if (!head) return;
    const [w, high] = [bubble.offsetWidth, bubble.offsetHeight];
    const x = Math.min(innerWidth - w - 16, Math.max(16, head.x - w / 2));
    // Below the row at the top, and above the button at the bottom.
    const y = Math.min(innerHeight - high - 120, Math.max(78, head.y - high - 18));
    bubble.style.transform = `translate(${x}px, ${y}px)`;
    bubble.style.setProperty('--tail', `${Math.min(w - 26, Math.max(26, head.x - x))}px`);
  }

  private showStick(): void {
    const stick = this.arrival!.stick;
    this.ring.hidden = !stick;
    if (!stick) return;
    this.ring.style.transform = `translate(${stick.x}px, ${stick.y}px)`;
    (this.ring.firstElementChild as HTMLElement).style.transform = `translate(${stick.dx}px, ${stick.dy}px)`;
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
    const { skin, level, canvas, mode, settings } = this.o;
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
      this.arrival = new Arrival(skin, kind, level, this.drive.leg >= this.drive.level.stops, this.drive.level.weather, canvas, { hard: mode === 'hard', thumb: settings.walk === 'thumb' });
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
    this.goal.classList.add('says');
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
      // The first line waits for the words of the button that was just pressed.
      if (fresh && job.mode === 'walk' && job.count === 0) this.soon = { line: step.line, wait: job.index ? 0.7 : 1.1 };
      const act = () => {
        const answer = job.count ? undefined : ANSWERS[step.id];
        if (!press(job)) return;
        this.soon = null;
        if (answer) this.talk(answer);
      };
      if (job.mode === 'watch' && step.after) this.talk(step.after);
      this.task.replaceChildren(...(near ? [button(step.word, act, { class: 'red big act', quiet: true })] : []));
      if (job.mode === 'spray') this.say('Touch the fire!');
      else this.say(near || job.mode !== 'walk' ? '' : this.o.settings.walk === 'thumb' ? 'Slide your thumb to walk.' : 'Tap where to go.');
      this.task.hidden = !near;
    }
    if (this.idle > REMIND_SECONDS && job.mode !== 'watch') {
      this.idle = 0;
      if (job.mode !== 'act') this.talk(step.line);
    }
  }

  private async jobDone(): Promise<void> {
    this.task.hidden = true;
    this.hud.hidden = true;
    this.say('');
    sounds.win();
    this.soon = null;
    this.talk(this.arrival!.job.thanks);
    const mine = this.run;
    await new Promise((done) => setTimeout(done, THANKS_MS));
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
        this.goal.classList.remove('says');
        this.bubble.hidden = this.ring.hidden = true;
        this.line = null;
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
      this.drive = this.fresh();
      this.view = new DriveView(this.o.skin, this.o.level, this.drive.level.weather);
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
    void keepAwake(false);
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
