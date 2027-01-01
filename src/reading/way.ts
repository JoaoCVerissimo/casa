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

/** `one` is what an arrow key does, and `moves` hears about every letter on the way there. */
export function way(go: (letter: number) => void, one: (way: 1 | -1) => void, moves?: (letter: number | null) => void): Way {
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
    // As soon as nobody holds it any more, it shows again how far the book is. So this has to be asked before that.
    const letter = Number(where.value);
    held = false;
    bubble.hidden = true;
    moves?.(null);
    if (of) go(letter);
  });
  // One step of it is a single letter, and that is still the same line on the same page. Nobody would get anywhere like that.
  where.addEventListener('keydown', (e) => {
    const on = e.key === 'ArrowRight' || e.key === 'ArrowUp';
    if ((!on && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown') || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (of) one(on ? 1 : -1);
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
