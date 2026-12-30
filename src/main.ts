import './style.css';
import { newDrive, step } from './drive.ts';
import { screenAngle, Steering } from './input/steering.ts';
import { FEEL, type Feel } from './input/tilt.ts';
import { View } from './scene.ts';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>('view');
const menu = el('menu');
const go = el<HTMLButtonElement>('go');
const pauseButton = el<HTMLButtonElement>('pause');
const notice = el('notice');
const hits = el('hits');
const readout = el('readout');

const view = new View(canvas);
const steering = new Steering(canvas);
const drive = newDrive();
let playing = false;
let screenLock: WakeLockSentinel | undefined;

async function play(): Promise<void> {
  go.disabled = true;
  const mode = await steering.start();
  go.disabled = false;
  steering.recentre();
  menu.hidden = true;
  pauseButton.hidden = false;
  notice.hidden = mode === 'tilt';
  notice.textContent = 'No tilt here. Hold the left or right side of the screen to steer.';
  playing = !document.hidden;
  if (!playing) return pause();
  // Tilting does not count as touching, so without this the screen would dim in the middle of a drive.
  try {
    screenLock = await navigator.wakeLock?.request('screen');
    if (!playing) void screenLock?.release();
  } catch {
    // Low power mode can refuse. The game still works.
  }
}

function pause(): void {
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

for (const input of document.querySelectorAll<HTMLInputElement>('input[name=feel]')) {
  input.addEventListener('change', () => (steering.feel = input.value as Feel));
}

let width = innerWidth;
let angle = screenAngle();
function resize(): void {
  view.resize(innerWidth, innerHeight);
  // The screen turned or the phone folded, so "straight ahead" is no longer right. GO sets it again.
  // Safari's toolbars change only the height, so they do not pause the game.
  if (playing && (innerWidth !== width || screenAngle() !== angle)) pause();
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
  // A long pause between frames must not jump the truck through a cone.
  if (playing) step(drive, steering.value, Math.min(elapsed, 0.05));
  view.draw(drive);
  hits.textContent = `Bumps: ${drive.hits}`;
  fps += (1 / elapsed - fps) * 0.05;
  sinceReadout += elapsed;
  if (sinceReadout > 0.2) {
    sinceReadout = 0;
    readout.textContent =
      `${steering.mode}  steer ${steering.value.toFixed(2)}  roll ${steering.roll.toFixed(0)}°  full at ${FEEL[steering.feel]}°\n` +
      `beta ${steering.beta.toFixed(0)}  gamma ${steering.gamma.toFixed(0)}  screen ${screenAngle()}°  ${innerWidth}x${innerHeight}  ${fps.toFixed(0)} fps`;
  }
  canvas.dataset.x = drive.x.toFixed(2);
  requestAnimationFrame(frame);
});
