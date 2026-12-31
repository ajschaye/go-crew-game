import { prefs } from './crew.ts';
/** The recorded voices, the music, and sounds made in code. */
import { clipName, type Phrase, PHRASES, RADIO, WORDS } from './phrases.ts';

let on = true;
let context: AudioContext | undefined;
let speaking: AudioBufferSourceNode | undefined;
let started = 0;
let waveform: Float32Array | undefined;
/** Sample the local voice buffer, never a microphone. The jaw follows voiced syllables. */
export function voiceOpening() {
  const data = speaking?.buffer;
  if (!data || !context || !on) return;
  const i = Math.floor((context.currentTime - started) * data.sampleRate);
  if (i < 0 || i >= data.length) return;
  const channel = waveform;
  if (!channel) return;
  let total = 0;
  for (let p = i; p < Math.min(data.length, i + 768); p += 12) total += Math.abs(channel[p]!);
  return Math.min(1, total * 0.36);
}
let latest: Phrase | undefined;
// Short, original effects remain independent of the stored music and dialogue.
// They use the same speech-ducking bus as the engine and stop on scene changes.
const cues = ['diesel', 'brakes', 'rotor', 'yelp', 'hoist', 'pump', 'fire', 'cut', 'jet', 'flaps', 'cart'] as const;
type Cue = (typeof cues)[number];
const layers = new Map<Cue, AudioBuffer>();
const playingCues = new Map<Cue, AudioBufferSourceNode>();
const warming = new Set<Cue>();
function preloadCues() {
  for (const name of cues) {
    if (layers.has(name) || warming.has(name)) continue;
    warming.add(name);
    void fetch(`/effects/${name}.mp3`)
      .then(async (response) => {
        if (response.ok) layers.set(name, await ready().decodeAudioData(await response.arrayBuffer()));
      })
      .catch(() => {})
      .finally(() => warming.delete(name));
  }
}
function cue(name: Cue, level: number, pan = 0, rate = 1) {
  const buffer = layers.get(name);
  const gain = level * (name === 'rotor' || name === 'yelp' ? prefs.siren : prefs.effects);
  if (!buffer || !on || !gain || document.hidden || playingCues.has(name)) return;
  const ctx = ready();
  const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
  const volume = new GainNode(ctx, { gain });
  source.connect(volume);
  if (typeof StereoPannerNode !== 'undefined')
    volume.connect(new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, pan)) })).connect(bed(ctx));
  else volume.connect(bed(ctx));
  playingCues.set(name, source);
  source.onended = () => {
    if (playingCues.get(name) === source) playingCues.delete(name);
    source.disconnect();
    volume.disconnect();
  };
  source.start();
}
function stopCue(name: Cue) {
  const source = playingCues.get(name);
  if (source) {
    playingCues.delete(name);
    source.stop();
  }
}
const clips = new Map<Phrase, Promise<AudioBuffer | null>>();

function ready(): AudioContext {
  if (!context) {
    // Without this an iPhone or iPad in silent mode plays nothing.
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = 'playback';
    context = new AudioContext();
  }
  if (context.state !== 'running' && !document.hidden) void context.resume();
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

/** Warm common prompts after the first tap. Destination lines decode only when used. */
export function loadVoice(): void {
  ready();
  preloadCues();
  for (const phrase of PHRASES) if (!Object.hasOwn(RADIO, phrase)) void clip(phrase);
}

export function setSound(value: boolean): void {
  on = value;
  if (on) return;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  speaking?.stop();
  quiet();
}

export function setMusic(value: boolean): void {
  musicOn = value;
}

// Nobody wants a siren from a tablet that was put away.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void context?.suspend();
  else if (context) void context.resume();
});

/** Says a phrase, cutting off the one before. Gives its length in seconds, or 0 if it is not heard. The first call on a page has to come from a tap, or iOS stays silent. */
export async function speak(phrase: Phrase): Promise<number> {
  if (!on) return 0;
  const ctx = ready();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  latest = phrase;
  const sound = await clip(phrase);
  if (!sound || !on || latest !== phrase) return 0;
  speaking?.stop();
  speaking = new AudioBufferSourceNode(ctx, { buffer: sound });
  speaking.connect(new GainNode(ctx, { gain: prefs.voice })).connect(ctx.destination);
  started = ctx.currentTime;
  waveform = sound.getChannelData(0);
  speaking.start();
  // Everything else steps back while somebody talks.
  const { gain } = bed(ctx);
  const now = ctx.currentTime;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(DUCKED, now, 0.05);
  gain.setTargetAtTime(1, now + sound.duration, 0.35);
  return sound.duration;
}

