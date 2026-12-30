import { action } from './controls.ts';
import { radio, sounds } from './audio.ts';
import { h } from './dom.ts';

const shapes: Record<string, string> = { '★': 'star', '♥': 'heart', '▲': 'triangle', '✓': 'check mark' };

/** Give a directional hint after two misses. The child still makes the match.
 * The hand and outline stay in place even when audio or motion are off. */
export function matchingButtons(options: string[], match: string, finish: () => void) {
  const group = h('div', { class: 'sort' });
  let missed = 0;
  const choices = options.map((item) =>
    action(
      item,
      () => {
        if (item === match) return finish();
        sounds.bump();
        if (++missed < 2) return radio('Try the same picture or number.');
        const index = options.indexOf(match);
        const where = index === 0 ? 'on the left' : index === options.length - 1 ? 'on the right' : 'in the middle';
        choices[index]!.classList.add('show-me');
        const what = shapes[match] ?? (/^\d+$/.test(match) ? 'number ' + match : 'picture');
        radio('Tap the ' + what + ' ' + where + '. Follow my hand.');
      },
      'act',
    ),
  );
  group.append(...choices);
  return group;
}
