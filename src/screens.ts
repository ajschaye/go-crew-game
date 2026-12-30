import type { Steering } from './input/steering.ts';
import { action, advanced } from './controls.ts';
import { routes, stamps, profile, calm } from './crew.ts';
import { button, h, heading } from './dom.ts';
import type { Feel } from './input/tilt.ts';
import type { Phrase } from './phrases.ts';
import type { Mode } from './levels.ts';
import {
  storageStatus,
  doneBy,
  type Hits,
  isOpen,
  newPlayer,
  type Picture,
  PICTURES,
  type Player,
  type Save,
  type Walk,
} from './save.ts';
import { LEVELS, SKIN_IDS, SKINS, type SkinId } from './skins.ts';

const HOLD_MS = 1200;
const picture = (p: Picture) => h('span', { class: 'picture' }, PICTURES[p]);
const back = (act: () => void) => button('Back', act, { class: 'plain back', label: 'Back' }, '‹ Back');

/** Opens only when held, so a child's quick tap does not reach the settings. */
export function holdButton(words: string, act: () => void): HTMLButtonElement {
  const el = h('button', { class: 'plain hold' }, words);
  el.type = 'button';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    el.classList.remove('holding');
  };
  el.addEventListener('pointerdown', () => {
    cancel();
    el.classList.add('holding');
    timer = setTimeout(act, HOLD_MS);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(type, cancel);
  // A keyboard or screen reader cannot hold. Its click reports no taps.
  el.addEventListener('click', (e) => e.detail === 0 && act());
  return el;
}

export function whoScreen(
  save: Save,
  go: { play: (slot: 0 | 1) => void; choose: (slot: 0 | 1) => void; little: () => void; grownUps: () => void },
) {
  const slot = (n: 0 | 1) => {
    const player = save.players[n];
    return player
      ? button(
          player.picture,
          () => go.play(n),
          { class: 'card', label: `Player ${n + 1}, ${player.picture}` },
          picture(player.picture),
        )
      : button(
          'New',
          () => go.choose(n),
          { class: 'card empty', label: `Player ${n + 1}, new` },
          h('span', { class: 'picture' }, '+'),
          'New',
        );
  };
  return h(
    'div',
    { class: 'launch' },
    h('p', { class: 'logo' }, h('i', {}, 'GO'), ' CREW!'),
    h(
      'div',
      { class: 'dock' },
      heading('Who is playing?'),
      h(
        'div',
        { class: 'cards' },
        slot(0),
        slot(1),
        button(
          'Little kids',
          go.little,
          { class: 'card little', label: 'Little kids' },
          h('span', { class: 'picture' }, '🎈'),
          'Little kids',
        ),
      ),
    ),
    holdButton('Grown-ups: hold', go.grownUps),
    ...(storageStatus.message ? [h('p', { class: 'storage-warning' }, storageStatus.message)] : []),
  );
}

export function pictureScreen(taken: Picture | undefined, go: { chosen: (player: Player) => void; back: () => void }) {
  const names = Object.keys(PICTURES) as Picture[];
  return h(
    'div',
    { class: 'panel' },
    back(go.back),
    heading('Pick a picture'),
    h(
      'div',
      { class: 'pictures' },
      ...names.map((name) =>
        button(name, () => go.chosen(newPlayer(name)), { class: 'card', label: name, disabled: name === taken }, picture(name)),
      ),
    ),
  );
}

/** `player` is null for the smallest children, who have no levels to save. */
export function pickScreen(player: Player | null, go: { pick: (skin: SkinId) => void; back: () => void; base?: () => void }) {
  return h(
    'div',
    { class: 'pick' },
    h('header', {}, back(go.back), heading('Pick one'), player ? picture(player.picture) : h('span', { class: 'picture' }, '🎈')),
    h(
      'div',
      { class: 'halves' },
      ...SKIN_IDS.map((id) =>
        button(SKINS[id].name, () => go.pick(id), { class: 'half' }, h('span', { class: 'sign' }, SKINS[id].name)),
      ),
    ),
    ...(go.base ? [action('Crew Base', go.base, 'base-link', '★')] : []),
  );
}

export function levelScreen(player: Player, skin: SkinId, go: { play: (level: number) => void; back: () => void }) {
  const stats = profile(player);
  const awards =
    (skin === 'truck' ? (stats.fires || doneBy(player).truck ? '🚒' : '') : stats.flights || doneBy(player).plane ? '🪽' : '') +
    (stats.clean ? ' 🛡️' : '') +
    (stats.night ? ' 🌙' : '') +
    (stats.bonus ? ' 🎯' : '');
  const tiles = Array.from({ length: LEVELS }, (_, n) => {
    const level = n + 1;
    const open = isOpen(player, skin, level);
    const done = level <= doneBy(player)[skin];
    const state = done ? 'done' : open ? 'open' : 'locked';
    return button(
      open ? (`Level ${level}` as Phrase) : 'Locked',
      () => open && go.play(level),
      { class: `level ${state}`, label: `Level ${level}, ${state}` },
      h('b', {}, stamps[skin][n]! + ' ' + level),
      h('small', {}, routes[skin][n]!),
      h('i', {}, done ? '★' : open ? '▶' : '🔒'),
    );
  });
  return h(
    'div',
    { class: 'levels' },
    h(
      'header',
      {},
      back(go.back),
      heading(SKINS[skin].name, player.mode === 'hard' ? `${SKINS[skin].name} 🔥 Hard` : SKINS[skin].name),
      picture(player.picture),
    ),
    h(
      'div',
      { class: 'chart ' + skin + (calm() ? ' calm' : '') },
      ...(awards ? [h('div', { class: 'pins', label: 'Badges' }, awards)] : []),
      action('Continue', () => go.play(Math.min(LEVELS, doneBy(player)[skin] + 1)), 'red resume', '▶'),
      h('div', { class: 'atlas' }, routeMap(skin), h('div', { class: 'tiles' }, ...tiles)),
    ),
  );
}

/** For a parent, before the first game. Tilting would flip the screen without the lock. */
export function setupScreen(done: () => void) {
  const ok = h('button', { class: 'red big' }, 'Done');
  ok.type = 'button';
  ok.addEventListener('click', done);
  const item = (sign: string, title: string, ...words: string[]) =>
    h('li', {}, h('span', { class: 'picture' }, sign), h('div', {}, h('b', {}, title), ...words.map((w) => h('p', {}, w))));
  return h(
    'div',
    { class: 'panel setup' },
    h('h1', {}, 'For grown-ups: two things first'),
    h(
      'ol',
      {},
      item(
        '🔒',
        'Lock the rotation',
        'Hold the device sideways. Swipe down from the top right corner. Tap the lock with the arrow around it.',
        'Children steer by tilting, and without the lock the screen flips over.',
      ),
      item(
        '📲',
        'Put Go Crew! on the home screen',
        'In Safari, tap Share, then Add to Home Screen. It then opens full screen, like an app.',
        'Do this before they play. Levels finished in Safari do not move over.',
      ),
    ),
    ok,
  );
}

/** One row of choices. It keeps the setting and marks the chosen button. */
function choice<T>(name: string, options: [string, T][], now: T, set: (value: T) => void): HTMLElement {
  const buttons = options.map(([words, value]) => {
    const el = h('button', { pressed: value === now }, words);
    el.type = 'button';
    el.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === el));
      set(value);
    });
    return el;
  });
  const row = h('div', { class: 'choice', label: name }, h('span', {}, name), h('div', {}, ...buttons));
  row.setAttribute('role', 'group');
  return row;
}

