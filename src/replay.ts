import { Film } from './film.ts';
import { calm, prefs } from './crew.ts';
import { h } from './dom.ts';
import { action } from './controls.ts';

/** Bounded, local highlights. Never read the microphone, camera, or the rest of the screen. */
export class Highlights {
  private film = new Film();
  private release?: () => void;
  cut() {
    this.film.cut();
  }
  dispose() {
    this.close();
    this.film.dispose();
    this.frames.length = 0;
  }
  private board = h('canvas', {});
  private frames: string[] = [];
  private last = -1;
  private seen = -1;
  private timer?: number;
  private screen?: HTMLElement;
  capture(surface: HTMLCanvasElement, t: number, frame: number, film = true, slow = false) {
    if (this.seen === frame) return;
    this.seen = frame;
    if (film) this.film.frame(surface, t);
    if (t - this.last < (slow ? 0.7 : prefs.quality === 'Speed' || calm() ? 0.42 : 0.17)) return;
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
    this.close();
    this.cut();
    let i = 0;
    const urls = this.film.movie();
    const cinema = h('div', { class: 'cinema' }, img);
    const video = h('video', {});
    video.muted = true;
    video.playsInline = true;
    let clip = 0;
    let active = false;
    this.screen = h(
      'section',
      { class: 'reel' },
      cinema,
      action('Done', () => this.close(), 'red big'),
    );
    ui.append(this.screen);
    const timeline = h('progress', { label: 'Replay progress' });
    timeline.max = this.frames.length;
    const toggle = action('Pause replay', () => {
      paused = !paused;
      if (active) {
        if (paused) video.pause();
        else void video.play().catch(fallback);
      }
      toggle.textContent = paused ? '▶ Play' : 'Ⅱ Pause';
      toggle.ariaLabel = paused ? 'Play replay' : 'Pause replay';
    });
    let paused = false;
    const row = h('div', { class: 'playback' }, toggle, timeline, this.screen.lastElementChild!);
    this.screen.append(row);
    const fallback = () => {
      active = false;
      video.hidden = true;
      timeline.max = this.frames.length;
    };
    const nextClip = () => {
      video.src = urls[clip]!;
      if (!paused) void video.play().catch(fallback);
    };
    this.release = () => {
      video.onended = video.onplaying = video.onerror = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
    const tick = () => {
      if (active) {
        if (Number.isFinite(video.duration) && video.duration > 0)
          timeline.value = ((clip + video.currentTime / video.duration) * 100) / urls.length;
        return;
      }
      if (paused) return;
      timeline.value = (i % this.frames.length) + 1;
      img.src = this.frames[i++ % this.frames.length]!;
    };
    tick();
    if (urls.length) {
      video.hidden = true;
      cinema.append(video);
      video.onplaying = () => {
        active = true;
        video.hidden = false;
        timeline.max = 100;
        if (paused) video.pause();
      };
      video.onended = () => {
        clip = (clip + 1) % urls.length;
        nextClip();
      };
      video.onerror = fallback;
      nextClip();
    }
    this.timer = window.setInterval(tick, prefs.quality === 'Speed' || calm() ? 360 : 180);
  }
  close() {
    this.release?.();
    this.release = undefined;
    clearInterval(this.timer);
    this.screen?.remove();
  }
}
