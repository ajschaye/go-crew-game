import { sounds, speak } from './audio.ts';

type Props = { class?: string; label?: string; pressed?: boolean; disabled?: boolean };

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
export function button(words: string, act: () => void, props: Props = {}, ...children: (Node | string)[]): HTMLButtonElement {
  const el = h('button', props, ...(children.length ? children : [words]));
  el.type = 'button';
  el.addEventListener('click', () => {
    sounds.tap();
    speak(words);
    act();
  });
  return el;
}

/** A heading that is read aloud when tapped. */
export const heading = (words: string): HTMLElement =>
  h('h1', {}, button(words, () => {}, { class: 'words' }, words, h('span', { class: 'speaker' }, '🔊')));
