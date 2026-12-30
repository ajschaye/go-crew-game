/** Speech and short sounds. All of it is made by the browser, so there are no sound files. */
let on = true;
let context: AudioContext | undefined;

export function setSound(value: boolean): void {
  on = value;
  if (!on) globalThis.speechSynthesis?.cancel();
}

/** Reads words aloud. The first call on a page has to come from a tap, or iOS stays silent. */
export function speak(words: string): void {
  const voice = globalThis.speechSynthesis;
  if (!on || !voice) return;
  voice.cancel();
  const line = new SpeechSynthesisUtterance(words);
  line.lang = 'en-US';
  line.rate = 0.9;
  voice.speak(line);
}

function note(pitch: number, start: number, length: number, shape: OscillatorType): void {
  const ctx = (context ??= new AudioContext());
  if (ctx.state !== 'running') void ctx.resume();
  const from = ctx.currentTime + start;
  const tone = new OscillatorNode(ctx, { type: shape, frequency: pitch });
  const volume = new GainNode(ctx, { gain: 0.16 });
  volume.gain.setValueAtTime(0.16, from);
  volume.gain.exponentialRampToValueAtTime(0.001, from + length);
  tone.connect(volume).connect(ctx.destination);
  tone.start(from);
  tone.stop(from + length);
}

export const sounds = {
  tap: () => on && note(520, 0, 0.08, 'sine'),
  bump: () => on && note(110, 0, 0.3, 'square'),
  win: () => on && [523, 659, 784, 1047].forEach((pitch, i) => note(pitch, i * 0.13, 0.35, 'triangle')),
};
