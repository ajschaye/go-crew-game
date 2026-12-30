/** One histogram per play session. No event contents, IDs, timestamps or uploads. */
export class FrameReport {
  private bins = new Uint32Array(1001);
  private total = 0;
  private count = 0;
  private stalls = 0;
  private draws = 0;
  private triangles = 0;
  add(ms: number, calls: number, triangles: number) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    const bin = Math.min(1000, Math.round(ms));
    this.bins[bin] = this.bins[bin]! + 1;
    this.count++;
    this.total += ms;
    if (ms >= 100) this.stalls++;
    this.draws = Math.max(this.draws, calls);
    this.triangles = Math.max(this.triangles, triangles);
  }
  get summary() {
    if (!this.count) return;
    const percentile = (part: number) => {
      let left = Math.ceil(part * this.count);
      return this.bins.findIndex((n) => (left -= n) <= 0);
    };
    return {
      fps: Math.round((1000 * this.count) / this.total),
      median: percentile(0.5),
      p95: percentile(0.95),
      stalls: this.stalls,
      draws: this.draws,
      triangles: this.triangles,
      seconds: Math.round(this.total / 1000),
    };
  }
}
type Phase = { frames: number; seconds: number; geometries: number; textures: number };
export function measure(key: string, elapsed: number, memory: { geometries: number; textures: number }) {
  let sample = diagnostics.phases.get(key);
  if (!sample) {
    sample = { frames: 0, seconds: 0, geometries: 0, textures: 0 };
    diagnostics.phases.set(key, sample);
  }
  sample.frames++;
  sample.seconds += elapsed;
  sample.geometries = Math.max(memory.geometries, sample.geometries);
  sample.textures = Math.max(memory.textures, sample.textures);
}
export const diagnostics = { phases: new Map<string, Phase>(), frames: new FrameReport(), graphics: 0, errors: 0 };
export function reportText() {
  const s = diagnostics.frames.summary;
  const detail = s
    ? `Last game · ${s.seconds}s · ${s.fps} fps average\nFrame times in ms · median ${s.median} · 95th percentile ${s.p95}\n${s.stalls} frames over 100 ms · peak ${s.draws} draws · ${s.triangles.toLocaleString()} triangles`
    : 'Play a game to check frame rate here.';
  const help = s && s.seconds >= 10 && s.fps < 35 ? '\nTry Speed graphics for smoother play.' : '';
  const rows = Array.from(
    diagnostics.phases,
    ([key, v]) =>
      key +
      ' · ' +
      Math.round(v.frames / Math.max(v.seconds, 0.001)) +
      ' fps · peak ' +
      v.geometries +
      ' geometries · ' +
      v.textures +
      ' textures',
  );
  return (
    [detail, ...rows].join('\n') +
    '\nThis session · ' +
    diagnostics.graphics +
    ' graphics resets · ' +
    diagnostics.errors +
    ' errors' +
    help
  );
}
