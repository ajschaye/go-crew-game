import { button, h, heading } from './dom.ts';
import type { Feel } from './input/tilt.ts';
import type { Phrase } from './phrases.ts';
import { type Hits, isOpen, newPlayer, type Picture, PICTURES, type Player, type Save } from './save.ts';
import { LEVELS, SKIN_IDS, SKINS, type SkinId } from './skins.ts';

const HOLD_MS = 1200;
const picture = (p: Picture) => h('span', { class: 'picture' }, PICTURES[p]);
const back = (act: () => void) => button('Back', act, { class: 'plain back', label: 'Back' }, '‹ Back');

/** Opens only when held, so a child's quick tap does not reach the settings. */
function holdButton(words: string, act: () => void): HTMLButtonElement {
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

export function whoScreen(save: Save, go: { play: (slot: 0 | 1) => void; choose: (slot: 0 | 1) => void; grownUps: () => void }) {
  const slot = (n: 0 | 1) => {
    const player = save.players[n];
    return player
      ? button(player.picture, () => go.play(n), { class: 'card', label: `Player ${n + 1}, ${player.picture}` }, picture(player.picture))
      : button('New', () => go.choose(n), { class: 'card empty', label: `Player ${n + 1}, new` }, h('span', { class: 'picture' }, '+'), 'New');
  };
  return h('div', { class: 'panel' },
    h('p', { class: 'logo' }, 'Go Crew!'), heading('Who is playing?'),
    h('div', { class: 'cards' }, slot(0), slot(1)),
    holdButton('Grown-ups: hold', go.grownUps));
}

export function pictureScreen(taken: Picture | undefined, go: { chosen: (player: Player) => void; back: () => void }) {
  const names = Object.keys(PICTURES) as Picture[];
  return h('div', { class: 'panel' }, back(go.back), heading('Pick a picture'),
    h('div', { class: 'pictures' }, ...names.map((name) =>
      button(name, () => go.chosen(newPlayer(name)), { class: 'card', label: name, disabled: name === taken }, picture(name)))));
}

export function pickScreen(player: Player, go: { pick: (skin: SkinId) => void; back: () => void }) {
  return h('div', { class: 'pick' },
    h('header', {}, back(go.back), heading('Pick one'), picture(player.picture)),
    h('div', { class: 'halves' }, ...SKIN_IDS.map((id) =>
      button(SKINS[id].name, () => go.pick(id), { class: 'half' }, h('span', { class: 'sign' }, SKINS[id].name)))));
}

export function levelScreen(player: Player, skin: SkinId, go: { play: (level: number) => void; back: () => void }) {
  const tiles = Array.from({ length: LEVELS }, (_, n) => {
    const level = n + 1;
    const open = isOpen(player, skin, level);
    const done = level <= player.done[skin];
    const state = done ? 'done' : open ? 'open' : 'locked';
    return button(open ? (`Level ${level}` as Phrase) : 'Locked', () => open && go.play(level),
      { class: `level ${state}`, label: `Level ${level}, ${state}` }, String(level), h('small', {}, done ? '⭐' : open ? 'Go' : '🔒'));
  });
  return h('div', { class: 'levels' },
    h('header', {}, back(go.back), heading(SKINS[skin].name), picture(player.picture)),
    h('div', { class: 'tiles' }, ...tiles));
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

export function grownUpScreen(save: Save, go: { changed: () => void; back: () => void }) {
  const s = save.settings;
  const set = <K extends keyof typeof s>(key: K) => (value: (typeof s)[K]) => {
    s[key] = value;
    go.changed();
  };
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
  return h('div', { class: 'panel grown-ups' }, back(go.back), h('h1', {}, 'Grown-ups'),
    choice<Feel>('Steering', [['Gentle', 'gentle'], ['Medium', 'medium'], ['Quick', 'quick']], s.feel, set('feel')),
    choice<Hits>('Restart after', [['1 hit', 1], ['3 hits', 3], ['Never', 0]], s.hits, set('hits')),
    choice('Timer', [['Off', false], ['On', true]], s.timer, set('timer')),
    choice('Sound', [['Off', false], ['On', true]], s.sound, set('sound')),
    h('p', { class: 'tip' }, 'Turn on rotation lock with the device held sideways, so tilting does not flip the screen.'),
    h('div', { class: 'erase' }, ...erase));
}

export const loadingScreen = (): HTMLElement => h('div', { class: 'panel small low' }, heading('Get ready!'));
