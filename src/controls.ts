import { h } from './dom.ts';
import type { Steering } from './input/steering.ts';
import { reportText } from './diagnostics.ts';
import { radio, sounds, speak, ambience, quiet } from './audio.ts';
import { prefs } from './crew.ts';
import { load, serialize, checkBackup, storageStatus, type Save } from './save.ts';

/** Buttons that act at once. Their name spoken aloud would cover the horn, or cut off what the crew is saying. */
const WORDLESS = new Set(['Horn', 'Chime', 'View', 'Fast forward', 'Bucket view', 'Pause replay']);

export function action(name: string, run: () => void, css = 'chip', icon = '') {
  const el = h('button', { class: css, label: name }, ...(icon ? [h('span', {}, icon), name] : [name]));
  el.type = 'button';
  el.onclick = () => {
    sounds.tap();
    if (!WORDLESS.has(name)) radio(name);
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

export function advanced(save: Save, changed: () => void, steering: Steering) {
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
  const output = h('p', { class: 'sound-check' });
  output.setAttribute('role', 'status');
  const meter = h('meter', { label: 'Steering' });
  meter.min = -1;
  meter.max = 1;
  meter.value = 0;
  meter.hidden = true;
  let preview = 0,
    checking = false;
  const stop = () => {
    if (preview) {
      clearInterval(preview);
      preview = 0;
      quiet();
    }
  };
  const demo = (mix: boolean, plane = false) => {
    stop();
    if (!save.settings.sound) {
      output.textContent = 'Turn sound on in Grown-ups first.';
      return;
    }
    output.textContent = mix ? (plane ? 'Airplane and voice' : 'Engine, siren and voice') : 'Voice check';
    if (!mix) {
      void speak(plane ? 'Get the fuel!' : 'Get the water!');
      return;
    }
    const start = performance.now();
    let said = false;
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      if (t >= 4 || !list.isConnected || document.hidden) {
        stop();
        return;
      }
      ambience(
        plane
          ? { tune: 'plane', engine: { kind: 'plane', speed: 0.9, loud: t < 1.5 ? 1.3 : 0.67 } }
          : { tune: 'truck', siren: 1, engine: { kind: 'truck', speed: 0.7 } },
        t,
      );
      if (t >= 1 && !said) {
        said = true;
        void speak(plane ? 'Get the fuel!' : 'Get the water!');
      }
    };
    preview = window.setInterval(tick, 60);
    tick();
  };
  const calibrate = async () => {
    if (checking) return;
    checking = true;
    try {
      output.textContent = 'Hold the screen straight ahead.';
      await steering.start();
      if (steering.mode !== 'tilt') {
        output.textContent = prefs.touch ? 'Touch only is on.' : 'Tilt unavailable. Hold either side to steer.';
        return;
      }
      if (!(await steering.centreOver(500))) {
        output.textContent = 'Lift the screen to face you and try again.';
        return;
      }
      output.textContent = 'Tilt left and right to move the needle.';
      if (!meter.hidden) return;
      meter.hidden = false;
      const tick = () => {
        if (meter.isConnected) {
          meter.value = steering.value.amount;
          requestAnimationFrame(tick);
        }
      };
      tick();
    } finally {
      checking = false;
    }
  };
  list.append(
    action('Hear voice', () => demo(false)),
    action('Hear driving mix', () => demo(true)),
    action('Hear flight mix', () => demo(true, true)),
    action('Test tilt', calibrate),
    output,
    meter,
    h('p', { class: 'report' }, reportText()),
    h('p', { class: 'privacy' }, storageStatus.message || 'Game data stays on this device.'),
  );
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
      file.value = '';
      if (!checkBackup(data)) throw Error();
      if (!confirm('Replace both players and settings with this backup?')) return;
      const before = { ...prefs };
      const next = load({ getItem: (k) => (k === 'go-crew.save' ? raw : null), setItem: () => {} });
      try {
        localStorage.setItem('go-crew.save', serialize(next));
      } catch (err) {
        Object.assign(prefs, before);
        throw err;
      }
      location.reload();
    } catch {
      message.textContent = 'Could not restore this file. Check the backup and free space.';
    }
  };
  list.append(
    action('Save backup', () => {
      const data = serialize(save);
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
