import { h, svg } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { Plainly } from '../../lib/plainly';
import { teller } from '../tell/teller';
import { blockAt, lettersOf } from '../text/chapters';
import { tongueOf } from '../words/bases';
import { type Picked, wordAt, wordBeside } from '../words/pick';
import { open } from './open';
import { reader } from './reader';

/** What a word means, on a small piece of paper next to it. It never turns a page, and never stops whoever reads aloud. */

/** Somebody who waits longer than this wants to know what for, in milliseconds. */
const SOON = 250;
/** How far it stays away from the word and from the edge of the window, how wide it gets, and how high it has to be at least. */
const [GAP, EDGE, WIDE, HIGH] = [9, 10, 350, 170];

const arrow = (d: string) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));
const nameOf = (lang: string): string => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(lang.slice(0, 2)) ?? lang;
  } catch {
    return lang;
  }
};

export interface Slip {
  el: HTMLElement;
  /** True while it lies there. */
  readonly on: boolean;
  /** Looks up the word at a letter of the book. False if there is none. `held` if somebody has kept a finger on it. */
  show(letter: number, by?: 'thumb' | 'held' | 'keys'): boolean;
  /** Looks up the first word in sight, and takes the keys. */
  begin(): void;
  close(back?: boolean): void;
  /** The book has changed: another page, or another size. */
  moved(): void;
}

