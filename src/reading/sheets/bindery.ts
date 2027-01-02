import type { Desk, Hand } from '../../casa/desk';
import { calmly, choice, field, fill, h, key, rise } from '../../casa/dom';
import { catching, drop } from '../../casa/drops';
import { keep } from '../../casa/keep';
import { bytes, many, plain } from '../../lib/numbers';
import { Plainly } from '../../lib/plainly';
import { surprise, type Tongue, TONGUES, USUAL } from '../../lib/scan/scan';
import { bar } from '../../workshop/kit/bar';
import { safe, saved } from '../../workshop/kit/files';
import { asEpub, asPdf, type Found, type Goal, look, readPages, stop, warm } from '../bindery/bind';
import type { Paper, Size } from '../bindery/pages';
import { wordsOf } from '../books';
import { lookOfCard } from '../covers/look';
import { cover, ready } from '../covers/print';
import type { News } from '../desk';
import { shelve } from '../own/bring';
import { filesIn } from '../own/store';
import { type Item, shelf } from '../shelf';
import type { Went } from '../text/scan';

const TAKES = '.epub,.pdf,.txt,.md,.html,.htm,.xhtml,application/epub+zip,application/pdf,text/plain,text/html';
const SORTS = { epub: 'An e-book', pdf: 'A PDF', page: 'A web page', plain: 'A text' } as const;
const PAPER: readonly (readonly [Paper, string, string])[] = [
  ['a5', 'A5', 'As large as a book, and good to read on a screen'],
  ['a4', 'A4', 'What printers take nearly everywhere'],
  ['letter', 'Letter', 'What printers take in America'],
];
const LETTERS: readonly (readonly [Size, string])[] = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']];
/** What becomes of a page that is only a picture. */
type Pages = 'words' | 'pictures';
const PAGES: Record<Pages, string> = {
  words: 'Its pages are pictures, as from a scanner. I can read them, and make a real book of what is on them: with letters as large as you like, and words you can look for. That takes a few seconds for each page. I do make mistakes, so the book says at its beginning that nobody has corrected it. Drawings and photos stay behind, and a page I cannot read goes in as a picture.',
  pictures: 'Its pages are pictures, as from a scanner. So the e-book is made of pictures as well: nobody can search in it, or make its letters larger.',
};
const MAKES: Record<Goal, string> = { pdf: 'Make the PDF', epub: 'Make the e-book' };

/** How well I have read it. */
function went({ words, doubts, pictures }: Went): string {
  const all = `I have read ${many(words, 'word')}. ${doubts ? `I am not sure of ${plain(doubts)} of them, and others may be wrong as well.` : 'I am quite sure of all of them, and some may be wrong all the same.'}`;
  if (!pictures.length) return all;
  const some = pictures.length > 6 ? `${plain(pictures.length)} pages are` : pictures.length === 1 ? `Page ${pictures[0]} is` : `Pages ${pictures.slice(0, -1).join(', ')} and ${pictures.at(-1)} are`;
  return `${words ? `${all} ` : ''}${some} in there as ${pictures.length === 1 ? 'a picture' : 'pictures'}, because I could not read ${pictures.length === 1 ? 'it' : 'them'}.`;
}

/** Books that are made of words can be bound again. Recordings cannot, and neither can a book nobody has brought yet. */
const binds = ({ look, card }: Item) => !look.waiting && card?.kind !== 'sound';

