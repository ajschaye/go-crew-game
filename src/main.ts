import './style.css';
import { WebGLRenderer } from 'three';
import { setSound } from './audio.ts';
import { screenAngle, Steering } from './input/steering.ts';
import { FEEL } from './input/tilt.ts';
import { Play } from './play.ts';
import { finish, load, type Player, store } from './save.ts';
import { grownUpScreen, levelScreen, pickScreen, pictureScreen, whoScreen } from './screens.ts';
import { Showroom } from './showroom.ts';
import type { SkinId } from './skins.ts';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const readout = document.getElementById('readout')!;
/** Add ?debug to the address to see the sensor readings. */
const debug = new URLSearchParams(location.search).has('debug');

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const save = load();
const steering = new Steering(canvas);
const showroom = new Showroom();
let play: Play | null = null;

function applySettings(): void {
  steering.feel = save.settings.feel;
  setSound(save.settings.sound);
}
applySettings();

function show(screen: HTMLElement, only: SkinId | null = null): void {
  play?.close();
  play = null;
  showroom.only = only;
  ui.replaceChildren(screen);
}

function who(): void {
  show(whoScreen(save, {
    play: (slot) => pick(save.players[slot]!),
    choose: (slot) => show(pictureScreen(save.players[slot ? 0 : 1]?.picture, {
      chosen(player) {
        save.players[slot] = player;
        store(save);
        pick(player);
      },
      back: who,
    })),
    grownUps: () => show(grownUpScreen(save, {
      changed() {
        store(save);
        applySettings();
      },
      back: who,
    })),
  }));
}

const pick = (player: Player): void => show(pickScreen(player, { pick: (skin) => levels(player, skin), back: who }));

const levels = (player: Player, skin: SkinId): void =>
  show(levelScreen(player, skin, { play: (level) => start(player, skin, level), back: () => pick(player) }), skin);

function start(player: Player, skin: SkinId, level: number): void {
  play?.close();
  play = new Play({
    skin, level, steering, ui, settings: save.settings,
    won() {
      finish(player, skin, level);
      store(save);
    },
    next: () => start(player, skin, level + 1),
    home: () => levels(player, skin),
  });
  void play.go();
}

let width = innerWidth;
let angle = screenAngle();
function resize(): void {
  renderer.setSize(innerWidth, innerHeight, false);
  // The screen turned or the phone folded, so "straight ahead" is no longer right. Go sets it again.
  // Safari's toolbars change only the height, so they do not pause the game.
  if (innerWidth !== width || screenAngle() !== angle) play?.pause();
  width = innerWidth;
  angle = screenAngle();
}
addEventListener('resize', resize);
screen.orientation?.addEventListener('change', resize);
document.addEventListener('visibilitychange', () => document.hidden && play?.pause());
resize();
who();

const still = matchMedia('(prefers-reduced-motion: reduce)');
let last = performance.now();
let fps = 60;
let sinceReadout = 1;
readout.hidden = !debug;
requestAnimationFrame(function frame(now) {
  const elapsed = Math.max(0.001, (now - last) / 1000);
  last = now;
  const aspect = innerWidth / innerHeight;
  if (play) {
    play.frame(renderer, elapsed, aspect);
    canvas.dataset.x = play.drive.x.toFixed(2);
  } else {
    showroom.draw(renderer, still.matches ? 0 : now / 1000, aspect);
  }
  fps += (1 / elapsed - fps) * 0.05;
  sinceReadout += elapsed;
  if (debug && sinceReadout > 0.2) {
    sinceReadout = 0;
    readout.textContent =
      `${steering.mode}  steer ${steering.value.amount.toFixed(2)}  lean ${steering.lean.toFixed(0)}°  full at ${FEEL[steering.feel]}°\n` +
      `beta ${steering.beta.toFixed(0)}  gamma ${steering.gamma.toFixed(0)}  screen ${screenAngle()}° used ${steering.angle}°  ${innerWidth}x${innerHeight}  ${fps.toFixed(0)} fps`;
  }
  requestAnimationFrame(frame);
});