export function slip(button: HTMLElement): Slip {
  const my = keep('slip', { held: false }, 'reading');
  /** Which chapter, and which word of it. */
  let at: { c: number; picked: Picked } | null = null;
  let turn = 0;
  const says = h('div', { class: 'says', role: 'status' });
  const hint = h('p', { class: 'source' });
  const step = (way: 1 | -1) => h('button', { type: 'button', 'aria-label': way > 0 ? 'The next word' : 'The word before', onclick: () => beside(way) }, arrow(way > 0 ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'));
  const el = h('div', { class: 'slip-of-paper', role: 'group', 'aria-label': 'What this word means', tabIndex: -1, hidden: true },
    h('div', { class: 'ways' }, step(-1), step(1), h('button', { type: 'button', class: 'shut', 'aria-label': 'Put it away', onclick: () => close(true) }, '×')),
    says, hint);

  /** The text of the chapter in sight, and where that begins in the book. */
  const chapter = (): { c: number; text: string; start: number } | null => {
    const { volume } = reader;
    if (!volume || volume.sound || volume.scanned) return null;
    const c = blockAt(volume.at, reader.from);
    return { c, text: lettersOf(volume.chapters[c]!), start: volume.at[c]! };
  };

  /** Puts it below the word, or above if there is more room. It may be higher than the page, but never lie on the word. */
  function place(): void {
    const it = chapter();
    const rects = it && at && it.c === at.c ? reader.rects(it.start + at.picked.from, it.start + at.picked.to) : [];
    if (!rects.length) return;
    const { x, wide: w, two, strip, bar } = open.format;
    // A word can be on two lines, and even on two pages. Then the last half of it counts.
    const first = rects.length > 1 && rects[0]!.y > rects.at(-1)!.y ? rects.at(-1)! : rects[0]!;
    const last = rects.at(-1)!;
    const wide = Math.min(WIDE, innerWidth - EDGE * 2);
    const middle = last.x + last.w / 2;
    // On the page the word is on, as long as that is wide enough.
    const [left, right] = two ? (middle < x ? [x - w, x] : [x, x + w]) : [x, x + w];
    const [min, max] = right - left >= wide + EDGE * 2 ? [left + EDGE, right - EDGE] : [EDGE, innerWidth - EDGE];
    const below = innerHeight - bar - (last.y + last.h) - GAP;
    const above = first.y - strip - GAP;
    const under = below >= HIGH || below >= above;
    Object.assign(el.style, {
      left: `${Math.round(Math.min(max - wide, Math.max(min, middle - wide / 2)))}px`,
      width: `${wide}px`,
      top: under ? `${Math.round(last.y + last.h + GAP)}px` : '',
      bottom: under ? '' : `${Math.round(innerHeight - first.y + GAP)}px`,
      maxHeight: `${Math.round(Math.max(120, under ? below : above))}px`,
    });
  }

  async function write(picked: Picked): Promise<void> {
    const mine = ++turn;
    const lang = reader.volume!.lang;
    const tongue = tongueOf(lang);
    const fill = (...kids: (Node | string)[]) => {
      if (mine !== turn) return;
      says.replaceChildren(...kids);
      el.scrollTop = 0;
      place();
    };
    const title = h('h3', { lang }, picked.word);
    if (!tongue) return fill(title, h('p', null, `I only have dictionaries for English and Portuguese${lang && lang !== 'und' ? `, and this book is in ${nameOf(lang)}` : ''}.`));
    const wait = window.setTimeout(() => fill(title, h('p', null, 'Looking it up…')), SOON);
    try {
      const { KINDS, lookUp, SAYS } = await import('../words/dictionary').catch(() => {
        throw new Plainly('The dictionary did not arrive. Are you online?');
      });
      const { tongue: knows, found } = await lookUp(picked.word, tongue, picked.begins);
      clearTimeout(wait);
      if (!found.length) return fill(title, h('p', null, 'None of my dictionaries has this word. It may be a name.'));
      const sources = new Map<string, string>();
      const all = found.flatMap(({ word, senses }) => [
        h('h3', { lang: knows }, word),
        ...senses.map(([from, kind, ...means]) => {
          const [name, link] = SAYS[knows][from];
          if (!sources.has(name)) sources.set(name, link(word));
          const some = means.map((m) => h('li', null, m));
          return h('div', { lang: knows }, KINDS[knows][kind] && h('p', { class: 'kind' }, KINDS[knows][kind]), h('ol', { class: some.length === 1 ? 'one' : '' }, ...some));
        }),
      ]);
      fill(...(knows === tongue ? [] : [h('p', { class: 'source' }, `This book is in ${nameOf(tongue)}, but this looks like ${nameOf(knows)}.`)]), ...all,
        h('p', { class: 'source' }, 'From ', ...[...sources].flatMap(([name, href], i) => [i ? ' and ' : '', h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, name)]), '.'));
    } catch (why) {
      clearTimeout(wait);
      if (!(why instanceof Plainly)) console.warn(why);
      fill(title, h('p', null, why instanceof Plainly ? why.message : 'Something went wrong while I was looking.'));
    }
  }

  function put(it: { c: number; start: number }, picked: Picked): void {
    at = { c: it.c, picked };
    el.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    reader.point([it.start + picked.from, it.start + picked.to]);
    place();
    void write(picked);
  }
  /** Goes on to the next word, and turns the page if there is none left on this one. */
  function beside(way: 1 | -1): void {
    const it = chapter();
    if (!it) return;
    const sight = [reader.from - it.start, Math.min(it.text.length, reader.to - it.start)] as const;
    const next = wordBeside(it.text, at?.c === it.c ? at.picked : null, way, sight);
    if (next) return put(it, next);
    at = null;
    if (reader.turn(way)) window.setTimeout(() => !el.hidden && beside(way), 0);
  }
  function close(back = false): void {
    if (el.hidden) return;
    turn++;
    at = null;
    if (back || el.contains(document.activeElement)) button.focus({ preventScroll: true });
    el.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    reader.point(null);
  }

  // Arrows go from word to word in here, and not from page to page.
  el.addEventListener('keydown', (e) => {
    const way = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!way || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    beside(way);
  });

  return {
    el,
    get on() {
      return !el.hidden;
    },
    show(letter, by) {
      const it = chapter();
      const picked = it && wordAt(it.text, letter - it.start);
      if (!it || !picked) return false;
      if (at && !el.hidden && at.c === it.c && at.picked.from === picked.from) return true;
      if (by === 'held') my.held = true;
      hint.textContent = by === 'thumb' && !my.held ? 'At the edge of a page, a touch turns it. To look up a word that stands there, hold it.' : '';
      put(it, picked);
      return true;
    },
    begin() {
      hint.textContent = 'The arrow keys go from word to word.';
      at = null;
      el.hidden = false;
      beside(1);
      el.focus({ preventScroll: true });
    },
    close,
    moved() {
      if (el.hidden || !at) return;
      const it = chapter();
      const there = it && it.c === at.c && it.start + at.picked.from < reader.to && it.start + at.picked.to > reader.from;
      if (there) place();
      // Whoever is being read to may still be reading this one when the voice has turned the page.
      else if (!teller.on) close();
    },
  };
}
