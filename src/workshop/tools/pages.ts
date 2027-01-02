import { carry, type Desk, type Hand } from '../desk';
import { amiss, choice, field, fill, h, key, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import type { Opens } from '../../lib/mozilla';
import { many } from '../../lib/numbers';
import { Plainly, told } from '../../lib/plainly';
import { bar } from '../kit/bar';
import { apart, bind, places, sources, type Bound, type Leaf } from '../kit/binder';
import { safe, saved } from '../kit/files';
import { look, stem } from '../kit/kind';
import { askPassword } from '../kit/password';
import { writeZip } from '../kit/zip';
import type { PagesNews } from '../things/pages';

/** A file on the bench, with what it says about itself. */
interface Book extends Bound {
  name: string;
  signed: boolean;
  /** Whether there is a title or an author in it. */
  about: boolean;
}
interface Item extends Leaf {
  from: Book;
  el: HTMLLIElement;
  place: HTMLInputElement;
  sooner: HTMLButtonElement;
  later: HTMLButtonElement;
  img: HTMLImageElement;
}
type Outcome = 'one' | 'each' | 'some';

/** How wide a small picture of a page gets drawn, for sharp screens. */
const WIDE = 260;

export function mount({ body, tell }: Desk<PagesNews>): Hand {
  let items: Item[] = [];
  /** How it was before, for whoever has changed their mind. */
  const before: Item[][] = [];
  let as: Outcome = 'one';
  let named = false;
  let working = false;
  let dragged: Item | null = null;
  let opens: Promise<Opens> | null = null;

  const zone = drop('Choose PDFs', { accept: '.pdf,application/pdf', take });
  const more = drop('Add more', { accept: '.pdf,application/pdf', take });
  more.className = 'drop slim';
  const note = h('div', { 'aria-live': 'polite' });
  const list = h('ol', { class: 'leaves' });
  const back = key('Undo', () => {
    items = before.pop() ?? items;
    show();
  }, true);
  const again = key('Start over', clear, true);

  // It only gets looked at once somebody presses the key, so there is nothing to wait for.
  const line = amiss(0);
  const only = h('input', { autocomplete: 'off', spellcheck: false, placeholder: '1-3, 7', size: 12, oninput: () => line.say(only, '') });
  const keep = h('form', { class: 'row timed', onsubmit: (e: SubmitEvent) => {
    e.preventDefault();
    const all = places(only.value, items.length);
    const n = items.length;
    line.say(only, all ? '' : `There are only ${many(n, 'page')}. Say it like this: ${n > 3 ? `1-2, ${n}` : `1-${n}`}.`);
    if (!all) return only.focus();
    only.value = '';
    change(all.map((n) => items[n - 1]!));
  } }, field('Only these pages', only), h('button', { type: 'submit', class: 'key quiet' }, 'Keep them'));

  const how = choice<Outcome>('What comes out', [['one', 'One file'], ['each', 'A file for every page'], ['some', 'Several files']], as, (v) => ((as = v), show(), v === 'some' && after.focus()), true);
  const after = h('input', { autocomplete: 'off', spellcheck: false, placeholder: '3, 7', size: 12, oninput: () => show() });
  const cuts = field('A new file after page', after);
  const name = h('input', { autocomplete: 'off', spellcheck: false, oninput: () => (named = !!name.value.trim()) });
  const says = h('p', { 'aria-live': 'polite' });
  const go = h('button', { type: 'submit', class: 'key large' }, 'Staple');
  const progress = bar();
  const out = h('div', { 'aria-live': 'polite' });
  const work = h('div', { class: 'stack' },
    list, h('div', { class: 'row' }, keep, back), line.el,
    h('form', { class: 'stack', onsubmit: (e: SubmitEvent) => (e.preventDefault(), void staple()) }, h('div', { class: 'row timed' }, how.el, cuts), says, h('div', { class: 'row naming' }, field('Name', name), go)),
    progress.el, out, h('div', { class: 'row next' }, more, again),
  );

  function clear(): void {
    const all = [...new Set([...items, ...before.flat()])];
    for (const { img } of all) URL.revokeObjectURL(img.src);
    for (const { doc } of sources(all)) void doc.loadingTask.destroy();
    items = [];
    before.length = 0;
    named = false;
    show();
    zone.querySelector('input')!.focus();
  }

  /** Draws small pictures of the pages, but only of those that somebody gets to see, and one after the other. */
  let turn: Promise<unknown> = Promise.resolve();
  const asked = new WeakSet<Element>();
  const seen = new IntersectionObserver((all) => {
    for (const { target, isIntersecting } of all) {
      const item = isIntersecting && items.find((it) => it.el === target);
      if (!item) continue;
      seen.unobserve(target);
      asked.add(target);
      turn = turn.then(async () => {
        const { drawn } = await import('../../lib/mozilla');
        const picture = await drawn(item.from.doc, item.page + 1, WIDE).catch(() => null);
        if (!picture) return;
        item.img.src = URL.createObjectURL(picture);
        await item.img.decode().catch(() => {});
        if (items[0] === item) lay();
      });
    }
  }, { rootMargin: '300px' });

  /** The first page lies on top of the pile on the bench. */
  function lay(): void {
    const img = items[0]?.img;
    if (img?.naturalWidth) tell({ page: { it: img, w: img.naturalWidth, h: img.naturalHeight } });
  }

  function leaf(from: Book, page: number): Item {
    const title = `page ${page + 1} of ${from.name}`;
    const small = (text: string, label: string, act: () => void) => h('button', { type: 'button', 'aria-label': `${label}: ${title}`, title: label, onclick: act }, text);
    const it = { from, page } as Item;
    const at = () => items.indexOf(it);
    it.img = h('img', { alt: title.replace(/^p/, 'P'), title: title.replace(/^p/, 'P'), draggable: false });
    it.sooner = small('←', 'Sooner', () => move(at(), at() - 1, 'sooner'));
    it.later = small('→', 'Later', () => move(at(), at() + 1, 'later'));
    // Whoever has two hundred pages does not want to press an arrow two hundred times.
    it.place = h('input', { inputMode: 'numeric', autocomplete: 'off', 'aria-label': `Place of ${title}`, onfocus: () => it.place.select(), onchange: () => {
      const to = places(it.place.value, items.length)?.[0];
      if (to) move(at(), to - 1, 'place');
      it.place.value = String(at() + 1);
    } });
    it.el = h('li', { draggable: true }, h('div', { class: 'sheet-of' }, it.img, small('×', 'Take it out', () => {
      const n = at();
      if (items.length === 1) return clear();
      change(items.filter((other) => other !== it));
      items[Math.min(n, items.length - 1)]!.place.focus();
    })), h('div', { class: 'turns' }, it.sooner, it.place, it.later));
    it.el.addEventListener('dragstart', (e) => {
      dragged = it;
      e.dataTransfer!.effectAllowed = 'move';
      e.dataTransfer!.setData('text/plain', title);
      it.el.classList.add('lifted');
    });
    it.el.addEventListener('dragend', () => {
      dragged = null;
      list.querySelectorAll('.lifted, .here-before, .here-after').forEach((el) => el.classList.remove('lifted', 'here-before', 'here-after'));
    });
    /** Whether somebody holds it over the right half, and means the place after this one. */
    const behind = (e: DragEvent) => {
      const { left, width } = it.el.getBoundingClientRect();
      return e.clientX > left + width / 2;
    };
    it.el.addEventListener('dragover', (e) => {
      if (!dragged || dragged === it) return;
      e.preventDefault();
      it.el.classList.toggle('here-after', behind(e));
      it.el.classList.toggle('here-before', !behind(e));
    });
    it.el.addEventListener('dragleave', () => it.el.classList.remove('here-before', 'here-after'));
    it.el.addEventListener('drop', (e) => {
      if (!dragged || dragged === it) return;
      e.preventDefault();
      const rest = items.filter((other) => other !== dragged);
      rest.splice(rest.indexOf(it) + (behind(e) ? 1 : 0), 0, dragged);
      change(rest);
    });
    return it;
  }

  /** Asks for the password until it is right, or until somebody brings something else. */
  const unlock = (file: File, open: (password: string) => Promise<Bound['doc']>) =>
    new Promise<{ doc: Bound['doc']; password: string } | null>((done) => {
      const wrong = h('p', { class: 'problem', role: 'status' });
      const ask = askPassword((password) => {
        ask.go.disabled = true;
        open(password).then((doc) => done({ doc, password }), () => {
          ask.go.disabled = false;
          fill(wrong, 'That is not the password.');
          ask.input.select();
        });
      });
      fill(note, h('div', { class: 'stack' }, h('p', null, `${file.name} is locked.`), ask.el, wrong, key('Leave it out', () => done(null), true)));
      ask.input.focus();
    });

  let queue: Promise<void> = Promise.resolve();
  function take(files: File[]): void {
    queue = queue.then(() => bring(files));
  }
  async function bring(files: File[]): Promise<void> {
    const wrong: Kid[] = [];
    const fresh: Item[] = [];
    for (const file of files) {
      fill(note, 'Opening it…');
      try {
        const kind = await look(file);
        if (kind.sort === 'picture') {
          wrong.push(h('p', null, `${file.name} is a picture. `, carry('pdf', [file], 'Another tool turns it into a PDF.')));
          continue;
        }
        if (kind.id !== 'pdf') throw new Plainly(`${file.name} is not a PDF.`);
        const data = new Uint8Array(await file.arrayBuffer());
        const open = await (opens ??= import('../../lib/mozilla').then((m) => m.mozilla()).catch(() => {
          opens = null;
          throw new Plainly('The program that reads PDFs did not arrive. Are you online?');
        }));
        const got = await open(data).then((doc) => ({ doc, password: undefined }), (e: Error) => {
          if (e.name === 'PasswordException') return unlock(file, (password) => open(data, password));
          throw new Plainly(`${file.name} is damaged, or it is something else.`);
        });
        if (!got) continue;
        const { info } = (await got.doc.getMetadata().catch(() => ({ info: {} }))) as { info: { Title?: string; Author?: string; IsSignaturesPresent?: boolean } };
        const book: Book = { data, ...got, name: file.name, signed: !!info.IsSignaturesPresent, about: !!(info.Title || info.Author) };
        for (let n = 0; n < got.doc.numPages; n++) fresh.push(leaf(book, n));
      } catch (e) {
        wrong.push(h('p', { class: 'problem' }, told(e)));
      }
    }
    fill(note, wrong);
    if (fresh.length) change([...items, ...fresh]);
  }

  function change(next: Item[]): void {
    if (items.length) before.push(items);
    items = next;
    show();
  }
  function move(from: number, to: number, focus: 'sooner' | 'later' | 'place'): void {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it!);
    change(next);
    (it![focus].matches(':disabled') ? it!.place : it![focus]).focus();
    it!.el.scrollIntoView({ block: 'nearest' });
  }

  /** The files that are going to come out, or null if somebody has typed something odd. */
  function parts(): Item[][] | null {
    if (as === 'one') return [items];
    if (as === 'each') return items.map((it) => [it]);
    const ends = after.value.trim() ? places(after.value, items.length) : [];
    return ends && apart(items, ends);
  }

  function show(): void {
    const n = items.length;
    zone.hidden = n > 0;
    work.hidden = !n;
    back.hidden = !before.length;
    fill(out);
    if (!n) {
      list.replaceChildren();
      return;
    }
    list.replaceChildren(...items.map((it) => it.el));
    const all = parts();
    const last = new Set(as === 'some' ? all?.slice(0, -1).map((part) => part.at(-1)!) : []);
    items.forEach((it, i) => {
      it.place.value = String(i + 1);
      it.sooner.disabled = !i;
      it.later.disabled = i === n - 1;
      it.el.classList.toggle('last', last.has(it));
      if (!asked.has(it.el)) seen.observe(it.el);
    });
    cuts.hidden = as !== 'some';
    after.classList.toggle('wrong', !all);
    after.ariaInvalid = String(!all);
    how.el.hidden = keep.hidden = n < 2;
    if (!named) name.value = `${stem(items[0]!.from.name)} pages`;
    fill(says, about(all));
    go.disabled = working || !all;
    lay();
  }

  /** What is going to happen, before it does. */
  function about(all: Item[][] | null): Kid {
    if (!all) return `There are only ${many(items.length, 'page')}. Say it like this: 3, 7.`;
    const books = sources(items) as Book[];
    const mixed = all.filter((part) => sources(part).length > 1);
    const locked = books.some((b) => b.password);
    return [
      all.length > 1 ? `${many(items.length, 'page')} in ${many(all.length, 'file')}, packed together.` : `${many(items.length, 'page').replace(/^o/, 'O')} in one file.`,
      ' The pages go in exactly as they are, with their links and bookmarks.',
      locked && (mixed.length ? ' Where pages of several files come together, the password gets lost.' : ' It still needs the same password.'),
      mixed.length > 0 && (sources(mixed.flat()) as Book[]).some((b) => b.about) && ' What the files say about themselves, such as a title or an author, stays behind.',
      books.some((b) => b.signed) && ' One of them is signed. A signature only counts for the file as it was, so it will not count any more.',
    ];
  }

  async function staple(): Promise<void> {
    const all = parts();
    if (!all || working) return;
    working = go.disabled = list.inert = true;
    fill(out);
    progress.go(all.length > 1 ? 'Taking it apart…' : 'Putting it together…');
    try {
      const files: { name: string; blob: Blob }[] = [];
      const called = safe(name.value, 'Pages');
      const digits = String(all.length).length;
      for (const [i, part] of all.entries()) {
        const data = await bind(part);
        // I would rather look at it than promise something.
        const check = await (await opens!)(data, part[0]!.from.password).catch(() => null);
        if (check?.numPages !== part.length) throw new Plainly('Something went wrong: I cannot read what came out.');
        void check.loadingTask.destroy();
        files.push({ name: all.length > 1 ? `${called} ${String(i + 1).padStart(digits, '0')}.pdf` : `${called}.pdf`, blob: new Blob([data], { type: 'application/pdf' }) });
        progress.at((i + 1) / all.length);
      }
      const it = files.length > 1 ? { name: `${called}.zip`, blob: await writeZip(files) } : files[0]!;
      // The stapler comes down first.
      if (tell({ staple: true })) await new Promise((r) => setTimeout(r, 380));
      fill(out, saved(it.blob, it.name, files.length > 1 ? many(files.length, 'file') : many(items.length, 'page')));
    } catch (e) {
      fill(out, h('p', { class: 'problem' }, told(e)));
    }
    working = list.inert = false;
    go.disabled = false;
    progress.stop();
  }

  fill(body, zone, note, work);
  show();
  return { take };
}
