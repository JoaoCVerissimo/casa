import type { Desk, Hand } from '../../casa/desk';
import { fill, h, key } from '../../casa/dom';
import { catching, drop } from '../../casa/drops';
import { bytes, day, many } from '../../lib/numbers';
import { heardOf } from '../books';
import { lasts } from '../book/names';
import { cover, ready } from '../covers/print';
import type { News } from '../desk';
import { shelve, TAKES } from '../own/bring';
import { drop as away, isPassing } from '../own/store';
import { forget, placeOf } from '../places';
import { type Item, shelf } from '../shelf';
import { table } from '../table';
import { teller } from '../tell/teller';
import { PACE } from '../text/sentences';

/** Letters somebody reads in a second if they do not move their lips. */
const SILENT = 24;
/** How far somebody has to be in a book before it is worth a word. */
const BEGUN = 0.004;
const SORTS: Record<string, string> = { epub: 'An e-book', pdf: 'A PDF', page: 'A web page', plain: 'A text file', sound: 'A recording' };

/** `About 2 h to read, or 3 h to hear`. */
const takes = (read: number, hear: number): string => {
  const [a, b] = [lasts(read), lasts(hear)];
  return `${read < 30 ? 'Less than a minute' : `About ${a}`} to read${a === b ? '' : ','} or ${a === b ? '' : `${b} `}to hear.`;
};

