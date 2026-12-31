import './style.css';
import { clearSkies } from './sky.ts';
import { measure, diagnostics, FrameReport } from './diagnostics.ts';
import { base, type Expedition } from './base.ts';
import { progressKey } from './patrol.ts';
import { Outing } from './expedition.ts';
import { profile, kit, blank, prefs, calm, type Trip } from './crew.ts';
import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { prefer, selected, loadStaff, loadDrive, loadHeroes, loadPeople } from './assets.ts';
import { loadVoice, setMusic, setSound } from './audio.ts';
import { screenAngle, Steering } from './input/steering.ts';
import { FEEL } from './input/tilt.ts';
import { Little } from './little.ts';
import { Play } from './play.ts';
import { finish, load, type Player, store, PICTURES } from './save.ts';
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
let play: Play | Little | Outing | null = null;
/** For the browser tests, which run on machines without a graphics chip. The game runs at full speed but is hardly drawn. */
const coarse = query.has('coarse');
const catchUp = coarse ? 1 : 0.05;

function applySettings(): void {
  steering.feel = save.settings.feel;
  steering.touchOnly = prefs.touch;
  document.documentElement.classList.toggle('calm', calm());
  setMusic(save.settings.music);
  setSound(save.settings.sound);
}
applySettings();

let lastLobby = -Infinity;
let lobbyStalls = 0;
let yieldLobby = 0;
function show(screen: HTMLElement, only: SkinId | null = null): void {
  asked++;
  play?.close();
  play = null;
  showroom.only = only;
  lastLobby = -Infinity;
  yieldLobby = 0;
  ui.replaceChildren(screen);
  if (!calm()) screen.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 170 });
}

function who(): void {
  kit.wear = blank();
  applySettings();
  show(
    whoScreen(save, {
      play: (slot) => pick(save.players[slot]!),
      choose: (slot) =>
        show(
          pictureScreen(save.players[slot ? 0 : 1]?.picture, {
            chosen(player) {
              save.players[slot] = player;
              store(save);
              pick(player);
            },
            back: who,
          }),
        ),
      little: () => show(pickScreen(null, { pick: (skin) => void startLittle(skin), back: who })),
      grownUps: () =>
        show(
          grownUpScreen(save, {
            steering,
            changed() {
              store(save);
              applySettings();
            },
            setup,
            back: who,
          }),
        ),
    }),
  );
}

function setup(): void {
  show(
    setupScreen(() => {
      save.settings.seenSetup = true;
      store(save);
      who();
    }),
  );
}

function pick(player: Player) {
  kit.wear = profile(player);
  show(
    pickScreen(player, {
      pick: (skin) => {
        prefer(skin);
        levels(player, skin);
      },
      back: who,
      base: () => club(player),
    }),
  );
}

function teammate(player: Player) {
  return save.players.find((p): p is Player => !!p && p !== player);
}
function club(player: Player) {
  show(
    base(player, {
      partner: teammate(player),
      back: () => pick(player),
      changed: () => store(save),
      trip: (spec) => void start(player, spec.skin, spec.level, spec),
      explore: (where, route) => void explore(player, where, route),
    }),
  );
}

async function explore(player: Player, where: Expedition, route = 1) {
  if (where === 'boat' || where === 'helicopter') void steering.start();
  show(loadingScreen());
  const mine = asked;
  await keepTrying(() => Promise.all([loadDrive(), loadPeople()]), mine);
  if (mine !== asked) return;
  steering.feel = profile(player).feel ?? save.settings.feel;
  play = new Outing({
    where,
    steering,
    ui,
    canvas,
    home: () => club(player),
    route,
    hard: player.mode === 'hard',
    again: (next) => void explore(player, where, next),
    complete(photo) {
      const stats = profile(player);
      if (photo) stats.photos = [photo, ...stats.photos].slice(0, 6);
      if (where === 'boat' || where === 'helicopter') {
        const key = progressKey(where, player.mode === 'hard');
        stats[key] = Math.max(stats[key], route);
        stats.missions++;
      } else stats.drills++;
      store(save);
    },
    rescued(call) {
      const track = profile(player);
      if (call === 'raft') {
        track[where === 'boat' ? 'sea' : 'air']++;
        track.people++;
      } else if (call === 'pet') track.pets++;
      else if (call === 'fire') track.fires++;
      else track.supplies++;
      store(save);
    },
  });
}

const levels = (player: Player, skin: SkinId): void =>
  show(levelScreen(player, skin, { play: (level) => void start(player, skin, level), back: () => pick(player) }), skin);