/** Seconds until whoever is speaking has finished. */
export function speechLeft(): number {
  if (!context || !speaking?.buffer) return 0;
  return Math.max(0, started + speaking.buffer.duration - context.currentTime);
}

const DUCKED = 0.28;
let bedNode: GainNode | undefined;
/** What the music, the siren and the engine play through. */
function bed(ctx: AudioContext): GainNode {
  if (!bedNode) {
    bedNode = new GainNode(ctx, { gain: 1 });
    bedNode.connect(ctx.destination);
  }
  return bedNode;
}

export type Tune = 'truck' | 'plane' | 'stop' | 'toddler';
/** The length of each loop, as scripts/music.py prints it, and what the file has on each side of it. */
const LOOPS: Record<Tune, number> = { truck: 30.4762, plane: 36.9231, stop: 19.5918, toddler: 33.1034 };
const LOOP_EDGE = 0.5;
const MUSIC_LOUD = 0.3;
let musicOn = true;
type Track = { tune: Tune; volume: GainNode; source?: AudioBufferSourceNode };
let playing: Track | null = null;

/** Plays a tune round and round. Asking again for the one that is on changes nothing. */
function music(wanted: Tune | null): void {
  const tune = on && musicOn ? wanted : null;
  if (playing?.tune === tune || (!playing && !tune)) return;
  const ctx = ready();
  if (playing) {
    const { volume, source } = playing;
    volume.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    source?.stop(ctx.currentTime + 1.5);
    playing = null;
  }
  if (!tune) return;
  const mine: Track = { tune, volume: new GainNode(ctx, { gain: MUSIC_LOUD * prefs.music }) };
  mine.volume.connect(bed(ctx));
  playing = mine;
  void fetch(`/music/${tune}.mp3`)
    .then(async (r) => {
      const buffer = await ctx.decodeAudioData(await r.arrayBuffer());
      if (playing !== mine) return;
      mine.source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: LOOP_EDGE, loopEnd: LOOP_EDGE + LOOPS[tune] });
      mine.source.connect(mine.volume);
      mine.source.start(0, LOOP_EDGE);
    })
    .catch(() => {
      // Without a connection there is no music. The next scene tries again.
      if (playing === mine) playing = null;
    });
}

type Motor = { volume: GainNode; set: (level: number, seconds: number) => void };
const motors = new Map<string, Motor>();

/** Air rushing past, or a rumble, depending on the filter. */
function rush(ctx: AudioContext, filter: BiquadFilterNode): BiquadFilterNode {
  const source = new AudioBufferSourceNode(ctx, { buffer: noiseBuffer(ctx), loop: true });
  source.connect(filter);
  source.start();
  return filter;
}

function voice(ctx: AudioContext, type: OscillatorType): OscillatorNode {
  const tone = new OscillatorNode(ctx, { type });
  tone.start();
  return tone;
}

