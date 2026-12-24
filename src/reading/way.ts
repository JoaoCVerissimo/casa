import { h } from '../casa/dom';
import { called, namesOf } from './book/names';
import { blockAt } from './text/chapters';
import type { Volume } from './volume';

/** A whole book as one line: where somebody is, where its chapters begin, and a way to go anywhere else in it. */
export interface Way {
  el: HTMLElement;
  /** Somebody is moving it right now. */
  readonly held: boolean;
  show(volume: Volume, letter: number): void;
}

export function way(go: (letter: number) => void, moves?: (letter: number | null) => void): Way {
  const where = h('input', { type: 'range', min: '0', step: '1', 'aria-label': 'Where in the book' });
  const ticks = h('div', { class: 'ticks', 'aria-hidden': 'true' });
  const bubble = h('output', { class: 'bubble', hidden: true });
  let of: Volume | null = null;
  let held = false;
  const nameAt = (letter: number) => called(namesOf(of!)[blockAt(of!.at, letter)]!);
  where.addEventListener('input', () => {
    if (!of) return;
    held = true;
    bubble.hidden = false;
    const letter = Number(where.value);
    bubble.textContent = nameAt(letter);
    bubble.style.left = `${(letter / Number(where.max)) * 100}%`;
    moves?.(letter);
  });
  where.addEventListener('change', () => {
    held = false;
    bubble.hidden = true;
    moves?.(null);
    if (of) go(Number(where.value));
  });
  return {
    el: h('div', { class: 'way' }, ticks, where, bubble),
    get held() {
      return held;
    },
    show(volume, letter) {
      const all = volume.at.at(-1)!;
      if (of !== volume) {
        of = volume;
        where.max = String(all);
        ticks.replaceChildren(...volume.at.slice(1, -1).map((v) => h('i', { style: `left: ${(v / all) * 100}%` })));
      }
      if (!held) where.value = String(letter);
      where.setAttribute('aria-valuetext', `${nameAt(letter)}, ${Math.round((letter / all) * 100)} percent`);
    },
  };
}
