import { insideTunnel, contactSound } from './road.ts';
import { symbols, demonstrations, tasks } from './routes.ts';
import { graduation } from './insignia.ts';
import { Wayfinder } from './wayfinder.ts';
import { matchingButtons } from './guidance.ts';
import { carX } from './traffic.ts';
import { action } from './controls.ts';
import { Highlights } from './replay.ts';
import { radio } from './audio.ts';
import { type Trip, routes, calm } from './crew.ts';
import { startDrive, callFor, rescueCount, bagTag, tags } from './missions.ts';
import type { WebGLRenderer } from 'three';
import { Arrival } from './arrival.ts';
import { loadPeople } from './assets.ts';
import { ambience, quiet, sounds, speak, speechLeft } from './audio.ts';
import { keepAwake } from './awake.ts';
import { button, h, heading } from './dom.ts';
import { type Drive, leaveStop, step } from './drive.ts';
import type { Steering } from './input/steering.ts';
import { current, press, type StepId } from './job.ts';
import { type Mode } from './levels.ts';
import { type Line, LINES } from './phrases.ts';
import type { Settings } from './save.ts';
import { DriveView } from './scene.ts';
import { LEVELS, SKINS, type SkinId, STOPS } from './skins.ts';

const STRAIGHT_MS = 1200;
const FADE_MS = 350;
/** Long enough to hear somebody say thank you. */
const THANKS_MS = 2800;
/** Say again what to do when nothing has happened for this long. */
const REMIND_SECONDS = 9;
/** What the crew member answers when the work begins. */
const ANSWERS: Partial<Record<StepId, Line>> = {
  open: 'Got it!',
  tool: 'Got it!',
  hose: 'Got it!',
  tank: 'Got it!',
  save: 'On my way!',
  off: 'Okay!',
  ramp: 'Okay!',
  on: 'Okay!',
};
const NO_TILT = 'No tilt here. Hold the left or right side of the screen to steer.';

type Options = {
  skin: SkinId;
  picture: import('./save.ts').Picture;
  level: number;
  mode: Mode;
  settings: Settings;
  steering: Steering;
  ui: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Seconds that one frame may make up for. More than a blink only where the picture does not matter. */
  catchUp: number;
  trip?: Trip;
  team?: [string, string];
  driver?: (leg: number) => void;
  won: (result: {
    clean: boolean;
    bonus: boolean;
    night: boolean;
    photo?: string;
    fires: number;
    flights: number;
    people: number;
  }) => void;
  next: () => void;
  home: () => void;
};