/** Tries again until the internet is back. */
async function keepTrying(get: () => Promise<unknown>, mine?: number): Promise<void> {
  for (;;) {
    try {
      await get();
      return;
    } catch {
      if (mine !== undefined) {
        if (mine !== asked) return;
        showRetry();
      }
      await new Promise((done) => setTimeout(done, 2000));
    }
  }
}

function showRetry() {
  const panel = ui.querySelector('.panel');
  if (!panel || panel.querySelector('button')) return;
  const message = document.createElement('p');
  message.textContent = 'Check your connection. Trying again…';
  const exit = document.createElement('button');
  exit.className = 'plain';
  exit.textContent = 'Home';
  exit.onclick = who;
  panel.append(message, exit);
}
let ready = false;
/** The last level that was asked for, so that an earlier one still loading does not start. */
let asked = 0;
/** True once everything for a drive is here, unless the player has gone elsewhere meanwhile. */
async function fetched(skin: SkinId): Promise<boolean> {
  prefer(skin);
  const mine = ++asked;
  if (!ready) {
    show(loadingScreen(), skin);
    asked = mine;
    await keepTrying(async () => {
      await selected(skin);
      await loadDrive();
    }, mine);
    if (mine !== asked) return false;
    ready = true;
  }
  return mine === asked;
}

async function startLittle(skin: SkinId): Promise<void> {
  steering.feel = save.settings.feel;
  void steering.start();
  if (!(await fetched(skin))) return;
  play?.close();
  play = new Little({ skin, steering, ui, canvas, catchUp, home: who });
  void play.go();
}

async function start(player: Player, skin: SkinId, level: number, trip?: Trip): Promise<void> {
  steering.feel = profile(player).feel ?? save.settings.feel;
  if (trip?.activity !== 'practice') void steering.start();
  if (!(await fetched(skin))) return;
  play?.close();
  const partner = trip?.activity === 'team' ? teammate(player) : undefined;
  const members = partner ? [player, partner] : [player];
  play = new Play({
    picture: player.picture,
    team: trip?.activity === 'team' ? [PICTURES[player.picture], partner ? PICTURES[partner.picture] : '🤝'] : undefined,
    driver: (leg) => {
      steering.feel = profile(members[(leg - 1) % members.length]!).feel ?? save.settings.feel;
    },
    skin,
    level,
    mode: player.mode,
    steering,
    ui,
    canvas,
    catchUp,
    settings: save.settings,
    trip,
    won(result) {
      if (!trip) finish(player, skin, level);
      for (const member of members) {
        const log = profile(member);
        if (trip?.activity === 'team') log.teamwork++;
        log.missions++;
        if (skin === 'truck') log.calls++;
        if (trip?.activity === 'pet') log.pets++;
        log.flights += result.flights;
        log.people += result.people;
        log.fires += result.fires;
        if (result.clean) log.clean++;
        if (result.bonus) log.bonus++;
        if (result.night) log.night++;
        if (result.photo) log.photos = [result.photo, ...log.photos].slice(0, 6);
      }
      store(save);
    },
    next: () => void start(player, skin, level + 1),
    home: () => (trip ? club(player) : levels(player, skin)),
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
  void loadDrive()
    .then(loadPeople)
    .catch(() => {});
  void loadStaff()
    .then(() => showroom.staff())
    .catch(() => {});
});
addEventListener('click', loadVoice, { once: true, capture: true });
if (save.settings.seenSetup) who();
else setup();

let speedMode = false;
let smooth = 0;
let last = performance.now();
let lastGame: Play | Little | Outing | null = null;
let frameDuration = 1 / 60;
let skipSample = false;
document.addEventListener('visibilitychange', () => {
  skipSample = true;
});
window.addEventListener('error', () => diagnostics.errors++);
window.addEventListener('unhandledrejection', () => diagnostics.errors++);
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  diagnostics.graphics++;
  play?.pause();
});
canvas.addEventListener('webglcontextrestored', () => {
  clearSkies();
  skipSample = true;
});
let sinceReadout = 1;
/** Seconds in a row that a drive has been too slow to look smooth. */
let slow = 0;
/** What the last step down gave up, to take it back if it did not help. */
let lowered: { fps: number; sharpness: number; shadows: boolean } | null = null;
/** The picture is held at about 30 a second by something else, such as Low Power Mode. */
let capped = false;
readout.hidden = !debug;
// Lets the browser tests, and anyone testing by hand, look at the drive.
if (debug)
  Object.assign(window, {
    report: () => Object.fromEntries(diagnostics.phases),
    drive: () => play?.drive,
    job: () => play?.arrival?.job,
  });
