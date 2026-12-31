import { calm, prefs } from './crew.ts';

// Independent short clips keep the encoder memory bounded even during a long rescue.
// Only the game's canvas is sampled. This never opens a camera, microphone or network.
export class Film {
  private output = document.createElement('canvas');
  private clips: { id: number; blob: Blob; duration: number }[] = [];
  private sequence = 0;
  private last = -10;
  private since = 0;
  private blocked = false;
  private recorder?: MediaRecorder;
  private stream?: MediaStream;
  private disposed = false;
  private ctx = this.output.getContext('2d', { alpha: false });
  frame(source: HTMLCanvasElement, now: number) {
    if (
      this.blocked ||
      this.disposed ||
      !this.ctx ||
      !this.output.captureStream ||
      typeof MediaRecorder === 'undefined' ||
      prefs.quality === 'Speed' ||
      calm() ||
      now - this.last < 1 / 25
    )
      return;
    try {
      if (this.recorder && (now - this.since >= 6 || now - this.last > 1.2)) this.cut();
      this.last = now;
      if (!this.recorder) {
        const ratio = Math.min(1, 576 / Math.max(source.width, source.height));
        this.output.width = Math.max(2, 2 * Math.floor((source.width * ratio) / 2));
        this.output.height = Math.max(2, 2 * Math.floor((source.height * ratio) / 2));
        this.since = now;
        const stream = (this.stream = this.output.captureStream(24));
        const rec = (this.recorder = new MediaRecorder(stream, { videoBitsPerSecond: 950000 }));
        const id = ++this.sequence;
        const start = now;
        const pieces: Blob[] = [];
        rec.ondataavailable = (e) => {
          if (e.data.size) pieces.push(e.data);
        };
        rec.onerror = () => {
          this.blocked = true;
          this.ends.delete(id);
          if (this.recorder === rec) this.cut();
        };
        rec.onstop = () => {
          const duration = Number(this.ends.get(id) ?? start) - start;
          this.ends.delete(id);
          if (this.disposed || !pieces.length || duration < 0.55) return;
          const blob = new Blob(pieces, { type: rec.mimeType || pieces[0]!.type });
          if (blob.size > 2400000) return;
          this.clips.push({ id, blob, duration });
          this.clips.sort((a, b) => a.id - b.id);
          if (this.clips.length > 2) this.clips.shift();
        };
        rec.start();
      }
      this.ctx.drawImage(source, 0, 0, this.output.width, this.output.height);
    } catch {
      this.blocked = true;
      this.cut();
    }
  }
  private ends = new Map<number, number>();
  cut() {
    const rec = this.recorder;
    this.recorder = undefined;
    if (rec && rec.state !== 'inactive') {
      this.ends.set(this.sequence, this.last);
      rec.stop();
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
  }
  movie() {
    const last = this.clips.at(-1);
    if (!last || calm() || prefs.quality === 'Speed') return [];
    return (last.duration < 4.2 ? this.clips : [last]).map((c) => URL.createObjectURL(c.blob));
  }
  dispose() {
    this.disposed = true;
    this.cut();
    this.ends.clear();
    this.clips = [];
    this.output.width = 0;
  }
}
