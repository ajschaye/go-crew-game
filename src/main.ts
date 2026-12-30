import './style.css';
import { newDrive, step } from './drive.ts';
import { screenAngle, Steering } from './input/steering.ts';
import { FEEL, type Feel } from './input/tilt.ts';
import { loadFeel, saveFeel } from './settings.ts';
import { View } from './scene.ts';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>('view');
const menu = el('menu');
const go = el<HTMLButtonElement>('go');
const pauseButton = el<HTMLButtonElement>('pause');
const notice = el('notice');
const hits = el('hits');
const readout = el('readout');
const dot = el('dot');

const view = new View(canvas);
const steering = new Steering(canvas);
const drive = newDrive();
let playing = false;
/** Changes whenever a drive is started or paused, so a start that was interrupted knows to stop. */
let run = 0;
let screenLock: WakeLockSentinel | undefined;

const STRAIGHT_MS = 1200;
const NO_TILT = 'No tilt here. Hold the left or right side of the screen to steer.';

function say(text: string): void {
  notice.textContent = text;
  notice.hidden = !text;
}

async function play(): Promise<void> {
  go.disabled = true;
  await steering.start();
  go.disabled = false;
  if (document.hidden) return;
  const mine = ++run;
  menu.hidden = true;
  pauseButton.hidden = false;
  if (steering.mode === 'tilt') {
    // The device is often tipped by the tap on GO, so straight ahead is measured just after it.
    say('Hold it straight...');
    while (!(await steering.centreOver(STRAIGHT_MS))) {
      if (mine !== run) return;
      say('Lift the screen up to face you.');
    }
    if (mine !== run) return;
    say('GO!');
    setTimeout(() => mine === run && say(''), 700);
  } else {
    say(NO_TILT);
  }
  playing = true;
  // Tilting does not count as touching, so without this the screen would dim in the middle of a drive.
  try {
    screenLock = await navigator.wakeLock?.request('screen');
    if (!playing) void screenLock?.release();
  } catch {
    // Low power mode can refuse. The game still works.
  }
}

function pause(): void {
  run++;
  say('');
  playing = false;
  menu.hidden = false;
  pauseButton.hidden = true;
  steering.releaseAll();
  void screenLock?.release();
  screenLock = undefined;
}

go.addEventListener('click', () => void play());
pauseButton.addEventListener('click', pause);
document.addEventListener('visibilitychange', () => document.hidden && pause());

steering.feel = loadFeel();
for (const input of document.querySelectorAll<HTMLInputElement>('input[name=feel]')) {
  input.checked = input.value === steering.feel;
  input.addEventListener('change', () => {
    steering.feel = input.value as Feel;
    saveFeel(steering.feel);
  });
}

let width = innerWidth;
let angle = screenAngle();
function resize(): void {
  view.resize(innerWidth, innerHeight);
  // The screen turned or the phone folded, so "straight ahead" is no longer right. GO sets it again.
  // Safari's toolbars change only the height, so they do not pause the game.
  if (menu.hidden && (innerWidth !== width || screenAngle() !== angle)) pause();
  width = innerWidth;
  angle = screenAngle();
}
addEventListener('resize', resize);
screen.orientation?.addEventListener('change', resize);
resize();

pauseButton.hidden = true;
let last = performance.now();
let fps = 60;
let sinceReadout = 1;
requestAnimationFrame(function frame(now) {
  const elapsed = Math.max(0.001, (now - last) / 1000);
  last = now;
  const steer = steering.value;
  // The sensor can start late. Tilt takes over as soon as it does.
  if (steering.mode === 'tilt' && notice.textContent === NO_TILT) say('');
  // A long pause between frames must not jump the truck through a cone.
  if (playing) step(drive, steer, Math.min(elapsed, 0.05));
  view.draw(drive);
  dot.style.left = `${50 + steer.amount * 50}%`;
  hits.textContent = `Bumps: ${drive.hits}`;
  fps += (1 / elapsed - fps) * 0.05;
  sinceReadout += elapsed;
  if (sinceReadout > 0.2) {
    sinceReadout = 0;
    readout.textContent =
      `${steering.mode}  steer ${steer.amount.toFixed(2)}  lean ${steering.lean.toFixed(0)}°  full at ${FEEL[steering.feel]}°\n` +
      `beta ${steering.beta.toFixed(0)}  gamma ${steering.gamma.toFixed(0)}  screen ${screenAngle()}° used ${steering.angle}°  ${innerWidth}x${innerHeight}  ${fps.toFixed(0)} fps`;
  }
  canvas.dataset.x = drive.x.toFixed(2);
  requestAnimationFrame(frame);
});
