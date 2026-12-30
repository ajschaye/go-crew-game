import { h } from './dom.ts';
import { radio, sounds } from './audio.ts';
import { prefs } from './crew.ts';
import { load, store, type Save } from './save.ts';

export function action(name: string, run: () => void, css = 'chip', icon = '') {
  const el = h('button', { class: css, label: name }, ...(icon ? [h('span', {}, icon), name] : [name]));
  el.type = 'button';
  el.onclick = () => {
    sounds.tap();
    radio(name);
    run();
  };
  return el;
}
export function options<T extends string>(title: string, choices: readonly T[], active: T, set: (t: T) => void) {
  const box = h('div', { class: 'option', label: title });
  box.setAttribute('role', 'group');
  for (const t of choices) {
    const item = action(t, () => {
      for (const sibling of box.children) sibling.setAttribute('aria-pressed', String(sibling === item));
      set(t);
    });
    item.setAttribute('aria-pressed', String(t === active));
    box.append(item);
  }
  return h('div', { class: 'choice' }, h('span', {}, title), box);
}

export function advanced(save: Save, changed: () => void) {
  const list = h('div', { class: 'advanced' });
  list.append(
    options('Graphics', ['Auto', 'Speed', 'Detail'], prefs.quality, (v) => {
      prefs.quality = v;
      changed();
    }),
  );
  for (const [key, title] of [
    ['touch', 'Touch only'],
    ['steady', 'Reduce flashing'],
    ['still', 'Reduce motion'],
    ['assist', 'Balloon helper'],
  ] as const) {
    list.append(
      options(title, ['No', 'Yes'], prefs[key] ? 'Yes' : 'No', (v) => {
        prefs[key] = v === 'Yes';
        changed();
      }),
    );
  }
  for (const key of ['voice', 'effects', 'siren', 'music'] as const) {
    const input = h('input', { label: key + ' volume' });
    Object.assign(input, { type: 'range', min: 0, max: 1, step: 0.05, value: prefs[key] });
    input.oninput = () => {
      prefs[key] = input.valueAsNumber;
      changed();
    };
    list.append(h('label', { class: 'choice' }, key + ' volume', input));
  }
  const file = h('input', {});
  file.type = 'file';
  file.accept = '.json';
  file.hidden = true;
  const message = h('p', { class: 'tip' });
  file.onchange = async () => {
    try {
      const f = file.files?.[0];
      if (!f) return;
      if (f.size > 1500000) throw Error();
      const raw = await f.text(),
        data = JSON.parse(raw);
      if (data.version !== 4 || !Array.isArray(data.players) || data.players.length !== 2 || !data.settings) throw Error();
      if (data.players.some((p: unknown) => p !== null && (!p || typeof p !== 'object'))) throw Error();
      if (!confirm('Replace both players and settings with this backup?')) return;
      const before = { ...prefs };
      const next = load({ getItem: (k) => (k === 'go-crew.save' ? raw : null), setItem: () => {} });
      if (next.players.some((p, i) => data.players[i] && !p)) {
        Object.assign(prefs, before);
        throw Error();
      }
      let saved = false;
      store(next, {
        getItem: () => null,
        setItem: (k, v) => {
          localStorage.setItem(k, v);
          saved = true;
        },
      });
      if (!saved) {
        Object.assign(prefs, before);
        throw Error();
      }
      location.reload();
    } catch {
      message.textContent = 'Could not restore this file. Check the backup and free space.';
    }
  };
  list.append(
    action('Save backup', () => {
      let data = '';
      store(save, {
        getItem: () => null,
        setItem: (_, v) => {
          data = v;
        },
      });
      const a = h('a', {});
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = 'Go-Crew.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }),
    action('Restore backup', () => file.click()),
    file,
    message,
    action(new URLSearchParams(location.search).has('debug') ? 'Hide performance' : 'Show performance', () => {
      const url = new URL(location.href);
      if (url.searchParams.has('debug')) url.searchParams.delete('debug');
      else url.searchParams.set('debug', '');
      location.assign(url.href);
    }),
  );
  return list;
}