export function grownUpScreen(save: Save, go: { steering: Steering; changed: () => void; setup: () => void; back: () => void }) {
  const s = save.settings;
  const set =
    <K extends keyof typeof s>(key: K) =>
    (value: (typeof s)[K]) => {
      s[key] = value;
      go.changed();
    };
  const modes = ([0, 1] as const).flatMap((n) => {
    const player = save.players[n];
    return player
      ? [
          choice<Mode>(
            `Levels for player ${n + 1} ${PICTURES[player.picture]}`,
            [
              ['Easy', 'easy'],
              ['Hard', 'hard'],
            ],
            player.mode,
            (mode) => {
              player.mode = mode;
              go.changed();
            },
          ),
        ]
      : [];
  });
  const setup = h('button', { class: 'plain' }, 'Set up this device');
  setup.type = 'button';
  setup.addEventListener('click', go.setup);
  const erase = ([0, 1] as const).flatMap((n) => {
    const player = save.players[n];
    if (!player) return [];
    const words = `Erase player ${n + 1} ${PICTURES[player.picture]}`;
    const el = h('button', { class: 'plain' }, words);
    el.type = 'button';
    let sure = false;
    el.addEventListener('click', () => {
      if (sure) {
        save.players[n] = null;
        go.changed();
        el.remove();
      }
      sure = true;
      el.textContent = `Erase all progress for ${PICTURES[player.picture]}? Tap again`;
      el.classList.add('sure');
    });
    return [el];
  });
  const more = action('More settings', () => {
    const parent = more.closest('.panel')!;
    const original = Array.from(parent.children);
    parent.replaceChildren(
      back(() => parent.replaceChildren(...original)),
      h('h1', {}, 'Options'),
      advanced(save, go.changed, go.steering),
    );
  });
  return h(
    'div',
    { class: 'panel grown-ups' },
    back(go.back),
    h('h1', {}, 'Grown-ups'),
    ...modes,
    choice<Feel>(
      'Steering',
      [
        ['Gentle', 'gentle'],
        ['Medium', 'medium'],
        ['Quick', 'quick'],
      ],
      s.feel,
      set('feel'),
    ),
    choice<Hits>(
      'Restart after',
      [
        ['1 hit', 1],
        ['3 hits', 3],
        ['Never', 0],
      ],
      s.hits,
      set('hits'),
    ),
    choice(
      'Timer',
      [
        ['Off', false],
        ['On', true],
      ],
      s.timer,
      set('timer'),
    ),
    choice(
      'Sound',
      [
        ['Off', false],
        ['On', true],
      ],
      s.sound,
      set('sound'),
    ),
    choice(
      'Music',
      [
        ['Off', false],
        ['On', true],
      ],
      s.music,
      set('music'),
    ),
    choice<Walk>(
      'Walking',
      [
        ['Tap', 'tap'],
        ['Thumb', 'thumb'],
      ],
      s.walk,
      set('walk'),
    ),
    h('p', { class: 'tip' }, 'Hard has its own 10 levels to finish. A child who goes back to Easy finds everything as it was.'),
    h('div', { class: 'erase' }, setup, more, ...erase),
  );
}

