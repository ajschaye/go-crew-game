import './style.css';
import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { loadDrive, loadHeroes } from './assets.ts';
import { loadVoice, setMusic, setSound } from './audio.ts';
import { screenAngle, Steering } from './input/steering.ts';
import { FEEL } from './input/tilt.ts';
import { Little } from './little.ts';
import { Play } from './play.ts';
import { finish, load, type Player, store } from './save.ts';
import { grownUpScreen, levelScreen, loadingScreen, pickScreen, pictureScreen, setupScreen, whoScreen } from './screens.ts';
import { Showroom } from './showroom.ts';
import type { SkinId } from './skins.ts';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const readout = document.getElementById('readout')!;
/** Add ?debug to the address to see the sensor readings. */
const query = new URLSearchParams(location.search);
const debug = query.has('debug');
const COARSEST = 0.6;

const renderer = new WebGLRenderer({ canvas, antialias: true });
let sharpness = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(sharpness);
renderer.toneMapping = NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const save = load();
const steering = new Steering(canvas);
const showroom = new Showroom();
let play: Play | Little | null = null;
/** For the browser tests, which run on machines without a graphics chip. The game runs at full speed but is hardly drawn. */
const coarse = query.has('coarse');
const catchUp = coarse ? 1 : 0.05;

function applySettings(): void {
  steering.feel = save.settings.feel;
  setMusic(save.settings.music);
  setSound(save.settings.sound);
}
applySettings();

function show(screen: HTMLElement, only: SkinId | null = null): void {
  asked++;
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
    little: () => show(pickScreen(null, { pick: (skin) => void startLittle(skin), back: who })),
    grownUps: () => show(grownUpScreen(save, {
      changed() {
        store(save);
        applySettings();
      },
      setup,
      back: who,
    })),
  }));
}

function setup(): void {
  show(setupScreen(() => {
    save.settings.seenSetup = true;
    store(save);
    who();
  }));
}

const pick = (player: Player): void => show(pickScreen(player, { pick: (skin) => levels(player, skin), back: who }));

const levels = (player: Player, skin: SkinId): void =>
  show(levelScreen(player, skin, { play: (level) => void start(player, skin, level), back: () => pick(player) }), skin);

/** Tries again until the internet is back. */
async function keepTrying(get: () => Promise<unknown>): Promise<void> {
  for (;;) {
    try {
      await get();
      return;
    } catch {
      await new Promise((done) => setTimeout(done, 2000));
    }
  }
}

let ready = false;
/** The last level that was asked for, so that an earlier one still loading does not start. */
let asked = 0;
/** True once everything for a drive is here, unless the player has gone elsewhere meanwhile. */
async function fetched(skin: SkinId): Promise<boolean> {
  const mine = ++asked;
  if (!ready) {
    show(loadingScreen(), skin);
    asked = mine;
    await keepTrying(loadDrive);
    ready = true;
  }
  return mine === asked;
}

async function startLittle(skin: SkinId): Promise<void> {
  if (!(await fetched(skin))) return;
  play?.close();
  play = new Little({ skin, steering, ui, canvas, catchUp, home: who });
  void play.go();
}

async function start(player: Player, skin: SkinId, level: number): Promise<void> {
  if (!(await fetched(skin))) return;
  play?.close();
  play = new Play({
    skin, level, mode: player.mode, steering, ui, canvas, catchUp, settings: save.settings,
    won() {
      finish(player, skin, level);
      store(save);
    },
    next: () => void start(player, skin, level + 1),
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
void keepTrying(loadHeroes).then(() => {
  showroom.fill();
  // The rest comes while the child picks a game.
  void loadDrive().catch(() => {});
});
addEventListener('click', loadVoice, { once: true, capture: true });
if (save.settings.seenSetup) who();
else setup();

const still = matchMedia('(prefers-reduced-motion: reduce)');
let last = performance.now();
let fps = 60;
let sinceReadout = 1;
/** Seconds in a row that a drive has been too slow to look smooth. */
let slow = 0;
readout.hidden = !debug;
// Lets the browser tests, and anyone testing by hand, look at the drive.
if (debug) Object.assign(window, { drive: () => play?.drive, job: () => play?.arrival?.job });
/** Shadows go once the picture is down to one dot per point, and after that it gets coarser still. */
function lower(): void {
  if (sharpness <= 1 && renderer.shadowMap.enabled) {
    play?.dropShadows();
    renderer.shadowMap.enabled = false;
    return;
  }
  sharpness = Math.min(sharpness, Math.max(sharpness > 1 ? 1 : COARSEST, sharpness - 0.35));
  renderer.setPixelRatio(sharpness);
  renderer.setSize(innerWidth, innerHeight, false);
}
if (coarse) {
  renderer.shadowMap.enabled = false;
  sharpness = 0.2;
  renderer.setPixelRatio(sharpness);
  const draw = renderer.render.bind(renderer);
  let count = 0;
  renderer.render = (scene, camera) => {
    if (count++ % 12 === 0) draw(scene, camera);
  };
}
requestAnimationFrame(function frame(now) {
  const elapsed = Math.max(0.001, (now - last) / 1000);
  last = now;
  const aspect = innerWidth / innerHeight;
  // A new size empties the picture, so this comes before drawing. After it, the screen would flash blank.
  if (slow > 1.5) {
    slow = 0;
    lower();
  }
  if (play) {
    play.frame(renderer, now / 1000, elapsed, aspect);
    canvas.dataset.x = play.drive.x.toFixed(2);
  } else {
    showroom.draw(renderer, still.matches ? 0 : now / 1000, aspect);
  }
  fps += (1 / elapsed - fps) * 0.05;
  // A smooth picture matters more than a sharp one, so give up some sharpness on a device that cannot keep up.
  slow = play && fps < 45 ? slow + elapsed : 0;
  sinceReadout += elapsed;
  if (debug && sinceReadout > 0.2) {
    sinceReadout = 0;
    readout.textContent =
      `${steering.mode}  steer ${steering.value.amount.toFixed(2)}  lean ${steering.lean.toFixed(0)}°  full at ${FEEL[steering.feel]}°\n` +
      `beta ${steering.beta.toFixed(0)}  gamma ${steering.gamma.toFixed(0)}  screen ${screenAngle()}° used ${steering.angle}°  ${innerWidth}x${innerHeight}  ${fps.toFixed(0)} fps\n` +
      `sharpness ${sharpness.toFixed(2)}  draws ${renderer.info.render.calls}  triangles ${renderer.info.render.triangles}`;
  }
  requestAnimationFrame(frame);
});
