import { calmly, dress, h, key, type Kid, svg } from '../../casa/dom';
import { comeIn, knock } from '../../casa/knock';
import { type GameId, games, TITLES } from '../pages';
import type { Picture } from './draw/ink';
import { type Player, player } from './draw/player';
import { type Page, printed } from './film';
import { emblem } from './signs';
import looks from './style.css?inline';

dress(looks);

/** A page as it is needed here: its words, and somebody who can draw its picture. */
type Ready = Page & { draw(): Picture };
const bound = <F>(pages: readonly Page<F>[], draw: (film: F) => Picture): Ready[] => pages.map((p) => ({ ...p, draw: () => draw(p.film) }));

/** Each book is only sent for when somebody opens it. */
const LOAD: Record<GameId, () => Promise<Ready[]>> = {
  chess: () => Promise.all([import('./chess'), import('./draw/chess')]).then(([{ pages }, { draw }]) => bound(pages, draw)),
  pool: () => Promise.all([import('./pool'), import('./draw/pool')]).then(([{ pages }, { draw }]) => bound(pages, draw)),
  patience: () => Promise.all([import('./patience'), import('./draw/patience')]).then(([{ pages }, { draw }]) => bound(pages, draw)),
  pinball: () => Promise.all([import('./pinball'), import('./draw/pinball')]).then(([{ pages }, { draw }]) => bound(pages, draw)),
};
const isGame = (id: string): id is GameId => games.some((g) => g.id === id);

/** A finger that has gone this far to the side wants to turn the page, in pixels. */
const FAR = 56;
/** How long a page takes to turn, in milliseconds. */
const TURNS = 620;

/** What is in the address after the #: which book, and which page of it. The first one, with the contents, is 0. */
export function wanted(hash: string): { id: GameId; page: number } | null {
  const [id = '', page] = hash.slice(1).split('/');
  return isGame(id) ? { id, page: Math.max(0, Math.floor(Number(page)) || 0) } : null;
}

/** The open book: words on the left, a picture on the right, and pages that turn. It lies in front of everything else. */
export class Reader {
  readonly el: HTMLDialogElement;
  private id: GameId | null = null;
  private pages: Ready[] = [];
  private at = 0;
  private picture: Player | null = null;
  private left: HTMLElement = h('div', { class: 'leaf left' });
  private right: HTMLElement = h('div', { class: 'leaf right' });
  private paper = h('div', { class: 'paper' }, this.left, this.right);
  private cover = h('div', { class: 'cover' }, this.paper);
  private where = h('p', { class: 'where' });
  private says = h('p', { class: 'aside', role: 'status' });
  private before = this.side(-1);
  private after = this.side(1);
  private play = h('a', { class: 'key' }, 'Play it');
  /** How often somebody has asked for a book. Only the last time counts, whichever arrives first. */
  private asked = 0;
  /** Lays down a page that is on its way over, right now. */
  private settle: (() => void) | null = null;

