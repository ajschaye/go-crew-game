import { describe, it, expect } from 'vitest';
import { heading, patrols, progressKey } from '../src/patrol.ts';
import { FrameReport } from '../src/diagnostics.ts';
import { checkBackup, serialize, load, newPlayer, storageStatus, store } from '../src/save.ts';
import { profile, readStats, type Trip } from '../src/crew.ts';
import { callFor, startDrive } from '../src/missions.ts';
import { leaveStop } from '../src/drive.ts';
const makeSave = () => load({ getItem: () => null, setItem: () => {} });
const favorite: Trip = {
  skin: 'truck',
  activity: 'team',
  level: 6,
  kind: 'fire',
  stops: ['fire', 'rescue', 'crash'],
  weather: 'day',
  season: 'Fall',
};
describe('family missions', () => {
  it('uses the correct dispatch for each stop and finishes after the last one', () => {
    const drive = startDrive('truck', 6, 'easy', favorite);
    for (const call of favorite.stops!) {
      expect(callFor('truck', 6, drive.leg, favorite)).toBe(call);
      drive.phase = 'stopped';
      leaveStop(drive);
    }
    expect(drive.phase).toBe('finished');
  });
  it('keeps old and new routes, rejecting mixed vehicles or a fourth stop', () => {
    expect(readStats({ favorite }).favorite).toEqual(favorite);
    for (const stops of [[], ['airport'], ['crash'], ['fire', 'airport'], [...favorite.stops!, 'fire']]) {
      expect(readStats({ favorite: { ...favorite, stops } }).favorite).toBeUndefined();
    }
  });
  it('accepts a complete export and rejects damaged progress', () => {
    const save = makeSave();
    save.players[0] = newPlayer('cat');
    profile(save.players[0]).favorite = favorite;
    const data = JSON.parse(serialize(save));
    expect(checkBackup(data)).toBe(true);
    data.players[0].doneHard.truck = 'bad';
    expect(checkBackup(data)).toBe(false);
    expect(checkBackup({ ...data, settings: {} })).toBe(false);
  });
  it('retains completed levels when the photo album would exceed quota', () => {
    const save = makeSave();
    save.players[0] = newPlayer('rocket');
    save.players[0].done.truck = 7;
    profile(save.players[0]).photos = ['data:image/jpeg;base64,AAAA'];
    let raw = '';
    const db = {
      getItem: () => raw,
      setItem: (_: string, value: string) => {
        if (value.includes('image/jpeg')) throw new Error('full');
        raw = value;
      },
    };
    store(save, db);
    expect(storageStatus.message).toMatch(/Photos/);
    const saved = load(db);
    expect(saved.players[0]?.done.truck).toBe(7);
    expect(saved.players[0]?.stats?.photos).toEqual([]);
    expect(profile(save.players[0]).photos.length).toBe(1);
  });
});
describe('patrol routes', () => {
  it('keeps all four campaign counters independent', () => {
    const keys = ['boat', 'helicopter'] as const;
    expect(new Set(keys.flatMap((k) => [progressKey(k, true), progressKey(k, false)])).size).toBe(4);
    expect(readStats({ heliDone: 999, boatHard: -2 })).toMatchObject({ heliDone: 10, boatHard: 0 });
  });
  for (const route of patrols)
    it(route.title + ' stays in steering range for both vehicles', () => {
      for (const helicopter of [false, true]) {
        for (let i = 0; i < 3; i++) {
          let max = 0;
          for (let t = 0; t < 8; t += 0.1) max = Math.max(max, Math.abs(heading(route, i, t, helicopter)));
          expect(max).toBeLessThanOrEqual(4.5);
        }
      }
    });
});
it('uses total elapsed time to calculate fps and keeps isolated stalls visible', () => {
  const report = new FrameReport();
  expect(report.summary).toBeUndefined();
  for (let i = 0; i < 19; i++) report.add(20, 10, 1000);
  report.add(120, 5, 2300);
  expect(report.summary).toMatchObject({ fps: 40, median: 20, p95: 20, stalls: 1, draws: 10, triangles: 2300 });
});
