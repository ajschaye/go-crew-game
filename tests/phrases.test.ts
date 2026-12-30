import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { clipName, PHRASES } from '../src/phrases.ts';

it('has one recorded clip for every phrase, and no spare ones', () => {
  const wanted = PHRASES.map((p) => `${clipName(p)}.mp3`).sort();
  expect(readdirSync('public/voice').sort()).toEqual(wanted);
});