  /** `moved` is told whenever somebody gets to another page, and that it is closed. */
  constructor(private base: string, private moved: (hash: string) => void) {
    this.el = h('dialog', { class: 'reading' },
      this.cover,
      h('div', { class: 'under' }, key('Contents', () => this.turn(0), true), h('div', { class: 'turns' }, this.before, this.where, this.after), this.play, key('Put it back', () => this.el.close(), true)),
      this.says);
    this.el.addEventListener('close', () => {
      this.settle?.();
      this.picture?.stop();
      this.moved('');
    });
    // Next to the book there is only the room.
    this.el.addEventListener('click', (e) => e.target === this.el && this.el.close());
    this.el.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof Element && e.target.closest('input'))) return;
      const to = { ArrowLeft: this.at - 1, ArrowRight: this.at + 1, Home: 0, End: this.pages.length }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      this.turn(to);
    });
    this.swipe();
  }

  private side(by: 1 | -1): HTMLButtonElement {
    return h('button', { type: 'button', class: 'key quiet', 'aria-label': by > 0 ? 'The next page' : 'The page before', onclick: () => this.turn(this.at + by) }, svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, svg('path', { d: by > 0 ? 'M5.5 3 15 10l-9.5 7z' : 'M14.5 3 5 10l9.5 7z' })));
  }

  private swipe(): void {
    let from: PointerEvent | null = null;
    this.cover.addEventListener('pointerdown', (e) => (from = e.pointerType === 'mouse' || (e.target as Element).closest('input, button') ? null : e));
    this.cover.addEventListener('pointerup', (e) => {
      if (!from) return;
      const [dx, dy] = [e.clientX - from.clientX, e.clientY - from.clientY];
      from = null;
      if (Math.abs(dx) > FAR && Math.abs(dx) > Math.abs(dy) * 2) this.turn(this.at + (dx < 0 ? 1 : -1));
    });
    this.cover.addEventListener('pointercancel', () => (from = null));
  }

  /** Somebody takes it off the shelf, or follows a link into it, or tries it `again`. */
  async open(id: GameId, page: number, again = false): Promise<void> {
    if (this.el.open && this.id === id && this.at === page) return;
    const asked = ++this.asked;
    // Or the same one, which has not arrived yet.
    const other = this.id !== id || !this.pages.length;
    if (other) {
      this.picture?.stop();
      this.id = id;
      this.pages = [];
      this.el.dataset.book = id;
      this.el.setAttribute('aria-label', TITLES[id].title);
      this.play.href = `${this.base}games/${id}/`;
      this.left.replaceChildren();
      this.right.replaceChildren();
      this.where.textContent = '';
    }
    if (!this.el.open) this.el.showModal();
    if (other) {
      let pages: Ready[];
      try {
        pages = await LOAD[id]();
      } catch (e) {
        console.error(e);
        // Safari never asks twice for the same script, and a house that has been rebuilt does not have it any more. So whoever has tried it again comes in again. Which book it was is in the address.
        if (again && (await knock()) !== 'nobody' && asked === this.asked && this.el.open) return comeIn();
        if (asked !== this.asked) return;
        this.id = null;
        this.left.replaceChildren(h('p', { class: 'text' }, 'This book did not arrive. Are you online? '), key('Try again', () => void this.open(id, page, true)));
        return;
      }
      if (asked !== this.asked) return;
      this.pages = pages;
    }
    // Whoever has closed it in the meantime does not want to read it any more.
    if (this.el.open) this.show(Math.min(page, this.pages.length), 0);
  }
  close(): void {
    if (this.el.open) this.el.close();
  }

  turn(to: number): void {
    if (!this.pages.length || to < 0 || to > this.pages.length || to === this.at) return;
    this.show(to, to > this.at ? 1 : -1);
  }

  /** Lays the book open there. `way` is which way the pages turn, or 0 if it has just been opened. */
  private show(to: number, way: -1 | 0 | 1): void {
    this.settle?.();
    this.picture?.stop();
    const held = document.activeElement;
    const old = [this.left, this.right] as const;
    this.at = to;
    [this.left, this.right] = to ? this.spread(to) : this.contents();
    this.paper.replaceChildren(this.left, this.right);
    this.paper.scrollTop = 0;
    this.moved(`${this.id}${to ? `/${to}` : ''}`);

    const last = this.pages.length;
    this.where.textContent = to ? `${to} of ${last}` : 'Contents';
    this.before.disabled = !to;
    this.after.disabled = to === last;
    const heading = this.left.querySelector('h2')!;
    if (way && held !== document.body && this.el.contains(held) && !(held as HTMLButtonElement).disabled) this.says.textContent = to ? `Page ${to} of ${last}. ${heading.textContent}` : 'Contents';
    // Whoever had their hands on the old page, or on a button that has nothing left to do, goes on at the top of the new one.
    else heading.focus({ preventScroll: true });

    const done = () => this.picture?.begin();
    if (!way || calmly()) return done();
    this.leaf(old, way, done);
  }

  /** The page that turns: in front the old one, and on its back the new one. Everything under it is there already. */
  private leaf(old: readonly [HTMLElement, HTMLElement], way: -1 | 1, done: () => void): void {
    const wide = getComputedStyle(this.paper).display === 'grid';
    if (!wide) {
      this.turning(this.paper.animate([{ opacity: 0, translate: `${way * 28}px` }, { opacity: 1, translate: '0px' }], { duration: 260, easing: 'ease-out' }), [], done);
      return;
    }
    const [stays, goes] = way > 0 ? old : [old[1], old[0]];
    const back = (way > 0 ? this.left : this.right).cloneNode(true) as HTMLElement;
    back.classList.add('back');
    const leaf = h('div', { class: `flap ${way > 0 ? 'on' : 'off'}` }, goes, back);
    const under = h('div', { class: `old ${way > 0 ? 'on' : 'off'}` }, stays);
    for (const it of [leaf, under]) {
      it.inert = true;
      it.setAttribute('aria-hidden', 'true');
    }
    this.cover.append(under, leaf);
    this.turning(leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${way * -180}deg)` }], { duration: TURNS, easing: 'cubic-bezier(0.45, 0.05, 0.4, 1)' }), [leaf, under], done);
  }

  /** What is left over goes away when the page is there, or as soon as somebody does not want to wait for it. */
  private turning(it: Animation, left: HTMLElement[], done: () => void): void {
    const settle = () => {
      this.settle = null;
      it.cancel();
      for (const el of left) el.remove();
    };
    this.settle = settle;
    it.onfinish = () => {
      settle();
      done();
    };
  }

  private spread(n: number): [HTMLElement, HTMLElement] {
    const { title, text, about, draw } = this.pages[n - 1]!;
    this.picture = player(draw(), about);
    const words = (it: string): Kid => printed(it).map((p) => (p.leans ? h('em', null, p.text) : p.text));
    return [
      h('div', { class: 'leaf left' }, h('h2', { tabIndex: -1 }, title), h('div', { class: 'text' }, text.map((it) => (typeof it === 'string' ? h('p', null, words(it)) : h('ul', null, it.map((li) => h('li', null, words(li)))))))),
      h('div', { class: 'leaf right' }, this.picture.el),
    ];
  }

  private contents(): [HTMLElement, HTMLElement] {
    this.picture = null;
    const id = this.id!;
    const { title, about } = TITLES[id];
    return [
      h('div', { class: 'leaf left first' }, emblem(id), h('h2', { tabIndex: -1 }, title), h('p', { class: 'text' }, about)),
      h('div', { class: 'leaf right' }, h('nav', { 'aria-label': 'Contents' }, h('ol', { style: `--n: ${this.pages.length}` }, this.pages.map((p, i) => h('li', null, h('a', { href: `#${id}/${i + 1}`, onclick: (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        this.turn(i + 1);
      } }, h('span', null, p.title), h('b', null, i + 1))))))),
    ];
  }
}
