import { calm, prefs } from './crew.ts';
import { h } from './dom.ts';
import { action } from './controls.ts';

/** Bounded, local highlights. Never read the microphone, camera, or the rest of the screen. */
export class Highlights {
  private board = h('canvas', {});
  private frames: string[] = [];
  private last = -1;
  private seen = -1;
  private timer?: number;
  private screen?: HTMLElement;
  capture(surface: HTMLCanvasElement, t: number, frame: number) {
    if (this.seen === frame) return;
    this.seen = frame;
    if (t - this.last < (prefs.quality === 'Speed' || calm() ? 0.42 : 0.17)) return;
    this.last = t;
    const board = this.board;
    board.width = 352;
    board.height = Math.min(448, Math.round((352 * surface.height) / surface.width));
    const ctx = board.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(surface, 0, 0, board.width, board.height);
    // A skipped test frame or a discarded WebGL buffer should never be saved.
    const pixel = ctx.getImageData(5, 5, 1, 1).data;
    if (!pixel[3] || !(pixel[0] || pixel[1] || pixel[2])) return;
    const photo = board.toDataURL('image/jpeg', 0.78);
    if (photo.length > 69000) return;
    this.frames.push(photo);
    if (this.frames.length > 68) this.frames.splice(5, 1);
  }
  get photo() {
    return this.frames.at(-1);
  }
  show(ui: HTMLElement) {
    if (!this.frames.length) return;
    const img = h('img', {});
    let i = 0;
    this.screen = h(
      'section',
      { class: 'reel' },
      img,
      action('Done', () => this.close(), 'red big'),
    );
    ui.append(this.screen);
    const timeline = h('progress', { label: 'Replay progress' });
    timeline.max = this.frames.length;
    const toggle = action('Pause replay', () => {
      paused = !paused;
      toggle.textContent = paused ? '▶ Play' : 'Ⅱ Pause';
      toggle.ariaLabel = paused ? 'Play replay' : 'Pause replay';
    });
    let paused = false;
    const row = h('div', { class: 'playback' }, toggle, timeline, this.screen.lastElementChild!);
    this.screen.append(row);
    const tick = () => {
      if (paused) return;
      timeline.value = (i % this.frames.length) + 1;
      img.src = this.frames[i++ % this.frames.length]!;
    };
    tick();
    this.timer = window.setInterval(tick, prefs.quality === 'Speed' || calm() ? 360 : 180);
  }
  close() {
    clearInterval(this.timer);
    this.screen?.remove();
  }
}