/** Shadows go once the picture is down to one dot per point, and after that it gets coarser still. */
function lower(): void {
  const now = 1 / frameDuration;
  // iOS holds the picture at 30 in Low Power Mode. A blurry picture is no faster then, so go back to the last one.
  if (lowered && now >= 27 && now < lowered.fps * 1.08) {
    capped = true;
    sharpness = lowered.sharpness;
    if (lowered.shadows) {
      renderer.shadowMap.enabled = true;
      play?.restoreShadows();
    }
    lowered = null;
    renderer.setPixelRatio(sharpness);
    renderer.setSize(innerWidth, innerHeight, false);
    return;
  }
  lowered = { fps: now, sharpness, shadows: renderer.shadowMap.enabled };
  if (sharpness <= 1 && renderer.shadowMap.enabled) {
    play?.dropShadows();
    renderer.shadowMap.enabled = false;
    return;
  }
  if (sharpness <= COARSEST) return;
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
  if (!coarse && speedMode && prefs.quality !== 'Speed') {
    renderer.shadowMap.enabled = true;
    sharpness = Math.min(1.4, devicePixelRatio);
    renderer.setPixelRatio(sharpness);
    speedMode = false;
    slow = smooth = 0;
  }
  if (!coarse && prefs.quality === 'Speed' && !speedMode) {
    speedMode = true;
    renderer.shadowMap.enabled = false;
    sharpness = 0.8;
    renderer.setPixelRatio(0.8);
  }
  if (!coarse && prefs.quality !== 'Speed' && smooth > 8 && sharpness >= 1 && !renderer.shadowMap.enabled) {
    renderer.shadowMap.enabled = true;
    play?.restoreShadows();
    smooth = 0;
  }
  if (!coarse && prefs.quality !== 'Speed' && smooth > 8 && sharpness < Math.min(2, devicePixelRatio)) {
    sharpness = Math.min(2, devicePixelRatio, sharpness + 0.2);
    renderer.setPixelRatio(sharpness);
    smooth = 0;
  }
  if (!coarse && slow > 1.5 && prefs.quality !== 'Speed') {
    slow = 0;
    lower();
  }
  if (play) {
    play.frame(renderer, now / 1000, elapsed, aspect);
    canvas.dataset.x = play.drive.x.toFixed(2);
  } else {
    const launch = ui.querySelector('.launch');
    if (!ui.querySelector('.setup,.base,.pictures,.grown-ups') && (!launch || showroom.ready)) {
      // Leave idle frames for touch events if drawing both bays stalls the browser.
      if (!coarse && prefs.quality === 'Auto' && elapsed > 0.12 && Number.isFinite(lastLobby)) {
        if (++lobbyStalls >= 2) {
          lower();
          lobbyStalls = 0;
          lastLobby = -Infinity;
        }
        yieldLobby = 4;
      }
      if (yieldLobby > 0 && Number.isFinite(lastLobby)) yieldLobby--;
      else if (now - lastLobby >= (showroom.only ? 125 : 50)) {
        showroom.draw(renderer, calm() ? 0 : now / 1000, aspect, !!launch);
        lastLobby = now;
      }
      launch?.classList.add('open');
    }
  }
  if (play !== lastGame) {
    if (play) {
      diagnostics.frames = new FrameReport();
      diagnostics.phases.clear();
    }
    lastGame = play;
    skipSample = true;
    frameDuration = 1 / 60;
    slow = smooth = 0;
  }
  if (play && !document.hidden && !skipSample) {
    frameDuration += (elapsed - frameDuration) * 0.05;
    diagnostics.frames.add(elapsed * 1000, renderer.info.render.calls, renderer.info.render.triangles);
    measure(play.arrival?.job.kind ?? play.phaseName, elapsed, renderer.info.memory);
  }
  const fps = 1 / frameDuration;
  skipSample = false;
  // A smooth picture matters more than a sharp one, so give up some sharpness on a device that cannot keep up.
  smooth = play && fps > 56 ? smooth + elapsed : 0;
  if (smooth > 4) {
    capped = false;
    lowered = null;
  }
  slow = play && fps < (capped ? 26 : prefs.quality === 'Detail' ? 31 : 45) ? slow + elapsed : 0;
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

if (import.meta.env.PROD && !coarse && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then(async (registration) => {
        // A new version may take over when the game opens or comes back, but never in the middle of a drive.
        const swap = () => !play && registration.waiting?.postMessage('update');
        const had = navigator.serviceWorker.controller;
        navigator.serviceWorker.addEventListener('controllerchange', () => had && !play && location.reload());
        swap();
        let looked = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) return;
          swap();
          if (Date.now() - looked < 600_000) return;
          looked = Date.now();
          void registration.update().catch(() => {});
        });
        await navigator.serviceWorker.ready;
        document.documentElement.dataset.offline = 'ready';
      })
      .catch(() => {
        document.documentElement.dataset.offline = 'unavailable';
      });
  });
}
