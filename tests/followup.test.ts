import { it, expect } from 'vitest';
import { assignments, demonstrations, operations } from '../src/routes.ts';
import { carAt, signalDelay, type Car } from '../src/traffic.ts';
import { RADIO, PHRASES, clipName } from '../src/phrases.ts';
import { routes } from '../src/crew.ts';
import { stopKind, STOPS } from '../src/skins.ts';

it('introduces the marshaller, bus and walkaround in three separate levels', () => {
  expect(operations).toHaveLength(10);
  expect(assignments(1)).toEqual({});
  for (let i = 1; i <= 10; i++) {
    const plan = assignments(i);
    expect(!!plan.guide).toBe(i >= 7);
    expect(!!plan.escort).toBe(i >= 8);
    expect(!!plan.inspect).toBe(i >= 9);
  }
});
it('keeps the planned safe gap, never reverses and releases signal queues', () => {
  let held = 0;
  for (let meet = 54; meet < 300; meet++) {
    const c: Car = { meet, id: 1, kind: 'slow', look: 1, pace: 0.35, from: 1.5, to: 1.5, turnStart: 0, turnEnd: 0, hit: false };
    let last = carAt(c, 0);
    for (let d = 1; d <= meet; d++) {
      const next = carAt(c, d);
      if (next < last - 1e-6) throw new Error('reversed at ' + d);
      if (signalDelay(c, d) > 0) held++;
      last = next;
    }
    expect(signalDelay(c, meet - 27)).toBe(0);
    expect(last).toBe(meet);
    c.airborne = true;
    expect(signalDelay(c, meet - 80)).toBe(0);
  }
  expect(held).toBeGreaterThan(0);
});
it('bundles a distinct local recording for each campaign dispatch, flight and tool hint', () => {
  expect(new Set(PHRASES.map(clipName)).size).toBe(PHRASES.length);
  for (const text of Object.values(demonstrations)) expect(Object.hasOwn(RADIO, text)).toBe(true);
  for (const [i, city] of routes.plane.entries()) {
    expect(Object.hasOwn(RADIO, 'Flying to ' + city)).toBe(true);
    expect(Object.hasOwn(RADIO, 'Welcome to ' + city + '. Ground crew ready.')).toBe(true);
    expect(
      Object.hasOwn(RADIO, i === 0 ? 'Go Crew! Fire at the bakery!' : STOPS[stopKind('truck', i + 1, 1)] + ' · ' + routes.truck[i]),
    ).toBe(true);
  }
});
import { insideTunnel, contactSound } from '../src/road.ts';
it('ties echoes, seam and repair noises to the same road sections as the models', () => {
  for (const offset of [0, 264, 528]) {
    expect(insideTunnel(6, 48 + 20 + offset)).toBe(true);
    expect(insideTunnel(6, 48 + 12 + offset)).toBe(false);
    expect(insideTunnel(10, 114 + 57 + offset)).toBe(true);
    expect(insideTunnel(9, 114 + 57 + offset)).toBe(false);
  }
  expect(contactSound(-2.12, 37, false)).toBe(2);
  expect(contactSound(4, 37, false)).toBe(0);
  expect(contactSound(4, 37, true)).toBe(1);
});
import { gait, passBy } from '../src/footwork.ts';
it('sidesteps on level ground, keeps stair passengers on the steps and eases the gait in turns', () => {
  const walker = { visible: true, path: [{ x: 3, z: 0 }], position: { x: 0, y: 0, z: 0 } };
  const pilot = { visible: true, path: [], position: { x: 0.8, y: 0, z: 0 } };
  passBy(walker, pilot, 0.1);
  expect(Math.abs(walker.position.z)).toBeGreaterThan(0);
  walker.position.y = 1;
  const z = walker.position.z;
  passBy(walker, pilot, 0.1);
  expect(walker.position.z).toBe(z);
  expect(gait(1.35, false, 0)).toBe(1);
  expect(gait(3.2, true, 0)).toBeGreaterThan(gait(3.2, true, 1));
});
