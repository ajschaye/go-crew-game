/** The recorded voice, and short sounds made in code. */
import { clipName, type Phrase, PHRASES } from './phrases.ts';

let on = true;
let context: AudioContext | undefined;
let speaking: AudioBufferSourceNode | undefined;
let latest: Phrase | undefined;
const clips = new Map<Phrase, Promise<AudioBuffer | null>>();

function ready(): AudioContext {
  if (!context) {
    // Without this an iPhone or iPad in silent mode plays nothing.
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = 'playback';
    context = new AudioContext();
  }
  if (context.state !== 'running') void context.resume();
  return context;
}

function clip(phrase: Phrase): Promise<AudioBuffer | null> {
  let found = clips.get(phrase);
  if (!found) {
    found = fetch(`/voice/${clipName(phrase)}.mp3`)
      .then(async (r) => (r.ok ? ready().decodeAudioData(await r.arrayBuffer()) : null))
      .catch(() => null);
    // A failed download may work next time.
    void found.then((sound) => sound ?? clips.delete(phrase));
    clips.set(phrase, found);
  }
  return found;
}

/** Fetches every clip after the first tap, so later words come at once. */
export function loadVoice(): void {
  ready();
  for (const phrase of PHRASES) void clip(phrase);
}

export function setSound(value: boolean): void {
  on = value;
  if (!on) speaking?.stop();
}

/** Says a phrase, cutting off the one before. The first call on a page has to come from a tap, or iOS stays silent. */
export async function speak(phrase: Phrase): Promise<void> {
  if (!on) return;
  const ctx = ready();
  latest = phrase;
  const sound = await clip(phrase);
  if (!sound || !on || latest !== phrase) return;
  speaking?.stop();
  speaking = new AudioBufferSourceNode(ctx, { buffer: sound });
  speaking.connect(ctx.destination);
  speaking.start();
}

function note(pitch: number, start: number, length: number, shape: OscillatorType, loud = 0.14, bendTo = pitch): void {
  if (!on) return;
  const ctx = ready();
  const from = ctx.currentTime + start;
  const tone = new OscillatorNode(ctx, { type: shape, frequency: pitch });
  tone.frequency.setValueAtTime(pitch, from);
  tone.frequency.linearRampToValueAtTime(bendTo, from + length * 0.8);
  const volume = new GainNode(ctx, { gain: 0 });
  volume.gain.setValueAtTime(loud, from);
  volume.gain.exponentialRampToValueAtTime(0.001, from + length);
  tone.connect(volume).connect(ctx.destination);
  tone.start(from);
  tone.stop(from + length);
}

let noise: AudioBuffer | undefined;
/** Rushing water. */
function hiss(length: number, pitch: number, loud: number): void {
  if (!on) return;
  const ctx = ready();
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const from = ctx.currentTime;
  const source = new AudioBufferSourceNode(ctx, { buffer: noise });
  const tone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: pitch, Q: 0.6 });
  const volume = new GainNode(ctx, { gain: 0 });
  volume.gain.linearRampToValueAtTime(loud, from + length * 0.3);
  volume.gain.linearRampToValueAtTime(0, from + length);
  source.connect(tone).connect(volume).connect(ctx.destination);
  source.start(from, Math.random() * 0.6, length);
}

export const sounds = {
  tap: () => note(520, 0, 0.08, 'sine'),
  bump: () => note(120, 0, 0.35, 'square', 0.14, 50),
  tank: () => [660, 990].forEach((pitch, i) => note(pitch, i * 0.07, 0.22, 'triangle')),
  win: () => [523, 659, 784, 1047].forEach((pitch, i) => note(pitch, i * 0.13, 0.35, 'triangle')),
  siren: () => [0, 1, 2].forEach((i) => {
    note(620, i * 0.8, 0.45, 'triangle', 0.06, 980);
    note(980, i * 0.8 + 0.4, 0.45, 'triangle', 0.06, 620);
  }),
  water: () => hiss(0.3, 2600, 0.035),
  cut: () => note(170 + Math.random() * 40, 0, 0.2, 'sawtooth', 0.035, 120),
  chime: () => [784, 622].forEach((pitch, i) => note(pitch, i * 0.35, 0.8, 'sine', 0.1)),
};
