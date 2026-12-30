import { patrols, progressKey, icons, type Craft } from './patrol.ts';
import { action, options } from './controls.ts';
import { profile, routes, type Season, type Trip } from './crew.ts';
import { h } from './dom.ts';
import { type Player, PICTURES } from './save.ts';
import type { Weather } from './levels.ts';
import { type SkinId, type StopKind, SKINS } from './skins.ts';

export type Expedition = 'boat' | 'helicopter' | 'station' | 'terminal';
type Go = {
  partner?: Player;
  back: () => void;
  changed: () => void;
  trip: (spec: Trip) => void;
  explore: (where: Expedition, route?: number) => void;
};
export function base(player: Player, go: Go) {
  const stats = profile(player);
  const panel = h('section', { class: 'panel base' });
  function page(title: string, back: () => void, ...children: HTMLElement[]) {
    panel.replaceChildren(action('Back', back, 'plain back', '‹'), h('h1', {}, title), ...children);
    panel.scrollTop = 0;
  }
  function grid(...buttons: HTMLElement[]) {
    return h('div', { class: 'deck' }, ...buttons);
  }
  function trip(
    activity: Trip['activity'],
    skin: SkinId,
    kind: StopKind,
    level = 1,
    weather: Weather = 'day',
    season: Season = 'Summer',
  ) {
    go.trip({ activity, skin, kind, level, weather, season });
  }
  function home() {
    page(
      'Crew Base',
      go.back,
      grid(
        action('Rescue boat', () => marine('boat'), 'tile', '🛟'),
        action('Helicopter', () => marine('helicopter'), 'tile', '🚁'),
        action('Special calls', special, 'tile', '🐈'),
        action('Fire station', () => go.explore('station'), 'tile', '🚒'),
        action('Airport', () => go.explore('terminal'), 'tile', '🛫'),
        action('Practice', practice, 'tile', '🎯'),
        action('Make a mission', () => editor('custom'), 'tile', '🗺️'),
        action('Take turns', () => editor('team'), 'tile', '🤝'),
        action('Free ride', () => editor('tour'), 'tile', '🛣️'),
        action('Badges', badges, 'tile', '🏅'),
        action('My gear', gear, 'tile', '🧑‍🚒'),
        action('My album', album, 'tile', '📸'),
      ),
      ...(stats.favorite ? [action('Play my favorite', () => go.trip(stats.favorite!), 'chip', '⭐')] : []),
    );
  }
  function marine(craft: Craft) {
    const done = stats[progressKey(craft, player.mode === 'hard')];
    if (!done) return go.explore(craft, 1);
    const title = craft === 'boat' ? 'Rescue boat' : 'Helicopter';
    page(
      title,
      home,
      h('p', {}, (player.mode === 'hard' ? 'Hard' : 'Easy') + ' · ' + done + ' / ' + patrols.length),
      h(
        'div',
        { class: 'patrol-grid' },
        ...patrols.map((route, i) => {
          const tile = action(route.title, () => go.explore(craft, i + 1), 'tile patrol');
          tile.disabled = i > done;
          tile.replaceChildren(
            h('b', {}, (i < done ? '★ ' : tile.disabled ? '🔒 ' : '▶ ') + (i + 1) + '. ' + route.title),
            h('small', {}, route.calls.map((call) => icons[call]).join('  ')),
          );
          return tile;
        }),
      ),
    );
  }
  function practice() {
    page(
      'Practice',
      home,
      h('p', {}, 'Take your time. No lives to lose.'),
      grid(
        action('Steer', () => trip('tour', 'truck', 'fire'), 'tile', '🚒'),
        action('Fly', () => trip('tour', 'plane', 'airport'), 'tile', '✈️'),
        ...(['fire', 'rescue', 'crash', 'airport'] as const).map((kind, i) =>
          action(
            ['Hose', 'Ladder', 'Cutters', 'Bags'][i]!,
            () => trip('practice', kind === 'airport' ? 'plane' : 'truck', kind),
            'tile',
            ['💦', '🪜', '✂️', '🧳'][i],
          ),
        ),
      ),
    );
  }
  function special() {
    page(
      'Special calls',
      home,
      grid(
        action('Cat on the balcony', () => trip('pet', 'truck', 'rescue', 3), 'tile', '🐈'),
        action('Stranded family', () => trip('family', 'truck', 'crash', 3), 'tile', '👨‍👧'),
        action('Storm rescue', () => trip('storm', 'truck', 'crash', 7, 'rain'), 'tile', '⛈️'),
        action('Holiday flight', () => trip('custom', 'plane', 'airport', 8, 'night', 'Holiday'), 'tile', '🎄'),
      ),
    );
  }
  function editor(activity: 'custom' | 'team' | 'tour') {
    let skin: SkinId = 'truck',
      level = 1,
      season: Season = 'Summer',
      weather: Weather = 'day',
      count = 1;
    const jobs: StopKind[] = ['fire', 'rescue', 'crash'];
    const destination = action('', () => {
      level = (level % 10) + 1;
      refresh();
    });
    const refresh = () => {
      destination.textContent = '📍 ' + routes[skin][level - 1] + '  ›';
      destination.ariaLabel = destination.textContent;
      calls.forEach((row, i) => (row.hidden = skin === 'plane' || i >= count));
      save.textContent = '☆ Make favorite';
    };
    const calls = jobs.map((_, i) =>
      options('Stop ' + (i + 1), ['Fire', 'Ladder', 'Crash'], ['Fire', 'Ladder', 'Crash'][i]!, (v) => {
        jobs[i] = v === 'Ladder' ? 'rescue' : v === 'Crash' ? 'crash' : 'fire';
        refresh();
      }),
    );
    const length = options('Stops', ['One', 'Two', 'Three'], 'One', (v) => {
      count = ['One', 'Two', 'Three'].indexOf(v) + 1;
      refresh();
    });
    const title = activity === 'team' ? 'Take turns' : activity === 'tour' ? 'Free ride' : 'Make a mission';
    const selection = (): Trip => {
      const stops = jobs.slice(0, count).map((k) => (skin === 'plane' ? ('airport' as const) : k));
      return { skin, kind: stops[0]!, level, weather, season, activity, ...(activity === 'tour' ? {} : { stops }) };
    };
    const save = action(
      'Make favorite',
      () => {
        stats.favorite = selection();
        go.changed();
        save.textContent = '★ Saved · ' + routes[skin][level - 1];
      },
      'chip',
      '☆',
    );
    page(
      title,
      home,
      h(
        'p',
        { class: 'tip' },
        activity === 'team'
          ? PICTURES[player.picture] +
              ' goes first. Pass to ' +
              (go.partner ? PICTURES[go.partner.picture] : 'your partner') +
              ' at the stop. Swap roles each stop.'
          : activity === 'tour'
            ? 'Go as far as you like. Stop to come home.'
            : 'Pick your own adventure.',
      ),
      options('Vehicle', ['Truck', 'Plane'], 'Truck', (v) => {
        skin = v === 'Plane' ? 'plane' : 'truck';

        refresh();
      }),
      ...(activity === 'tour' ? [] : [length, ...calls]),
      options('Sky', ['Day', 'Rain', 'Night', 'Dawn', 'Sunset', 'Dusk'], 'Day', (v) => {
        weather = v.toLowerCase() as Weather;
        refresh();
      }),
      options('Season', ['Summer', 'Fall', 'Winter', 'Holiday'] as const, season, (v) => {
        season = v;
        refresh();
      }),
      h('div', { class: 'choice' }, 'Place', destination),
      h(
        'div',
        { class: 'send' },
        save,
        action('Go!', () => go.trip(selection()), 'red big'),
      ),
    );
    refresh();
  }
  function badges() {
    const p = player;
    const earned: [string, string, number | boolean][] = [
      ['🚒', 'First call', stats.calls || stats.fires || p.done.truck || p.doneHard.truck],
      ['🪽', 'Pilot', stats.flights || p.done.plane || p.doneHard.plane],
      ['🛡️', 'No hits', stats.clean],
      ['🎯', 'First three', stats.bonus],
      ['🌙', 'Night owl', stats.night],
      ['🛟', 'Coast guard', stats.sea],
      ['🚁', 'Air rescue', stats.air],
      ['🐾', 'Pet friend', stats.pets],
      ['📦', 'Supply crew', stats.supplies],
      ['🛠️', 'Ready to go', stats.drills],
      ['⚓', 'Harbor captain', Math.max(stats.boatDone, stats.boatHard) === 10],
      ['🚁', 'Flight captain', Math.max(stats.heliDone, stats.heliHard) === 10],
      ['🤝', 'Teamwork', stats.teamwork],
      ['🏆', 'Ten helpers', stats.people >= 10],
      ['⭐', 'All clear', Math.max(p.done.truck, p.done.plane) === 10],
      ['🎖️', 'Hard hero', Math.max(p.doneHard.truck, p.doneHard.plane) === 10],
    ];
    page(
      PICTURES[p.picture] + ' Badges',
      home,
      h('p', {}, '🧑‍🤝‍🧑 ' + stats.people + ' helped · 🔥 ' + stats.fires + ' out · ✈️ ' + stats.flights + ' flights'),
      grid(
        ...earned.map(([icon, title, yes]) =>
          h('div', { class: 'tile' + (yes ? '' : ' dim') }, h('span', {}, yes ? icon : '🔒'), title),
        ),
      ),
      ...[p.done, p.doneHard].flatMap((record, mode) =>
        (['truck', 'plane'] as const)
          .filter((vehicle) => record[vehicle] === 10)
          .map((vehicle) =>
            h(
              'section',
              { class: 'diploma' },
              h('strong', {}, '★  GO CREW  ★'),
              h('span', {}, PICTURES[p.picture]),
              h('b', {}, 'Go Crew graduate'),
              h('small', {}, vehicle === 'truck' ? 'Firefighter' : 'Pilot'),
              h('small', {}, '10 missions complete  ·  ' + (mode ? 'Hard' : 'Easy')),
            ),
          ),
      ),
    );
  }
  function gear() {
    const colors = ['Gold', 'Red', 'Blue', 'Purple'],
      coats = ['Blue', 'Red', 'Green', 'Purple'];
    const available = Math.min(4, 2 + Math.max(stats.missions, player.done.truck, player.done.plane));
    page(
      'My gear',
      home,
      options('Helmet & suit', colors.slice(0, available), colors[stats.suit]!, (v) => {
        stats.suit = colors.indexOf(v);
        go.changed();
      }),
      options('Airplane', coats.slice(0, available), coats[stats.color]!, (v) => {
        stats.color = coats.indexOf(v);
        go.changed();
      }),
      options('Truck', ['1', '7', '12', '24'].slice(0, available), String(stats.number), (v) => {
        stats.number = Number(v);
        go.changed();
      }),
      options(
        'Steering',
        ['Default', 'Gentle', 'Medium', 'Quick'],
        stats.feel ? stats.feel[0]!.toUpperCase() + stats.feel.slice(1) : 'Default',
        (v) => {
          stats.feel = v === 'Default' ? undefined : (v.toLowerCase() as typeof stats.feel);
          go.changed();
        },
      ),
      h('p', {}, available < 4 ? 'Finish a mission to unlock more gear.' : 'All gear unlocked!'),
    );
  }
  function album() {
    page(
      'My album',
      home,
      h('p', {}, stats.photos.length ? 'Your latest rescues' : 'Finish a mission for a photo.'),
      h(
        'div',
        { class: 'album' },
        ...stats.photos.map((src, i) => {
          const img = h('img', {});
          img.src = src;
          img.alt = 'Mission ' + (i + 1);
          const zoom = action(
            img.alt,
            () => {
              const big = h('img', { class: 'full-photo' });
              big.src = src;
              big.alt = img.alt;
              page(img.alt, album, big);
            },
            'photo',
          );
          zoom.replaceChildren(img);
          return zoom;
        }),
      ),
    );
  }
  home();
  return panel;
}

export function briefing(skin: SkinId, level: number) {
  return SKINS[skin].name + ' · ' + routes[skin][level - 1];
}
