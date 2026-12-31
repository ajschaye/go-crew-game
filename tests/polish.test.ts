import { Group, Mesh, BoxGeometry, MeshBasicMaterial, DirectionalLight, Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { signals } from '../src/avenue.ts';
import { flurry, FLURRY_FALL } from '../src/district.ts';
import { newDrive, step } from '../src/drive.ts';
import { levelFor, LEVEL_LIST } from '../src/levels.ts';
import { voiceOf, VOICES } from '../src/phrases.ts';
import { withoutShadows, withShadows } from '../src/scene.ts';

// The sound and the pictures listen to the page as soon as they load. There is no page here.
vi.hoisted(() => {
  const nothing = () => {};
  Object.assign(globalThis, { document: { addEventListener: nothing, hidden: false }, matchMedia: () => ({ matches: false }) });
});

describe('polish', () => {
  it('repeats the snow exactly every fall, so that it never jumps', () => {
    const points = flurry('Winter').geometry.getAttribute('position');
    const seen = new Set<string>();
    const key = (i: number, up = 0) => [points.getX(i), points.getY(i) + up, points.getZ(i)].map((v) => v.toFixed(2)).join();
    for (let i = 0; i < points.count; i++) seen.add(key(i));
    for (let i = 0; i < points.count; i++) if (i % 3 < 2) expect(seen.has(key(i, FLURRY_FALL))).toBe(true);
  });

  it('puts the lamps on the back of a long vehicle, not inside it', () => {
    const body = new Group().add(new Mesh(new BoxGeometry(2, 2, 5), new MeshBasicMaterial()));
    const model = new Group().add(body);
    model.scale.setScalar(1.3);
    signals(model);
    for (const lamp of model.children[1]!.children) expect(lamp.position.z).toBeGreaterThan(2.49);
  });

  it('gives shadows back only to the lights that had them', () => {
    const [sun, moon] = [new DirectionalLight(), new DirectionalLight()];
    sun.castShadow = true;
    const scene = new Scene().add(sun, moon) as Scene;
    withoutShadows(scene);
    expect(sun.castShadow).toBe(false);
    withShadows(scene);
    expect([sun.castShadow, moon.castShadow]).toEqual([true, false]);
  });

  it('lets the bakery owner speak with her own voice', () => {
    expect(voiceOf('You saved my bakery! Thank you, Go Crew!')).toBe(VOICES.woman);
  });

  it('rolls a plane out slowly behind its tug, and a truck quickly out of its house', () => {
    const after = (skin: 'truck' | 'plane') => {
      const d = newDrive(1, 1, levelFor(skin, 'easy', 1));
      for (let t = 0; t < 1.5; t += 0.05) step(d, { by: 'place', amount: 0 }, 0.05);
      return d.distance;
    };
    expect(after('plane')).toBeLessThan(6);
    expect(after('truck')).toBeGreaterThan(8);
  });

  it('reaches further for a tank on easy than on hard', () => {
    const catches = (hard: boolean) => {
      const d = newDrive(1, 1, { ...LEVEL_LIST[0]!, hard });
      d.traffic.cars = [];
      d.traffic.tanks = [{ id: 0, x: 1.95, at: 1, got: false }] as typeof d.traffic.tanks;
      return step(d, { by: 'place', amount: 0 }, 0.01).tank;
    };
    expect([catches(false), catches(true)]).toEqual([true, false]);
  });
});
