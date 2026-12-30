import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { load, newPlayer, store } from '../src/save.ts';
import { profile, readStats, type Trip } from '../src/crew.ts';
import { bagTag, callFor, startDrive, tags } from '../src/missions.ts';
import { newJob } from '../src/job.ts';
import { levelFor } from '../src/levels.ts';
import { HoseGeometry } from '../src/hose.ts';
import { step } from '../src/drive.ts';

const call: Trip = { skin: 'truck', level: 6, kind: 'crash', activity: 'custom', season: 'Holiday', weather: 'rain' };
describe('Crew Base', () => {
  it('keeps profiles independent across save, reload and upgrades', () => {
    let raw = '{"version":3,"players":[{"picture":"dog","doneHard":{"truck":5}},null]}';
    const db = {
      getItem: () => raw,
      setItem: (_: string, v: string) => {
        raw = v;
      },
    };
    const data = load(db);
    data.players[1] = newPlayer('rocket');
    Object.assign(profile(data.players[0]!), { flights: 6, number: 24, suit: 2, feel: 'quick' });
    store(data, db);
    const copy = load(db);
    expect(copy.players[0]).toMatchObject({ doneHard: { truck: 5 }, stats: { flights: 6, number: 24, suit: 2, feel: 'quick' } });
    expect(profile(copy.players[1]!).flights).toBe(0);
  });
  it('drops external, non-image and oversized photos', () => {
    expect(
      readStats({ photos: ['https://example.org', 'data:text/html,hello', 'data:image/jpeg;base64,' + 'a'.repeat(71000)] }).photos,
    ).toEqual([]);
  });
  it('starts practice at the requested stop', () => {
    expect(startDrive('truck', 6, 'easy', { ...call, activity: 'practice' }).phase).toBe('stopped');
  });
  it('keeps custom weather and jobs separate from campaign levels', () => {
    const drive = startDrive('truck', 6, 'easy', call);
    expect(drive.level).toMatchObject({ weather: 'rain', stops: 1 });
    expect(levelFor('truck', 'easy', 6)).toMatchObject({ weather: 'night', stops: 2 });
    expect(callFor('truck', 6, 1, call)).toBe('crash');
  });
  it('stays endless with bounded route history', () => {
    const d = startDrive('truck', 6, 'easy', { ...call, activity: 'tour' });
    for (let i = 0; i < 18000; i++) step(d, { amount: 0, by: 'place' }, 0.05);
    expect(d.phase).toBe('moving');
    expect(d.traffic.rows.length).toBeLessThan(35);
  });
  it('uses all three shapes in a baggage round', () => {
    const job = newJob('airport', 4, false, true);
    expect(new Set([0, 1, 2].map((count) => bagTag({ ...job, count })))).toEqual(new Set(tags));
  });
  it('stages traffic hazards on hard too', () => {
    for (const skin of ['truck', 'plane'] as const) {
      expect(levelFor(skin, 'hard', 1).mix.stuck).toBeUndefined();
      expect(levelFor(skin, 'hard', 4).mix.change).toBeUndefined();
      expect(levelFor(skin, 'hard', 5).mix.change).toBeGreaterThan(0);
    }
  });
  it('keeps hose buffers through changes of shape', () => {
    const g = new HoseGeometry(),
      p = g.getAttribute('position');
    g.bend([new Vector3(), new Vector3(1, 1, 0)], 0);
    g.bend([new Vector3(), new Vector3(0, 1, 0), new Vector3(2, 1, 0)], 1);
    expect(g.getAttribute('position')).toBe(p);
    expect([...p.array].every(Number.isFinite)).toBe(true);
  });
});
it('validates a saved mission before letting it start', () => {
  expect(readStats({ favorite: call }).favorite).toEqual(call);
  for (const bad of [{ level: -1 }, { level: 12 }, { weather: 'unknown' }, { kind: 'airport' }, { skin: 'plane' }]) {
    expect(readStats({ favorite: { ...call, ...bad } }).favorite).toBeUndefined();
  }
});
it('points the hose surface outwards', () => {
  const hose = new HoseGeometry();
  hose.bend([new Vector3(), new Vector3(0, 0, 4)], 1);
  const pos = hose.getAttribute('position');
  const points = [0, 1, 8].map((i) => new Vector3().fromBufferAttribute(pos, i));
  const normal = points[1]!.sub(points[0]!).cross(points[2]!.sub(points[0]!));
  expect(normal.dot(points[0]!)).toBeGreaterThan(0);
});