type Engine = 'truck' | 'plane' | 'boat' | 'helicopter';
const MAKERS: Record<Engine | 'siren', (ctx: AudioContext, out: GainNode) => Motor['set']> = {
  helicopter(ctx, out) {
    const blades = voice(ctx, 'sine'),
      pitch = voice(ctx, 'triangle');
    const chop = new GainNode(ctx, { gain: 0.4 });
    blades.connect(new GainNode(ctx, { gain: 0.39 })).connect(chop.gain);
    rush(ctx, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 530 })).connect(chop);
    pitch.connect(new GainNode(ctx, { gain: 0.12 })).connect(chop);
    chop.connect(out);
    return (level) => {
      blades.frequency.setTargetAtTime(13 + level * 5, ctx.currentTime, 0.25);
      pitch.frequency.setTargetAtTime(103 + level * 28, ctx.currentTime, 0.25);
    };
  },
  boat(ctx, out) {
    const prop = voice(ctx, 'triangle');
    prop.connect(new GainNode(ctx, { gain: 0.25 })).connect(out);
    const waves = rush(ctx, new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 680, Q: 0.39 }));
    waves.connect(new GainNode(ctx, { gain: 0.42 })).connect(out);
    return (level, t) => {
      prop.frequency.setTargetAtTime(48 + level * 70 + Math.sin(t * 2), ctx.currentTime, 0.24);
      waves.frequency.setTargetAtTime(430 + 1500 * level + 120 * Math.sin(t * 2), ctx.currentTime, 0.13);
    };
  },
  /** A big diesel. It changes gear as it speeds up. */
  truck(ctx, out) {
    const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420, Q: 0.8 });
    const [one, two] = [voice(ctx, 'sawtooth'), voice(ctx, 'square')];
    const beat = new GainNode(ctx, { gain: 0.7 });
    const knock = voice(ctx, 'sine');
    const depth = new GainNode(ctx, { gain: 0.3 });
    knock.connect(depth).connect(beat.gain);
    for (const tone of [one, two]) tone.connect(new GainNode(ctx, { gain: 0.35 })).connect(beat);
    rush(ctx, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 260 })).connect(beat);
    beat.connect(low).connect(out);
    return (level) => {
      const gears = level * 3.4;
      const pitch = 38 + 26 * (gears - Math.floor(gears) * 0.62);
      for (const [tone, times] of [
        [one, 1],
        [two, 0.5],
        [knock, 0.33],
      ] as const)
        tone.frequency.setTargetAtTime(pitch * times, ctx.currentTime, 0.12);
    };
  },
  plane(ctx, out) {
    const wind = rush(ctx, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 500 }));
    wind.connect(new GainNode(ctx, { gain: 0.8 })).connect(out);
    const whine = voice(ctx, 'triangle');
    whine.connect(new GainNode(ctx, { gain: 0.03 })).connect(out);
    return (level) => {
      wind.frequency.setTargetAtTime(280 + 520 * level, ctx.currentTime, 0.3);
      whine.frequency.setTargetAtTime(700 + 900 * level, ctx.currentTime, 0.5);
    };
  },
  /** Long wails, with a quick yelp now and then. */
  siren(ctx, out) {
    const horn = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1150, Q: 0.9 });
    const [one, two] = [voice(ctx, 'sawtooth'), voice(ctx, 'square')];
    one.connect(horn);
    two.connect(new GainNode(ctx, { gain: 0.35 })).connect(horn);
    horn.connect(out);
    const echo = new DelayNode(ctx, { delayTime: 0.148 }),
      bounce = new GainNode(ctx, { gain: 0.13 });
    horn.connect(echo).connect(bounce).connect(out);
    bounce.connect(echo);
    return (enclosed, seconds) => {
      bounce.gain.setTargetAtTime(enclosed ? 0.29 : 0.115, ctx.currentTime, 0.18);
      const yelp = seconds % 19 > 15.5;
      const t = yelp ? (seconds * 2.6) % 1 : (seconds % 4.4) / 4.4;
      const rise = yelp ? 1 - t : t < 0.4 ? 1 - (1 - t / 0.4) ** 2 : 1 - ((t - 0.4) / 0.6) ** 1.4;
      const pitch = 560 + 740 * rise;
      one.frequency.setTargetAtTime(pitch, ctx.currentTime, 0.02);
      two.frequency.setTargetAtTime(pitch * 1.006, ctx.currentTime, 0.02);
    };
  },
};

function motor(name: keyof typeof MAKERS, loud: number, level: number, seconds: number): void {
  let found = motors.get(name);
  if (!found) {
    if (!loud) return;
    const ctx = ready();
    const volume = new GainNode(ctx, { gain: 0 });
    volume.connect(bed(ctx));
    found = { volume, set: MAKERS[name](ctx, volume) };
    motors.set(name, found);
  }
  found.volume.gain.setTargetAtTime(name === 'siren' ? loud : loud * prefs.effects, context!.currentTime, 0.12);
  if (loud) found.set(level, seconds);
}

/** What is going on, so that it can be heard. Loudness and speed go from 0 to 1. */
export type Ambience = {
  tune: Tune | null;
  enclosed?: boolean;
  siren?: number;
  engine?: { kind: Engine; speed: number; loud?: number } | null;
};

