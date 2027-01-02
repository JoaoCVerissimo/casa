import type { Desk, Hand } from '../../casa/desk';
import { h, svg } from '../../casa/dom';
import { reach } from './bend';
import { table } from '../table';
import { teller } from '../tell/teller';
import type { Block } from '../text/blocks';
import { blockAt } from '../text/chapters';
import { BACK, icon, ON, PAUSE, PLAY } from '../icons';
import { way } from '../way';
import { type Card, cards, letters } from './cards';
import { pane } from './format';
import { called, lasts, SILENT } from './names';
import { open, PEEK } from './open';
import { reader } from './reader';
import { slip } from './slip';
import { typeset } from './type';

/** A finger that has gone this far wants to turn the page, in pixels. */
const FAR = 9;
/** Nobody waits for something that takes less than this, in milliseconds. */
const SOON = 350;
/** A word that somebody has selected gets looked up once nothing has changed for this long, in milliseconds. */
const STILL = 280;

const SIGNS: Record<string, string> = { contents: 'M4 5.5h2M9 5.5h11M4 12h2M9 12h11M4 18.5h2M9 18.5h11', search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 21 21' };

/** The sheet of the open book: its text, everything one can do with it, and who does what. */
export function mount({ body }: Desk): Hand {
  const root = body.closest<HTMLElement>('.place')!;
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  let here = false;

  /* What there is ----------------------------------------------------------------------------- */

  const before = h('button', { type: 'button', class: 'over before', 'aria-label': 'The page before', onclick: () => reader.turn(-1) }, svg('svg', { viewBox: '0 0 24 44', 'aria-hidden': 'true' }, svg('path', { d: 'M18 4 6 22l12 18' })));
  const after = h('button', { type: 'button', class: 'over after', 'aria-label': 'The next page', onclick: () => reader.turn(1) }, svg('svg', { viewBox: '0 0 24 44', 'aria-hidden': 'true' }, svg('path', { d: 'm6 4 12 18L6 40' })));
  const wait = h('p', { class: 'wait', role: 'status', hidden: true });
  const foot = h('div', { class: 'foot', role: 'note', tabIndex: -1, hidden: true });

  const play = h('button', { type: 'button', class: 'play', onclick: () => {
    if (!teller.on) reader.follow = true;
    teller.toggle();
    // The key for that is on this card.
    if (teller.asks) show(cards[3]);
  } }, icon(PLAY), h('span', null, 'Listen'));
  const step = (way: 1 | -1) => h('button', { type: 'button', class: 'step', 'aria-label': way > 0 ? 'The next line' : 'The line before', onclick: () => {
    reader.follow = true;
    teller.step(way);
  } }, icon(way > 0 ? ON : BACK));
  const [less, more] = [step(-1), step(1)];
  const status = h('p', { class: 'status' });
  const go = h('button', { type: 'button', class: 'go', hidden: true });
  const where = way((letter) => {
    reader.jump(letter, teller.on || reader.volume?.sound);
    write();
  }, (way) => void reader.turn(way));

  /* Cards ------------------------------------------------------------------------------------- */

  const made = new Map<Card, { el: HTMLElement; shown?(): void; card: HTMLElement; button: HTMLElement }>();
  let lies: Card | null = null;
  const button = (card: Card) => h('button', { type: 'button', class: card.id === 'listening' ? 'voice' : 'slip', 'aria-expanded': 'false', 'aria-label': card.title, onclick: () => (lies === card ? close() : show(card)) }, SIGNS[card.id] && icon(SIGNS[card.id]!), h('span', null, card.name));
  const buttons = new Map(cards.map((c) => [c, button(c)] as const));
  const aside = h('div', { class: 'cards' });
  function close(back = false): void {
    if (!lies) return;
    const { card, button: b } = made.get(lies)!;
    card.hidden = true;
    b.setAttribute('aria-expanded', 'false');
    if (back || card.contains(document.activeElement)) b.focus({ preventScroll: true });
    lies = null;
    reader.point(null);
  }
  function show(card: Card): void {
    close();
    means.close();
    let it = made.get(card);
    if (!it) {
      const inside = card.make(() => close());
      const sheet = h('div', { class: `sheet card ${card.id}`, role: 'dialog', 'aria-label': card.title }, h('h3', null, card.title), inside.el);
      aside.append(sheet);
      made.set(card, (it = { ...inside, card: sheet, button: buttons.get(card)! }));
    }
    lies = card;
    it.card.hidden = false;
    it.button.setAttribute('aria-expanded', 'true');
    it.shown?.();
  }

  const ask = h('button', { type: 'button', class: 'slip words', 'aria-expanded': 'false', 'aria-label': 'Words, and what they mean', onclick: () => {
    if (means.on) return means.close(true);
    close();
    foot.hidden = true;
    means.begin();
  } }, h('span', null, 'Words'));
  const means = slip(ask);
  const tools = h('div', { class: 'tools' }, ...cards.slice(0, 3).map((c) => buttons.get(c)!), ask);
  const bar = h('div', { class: 'bar' },
    where.el,
    h('div', { class: 'row' }, h('div', { class: 'player' }, less, play, more, buttons.get(cards[3])!), status, go),
  );
  // On the way through the page it comes last, but nobody should have to go through a whole chapter to turn it.
  body.replaceChildren(tools, before, after, reader.el, wait, foot, bar, aside, means.el);
  letters();
  // Even a page that only says why there is no book has to know how large it is.
  reader.fit();
  // Whoever comes from the radio finds a book that lies here already.
  void reader.show(table.volume);
  // For the console, and for the tests.
  Object.assign(window, { pages: { reader, open } });

  /* What it says ------------------------------------------------------------------------------ */

  const write = () => {
    // If the one somebody wants is not here, the one before does not count any more.
    const volume = table.problem ? null : reader.volume;
    const { on, waiting, problem } = teller;
    bar.classList.toggle('empty', !volume);
    root.classList.toggle('empty', !volume);
    tools.hidden = !volume;
    before.disabled = !volume || reader.first;
    after.disabled = !volume || reader.last;
    if (!volume) return;
    play.replaceChildren(icon(on ? PAUSE : PLAY), h('span', null, on ? (waiting ? 'One moment' : 'Pause') : 'Listen'));
    play.classList.toggle('on', on);
    less.disabled = more.disabled = !!teller.mute;
    const letter = volume.sound ? teller.letter : reader.from;
    where.show(volume, letter);
    const c = blockAt(volume.at, letter);
    const end = volume.at[c + 1]!;
    const left = volume.sound || on ? teller.until(end) : (end - letter) / SILENT;
    const name = called(reader.names[c]!);
    const pages = volume.sound ? '' : `, page ${reader.at.p + 1} of ${reader.pages}`;
    status.textContent = problem || `${name}${pages}${volume.scanned ? '' : `. ${left < 45 ? 'Nearly done' : `${lasts(left)[0]!.toUpperCase()}${lasts(left).slice(1)} left`}.`}`;
    status.classList.toggle('problem', !!problem);
    root.style.setProperty('--cloth', table.look?.cloth ?? '#6e2f2a');
    const lost = on && !reader.sees(teller.letter);
    go.hidden = !!problem || (!lost && reader.back === null);
    bar.classList.toggle('astray', !go.hidden);
    go.textContent = lost ? 'Go to where it reads' : 'Back to where you were';
    go.onclick = () => (lost ? reader.catchUp() : reader.backwards());
  };
  reader.heard.add(() => {
    foot.hidden = true;
    means.moved();
    // Whoever reads on has heard it.
    if (!teller.on) teller.problem = '';
    write();
  });
  teller.listen((news) => (news === 'state' || news === 'line') && here && write());

  /* Links inside of it ------------------------------------------------------------------------ */

  /** Everything a note leads to: where it is, and where the next one begins. */
  function note(to: string): Block[] {
    const { volume } = reader;
    const place = volume?.places.get(to);
    if (!volume || !place) return [];
    const [c, first] = place;
    const { blocks } = volume.chapters[c]!;
    const others = new Set([...volume.places].filter(([name, [chapter]]) => chapter === c && name !== to).map(([, [, block]]) => block));
    let last = first + 1;
    while (last < blocks.length && !others.has(last) && blocks[last]!.kind !== 'h' && last - first < 12) last++;
    return blocks.slice(first, last);
  }
  function follow(a: HTMLAnchorElement): void {
    const [kind, to] = [a.dataset.to!.split(':', 1)[0]!, a.dataset.to!.slice(a.dataset.to!.indexOf(':') + 1)];
    const { volume } = reader;
    const place = volume?.places.get(to);
    if (!volume || !place) return;
    const blocks = kind === 'note' ? note(to) : [];
    if (blocks.length) {
      const it = typeset({ title: '', blocks, marks: [] }, { lang: volume.lang, scanned: false, picture: () => undefined });
      const right = a.getBoundingClientRect().left > open.format.x;
      foot.replaceChildren(h('button', { type: 'button', class: 'shut', 'aria-label': 'Close the note', onclick: () => (foot.hidden = true) }, '×'), it.el);
      foot.classList.toggle('right', right || !open.format.two);
      foot.hidden = false;
      foot.scrollTop = 0;
      foot.focus({ preventScroll: true });
      return;
    }
    const [c, block] = place;
    const letters = volume.chapters[c]!.blocks.slice(0, block).reduce((n, b) => n + b.runs.reduce((m, r) => m + r.text.length, 1), 0);
    reader.jump(volume.at[c]! + letters);
  }
  body.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-to]');
    if (!a) return;
    e.preventDefault();
    foot.hidden = true;
    follow(a);
  });

  /* Hands ------------------------------------------------------------------------------------- */

  /** Which side of the open pages a point is on, and whether it is out in the margin. */
  const margin = (x: number, y: number): 1 | -1 | 0 => {
    const { format: f } = open;
    if (y < f.y || y > f.y + f.high) return 0;
    const { x: left, w } = pane(f);
    const from = f.two ? f.x - f.wide : f.x;
    if (x < from || x > f.x + f.wide) return 0;
    return x < left - 2 ? -1 : x > left + w + 2 ? 1 : 0;
  };
  let hold: { id: number; x: number; y: number; at: number; way: 0 | 1 | -1; mouse: boolean; last: number; speed: number; when: number } | null = null;
  /** A leaf that somebody has only lifted a little, with the mouse at its edge. */
  let peek: 0 | 1 | -1 = 0;
  const letDown = () => {
    if (!peek) return;
    peek = 0;
    if (reader.peeked && !hold) reader.release(false);
  };
  /** The leaf follows the finger. */
  const drag = (x: number) => {
    if (!hold?.way) return;
    const { wide, two } = open.format;
    const gone = (x - hold.x) / (two ? wide : wide * 0.42);
    open.hold(reach(Math.min(1, Math.max(-1, hold.way > 0 ? 1 + gone : -1 + gone))));
  };
  /** What somebody points with, and whether a button of it is down. */
  const pointer = { mouse: false, down: false };
  root.addEventListener('pointerdown', (e) => {
    const mouse = e.pointerType === 'mouse';
    Object.assign(pointer, { mouse, down: true });
    if (e.button || root.classList.contains('waits') || (e.target as Element).closest('button, a, input, .card, .foot, .bar, .tools, .slip-of-paper')) return;
    if (lies && !['search', 'letters'].includes(lies.id)) close();
    foot.hidden = true;
    means.close();
    // A mouse on the text wants to mark something in it.
    if (mouse && !margin(e.clientX, e.clientY)) return;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, way: 0, mouse, last: e.clientX, speed: 0, when: e.timeStamp };
  });
  root.addEventListener('pointermove', (e) => {
    if (!hold) {
      if (e.pointerType !== 'mouse' || e.buttons || root.classList.contains('waits')) return;
      const way = (e.target as Element).closest('button, .card, .foot, .bar, .tools, .slip-of-paper') ? 0 : margin(e.clientX, e.clientY);
      root.classList.toggle('grabs', way !== 0 && (way > 0 ? !reader.last : !reader.first));
      if (way === peek || !open.room) return;
      letDown();
      if (way && !reader.turning && reader.take(way)) {
        peek = way;
        reader.peeked = true;
        open.lift(way > 0 ? PEEK : 1 - PEEK);
      }
      return;
    }
    if (e.pointerId !== hold.id) return;
    const [dx, dy] = [e.clientX - hold.x, e.clientY - hold.y];
    if (!hold.way) {
      if (Math.abs(dx) < FAR || Math.abs(dx) < Math.abs(dy) * 1.3) {
        // Somebody scrolls, or marks something.
        if (Math.abs(dy) > FAR * 2) hold = null;
        return;
      }
      if (!hold.mouse && String(getSelection())) return void (hold = null);
      const way = dx < 0 ? 1 : -1;
      if (!(peek === way && reader.peeked)) {
        letDown();
        if (!reader.take(way)) return void (hold = null);
      }
      peek = 0;
      reader.peeked = false;
      hold.way = way;
      hold.x = e.clientX;
      root.setPointerCapture(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - hold.when);
    hold.speed += ((e.clientX - hold.last) / dt - hold.speed) * Math.min(1, dt / 50);
    [hold.last, hold.when] = [e.clientX, e.timeStamp];
    drag(e.clientX);
  });
  const up = (e: PointerEvent) => {
    if (!hold || e.pointerId !== hold.id) return;
    const { way, x, y, mouse, speed, at } = hold;
    hold = null;
    if (way) {
      // It falls to where it was going, or to the nearer side.
      const quick = Math.abs(speed) > 0.35 && e.type === 'pointerup';
      const over = quick ? Math.sign(speed) === -way : way > 0 ? (open.leaf ?? 0) > 0.42 : (open.leaf ?? 1) < 0.58;
      if (over) reader.follow = false;
      return reader.release(over && e.type === 'pointerup');
    }
    if (e.type !== 'pointerup' || e.timeStamp - at > 600 || String(getSelection()) || Math.hypot(e.clientX - x, e.clientY - y) > FAR) return;
    const { format: f } = open;
    if (mouse) {
      const side = margin(x, y);
      if (!side) return;
      peek = 0;
      reader.turn(side);
      return;
    }
    // A thumb: the outer thirds turn pages, and a touch in between asks what a word means.
    const from = f.two ? f.x - f.wide : f.x;
    const share = (x - from) / (f.wide * (f.two ? 2 : 1));
    if (share > 0.67) reader.turn(1);
    else if (share < 0.33) reader.turn(-1);
    else word(x, y, 'thumb');
  };
  /** Looks up what is written at a point of the window, if that is a word and not only close to one. */
  const word = (x: number, y: number, by?: 'thumb'): void => {
    const letter = reader.letterFrom(x, y);
    if (letter === null) return;
    const near = by ? 14 : 3;
    if (reader.rects(Math.max(reader.from, letter - 1), letter + 1).some((r) => x > r.x - near && x < r.x + r.w + near && y > r.y - near && y < r.y + r.h + near)) means.show(letter, by);
  };
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('pointerleave', letDown);
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => (pointer.down = false), true);
  // Whoever keeps a finger on a word selects it, and so does a second click. That asks for the word as well, wherever it stands.
  let still = 0;
  document.addEventListener('selectionchange', () => {
    clearTimeout(still);
    if (!here) return;
    still = window.setTimeout(() => {
      const some = getSelection();
      const text = some && !some.isCollapsed ? String(some).trim() : '';
      if (!here || !text || /\s/.test(text) || (pointer.mouse && pointer.down)) return;
      const { startContainer: node, startOffset: at } = some!.getRangeAt(0);
      const letter = reader.letterIn(node, at);
      // Some browsers take a space along, or a comma.
      if (letter !== null) means.show(letter + Math.max(0, String(some).search(/\p{L}/u)) + 1, 'held');
    }, STILL);
  });
  // Whoever is being read to can point at the line they want to hear. To everybody else, a click says what a word means.
  reader.el.addEventListener('click', (e) => {
    if (!teller.on && pointer.mouse && !String(getSelection()) && !(e.target as Element).closest('a')) return word(e.clientX, e.clientY);
    if (!teller.on || String(getSelection()) || (e.target as Element).closest('a') || !matchMedia('(hover: hover)').matches) return;
    const letter = (e.target as Element).closest('.text') && reader.letterFrom(e.clientX, e.clientY);
    if (typeof letter !== 'number') return;
    reader.follow = true;
    teller.point(letter);
  });

  /** One gesture turns one page, however long two fingers glide. */
  const wheel = { when: 0, last: 0, sum: 0, done: false };
  root.addEventListener('wheel', (e) => {
    if (e.ctrlKey || root.classList.contains('waits') || (e.target as Element).closest('.card, .foot, .slip-of-paper')) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.timeStamp - wheel.when > 170 || Math.abs(d) > Math.abs(wheel.last) * 1.8 + 14 || d * wheel.last < 0) Object.assign(wheel, { sum: 0, done: false });
    Object.assign(wheel, { when: e.timeStamp, last: d, sum: wheel.sum + d * (e.deltaMode ? 30 : 1) });
    if (wheel.done || Math.abs(wheel.sum) < 36) return;
    wheel.done = true;
    reader.turn(wheel.sum > 0 ? 1 : -1);
  }, { passive: true });

  // The document hears a key before the window does, where Escape leads back to the attic.
  document.addEventListener('keydown', (e) => {
    if (!here || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const at = e.target as HTMLElement;
    if (e.key === 'Escape') {
      if (!lies && foot.hidden && !means.on) return;
      e.preventDefault();
      foot.hidden = true;
      means.close(true);
      close(true);
      return;
    }
    if (at.closest('input, select, textarea, .card, .slip-of-paper') || root.classList.contains('waits')) return;
    const space = e.key === ' ' && !at.closest('button, a');
    const way = e.key === 'ArrowRight' || e.key === 'PageDown' || (space && !e.shiftKey) ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' || (space && e.shiftKey) ? -1 : 0;
    if (way) {
      e.preventDefault();
      reader.turn(way);
    } else if (e.key === 'Home' || e.key === 'End') {
      const { volume } = reader;
      if (!volume) return;
      e.preventDefault();
      reader.jump(e.key === 'Home' ? volume.at[reader.at.c]! : volume.at[reader.at.c + 1]! - 1);
    }
  });

  /* Which book it is -------------------------------------------------------------------------- */

  const say = () => {
    const { problem, volume } = table;
    clearTimeout(later);
    if (problem) {
      wait.hidden = false;
      wait.replaceChildren(problem, ' ', h('a', { href: `${base}reading/books/` }, 'Pick a book from the shelf'), '.');
    } else if (!volume || volume.id !== table.id) {
      later = window.setTimeout(() => {
        wait.hidden = false;
        wait.textContent = 'Opening the book…';
      }, SOON);
    } else wait.hidden = true;
    root.classList.toggle('waits', !!problem || !volume || volume.id !== table.id);
    write();
  };
  let later = 0;
  table.listen(say);
  /** The book in the address, or the one that lies there. */
  const lay = async () => {
    const wanted = decodeURIComponent(location.hash.slice(1));
    await table.lay(wanted || undefined);
    // Whoever copies the address wants to come back to this book.
    if (here && table.volume && !table.problem && location.hash !== `#${table.volume.id}`) history.replaceState(history.state, '', `#${table.volume.id}`);
  };
  addEventListener('hashchange', () => here && void lay());
  // The browser may have found something on another page.
  reader.el.addEventListener('scroll', () => reader.pushed(), true);
  say();

  return {
    here(on) {
      here = on;
      if (on) {
        reader.come(true);
        void lay();
        write();
      } else {
        close();
        foot.hidden = true;
        means.close();
        letDown();
        reader.come(false);
      }
    },
  };
}