/** One book goes in, and another one comes out. */
export function mount({ body, tell }: Desk<News['bindery']>): Hand {
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  const place = body.closest<HTMLElement>('.place')!;
  const my = keep('bindery', { paper: 'a5' as Paper, size: 'medium' as Size, goal: 'pdf' as Goal, pages: 'words' as Pages, tongue: USUAL }, 'reading');
  let here = false;
  /** Changes with every book, so that old answers can be told from new ones. */
  let turn = 0;
  let found: Found | null = null;
  /** The one from the shelf that is on the bench. */
  let picked = '';
  /** What the picture of the cover is kept under. */
  let shown = '';

  const progress = bar();
  const halt = key('Stop', () => halted(), true);
  const busy = h('div', { class: 'busy row', hidden: true }, progress.el, halt);
  const says = h('p', { class: 'says problem', role: 'status' });
  const bench = h('div', { class: 'chosen', hidden: true });
  const out = h('div', { class: 'out' });
  /** Says what is going on, or that nothing is. */
  const working = (words: string, share?: number) => {
    busy.hidden = !words;
    if (!words) progress.stop();
    else if (share === undefined) progress.go(words);
    else progress.at(share);
  };
  const wrong = (why: unknown) => {
    if (!(why instanceof Plainly)) console.warn(why);
    says.textContent = why instanceof Plainly ? why.message : 'That did not work. The file may be damaged.';
  };
  const halted = () => {
    turn++;
    stop();
    working('');
    tell({ share: null });
    write();
  };

  /* What goes in ------------------------------------------------------------------------------- */

  const take = async (file: File, id = '') => {
    const mine = ++turn;
    stop();
    found = null;
    picked = id;
    which.value = id;
    if (here && decodeURIComponent(location.hash.slice(1)) !== id) history.replaceState(history.state, '', id ? `#${id}` : location.pathname);
    fill(out);
    says.textContent = '';
    write();
    working(`Reading ${file.name}`);
    try {
      const it = await look(file, (share) => mine === turn && working(`Reading ${file.name}`, share));
      if (mine !== turn) return;
      found = it;
      if (!it.goals.includes(my.goal)) goal = it.goals[0]!;
      else goal = my.goal;
      // The house knows better what its own books are called.
      const known = shelf.find(id)?.look;
      [title.value, author.value] = known ? [known.title, known.author] : [it.title, it.author];
    } catch (why) {
      if (mine === turn) wrong(why);
    }
    if (mine !== turn) return;
    working('');
    write();
    if (found) rise(place);
  };
  const fromShelf = async (id: string) => {
    const it = shelf.find(id);
    if (!it || !binds(it)) return;
    const mine = ++turn;
    picked = id;
    working(`Fetching ${it.look.title}`);
    try {
      const file = it.card ? (await filesIn(id))[0] : new File([(await wordsOf(it.book!)) as Uint8Array<ArrayBuffer>], `${it.look.title}.epub`);
      if (mine !== turn) return;
      if (!file) throw new Plainly('This browser has lost the file of this book. Bring it along once more.');
      await take(file instanceof File ? file : new File([file], it.look.title), id);
    } catch (why) {
      if (mine !== turn) return;
      working('');
      wrong(why instanceof TypeError ? new Plainly('The book did not arrive. Are you online?') : why);
    }
  };

  const zone = drop('Choose a book', { accept: TAKES, many: false, take: ([file]) => file && void take(file), more: 'It takes e-books (EPUB), PDFs, texts and web pages.' });
  zone.classList.add('slim');
  catching(() => (here ? ([file]) => file && void take(file) : undefined));
  const which = h('select', { onchange: () => (which.value ? void fromShelf(which.value) : undefined) });
  const list = () => {
    fill(which, h('option', { value: '' }, 'None of them'), shelf.items.filter(binds).map(({ id, look: { title, author } }) => h('option', { value: id }, author ? `${title}, ${author}` : title)));
    which.value = picked;
  };
  shelf.listen(list);
  list();

  /* What becomes of it ------------------------------------------------------------------------- */

  let goal: Goal = my.goal;
  const face = h('div', { class: 'face', 'aria-hidden': 'true' });
  const title = h('input', { type: 'text', autocomplete: 'off', oninput: () => print() });
  const author = h('input', { type: 'text', autocomplete: 'off', oninput: () => print() });
  const paper = choice('Paper', PAPER, my.paper, (v) => (my.paper = v), true);
  const size = choice('Letters', LETTERS, my.size, (v) => (my.size = v), true);
  const make = h('button', { type: 'button', class: 'key large', onclick: () => void bind() });
  const names = () => ({ title: title.value.trim() || found!.title, author: author.value.trim() });

  /** Its own cover, if it has one. If not, it gets the one it has on the shelf, or one like all the others. */
  const print = () => {
    if (!found) return;
    const own = lookOfCard({ ...names(), id: 'bindery', lang: '', added: '', letters: 400_000, kind: 'words', sort: '', bytes: 0, made: 0 });
    const look = { ...(shelf.find(picked)?.look ?? own), ...names() };
    tell({ cloth: look.cloth });
    if (!found.cover) void ready().then(() => found && !found.cover && face.replaceChildren(cover(look, 168)));
  };
  function write(): void {
    bench.hidden = !found;
    URL.revokeObjectURL(shown);
    shown = '';
    if (!found) return;
    const { sort, pages, pictures, goals, words, data, cover } = found;
    const what = [`${SORTS[sort]} of ${bytes(data.length)}`, pages && many(pages, 'page'), pictures > 0 && many(pictures, 'picture')].filter(Boolean).join(', ');
    face.replaceChildren(...(cover ? [h('img', { class: 'cover', alt: '', src: (shown = URL.createObjectURL(cover)) })] : []));
    print();
    make.textContent = MAKES[goal];
    fill(bench, face, h('div', { class: 'words' },
      h('div', { class: 'names' }, h('p', { class: 'source' }, `${what}.`)),
      field('Title', title),
      field('Who wrote it', author),
      goals.length > 1 && choice('What it becomes', goals.map((g) => [g, g === 'pdf' ? 'A PDF' : 'An e-book'] as const), goal, (v) => {
        goal = my.goal = v;
        write();
      }, true).el,
      goal === 'pdf' && [paper.el, size.el],
      words?.scanned && [
        choice<Pages>('What its pages become', [['words', 'Words'], ['pictures', 'Pictures']], my.pages, (v) => {
          my.pages = v;
          write();
        }, true).el,
        my.pages === 'words' && choice<Tongue>('They are written in', TONGUES, my.tongue, (v) => (my.tongue = v), true).el,
      ],
      sort === 'pdf' && h('p', { class: 'source' }, words?.scanned
        ? PAGES[my.pages]
        : 'A PDF only knows where each letter stands. I put its lines back together to paragraphs and chapters, and leave out the page numbers. Tables and formulas may come out muddled.'),
      sort === 'page' && h('p', { class: 'source' }, 'Of a web page, only the words are in the file. Its pictures stay where they are.'),
      h('div', { class: 'row' }, make),
    ));
  }

  const bind = async () => {
    if (!found) return;
    const mine = ++turn;
    let it = found;
    const to = goal;
    const { title, author } = names();
    const doing = to === 'pdf' ? 'Setting the pages' : 'Binding the book';
    const report = (share: number) => {
      if (mine !== turn) return;
      working(doing, share);
      tell({ share: share * 0.99 });
    };
    fill(out);
    says.textContent = '';
    make.disabled = true;
    working(doing);
    tell({ share: 0 });
    try {
      const reads = to === 'epub' && it.words?.scanned && my.pages === 'words';
      const read = reads && (await readPages(it, my.tongue, (n, of) => mine === turn && working(`Reading page ${n} of ${of}`), report, () => mine === turn));
      if (mine !== turn) return;
      if (read) {
        working(doing);
        it = { ...it, words: read.words };
      }
      const made = to === 'pdf' ? await asPdf(it, { title, author, paper: paper.value, size: size.value }, report) : await asEpub(it, { title, author }, report);
      if (mine !== turn) return;
      const { blob, lost, pages } = made;
      const name = `${safe(title, 'book')}.${to}`;
      fill(out,
        saved(blob, name, ...(pages ? [many(pages, 'page')] : [])),
        lost > 0 && h('p', { class: 'source problem' }, `${many(lost, 'picture')} did not open, and ${lost === 1 ? 'is' : 'are'} missing.`),
        read && h('p', { class: 'source' }, went(read.went), ' ', surprise(read.words.lang, my.tongue)?.says),
        onShelf(new File([blob], name, { type: blob.type })),
      );
      tell({ share: 1 });
    } catch (why) {
      if (mine === turn) {
        wrong(why);
        tell({ share: null });
      }
    } finally {
      make.disabled = false;
      if (mine === turn) working('');
    }
    // It comes out at the bottom of the sheet.
    if (mine === turn) (out.hasChildNodes() ? out : says).scrollIntoView({ block: 'nearest', behavior: calmly() ? 'auto' : 'smooth' });
  };
  /** What came out can stand on the shelf with the others. */
  const onShelf = (file: File): HTMLElement => {
    const row = h('div', { class: 'row chips' });
    const put = key('Put it on my shelf', () => {
      put.disabled = true;
      void shelve([file]).then(async ({ cards: [card], wrong: [why] }) => {
        if (!card) throw new Plainly(why ?? 'That did not work.');
        await shelf.look();
        fill(row, h('a', { class: 'key', href: `${base}reading/book/#${card.id}` }, 'Read it'), h('a', { class: 'key quiet', href: `${base}reading/books/#${card.id}` }, 'Show it on the shelf'));
        // On a phone, they are a little higher than what was there before.
        row.scrollIntoView({ block: 'nearest' });
      }).catch((why: unknown) => {
        put.disabled = false;
        wrong(why);
      });
    }, true);
    row.append(put);
    return row;
  };

  body.append(h('div', { class: 'stack' }, zone, field('Or one from the shelf', which), bench, busy, says, out));

  const read = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (here && id && id !== picked) void fromShelf(id);
  };
  addEventListener('hashchange', read);
  // The shelf may still be asking the browser which books it keeps.
  shelf.listen(read);

  return {
    here(on) {
      here = on;
      if (!on) return;
      warm();
      read();
    },
  };
}