function routeMap(skin: SkinId) {
  const art = h('div', { class: 'cartography' });
  art.setAttribute('aria-hidden', 'true');
  const city = skin === 'truck';
  // Fixed local art only. Mission pins follow the two rows of controls.
  art.innerHTML = `<svg viewBox="0 0 1000 240" preserveAspectRatio="none" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
 <defs><pattern id="town" width="86" height="52" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)"><rect width="86" height="52" fill="#f3e3b8"/><rect x="4" y="4" width="78" height="44" rx="6" fill="#d4b887"/><path d="M25 0V52M0 28H86" stroke="#e8cf9f" stroke-width="3"/></pattern></defs>
 <rect width="1000" height="240" fill="${city ? 'url(#town)' : '#309ac3'}"/>
 ${city ? '<path d="M630 -15 Q700 60 612 112 T520 260" stroke="#5dc4e3" stroke-width="72" fill="none"/><path fill="#83bb70" d="M86 0H316L275 83 92 66ZM736 176L955 144V240H736Z"/>' : '<path d="M0 -5H300Q164 95 30 146L0 239ZM390 249Q468 116 590 135T820 241ZM630 0Q665 87 767 77T1000 154V0Z" fill="#91c46c" stroke="#f3d597" stroke-width="12"/>'}
 <path d="M96 59 H890 Q981 115 890 119 L103 121 Q18 128 103 181 H911" fill="none" stroke="#254868" stroke-linecap="round" stroke-width="14"/>
 <path d="M96 59 H890 Q981 115 890 119 L103 121 Q18 128 103 181 H911" fill="none" stroke="white" stroke-width="4" stroke-dasharray="12 8"/>
 </svg>`;
  return art;
}
export const loadingScreen = (): HTMLElement => h('div', { class: 'panel small low loading' }, heading('Get ready!'));