/** One visit to a level: getting ready, driving, the stops, pausing, and the end. */
export class Play {
  drive: Drive;
  /** The scene at a stop, while there is one. */
  arrival: Arrival | null = null;
  get phaseName() {
    return this.o.skin;
  }
  private o: Options;
  private view: DriveView;
  private memories = new Highlights();
  private firstThree = 0;
  private get challenge() {
    return this.o.mode === 'hard' && !this.noLoss;
  }
  private score = { people: 0, flights: 0, fires: 0 };
  private lastRoad = -1;
  private lastContact = -1;
  private lastAmbient = -1;
  private gear = 0;
  private lastRain = 0;
  private quick = false;
  /** Seconds a frame takes, on average. Recording stops first when the device is struggling. */
  private pace = 1 / 60;
  private viewButton: HTMLButtonElement;
  private deck = h('div', { class: 'dashboard' });
  private controls = h('div', { class: 'on-road' });
  private get tour() {
    return this.o.trip?.activity === 'tour';
  }
  private get noLoss() {
    return this.tour || this.o.trip?.activity === 'practice';
  }
  private driving = false;
  /** Changes whenever the drive starts or stops, so a start that was interrupted knows to give up. */
  private run = 0;
  private toldGoal = false;
  private notice = h('p', { class: 'notice' });
  private lives = h('output', { class: 'status lives' });
  private route = h('button', { class: 'trip-map', label: 'My route' });
  private routeLeg = 0;
  private itinerary() {
    if (this.tour || this.routeLeg === this.drive.leg) return;
    this.routeLeg = this.drive.leg;
    const { skin, level, trip } = this.o;
    const calls = Array.from({ length: this.drive.level.stops }, (_, i) => callFor(skin, level, i + 1, trip));
    const place = routes[skin][level - 1]!;
    const request = calls.map((k) => STOPS[k]).join(' · ');
    this.route.onclick = () => radio(place + '. ' + request);
    this.route.replaceChildren(
      h('b', {}, place),
      ...calls.map((k, i) =>
        h(
          'span',
          { class: i + 1 === this.drive.leg ? 'here' : i + 1 < this.drive.leg ? 'visited' : '' },
          i + 1 < this.drive.leg ? '✓' : tasks[k],
        ),
      ),
    );
  }
  private goal = h('output', { class: 'status goal' });
  private hud: HTMLElement;
  private pointer = new Wayfinder(() => this.walkToCircle());
  private zoom = h('button', { class: 'scene-zoom', label: 'Zoom out' }, h('span', {}), h('b', {}, 'Zoom out'));
  private walkToCircle() {
    const scene = this.arrival;
    if (!scene?.active || scene.extra.waiting(scene.job) || scene.job.mode !== 'walk' || scene.isNear()) return;
    const step = current(scene.job);
    if (step && !step.aboard) scene.job.to = { ...step.at };
  }
  private updateZoom() {
    const wide = !!this.arrival?.wide;
    const name = wide ? 'Zoom in' : 'Zoom out';
    this.zoom.setAttribute('aria-label', name);
    this.zoom.classList.toggle('wide', wide);
    this.zoom.lastElementChild!.textContent = name;
  }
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
    this.view = new DriveView(o.skin, o.level, this.drive.level.weather, false, this.o.trip);
    this.notice.setAttribute('role', 'status');
    this.notice.onclick = () => {
      if (this.notice.textContent) radio(this.notice.textContent);
    };
    this.zoom.type = 'button';
    this.zoom.onclick = () => {
      if (!this.arrival?.active) return;
      this.arrival.wide = !this.arrival.wide;
      this.updateZoom();
      sounds.tap();
    };
    this.hud = h(
      'div',
      { class: 'hud' },
      h('div', { class: 'scene-info' }, this.lives, this.zoom),
      this.goal,
      button('Stop', () => this.pause(), { class: 'red' }),
    );
    const view = (this.viewButton = action(
      'View',
      () => {
        this.view.cockpit = !this.view.cockpit;
        this.deck.hidden = !this.view.cockpit;
        view.setAttribute('aria-pressed', String(this.view.cockpit));
      },
      'chip',
      '👀',
    ));
    this.deck.classList.add(o.skin);
    this.deck.hidden = true;
    this.deck.append(h('b', {}, 'GO CREW'), h('output', {}));
    this.controls.append(
      view,
      ...(this.tour ? [] : [this.route]),
      action(o.skin === 'truck' ? 'Horn' : 'Chime', o.skin === 'truck' ? sounds.horn : sounds.chime, 'chip', '📣'),
    );
    this.task = h('div', { class: 'task' });
    this.task.hidden = true;
    this.bubble.type = 'button';
    this.bubble.hidden = this.ring.hidden = true;
    // A tap on the words says them again.
    this.bubble.addEventListener('click', () => this.line && this.talk(this.line));
    this.goal.tabIndex = 0;
    this.goal.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.goal.click();
      }
    };
    this.goal.addEventListener('click', () => {
      if (!this.arrival) {
        radio(this.tour ? (this.goal.textContent ?? '') : this.drive.tanks + ' of ' + this.drive.level.tanks);
        return;
      }
      const step = this.arrival && current(this.arrival.job);
      if (this.arrival?.extra.waiting(this.arrival.job)) radio(this.goal.textContent ?? '');
      else if (step) {
        void speak(step.word);
        if (this.arrival.isNear()) this.arrival.showHow(step.id);
      }
    });
    o.ui.replaceChildren(
      this.curtain,
      this.ring,
      this.deck,
      this.controls,
      this.bubble,
      this.pointer.layer,
      this.hud,
      this.task,
      this.notice,
      this.panel,
    );
    // They are large, so they are fetched while the child is driving.
    void loadPeople().catch(() => {});
    this.say('');
  }

  private fresh = (): Drive => startDrive(this.o.skin, this.o.level, this.o.mode, this.o.trip);

  /** Call this straight from a tap, because iOS only asks for tilt permission then. */
  async go(): Promise<void> {
    const { steering, skin } = this.o;
    if (this.drive.phase === 'stopped') {
      void this.arrive();
      return;
    }
    this.o.driver?.(this.drive.leg);
    this.controls.hidden = false;
    // The view stays as the child left it, also after a stop.
    this.deck.hidden = !this.view.cockpit;
    this.viewButton.setAttribute('aria-pressed', String(this.view.cockpit));
    const mine = ++this.run;
    this.panel.hidden = true;
    this.hud.hidden = false;
    this.itinerary();
    this.say('Get ready...');
    if (!this.toldGoal) {
      if (skin === 'truck') sounds.dispatch();
      else sounds.start();
      const call = callFor(skin, this.o.level, this.drive.leg, this.o.trip);
      const intro = this.tour
        ? 'Free ride'
        : skin === 'plane'
          ? 'Flying to ' + routes.plane[this.o.level - 1]!
          : this.o.level === 1 && call === 'fire'
            ? 'Go Crew! Fire at the bakery!'
            : STOPS[call] + ' · ' + routes.truck[this.o.level - 1]!;
      this.say(intro);
      radio(intro);
    }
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
    if (this.toldGoal) void speak('Go!');
    else if (!this.tour)
      setTimeout(() => {
        if (this.driving && mine === this.run && this.drive.stopAt === null) void speak(SKINS[skin].collect);
      }, 2150);
    if (!this.toldGoal) {
      setTimeout(() => {
        if (this.run !== mine || !this.driving || this.drive.stopAt !== null) return;
        const place = routes[skin][this.o.level - 1]!;
        const call = callFor(skin, this.o.level, this.drive.leg, this.o.trip);
        const title = this.tour
          ? 'Free ride'
          : call === 'fire' && this.o.level === 1
            ? 'Fire at the bakery!'
            : STOPS[call] + ' · ' + place;
        // Keep the steering instruction in place until the first gesture.
        if (this.notice.textContent !== NO_TILT) this.tell(title, mine);
        if (this.challenge && this.drive.leg === 1) radio('Try to collect the first three in a row!');
      }, 3900);
    }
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
    const centre = !arrival && this.o.steering.mode === 'tilt' ? [action('Recenter & go', again, 'chip', '🎯')] : [];
    this.ask([heading('Stopped'), button('Go!', again, { class: 'red big' }), ...centre, this.homeButton()]);
  }

  /** Leaves the level for good. */
  close(): void {
    this.stop();
    this.arrival?.close();
    this.arrival = null;
    this.o.ui.classList.remove('at-stop');
    quiet();
    this.memories.dispose();
    this.view.dispose();
  }

  /** For a device that is too slow to draw shadows. */
  dropShadows(): void {
    this.view.dropShadows();
    this.arrival?.dropShadows();
  }
  restoreShadows(): void {
    this.view.restoreShadows();
    this.arrival?.restoreShadows();
  }

  frame(renderer: WebGLRenderer, seconds: number, elapsed: number, aspect: number): void {
    const { steering, settings, catchUp } = this.o;
    this.pace += (Math.min(elapsed, 0.2) - this.pace) * 0.04;
    const film = this.pace < 1 / 27;
    this.hum(seconds);
    if (this.driving) {
      const truck = this.o.skin === 'truck',
        d = this.drive;
      if (!truck && d.distance - d.legStart > 3 && d.distance - d.legStart < 18) sounds.takeoff();
      if (truck && Math.floor(d.speed / 7) > this.gear) sounds.gear();
      this.gear = Math.floor(d.speed / 7);
      const contact = truck ? contactSound(d.x, d.distance, d.level.weather === 'rain') : 0;
      const seam = contact === 2 && this.lastContact !== 2;
      this.lastContact = contact;
      if ((seam || seconds > this.lastRoad) && d.speed > 0.5) {
        if (truck) sounds.roll(contact);
        else sounds.rush(d.distance - d.legStart < 45 ? 0.16 : 0.045);
        this.lastRoad = seconds + (truck ? 0.66 : 1);
      }
      if (seconds > this.lastAmbient) {
        if (truck) sounds.city();
        if (truck && d.level.weather === 'day') sounds.birds();
        sounds.rush(0.025);
        this.lastAmbient = seconds + 7.2;
      }
    }
    if (this.drive.level.weather === 'rain' && seconds - this.lastRain > 1 && this.panel.hidden) {
      sounds.rain();
      this.lastRain = seconds;
    }
    if (this.arrival) {
      const scene = this.arrival;
      const dt = this.panel.hidden ? Math.min(elapsed, Math.min(catchUp, 0.25)) : 0;
      const fast = scene.active && scene.job.mode === 'watch' ? (this.quick ? 7 : scene.job.kind === 'airport' ? 1.85 : 1) : 1;
      for (let i = 1; i < fast; i++) scene.advance(seconds, dt * Math.min(1, fast - i));
      scene.frame(renderer, seconds, dt, aspect);
      if (dt > 0 && (scene.active || scene.job.mode === 'done'))
        this.memories.capture(this.o.canvas, seconds, renderer.info.render.frame, film, !film);
      this.guide(elapsed);
      scene.pointToCircle(this.pointer);
      this.showBubble(elapsed);
      this.showStick();
      return;
    }
    // The sensor can start late. Tilt takes over as soon as it does.
    if (this.notice.textContent === NO_TILT && (steering.mode === 'tilt' || Math.abs(steering.value.amount) > 0.05)) this.say('');
    if (this.driving) {
      const { drive } = this;
      // A long pause between frames must not jump the vehicle through another.
      let stopped = false;
      for (let left = Math.min(elapsed, catchUp); left > 0 && !stopped; left -= 0.05) {
        if (
          this.challenge &&
          this.firstThree >= 0 &&
          this.firstThree < 3 &&
          drive.traffic.tanks.some((t) => !t.got && t.at < drive.distance - 2.61)
        )
          this.firstThree = -1;
        const now = step(drive, steering.value, Math.min(left, 0.05));
        if (now.hit) {
          sounds.bump();
          if (!calm()) this.lives.animate([{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 250);
        }
        if (now.tank) {
          if (this.challenge && this.firstThree >= 0 && this.firstThree < 3) this.firstThree++;
          sounds.tank();
          if (!this.tour && !calm()) this.goal.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 310);
        }
        if (now.full) {
          const call = callFor(this.o.skin, this.o.level, drive.leg, this.o.trip);
          if (call === 'rescue') radio('Up here! I’m on the balcony!');
          else void speak(STOPS[call]);
          this.tell(STOPS[call] + '  •  ' + routes[this.o.skin][this.o.level - 1], this.run);
        }
        stopped = now.stopped || (!this.noLoss && !!settings.hits && drive.hits >= settings.hits);
      }
      if (!this.noLoss && settings.hits && drive.hits >= settings.hits) this.lose();
      else if (stopped) void this.arrive();
    }
    this.showStatus();
    this.view.draw(renderer, this.drive, seconds, aspect);
    if (this.driving && !this.tour && this.drive.time < 4)
      this.memories.capture(this.o.canvas, seconds, renderer.info.render.frame, false, !film);
    if (!this.deck.hidden)
      set(
        this.deck.lastElementChild as HTMLElement,
        Math.round(this.drive.speed * (this.o.skin === 'truck' ? 2.24 : 12)) + (this.o.skin === 'truck' ? ' MPH' : ' KT'),
      );
  }

  /** The siren is on for the whole drive, and stays on, further away, while the crew works. */
  private hum(seconds: number): void {
    const { skin } = this.o;
    const truck = skin === 'truck';
    const { arrival, drive, driving } = this;
    // Nothing but the engine while a panel asks something.
    const waiting = !this.panel.hidden;
    if (arrival) ambience({ tune: 'stop', siren: truck && !waiting ? 0.16 : 0, engine: { kind: skin, speed: 0, loud: 0.4 } }, seconds);
    else
      ambience(
        {
          tune: waiting ? null : skin,
          siren: truck && !waiting ? 1 : 0,
          enclosed: truck && insideTunnel(this.o.level, drive.distance),
          engine: {
            kind: skin,
            speed: driving ? Math.min(1, drive.speed / 28) : 0,
            loud: waiting ? 0.4 : truck ? 1 : drive.distance - drive.legStart < 45 ? 1.3 : 0.67,
          },
        },
        seconds,
      );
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
    // A lingering speech button over a window would eat the first touch of the hose.
    const canRead = this.panel.hidden && this.arrival!.job.mode !== 'spray';
    const head = line && this.bubbleLeft > 0 && canRead ? this.arrival!.headOf(LINES[line]) : null;
    bubble.hidden = !head;
    if (!head) return;
    const [w, high] = [bubble.offsetWidth, bubble.offsetHeight];
    let x = Math.min(innerWidth - w - 16, Math.max(16, head.x - w / 2));
    // Below the row at the top, and above the button at the bottom.
    let y = Math.min(innerHeight - high - 120, Math.max(78, head.y - high - 18));
    if (!this.pointer.layer.hidden) {
      const arrow = this.pointer.button.getBoundingClientRect();
      if (arrow.left < x + w + 8 && arrow.right > x - 8 && arrow.top < y + high + 18 && arrow.bottom > y - 8) {
        const above = arrow.top - high - 22;
        const below = arrow.bottom + 8;
        if (above >= 76) y = above;
        else if (below + high < innerHeight - 100) y = below;
        else {
          bubble.hidden = true;
          return;
        }
      }
    }
    // Touch browsers may direct even a near miss to the speech button.
    // Reserve a finger-width margin around the tool, including the bubble tail.
    const target = this.arrival!.toolPoint();
    if (target && target.x > x - 90 && target.x < x + w + 90 && target.y > y - 90 && target.y < y + high + 105) {
      if (target.y - high - 105 >= 78) y = target.y - high - 105;
      else if (target.x + w + 106 <= innerWidth) x = target.x + 90;
      else if (target.x - w - 106 >= 0) x = target.x - w - 90;
      else if (target.y + 90 + high < innerHeight - 110) y = target.y + 90;
      else {
        bubble.hidden = true;
        return;
      }
    }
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
    const {
      drive,
      o: { settings, level, skin },
    } = this;
    if (this.tour) {
      set(this.lives, 'Free ride');
      set(this.goal, Math.round(drive.distance) + ' m');
      return;
    }
    const hearts = settings.hits ? '❤️'.repeat(Math.max(0, settings.hits - drive.hits)) : '';
    set(this.lives, [`Level ${level}`, hearts, settings.timer ? `⏱ ${Math.floor(drive.time)}` : ''].filter(Boolean).join('  '));
    const need = drive.level.tanks;
    const have = Math.min(need, drive.tanks);
    const ahead = drive.traffic.tanks.find((t) => !t.got && t.at > drive.distance + 2 && t.at - drive.distance < 68);
    const danger = drive.traffic.cars.some(
      (car) =>
        !car.hit &&
        car.meet - drive.distance > 4 &&
        car.meet - drive.distance < drive.speed * 1.5 &&
        Math.abs(carX(car, car.meet) - drive.x) < 1.82,
    );
    const guide = danger ? '⚠' : ahead ? (ahead.x < drive.x - 1.4 ? '◀' : ahead.x > drive.x + 1.4 ? '▶' : '▲') : '';
    if (this.goal.dataset.guide !== guide) this.goal.dataset.guide = guide;
    const stops = drive.level.stops > 1 ? `  Stop ${drive.leg} of ${drive.level.stops}` : '';
    const target = this.challenge && this.firstThree >= 0 && drive.leg === 1 ? '  🎯' + this.firstThree + '/3' : '';
    set(this.goal, `${SKINS[skin].tank} ${'●'.repeat(have)}${'○'.repeat(need - have)}${stops}${target}`);
    this.goal.style.setProperty('--fill', (have / need) * 100 + '%');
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
    const kind = callFor(skin, level, this.drive.leg, this.o.trip);
    this.controls.hidden = this.deck.hidden = true;
    if (skin === 'truck') {
      sounds.brake();
      void speak(STOPS[kind]);
    } else radio('Welcome to ' + routes.plane[this.o.level - 1] + '. Ground crew ready.');
    this.hud.hidden = true;
    const mine = this.run;
    const there = await this.behindCurtain(async () => {
      for (;;) {
        try {
          await loadPeople();
          break;
        } catch {
          this.curtain.classList.remove('shut');
          this.ask([heading('Get ready!'), h('p', {}, 'Check your connection. Trying again…'), this.homeButton()]);

          await new Promise((done) => setTimeout(done, 2000));
          if (mine !== this.run) return;
        }
      }
      if (mine !== this.run) return;
      this.say('');
      this.panel.hidden = true;
      this.arrival = new Arrival(skin, kind, level, this.drive.leg >= this.drive.level.stops, this.drive.level.weather, canvas, {
        hard: mode === 'hard' && this.o.trip?.activity !== 'practice',
        thumb: settings.walk === 'thumb',
        walkButton: this.pointer.button,
        activity: this.o.trip?.activity,
        season: this.o.trip?.season,
        leg: this.drive.leg,
      });
    });
    if (!there) return;
    const { control } = SKINS[skin];
    const partner = this.o.trip?.activity === 'team';
    if (partner) radio('Your turn! Pass it to your partner.');
    this.ask(
      [
        heading(STOPS[kind]),
        ...(partner ? [h('p', {}, (this.o.team?.[this.drive.leg % 2] ?? '🤝') + ' Your turn!')] : []),
        button(
          control,
          () => {
            this.panel.hidden = true;
            this.control();
          },
          { class: 'red big' },
        ),
      ],
      true,
    );
  }

  /** Lets the child walk the crew member. */
  private control(): void {
    void keepAwake(true);
    this.arrival!.active = true;
    this.o.ui.classList.add('at-stop');
    this.hud.hidden = false;
    this.taskWord = '';
    this.idle = 0;
    this.goal.classList.add('says');
    this.updateZoom();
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
    this.goal.removeAttribute('aria-label');
    set(this.lives, this.o.trip?.activity === 'practice' ? 'Practice' : `Level ${this.o.level}`);
    if (!step && !arrival.extra.waiting(job)) {
      arrival.active = false;
      void this.jobDone();
      return;
    }
    if (arrival.extra.waiting(job)) {
      if (this.taskWord !== 'extra ' + job.index + ' ' + arrival.extra.sequence) {
        this.soon = null;
        this.taskWord = 'extra ' + job.index + ' ' + arrival.extra.sequence;
        const bonus = arrival.extra.choices(job);
        set(this.goal, bonus.title);
        this.task.replaceChildren(bonus.group);
        this.task.hidden = false;
        this.say('');
      }
      return;
    }
    if (!step) return;
    const near = arrival.isNear();
    const key = `${job.index} ${job.mode} ${near} ${job.count}`;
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
      arrival.activate = near ? act : undefined;
      if (job.mode === 'watch' && step.after) this.talk(step.after);
      this.quick = false;
      const sort = job.hard && (step.id === 'bags' || step.id === 'load');
      this.task.replaceChildren(...(near ? [button(step.word, act, { class: 'red big act', quiet: true, label: step.word })] : []));
      if (near) (this.task.firstElementChild as HTMLElement).dataset.tool = symbols[step.id];
      if (near && sort) {
        const goal = bagTag(job);
        set(this.goal, '🧳 ' + goal + ' → ?');
        this.task.replaceChildren(matchingButtons(tags, goal, act));
      }
      if (job.mode === 'watch') {
        this.task.replaceChildren(
          h(
            'div',
            { class: 'watch' },
            action(
              'Fast forward',
              () => {
                this.quick = true;
                this.task.hidden = true;
              },
              'chip',
              '»',
            ),
            ...(job.kind === 'rescue'
              ? [
                  action('Bucket view', () => {
                    arrival.bucketView = !arrival.bucketView;
                  }),
                ]
              : []),
          ),
        );
      }
      if (job.mode === 'spray') this.say('Touch the fire!');
      else
        this.say(
          near || job.mode !== 'walk' ? '' : this.o.settings.walk === 'thumb' ? 'Slide your thumb to walk.' : 'Tap where to go.',
        );
      this.task.hidden = !near && job.mode !== 'watch';
      if (!near && job.mode === 'walk' && !step.aboard) {
        this.task.hidden = false;
        this.task.replaceChildren(action('Walk here', () => this.walkToCircle(), 'chip', '👣'));
        this.say('');
      }
    }
    if (this.idle > REMIND_SECONDS && job.mode !== 'watch') {
      this.idle = 0;
      if (job.mode === 'walk' && !near) {
        radio('Tap Walk here. Follow the yellow arrow.');
        this.task.querySelector('button')?.classList.add('show-me');
      } else if (job.mode === 'spray') radio('Hold your finger on a flame until the check appears.');
      else if (job.mode === 'walk') {
        const choices = this.task.querySelectorAll('button');
        if (choices.length === 1) choices[0]!.classList.add('show-me');
        if (choices.length === 1) {
          arrival.showHow(step.id);
          radio(demonstrations[step.id]);
        } else this.talk(step.line);
      }
    }
  }

  private async jobDone(): Promise<void> {
    this.task.hidden = true;
    this.hud.hidden = true;
    this.say('');
    void keepAwake(false);
    sounds.win();
    this.soon = null;
    const mine = this.run;
    // Let the last line of the job finish before the thank-you.
    const wait = Math.min(2.5, speechLeft());
    if (wait > 0.2) await new Promise((done) => setTimeout(done, wait * 1000));
    if (mine !== this.run) return;
    const { job } = this.arrival!;
    this.score.fires += job.fires.length;
    this.score.people += rescueCount(job) + (this.o.trip?.activity === 'family' ? 2 : 0);
    if (job.kind === 'airport') this.score.flights++;
    if (job.kind === 'fire' && this.o.level === 1) {
      const thanks = 'You saved my bakery! Thank you, Go Crew!';
      this.say(thanks);
      this.line = null;
      radio(thanks);
    } else this.talk(job.thanks);
    await new Promise((done) => setTimeout(done, THANKS_MS));
    if (mine !== this.run) return;
    this.say('');
    this.memories.cut();
    leaveStop(this.drive);
    if (this.drive.phase === 'finished') {
      this.win();
      return;
    }
    this.toldGoal = false;
    this.ask(
      [
        heading('Good job!'),
        ...(this.o.team
          ? [
              h(
                'p',
                {},
                this.o.team[(this.drive.leg - 1) % 2] + (this.o.skin === 'plane' ? ' Take the controls!' : ' Take the wheel!'),
              ),
            ]
          : []),
        button(
          'Go!',
          async () => {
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
          },
          { class: 'red big' },
        ),
      ],
      true,
    );
  }

  private win(): void {
    sounds.win();
    this.o.won({
      ...this.score,
      bonus: this.firstThree === 3,
      photo: this.memories.photo,
      clean: this.o.trip?.activity !== 'practice' && !this.drive.hits,
      night: this.drive.level.weather === 'night',
    });
    const shown = this.o.settings.timer ? `You did it! ${Math.round(this.drive.time)} seconds` : 'You did it!';
    const next = !this.o.trip && this.o.level < LEVELS ? [button('Next', this.o.next, { class: 'red big' })] : [];
    const award =
      this.o.level === 10 && !this.o.trip
        ? '🎓 Go Crew graduate!'
        : this.drive.hits || this.o.trip?.activity === 'practice'
          ? '🏅 Mission complete!'
          : '🏆 No hits!';
    this.ask([
      heading('You did it!', shown),
      ...(this.o.level === 10 && !this.o.trip ? [graduation(this.o.picture, this.o.skin, this.o.mode === 'hard')] : []),
      h('p', { class: 'medal' }, award + (this.firstThree === 3 ? '  🎯 First three in a row!' : '')),
      ...next,
      ...(this.memories.photo ? [action('Replay', () => this.memories.show(this.o.ui), 'chip', '▶')] : []),
      this.homeButton(),
    ]);
    radio(
      this.o.skin === 'plane'
        ? this.o.level === 10
          ? 'You earned your wings!'
          : ['Great flying, Captain!', 'Smooth landing, Captain!', 'Everyone got there safely!'][this.o.level % 3]!
        : ['You brought everyone home!', 'What a team!', 'Well done, firefighter!'][this.o.level % 3]!,
    );
  }

  private lose(): void {
    this.stop();
    const { miss } = SKINS[this.o.skin];
    const again = button(
      'Try again',
      () => {
        this.view.dispose();
        this.deck.hidden = true;
        this.firstThree = 0;
        this.score = { people: 0, flights: 0, fires: 0 };
        this.memories.dispose();
        this.memories = new Highlights();
        this.drive = this.fresh();
        this.view = new DriveView(this.o.skin, this.o.level, this.drive.level.weather, false, this.o.trip);
        void this.go();
      },
      { class: 'red big' },
    );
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
    this.memories.cut();
    this.pointer.hide();
    if (this.arrival) this.arrival.active = false;
    this.task.hidden = true;
    this.driving = false;
    this.controls.hidden = true;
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