/** Call on every frame while a game is on the screen. */
export function ambience(now: Ambience, seconds: number): void {
  if (!on) return;
  music(now.tune);
  const active = now.engine;
  if (active?.kind === 'truck' && (active.loud ?? 1) > 0) {
    cue('diesel', 0.22 * (active.loud ?? 1), -0.12, 0.83 + active.speed * 0.41);
    playingCues.get('diesel')?.playbackRate.setTargetAtTime(0.83 + active.speed * 0.41, context!.currentTime, 0.13);
  } else stopCue('diesel');
  if (now.siren && prefs.siren) {
    if (!playingCues.has('rotor') && !playingCues.has('yelp')) {
      const variant = seconds % 18 > 12 ? 'yelp' : 'rotor';
      cue(variant, now.siren * 0.13, now.enclosed ? 0.21 : 0);
    }
  } else {
    stopCue('rotor');
    stopCue('yelp');
  }
  if (active?.kind !== 'plane') stopCue('jet');
  motor('siren', (now.siren ?? 0) * 0.07 * prefs.siren, Number(!!now.enclosed), seconds);
  for (const kind of ['truck', 'plane', 'boat', 'helicopter'] as const) {
    const engine = now.engine?.kind === kind ? now.engine : null;
    motor(kind, engine ? (engine.loud ?? 1) * (0.1 + 0.1 * engine.speed) : 0, engine?.speed ?? 0, seconds);
  }
}

/** Ends the music, the siren and the engines. */
export function quiet(): void {
  for (const name of playingCues.keys()) stopCue(name);
  music(null);
  for (const { volume } of motors.values()) volume.gain.setTargetAtTime(0, context!.currentTime, 0.1);
}

function note(pitch: number, start: number, length: number, shape: OscillatorType, loud = 0.14, bendTo = pitch): void {
  if (!on || !prefs.effects) return;
  const ctx = ready();
  const from = ctx.currentTime + start;
  const tone = new OscillatorNode(ctx, { type: shape, frequency: pitch });
  tone.frequency.setValueAtTime(pitch, from);
  tone.frequency.linearRampToValueAtTime(bendTo, from + length * 0.8);
  const volume = new GainNode(ctx, { gain: 0 });
  volume.gain.setValueAtTime(Math.max(0.001, loud * prefs.effects), from);
  volume.gain.exponentialRampToValueAtTime(0.001, from + length);
  tone.connect(volume).connect(bed(ctx));
  tone.start(from);
  tone.stop(from + length);
}

let noise: AudioBuffer | undefined;
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Rushing water. */
function hiss(length: number, pitch: number, loud: number, pan = 0): void {
  if (!on) return;
  const ctx = ready();
  const from = ctx.currentTime;
  const source = new AudioBufferSourceNode(ctx, { buffer: noiseBuffer(ctx) });
  const tone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: pitch, Q: 0.6 });
  const volume = new GainNode(ctx, { gain: 0 });
  volume.gain.linearRampToValueAtTime(loud * prefs.effects, from + length * 0.3);
  volume.gain.linearRampToValueAtTime(0, from + length);
  source.connect(tone).connect(volume);
  if (pan && typeof StereoPannerNode !== 'undefined')
    volume.connect(new StereoPannerNode(ctx, { pan: Math.min(1, Math.max(-1, pan)) })).connect(bed(ctx));
  else volume.connect(bed(ctx));
  source.start(from, Math.random() * 0.6, length);
}

