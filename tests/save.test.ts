import { describe, expect, it } from 'vitest';
import { finish, isOpen, load, newPlayer, store } from '../src/save.ts';

/** Storage that lasts for one test. */
const memory = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
};
const DEFAULTS = { feel: 'medium', hits: 3, timer: false, sound: true, music: true, walk: 'tap', seenSetup: false };

describe('load', () => {
  it('starts empty with the default settings', () => {
    expect(load(memory())).toEqual({ players: [null, null], settings: DEFAULTS });
  });

  it('gives back what was stored', () => {
    const at = memory();
    const save = load(at);
    save.players[1] = newPlayer('cat');
    finish(save.players[1], 'plane', 3);
    save.settings.hits = 0;
    store(save, at);
    expect(load(at)).toEqual(save);
  });

  it.each([
    'not json', 'null', '[]', '7', '{"players":7,"settings":[]}',
    '{"players":[{"picture":"toString"},{"picture":4}],"settings":{"feel":"constructor","hits":2,"timer":1}}',
  ])('survives a damaged save: %s', (text) => {
    expect(load(memory({ 'go-crew.save': text }))).toEqual({ players: [null, null], settings: DEFAULTS });
  });

  it('keeps the good parts of a damaged save and limits the level count', () => {
    const text = '{"players":[{"picture":"dog","done":{"truck":99,"plane":"2"}}]}';
    expect(load(memory({ 'go-crew.save': text })).players[0]).toEqual({ picture: 'dog', mode: 'easy', done: { truck: 10, plane: 0 }, doneHard: { truck: 0, plane: 0 } });
  });

  it('moves an old save from 1 hit to 3, but keeps 1 hit when it is chosen later', () => {
    const at = memory({ 'go-crew.save': '{"players":[{"picture":"dog","done":{"truck":2}}],"settings":{"hits":1}}' });
    const save = load(at);
    expect(save.settings.hits).toBe(3);
    expect(save.players[0]?.done.truck).toBe(2);
    save.settings.hits = 1;
    store(save, at);
    expect(load(at).settings.hits).toBe(1);
  });

  it('moves an old save from gentle to medium, but keeps gentle when it is chosen later', () => {
    const at = memory({ 'go-crew.save': '{"version":2,"players":[],"settings":{"feel":"gentle","hits":1}}' });
    const save = load(at);
    expect(save.settings).toMatchObject({ feel: 'medium', hits: 1 });
    save.settings.feel = 'gentle';
    store(save, at);
    expect(load(at).settings.feel).toBe('gentle');
  });

  it('works when the browser refuses storage', () => {
    const refuse = () => { throw new Error('refused'); };
    expect(load({ getItem: refuse, setItem: refuse }).settings).toEqual(DEFAULTS);
    expect(() => store(load(memory()), { getItem: refuse, setItem: refuse })).not.toThrow();
  });

  it('keeps the steering chosen in the tilt test', () => {
    expect(load(memory({ 'go-crew.feel': 'quick' })).settings.feel).toBe('quick');
  });
});

describe('levels', () => {
  it('are finished separately in easy and hard mode', () => {
    const p = newPlayer('dog');
    finish(p, 'truck', 1);
    p.mode = 'hard';
    expect(isOpen(p, 'truck', 2)).toBe(false);
    finish(p, 'truck', 1);
    finish(p, 'truck', 2);
    p.mode = 'easy';
    expect([p.done.truck, p.doneHard.truck]).toEqual([1, 2]);
    expect(isOpen(p, 'truck', 3)).toBe(false);
  });

  it('open one at a time, and a replay takes nothing away', () => {
    const p = newPlayer('dog');
    expect([1, 2].map((n) => isOpen(p, 'truck', n))).toEqual([true, false]);
    finish(p, 'truck', 1);
    finish(p, 'truck', 2);
    finish(p, 'truck', 1);
    expect([2, 3, 4].map((n) => isOpen(p, 'truck', n))).toEqual([true, true, false]);
    expect(isOpen(p, 'plane', 2)).toBe(false);
  });
});
