import { sounds, speak } from './audio.ts';
import type { Phrase } from './phrases.ts';

type Props = {
  /** Does not say its words, because somebody in the scene is about to speak. */
  quiet?: boolean; class?: string; label?: string; pressed?: boolean; disabled?: boolean };

/** Makes an element with children. Text is always added as text, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.label) el.setAttribute('aria-label', props.label);
  if (props.pressed !== undefined) el.setAttribute('aria-pressed', String(props.pressed));
  if (props.disabled) el.setAttribute('disabled', '');
  el.append(...children);
  return el;
}

/** A button that says its words when tapped, then acts. */
export function button(words: Phrase, act: () => void, props: Props = {}, ...children: (Node | string)[]): HTMLButtonElement {
  const el = h('button', props, ...(children.length ? children : [words]));
  el.type = 'button';
  el.addEventListener('click', () => {
    sounds.tap();
    if (!props.quiet) void speak(words);
    act();
  });
  return el;
}

/** A heading that is read aloud when tapped. `shown` can add to the words. */
export const heading = (words: Phrase, shown: string = words): HTMLElement =>
  h('h1', {}, button(words, () => {}, { class: 'words' }, shown, h('span', { class: 'speaker' }, '🔊')));