export const sounds = {
  sizzle: (side: number) => hiss(0.48, 4100, 0.088, side),
  crackle: (heat: number) => {
    if (heat > 0.1) cue('fire', heat * 0.19, 0.25);
    hiss(0.78, 310, 0.14 * heat, 0.27);
    hiss(0.046, 1800 + Math.random() * 1600, 0.051 * heat, Math.random() - 0.5);
  },
  roll: (road: number) => {
    hiss(0.66, road === 0 ? 200 : 480, 0.051, -0.2);
    if (road === 2) note(83, 0, 0.16, 'triangle', 0.062, 40);
  },
  rush: (loud: number) => hiss(1.25, 490, loud, 0.22),
  city: () => {
    hiss(1.64, 185, 0.067, -0.62);
    hiss(0.82, 370, 0.055, 0.53);
    note(391, 0.4, 0.23, 'triangle', 0.012);
  },
  birds: () => {
    note(2340, 0, 0.14, 'sine', 0.019, 3110);
    note(3120, 0.19, 0.08, 'sine', 0.014, 2450);
  },
  dispatch: () => {
    hiss(0.14, 1600, 0.048);
    note(860, 0, 0.32, 'sine', 0.062);
    note(680, 0.26, 0.31, 'sine', 0.068);
  },
  hydraulics: (side: number) => cue('hoist', 0.26, side),
  pumping: () => cue('pump', 0.18, -0.44),
  rollingCart: () => cue('cart', 0.22, -0.29),
  flaps: () => {
    cue('flaps', 0.28, 0.35);
    hiss(0.8, 355, 0.073, 0.22);
    note(216, 0.15, 0.53, 'triangle', 0.024, 147);
  },
  pump: () => {
    cue('pump', 0.25, -0.4);
    note(60, 0, 1.1, 'sawtooth', 0.042, 185);
    hiss(0.82, 485, 0.089);
  },
  conveyor: () => {
    cue('cart', 0.27, -0.53);
    hiss(0.72, 290, 0.072, -0.45);
    note(165, 0, 0.55, 'triangle', 0.05, 123);
  },
  takeoff: () => cue('jet', 0.37, 0.17),
  start: () => {
    note(55, 0, 1.5, 'triangle', 0.15, 295);
    hiss(1.3, 440, 0.12);
  },
  brake: () => {
    cue('brakes', 0.36, 0.26);
    hiss(0.68, 1700, 0.15);
    note(92, 0, 0.45, 'triangle', 0.11, 36);
  },
  gear: () => {
    hiss(0.5, 320, 0.24);
    note(165, 0, 0.58, 'sawtooth', 0.035, 88);
  },
  landing: () => {
    hiss(1.2, 560, 0.25);
    note(145, 0, 1.2, 'triangle', 0.15, 52);
  },
  rain: () => hiss(1.2, 4200, 0.025),
  tap: () => note(520, 0, 0.08, 'sine'),
  bump: () => note(120, 0, 0.35, 'square', 0.14, 50),
  tank: () => [660, 990].forEach((pitch, i) => note(pitch, i * 0.07, 0.22, 'triangle')),
  win: () => [523, 659, 784, 1047].forEach((pitch, i) => note(pitch, i * 0.13, 0.35, 'triangle')),
  door: () => [0, 1, 2, 3, 4, 5].forEach((i) => note(210 + i * 18, i * 0.09, 0.07, 'square', 0.035)),
  motor: () => note(95, 0, 0.3, 'sawtooth', 0.035, 105),
  horn: () => [311, 392, 466].forEach((pitch) => note(pitch, 0, 0.45, 'sawtooth', 0.05)),
  pop: () => note(380, 0, 0.09, 'sine', 0.22, 1300),
  sparkle: () => [784, 988, 1175, 1319, 1568].forEach((pitch, i) => note(pitch, i * 0.08, 0.5, 'sine', 0.08)),
  water: () => hiss(0.3, 2600, 0.035),
  cut: () => {
    cue('cut', 0.23, 0.25);
    note(170 + Math.random() * 40, 0, 0.2, 'sawtooth', 0.035, 120);
  },
  chime: () => [784, 622].forEach((pitch, i) => note(pitch, i * 0.35, 0.8, 'sine', 0.1)),
};

/** Prefer bundled recordings. Custom text uses local synthesis if available. */
export function radio(words: string) {
  if (!on || !prefs.voice) return;
  // Pictograms and counters remain visible while speech uses the recorded words.
  const label = words.replace(/[^a-zA-Z0-9 .!?’]/gu, '').trim();
  if (!Object.hasOwn(RADIO, words)) {
    if (Object.hasOwn(RADIO, label)) words = label;
    // Later stops have no recording with the street in it, so say what the call is.
    else if (words.includes(' · ') && (WORDS as readonly string[]).includes(words.split(' · ')[0]!))
      return void speak(words.split(' · ')[0] as Phrase);
    else if (label.startsWith('Guide left')) words = 'Guide left';
    else if (['Return', 'Pack', 'Load', 'Find', 'Help'].includes(label)) words = 'Match the picture on the cart.';
    else if (label.startsWith('Find all three')) words = 'Find all three';
  }
  if (Object.hasOwn(RADIO, words)) {
    void speak(words as keyof typeof RADIO);
    return;
  }
  if (!('speechSynthesis' in window)) return;
  const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en'));
  if (!voice) return;
  latest = undefined;
  speaking?.stop();
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(words);
  line.voice = voice;
  line.rate = 0.92;
  line.volume = prefs.voice;
  const ctx = ready(),
    gain = bed(ctx).gain;
  const release = () => {
    if (!speaking && !speechSynthesis.speaking) gain.setTargetAtTime(1, ctx.currentTime, 0.25);
  };
  line.onstart = () => {
    speaking = undefined;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setTargetAtTime(DUCKED, ctx.currentTime, 0.05);
    gain.setTargetAtTime(1, ctx.currentTime + Math.min(9, words.length * 0.105 + 0.85), 0.28);
  };
  line.onend = line.onerror = release;
  speechSynthesis.speak(line);
}
