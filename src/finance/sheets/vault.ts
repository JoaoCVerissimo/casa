import type { Desk, Hand } from '../../casa/desk';
import { fill, h, key } from '../../casa/dom';
import { Film } from '../../casa/film';
import { keep } from '../../casa/keep';
import { talk } from '../../casa/talk';
import { terms } from '../../casa/terms';
import { watch } from '../../lib/youtube';
import { FILM, resumed } from '../film';
import type { VaultNews } from '../vault';

/** How often to write down how far somebody is, in milliseconds. */
const EVERY = 1000;
/** 754 seconds are 12:34. */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * One film, and no other. YouTube's player offers more of them in a corner of its own, and nobody may cover that. Whoever
 * picks one gets it in a new tab, on YouTube. Should one ever start in here, this one comes back on. And once it is over,
 * the player goes away before it can fill up with the others.
 */
export function mount({ body, tell }: Desk<VaultNews>): Hand {
  const my = keep('vault', { at: 0 }, 'finance');
  const says = h('p', { class: 'says', role: 'status' });
  const place = h('div', { class: 'stack' });
  let writes = 0;
  /** How far it was when somebody last looked, in seconds. */
  let last = 0;
  /** Puts something else in its place. Whoever has got here with the keyboard stays where they are. */
  function show(...kids: Parameters<typeof h>[2][]): void {
    const inside = place.contains(document.activeElement);
    fill(place, ...kids);
    if (inside) place.querySelector('button')?.focus({ preventScroll: true });
  }

  const film: Film = new Film({
    started: () => runs(true),
    stopped: () => runs(false),
    known: () => runs(true),
    other: () => {
      film.play(FILM.id, last);
      says.textContent = 'In here there is only this one, so I have put it back on.';
    },
    says: (words) => (says.textContent = words),
    // Not in the middle of what the player is doing right now.
    ended: () => setTimeout(() => away('That was all of it.', 'Watch it again')),
  });

  function runs(on: boolean): void {
    note();
    clearInterval(writes);
    if (on) writes = window.setInterval(note, EVERY);
    // A record that is on somewhere else gets softer.
    talk.says(film, on);
    tell({ runs: on });
  }
  /** Writes down how far it is, as long as it is the right one. */
  function note(): void {
    if (film.id === FILM.id) my.at = resumed((last = film.at));
  }

  /** Before the film, and after it. Until somebody presses the button, nothing comes from YouTube. */
  function away(words = '', again = 'Play it'): void {
    clearInterval(writes);
    film.close();
    talk.says(film, false);
    tell({ runs: false });
    says.textContent = words;
    if (words) my.at = 0;
    const { at } = my;
    show(
      h('p', { class: 'row' }, key(at ? `Go on at ${clock(at)}` : again, () => play(at)), at > 0 && key('From the beginning', () => play(0), true)),
      h('p', { class: 'source' }, 'It plays on YouTube, with YouTube’s ', terms(), '.'));
  }
  function play(at: number): void {
    last = at;
    says.textContent = '';
    show(film.el, h('p', { class: 'row' }, key('Take it away', () => (note(), away()), true), h('a', { href: watch({ id: FILM.id }), target: '_blank', rel: 'noreferrer' }, 'Watch it on YouTube instead')));
    film.play(FILM.id, at);
  }

  fill(body, h('h3', null, FILM.title), h('p', { class: 'source' }, `By ${FILM.by}, ${Math.round(FILM.seconds / 60)} minutes`), place, says);
  away();
  return {
    here(is) {
      if (is) return;
      note();
      away();
    },
  };
}