/** What there is to say about the book somebody has picked, and all the others underneath. */
export function mount({ body, tell }: Desk<News['books']>): Hand {
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  const place = body.closest<HTMLElement>('.place')!;
  const list = place.querySelector<HTMLOListElement>('.covers')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let here = false;
  /** The one somebody has picked. */
  let chosen = '';

  const about = h('div', { class: 'chosen', 'aria-live': 'polite' });
  const says = h('p', { class: 'says problem', role: 'status' });
  const busy = h('p', { class: 'source', role: 'status', hidden: true });

  /* Bringing one along ------------------------------------------------------------------------- */

  const take = async (files: File[], id?: string) => {
    says.textContent = '';
    busy.hidden = false;
    busy.textContent = `Reading ${many(files.length, 'file')}…`;
    try {
      const { cards, wrong } = await shelve(files, { id, report: (share) => (busy.textContent = `Reading ${many(files.length, 'file')}… ${Math.round(share * 100)} percent`) });
      says.textContent = wrong.join(' ');
      if (cards[0]) {
        await shelf.look();
        pick(cards[0].id, true);
      }
    } catch (why) {
      console.warn(why);
      says.textContent = 'That did not work. Maybe try another file?';
    } finally {
      busy.hidden = true;
    }
  };
  const zone = drop('Choose a book', {
    accept: TAKES,
    take: (files) => void take(files),
    more: 'An e-book (EPUB), a PDF, a text file, or the sound files of a book that somebody reads. It gets a cover, and it stays in this browser until you throw it away.',
  });
  zone.classList.add('slim');
  catching(() => (here ? (files) => void take(files, wanted()) : undefined));
  /** The book whose place is being kept free, if that is the one somebody is looking at. */
  const wanted = () => {
    const it = shelf.find(chosen);
    return it?.look.waiting ? it.id : undefined;
  };

  body.append(about, busy, says);
  place.querySelector('.bring')!.replaceChildren(h('h3', null, 'Your own books'), zone);

  /* The one somebody has picked ---------------------------------------------------------------- */

  const face = h('div', { class: 'face', 'aria-hidden': 'true' });
  const open = (it: Item): HTMLElement[] => {
    const { id, book, card } = it;
    const been = placeOf(id);
    const share = been ? been.letter / been.of : 0;
    const begun = share > BEGUN && share < 0.995;
    const listen = h('a', { class: card?.kind === 'sound' ? 'key large' : 'key', href: `${base}reading/radio/`, onclick: () => void table.lay(id).then((it) => it && !teller.on && teller.play()) }, begun ? 'Listen on' : 'Listen');
    const letters = card?.letters ?? book?.letters ?? 0;
    const long = h('p', { class: 'source' });
    if (card?.kind === 'sound') long.textContent = `About ${lasts(letters / PACE)} to hear, in ${many(card.tracks!.length, 'part')}.`;
    else if (card?.scanned) long.textContent = 'These are pictures of pages, so nobody can read them aloud.';
    else {
      long.textContent = takes(letters / SILENT, letters / PACE);
      // Whoever has recorded it knows better how long it takes.
      if (book?.heard && !card)
        void heardOf(id)?.then(({ by, parts }) => {
          long.textContent = `${takes(letters / SILENT, parts.reduce((sum, p) => sum + p.seconds, 0))} ${by} ${/ and |,/.test(by) ? 'read' : 'reads'} it aloud, and so can your computer.`;
        }, () => undefined);
    }
    const where = begun ? h('p', { class: 'been' }, h('i', { style: `width: ${share * 100}%` }), h('span', null, `You are ${Math.max(1, Math.round(share * 100))} percent in.`)) : null;
    const buttons = h('div', { class: 'row' },
      card?.kind === 'sound' ? null : h('a', { class: 'key large', href: `${base}reading/book/#${id}` }, begun ? 'Read on' : 'Read it'),
      card?.scanned ? null : listen,
    );
    return [
      names(it),
      ...(book ? [h('p', null, book.text)] : []),
      long,
      ...(where ? [where] : []),
      buttons,
    ];
  };
  const names = ({ look, book }: Item) => h('div', { class: 'names' }, h('h3', null, look.title), book?.more && h('p', { class: 'more' }, book.more), h('p', { class: 'by' }, [look.author, book?.year].filter(Boolean).join(', '), book?.by && `. Translated by ${book.by}`));

  /** What becomes of the ones somebody has brought. */
  const keeping = (it: Item): HTMLElement => {
    const { card, id } = it;
    const { sort, bytes: size, added } = card!;
    const line = h('p', { class: 'source' }, `${SORTS[sort] ?? 'A file'} of ${bytes(size)} that you brought here on ${day(new Date(`${added}T12:00`))}. ${isPassing(id) ? 'This browser does not keep anything, so it is gone when you close this page.' : 'It is kept in this browser, and nowhere else.'} `);
    const ask = h('button', { type: 'button', class: 'link', onclick: () => {
      const yes = key('Throw it away', () => void away(id).then(() => forget(id), (e: unknown) => (says.textContent = e instanceof Error ? e.message : 'That did not work.')));
      const no = key('Keep it', () => write(), true);
      line.replaceWith(h('p', { class: 'source' }, 'The file you brought it from stays where it is. Only the copy in here is gone.'), h('div', { class: 'row' }, yes, no));
      yes.focus();
    } }, 'Throw it away');
    line.append(ask);
    return line;
  };

  function write(): void {
    const it = shelf.find(chosen);
    if (!it) return;
    const { book, card, look } = it;
    const inside: (HTMLElement | null)[] = look.waiting
      ? [names(it), h('p', null, book!.text), h('p', null, book!.rights), waiting(it)]
      : [...open(it), card ? keeping(it) : rights(it)];
    fill(about, face, h('div', { class: 'words' }, inside));
    void ready().then(() => {
      if (shelf.find(chosen) === it) face.replaceChildren(cover(look, 168));
    });
    for (const a of list.querySelectorAll<HTMLElement>('a')) {
      if (a.dataset.id === chosen) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  }
  const waiting = ({ id }: Item) => {
    const it = drop('Choose your copy', { accept: TAKES, take: (files) => void take(files, id), more: 'An e-book, a PDF, or the sound files of an audiobook, as long as they are not locked.' });
    it.classList.add('slim');
    return it;
  };
  const rights = ({ book }: Item) => h('p', { class: 'source' }, book!.rights, book!.source && [' ', h('a', { href: book!.source, target: '_blank', rel: 'noreferrer' }, 'Where it comes from'), '.'], book!.from !== 'casa' && ` Brought along by ${book!.from}.`);

  function pick(id: string, up = false): void {
    if (!shelf.find(id)) return;
    chosen = id;
    if (here && decodeURIComponent(location.hash.slice(1)) !== id) history.replaceState(history.state, '', `#${id}`);
    tell({ chosen: id });
    write();
    // On a phone, what it leads to is further up.
    if (up) place.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  }

  /* All of them -------------------------------------------------------------------------------- */

  const drawn = new Map<string, HTMLElement>();
  const fillList = () => {
    // What the page came with is only there for whoever has no JavaScript.
    list.replaceChildren(...shelf.items.map((it) => {
      const { id, look } = it;
      const mark = `${id} ${look.waiting} ${look.title}`;
      let li = drawn.get(mark);
      if (li) return li;
      const face = h('i', { 'aria-hidden': 'true' });
      li = h('li', null, h('a', { href: `#${id}`, 'data-id': id, lang: it.card?.lang ?? it.book?.lang ?? '', onclick: (e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        says.textContent = '';
        pick(id, true);
      } }, face, h('b', null, look.title), h('span', null, look.author)));
      drawn.set(mark, li);
      void ready().then(() => face.replaceChildren(cover(look, 116)));
      return li;
    }));
    // Whoever has thrown the one away they were looking at sees the next best.
    if (shelf.asked && !shelf.find(chosen)) chosen = '';
    if (!chosen) chosen = shelf.find(table.id) ? table.id : shelf.items[0]!.id;
    write();
  };
  shelf.listen(fillList);
  fillList();

  const read = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!here || !id || id === chosen) return;
    says.textContent = '';
    pick(id, true);
  };
  addEventListener('hashchange', read);

  return {
    here(on) {
      here = on;
      if (!on) return;
      read();
      // Somebody may have read on since then.
      write();
      tell({ chosen });
    },
  };
}
