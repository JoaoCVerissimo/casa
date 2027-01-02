import { h, lettersFor } from '../../casa/dom';
import { remember } from '../places';
import { table } from '../table';
import { teller } from '../tell/teller';
import { blockAt, type Chapter } from '../text/chapters';
import type { Volume } from '../volume';
import { pane, sides } from './format';
import { Laid, type Rect } from './laid';
import { type Name, namesOf } from './names';
import { open, type Side } from './open';
import { page as paintPage } from './paint';

/** A place in the book: which chapter, and which page of it is the first one in sight. */
interface Spot {
  c: number;
  p: number;
}

/** How many painted pages to keep, and how many dots one of them may have. */
const [KEPT, DOTS] = [8, 3.2e6];
/** This many chapters stay laid out. */
const CHAPTERS = 3;
/** If lines have less room than this, in letters as high as they are, nobody tries to make them all the same length. */
const FEW = 14;
/** Nobody waits longer than this for pictures before a chapter opens, in milliseconds. */
const PICTURES = 700;

/** Something that only speaks still has a page with its name on it. */
const cover = ({ title, author, chapters }: Volume): Chapter => ({
  title: '',
  marks: [],
  blocks: [
    { kind: 'h', level: 1, runs: [{ text: title }] },
    { kind: 'p', align: 'center', runs: [{ text: author }] },
    { kind: 'rule', runs: [] },
    { kind: 'p', align: 'center', runs: [{ text: `There is nothing to read in this one. It is all sound, in ${chapters.length === 1 ? 'one part' : `${chapters.length} parts`}. Press Listen, or pick a part from the contents.` }] },
  ],
});

/** Who holds the book open: knows where somebody is, lays out the chapters, and turns the pages. */
export class Reader {
  volume: Volume | null = null;
  names: Name[] = [];
  at: Spot = { c: 0, p: 0 };
  /** The letters in sight, counted from the beginning of the book. */
  from = 0;
  to = 0;
  /** Pages turn by themselves as long as somebody reads aloud, unless whoever listens wants to look at something else. */
  follow = true;
  /** Where somebody was before they went somewhere else. */
  back: number | null = null;
  /** Everybody who wants to know that another page is open. */
  readonly heard = new Set<() => void>();

  readonly el: HTMLElement;
  private around = [this.furniture('left'), this.furniture('right')] as const;
  private ghost = this.furniture('ghost');
  private chapters: readonly Chapter[] = [];
  private laid = new Map<number, Laid>();
  private faces = new Map<string, HTMLCanvasElement>();
  /** Painted pages belong to the page like everything else. That is how they get to know how it wants its letters. */
  private easel = h('div', { hidden: true });
  private spare: HTMLCanvasElement[] = [];
  /** A leaf in the air: which way it goes, and what is open once it lies flat. */
  private leaf: { way: 1 | -1; to: Spot; next: number } | null = null;
  private here = false;

  constructor() {
    this.el = h('div', { class: 'leaves' }, ...this.around, this.ghost, this.easel);
    open.arrived = () => this.soon();
    addEventListener('resize', () => this.fit());
    // Letters that nobody had needed so far may take another width than the ones that stood in for them.
    document.fonts?.addEventListener('loadingdone', () => this.volume && this.fit());
  }

  /** Everything around the pages needs to know their size as well. */
  private get root(): HTMLElement | null {
    return this.el.closest('.place');
  }

  private furniture(side: string): HTMLElement {
    return h('div', { class: `around ${side}`, 'aria-hidden': 'true' }, h('span', { class: 'head' }), h('span', { class: 'number' }));
  }

  private tell(): void {
    for (const hear of this.heard) hear();
  }

  /* Opening it -------------------------------------------------------------------------------- */

  /** Puts another book here. */
  async show(volume: Volume | null): Promise<void> {
    if (volume === this.volume) return;
    this.drop();
    for (const { el } of this.laid.values()) el.remove();
    this.laid.clear();
    this.forget('');
    this.volume = volume;
    this.back = null;
    this.follow = true;
    if (!volume) return this.tell();
    this.chapters = volume.sound ? [cover(volume)] : volume.chapters;
    this.names = namesOf(volume);
    open.measure();
    this.style();
    await Promise.all(['', 'italic ', '600 '].map((f) => lettersFor(`${f}20px "EB Garamond Variable"`)));
    if (this.volume !== volume) return;
    await this.go(teller.letter, false);
  }

  /** Where a letter is, in a chapter of what can be seen. */
  private inside(letter: number): [c: number, letter: number] {
    const { volume } = this;
    if (!volume || volume.sound) return [0, 0];
    const c = blockAt(volume.at, letter);
    return [c, letter - volume.at[c]!];
  }
  private starts(c: number): number {
    return this.volume!.sound ? 0 : this.volume!.at[c]!;
  }
  private spread(p: number): number {
    return open.format.two ? p & ~1 : p;
  }

  private pictures = new Map<number, Promise<unknown>[]>();
  /** A chapter, laid out for this window. */
  private chapter(c: number): Laid {
    let it = this.laid.get(c);
    if (it) return it;
    const volume = this.volume!;
    const some: Promise<unknown>[] = [];
    this.pictures.set(c, some);
    it = new Laid(this.chapters[c]!, c, {
      lang: volume.lang,
      scanned: volume.scanned,
      picture: (src, into) => void some.push(this.picture(volume, c, src, into)),
    });
    this.laid.set(c, it);
    this.el.append(it.el);
    it.fit(open.format);
    // The ones that are furthest away can go.
    const far = [...this.laid.keys()].filter((k) => k !== this.at.c && k !== c && k !== this.leaf?.to.c).sort((a, b) => Math.abs(b - c) - Math.abs(a - c));
    for (const k of far.slice(0, Math.max(0, this.laid.size - CHAPTERS))) {
      this.laid.get(k)!.el.remove();
      this.laid.delete(k);
      this.pictures.delete(k);
      this.forget(`${k}.`);
    }
    return it;
  }
  private async picture(volume: Volume, c: number, src: string, into: HTMLImageElement): Promise<void> {
    // Hundreds of scanned pages do not fit into any memory, so they come when somebody gets close.
    if (volume.scanned) {
      into.dataset.src = src;
      return;
    }
    const blob = await volume.picture(src, open.format.text * Math.min(2, devicePixelRatio)).catch(() => null);
    if (!blob || this.volume !== volume) return;
    into.src = URL.createObjectURL(blob);
    await into.decode().catch(() => undefined);
    URL.revokeObjectURL(into.src);
    const laid = this.laid.get(c);
    if (!laid || !laid.el.contains(into)) return;
    laid.fit(open.format);
    this.forget(`${c}.`);
    if (c === this.at.c && !this.leaf) this.stay();
  }
  /** Gets the pictures of a few scanned pages, and lets go of the ones that are far away. */
  private scans(c: number, p: number): void {
    const { volume } = this;
    const all = this.laid.get(c)?.el.querySelectorAll('img');
    if (!volume?.scanned || !all) return;
    all.forEach((img, i) => {
      const near = Math.abs(i - p - 0.5) < 4;
      if (!near) {
        if (img.src) {
          URL.revokeObjectURL(img.src);
          img.removeAttribute('src');
          delete img.dataset.asked;
        }
        return;
      }
      if (img.dataset.asked) return;
      img.dataset.asked = 'yes';
      void volume.picture(img.dataset.src!, open.format.wide * Math.min(2, devicePixelRatio)).then((blob) => {
        if (blob && img.dataset.asked) img.src = URL.createObjectURL(blob);
        return img.decode();
      }).then(() => {
        this.forget(`${c}.${i}`);
        this.soon();
      }, () => undefined);
    });
  }

  /** The window has another size, or somebody wants larger letters. The first word in sight stays in sight. */
  fit(): void {
    const { volume } = this;
    open.measure();
    this.style();
    if (!volume || !this.laid.size) return;
    this.drop();
    this.forget('');
    for (const [c, it] of this.laid) {
      if (c === this.at.c) it.fit(open.format);
      else {
        it.el.remove();
        this.laid.delete(c);
      }
    }
    this.stay();
  }
  /** Finds the first word that was in sight again. */
  private stay(): void {
    const laid = this.laid.get(this.at.c);
    if (laid) this.put({ c: this.at.c, p: this.spread(laid.pageOf(this.anchor)) }, false);
  }
  /** That word, counted from the beginning of its chapter. Going to a page changes it, and laying it out again does not. */
  private anchor = 0;

  private style(): void {
    const { format: f } = open;
    const { x, y, w, h: tall } = pane(f);
    const { root } = this;
    if (!root) return;
    for (const [name, v] of Object.entries({ x: f.x, y: f.y, wide: f.wide, high: f.high, outer: f.outer, inner: f.inner, above: f.above, below: f.high - f.above - f.tall, 'pane-x': x, 'pane-y': y, 'pane-w': w, 'pane-h': tall, strip: f.strip, bar: f.bar, size: f.size })) root.style.setProperty(`--${name}`, `${v}px`);
    root.classList.toggle('two', f.two);
    root.classList.toggle('few', f.text / f.size < FEW);
  }

  /* Pages ------------------------------------------------------------------------------------- */

  /** Opens it there, without anything moving. */
  private put(to: Spot, moved = true): void {
    this.at = to;
    const laid = this.chapter(to.c);
    for (const it of this.laid.values()) {
      const on = it === laid;
      it.el.inert = !on;
      it.el.classList.toggle('on', on);
    }
    laid.open(to.p);
    const many = sides(open.format);
    const first = laid.letterAt(to.p);
    if (moved) this.anchor = first;
    const start = this.starts(to.c);
    this.from = start + first;
    this.to = to.p + many >= laid.pages ? (this.volume!.sound ? this.volume!.at.at(-1)! : this.volume!.at[to.c + 1]!) : start + laid.letterAt(to.p + many);
    this.around.forEach((it, i) => this.furnish(it, to.c, to.p + (open.format.two ? i : 0)));
    this.around[0].hidden = !open.format.two;
    const all = this.volume!.at.at(-1)!;
    open.through = all ? this.from / all : 0;
    this.scans(to.c, to.p);
    if (teller.on && this.sees(teller.letter)) this.follow = true;
    if (!open.there) open.repaint = () => this.away();
    this.mark();
    this.tell();
    this.soon();
    open.room?.wake();
  }

  /** What stands above and below a page: the name of the book on the left, the chapter on the right, and the number. */
  private furnish(it: HTMLElement, c: number, p: number): void {
    const laid = this.chapter(c);
    const [head, number] = [...it.children] as [HTMLElement, HTMLElement];
    const left = open.format.two && !(p % 2);
    const there = p < laid.pages && !this.volume!.sound;
    head.textContent = there && p > 0 ? (left ? this.volume!.title : this.names[c]!.name) : '';
    number.textContent = there ? String(p + 1) : '';
    it.classList.toggle('left', left);
    it.classList.toggle('right', !left);
  }

  /** The pages before or after these ones. */
  private beside(way: 1 | -1): Spot | null {
    const { c, p } = this.at;
    const next = p + way * sides(open.format);
    if (next >= 0 && next < this.chapter(c).pages) return { c, p: next };
    const other = c + way;
    if (other < 0 || other >= this.chapters.length) return null;
    return { c: other, p: way > 0 ? 0 : this.spread(this.chapter(other).pages - 1) };
  }
  get first(): boolean {
    return this.at.c === 0 && this.at.p === 0;
  }
  get last(): boolean {
    return this.at.c === this.chapters.length - 1 && this.at.p + sides(open.format) >= this.pages;
  }
  /** How many pages this chapter has. */
  get pages(): number {
    return this.laid.get(this.at.c)?.pages ?? 1;
  }

  /** Somebody has only lifted a corner, to see how that feels. */
  peeked = false;
  /** True while there is a leaf in the air. */
  get turning(): boolean {
    return !!this.leaf;
  }

  /** Somebody takes the next page in their hand, or the one before. False if there is none. */
  take(way: 1 | -1, to = this.beside(way)): boolean {
    if (!to || !open.room || open.still || !open.there || this.leaf || !this.volume) return false;
    const { two } = open.format;
    const { c, p } = this.at;
    const face = (s: Spot, side: 0 | 1) => this.face(s.c, s.p + side);
    const now = { c, p };
    if (two) {
      const [a, b] = way > 0 ? [now, to] : [to, now];
      open.faces = { left: face(a, 0), front: face(a, 1), back: face(b, 0), right: face(b, 1) };
    } else {
      const [a, b] = way > 0 ? [now, to] : [to, now];
      open.faces = { left: 'blank', back: 'blank', front: face(a, 0), right: face(b, 0) };
    }
    this.leaf = { way, to, next: 0 };
    this.root?.classList.add('turning');
    open.hold(way > 0 ? 0 : 1);
    return true;
  }
  /** Lets go of it. It either falls over, or back to where it was. */
  release(over: boolean, hurry = false): void {
    const { leaf } = this;
    if (!leaf) return;
    this.peeked = false;
    const end = leaf.way > 0 === over ? 1 : 0;
    open.fall(end, () => {
      const { next } = leaf;
      this.drop();
      if (over) this.put(leaf.to);
      else this.soon();
      if (over) this.keep();
      if (next) this.turn(next > 0 ? 1 : -1, true);
    }, hurry);
  }
  /** Nothing is in the air any more. */
  private drop(): void {
    this.leaf = null;
    this.peeked = false;
    this.root?.classList.remove('turning');
    if (open.leaf !== null) open.rest();
    open.faces = { left: 'blank', right: 'blank', front: 'blank', back: 'blank' };
  }

  /** Turns a page. */
  turn(way: 1 | -1, hurry = false): boolean {
    this.follow = false;
    this.back = this.back !== null && ++this.since > 4 ? null : this.back;
    return this.flip(way, undefined, hurry);
  }
  private since = 0;
  private flip(way: 1 | -1, to?: Spot, hurry = false): boolean {
    if (!this.volume) return false;
    if (this.leaf && this.peeked) {
      if (this.leaf.way === way && !to) {
        this.release(true, hurry);
        return true;
      }
      this.drop();
    }
    if (this.leaf) {
      // Whoever presses again wants one more, and does not want to wait for this one.
      if (open.falling && !to) this.leaf.next = way;
      open.hurry();
      return true;
    }
    const goal = to ?? this.beside(way);
    if (!goal) return false;
    if (this.take(way, goal)) this.release(true, hurry);
    else {
      this.put(goal);
      this.keep();
    }
    return true;
  }

  /** Goes to a letter. Pages fly by if it is somewhere else. */
  async go(letter: number, flies = true): Promise<void> {
    const { volume } = this;
    if (!volume) return;
    const [c, inside] = this.inside(letter);
    const laid = this.chapter(c);
    const some = this.pictures.get(c) ?? [];
    if (some.length) await Promise.race([Promise.all(some), new Promise((done) => setTimeout(done, PICTURES))]);
    if (this.volume !== volume || this.laid.get(c) !== laid) return;
    this.drop();
    const to = { c, p: this.spread(laid.pageOf(inside)) };
    const same = to.c === this.at.c && to.p === this.at.p && laid.el.classList.contains('on');
    if (same || !flies || !this.here) {
      this.put(to);
      this.anchor = inside;
      return;
    }
    this.flip(to.c > this.at.c || (to.c === this.at.c && to.p > this.at.p) ? 1 : -1, to);
  }
  /** Goes there because somebody has asked for it, and remembers where they were. `aloud` is for going on reading from there. */
  jump(letter: number, aloud = false): void {
    const before = this.from;
    if (aloud || !teller.on) teller.point(letter);
    // Whoever is being read to lands where the line begins, and that can be on the page before.
    const to = aloud ? teller.letter : letter;
    if (to >= this.from && to < this.to) return;
    this.follow = aloud;
    void this.go(to).then(() => {
      this.back = before;
      this.since = 0;
      this.tell();
    });
  }
  /** Back to the page somebody was on before. */
  backwards(): void {
    const { back } = this;
    this.back = null;
    if (back === null) return;
    if (!teller.on) teller.go(back);
    void this.go(back).then(() => this.tell());
  }
  /** Back to where the voice is. */
  catchUp(): void {
    this.follow = true;
    void this.go(teller.letter).then(() => this.tell());
  }

  /** Writes down where somebody is. If nobody reads aloud right now, that is also where they will begin. */
  private keep(): void {
    const { volume } = this;
    if (!volume || volume.sound || teller.on) return;
    remember(volume.id, this.from, volume.at.at(-1)!);
    teller.go(this.from);
  }

  /* Somebody reads aloud ---------------------------------------------------------------------- */

  sees(letter: number): boolean {
    return !!this.volume && (this.volume.sound || (letter >= this.from && letter < this.to));
  }
  /** Shows what is being said, and turns the page when it gets there. */
  hear(): void {
    const { volume } = this;
    if (!volume || volume !== teller.volume || volume.sound) return;
    const seen = this.sees(teller.letter);
    if (teller.on && seen !== this.seen) {
      this.seen = seen;
      if (seen) this.follow = true;
      this.tell();
    }
    if (teller.on && this.follow && teller.line && (!this.leaf || this.peeked) && !seen) {
      const [c, inside] = this.inside(teller.letter);
      const to = { c, p: this.spread(this.chapter(c).pageOf(inside)) };
      if (this.here) this.flip(to.c > this.at.c || (to.c === this.at.c && to.p > this.at.p) ? 1 : -1, to);
      else this.put(to);
      return;
    }
    this.mark();
  }
  private seen = true;
  private marked = '';
  private mark(): void {
    const laid = this.laid.get(this.at.c);
    if (!laid || !this.volume) return;
    const start = this.starts(this.at.c);
    const { line, word, on } = teller;
    const same = `${this.at.c} ${line} ${word} ${on} ${laid.pages}`;
    if (same === this.marked && laid.marks.childElementCount) return;
    this.marked = same;
    const end = this.starts(this.at.c) + (laid.set.pieces.at(-1)?.from ?? 0) + (laid.set.pieces.at(-1)?.node.length ?? 0);
    const put = (span: readonly [number, number] | null, name: string) =>
      (span && this.volume === teller.volume && span[0] < end && span[1] > start ? laid.rects(span[0] - start, span[1] - start) : []).map(({ x, y, w, h: high }) => h('i', { class: name, style: `left: ${x - 3}px; top: ${y - 1}px; width: ${w + 6}px; height: ${high + 1}px` }));
    laid.marks.replaceChildren(...this.found.flatMap((span) => put(span, 'found')), ...put(line, on ? 'line' : 'line rests'), ...put(on ? word : null, 'word'));
  }
  /** Something that has been looked for, to see it on the page. */
  private found: (readonly [number, number])[] = [];
  point(span: readonly [number, number] | null): void {
    this.found = span ? [span] : [];
    this.marked = '';
    this.mark();
  }

  /** Where some letters are in the window, line by line, as far as they are in sight. */
  rects(from: number, to: number): Rect[] {
    const laid = this.laid.get(this.at.c);
    if (!laid || !this.volume || this.volume.sound) return [];
    const start = this.starts(this.at.c);
    const { left, top } = laid.text.getBoundingClientRect();
    const { x, w } = pane(open.format);
    return laid.rects(from - start, to - start).map((r) => ({ ...r, x: r.x + left, y: r.y + top })).filter((r) => r.x + r.w > x && r.x < x + w);
  }
  /** The letter somebody points at. */
  letterFrom(x: number, y: number): number | null {
    const letter = this.laid.get(this.at.c)?.letterFrom(x, y) ?? null;
    return letter === null || this.volume?.sound ? null : this.starts(this.at.c) + letter;
  }

  /** The letter at a place in the text of the page, for whoever has selected something there. */
  letterIn(node: Node, offset: number): number | null {
    const letter = this.laid.get(this.at.c)?.letterIn(node, offset) ?? null;
    return letter === null || this.volume?.sound ? null : this.starts(this.at.c) + letter;
  }

  /** The browser has pushed the pages along, because it has found something, or because somebody goes from link to link. */
  pushed(): void {
    const laid = this.laid.get(this.at.c);
    if (!laid || this.leaf) return;
    const p = this.spread(Math.min(laid.pages - 1, Math.max(0, Math.floor(laid.at + 0.5))));
    if (p === this.at.p) laid.open(p);
    else this.put({ c: this.at.c, p });
  }

  /* Painting ---------------------------------------------------------------------------------- */

  private face(c: number, p: number): Side {
    const laid = this.chapter(c);
    if (p >= laid.pages) return 'blank';
    const name = `${c}.${p}`;
    let it = this.faces.get(name);
    if (it) {
      // The ones nobody has asked for lately are the first to go.
      this.faces.delete(name);
      this.faces.set(name, it);
      return it;
    }
    it = this.spare.pop();
    if (!it && this.faces.size >= KEPT) {
      const [old, canvas] = this.faces.entries().next().value!;
      this.faces.delete(old);
      it = canvas;
    }
    if (!it) this.easel.append((it = document.createElement('canvas')));
    const { format: f } = open;
    this.furnish(this.ghost, c, p);
    const left = f.two && !(p % 2);
    paintPage(it, laid, p, {
      x: left ? f.outer : f.inner,
      y: f.above,
      wide: f.wide,
      high: f.high,
      dots: Math.min(2, devicePixelRatio || 1, Math.sqrt(DOTS / (f.wide * f.high))),
    }, this.ghost);
    this.faces.set(name, it);
    open.room?.send(it);
    return it;
  }
  /** Nobody needs these any more: one page, a whole chapter ("3."), or everything (""). */
  private forget(begins: string): void {
    for (const [name, canvas] of [...this.faces]) {
      if (name !== begins && !(/^$|\.$/.test(begins) && name.startsWith(begins))) continue;
      this.faces.delete(name);
      this.spare.push(canvas);
    }
  }

  private later = 0;
  /** Has the next pages painted as soon as nobody does anything. */
  private soon(): void {
    clearTimeout(this.later);
    if (open.room && open.there && !open.still) this.later = window.setTimeout(() => this.chore(), 140);
  }
  private chore(): void {
    if (this.leaf || !this.volume || !open.there) return;
    const { c } = this.at;
    const many = sides(open.format);
    const all: Spot[] = [this.at];
    for (const way of [1, -1] as const) {
      const to = this.near(way);
      if (to) all.push(to);
      else if (c + way >= 0 && c + way < this.chapters.length) {
        // The chapter next door comes first. One thing at a time.
        this.chapter(c + way);
        this.later = window.setTimeout(() => this.chore(), 30);
        return;
      }
    }
    for (const s of all)
      for (let i = 0; i < many; i++)
        if (s.p + i < this.chapter(s.c).pages && !this.faces.has(`${s.c}.${s.p + i}`)) {
          this.face(s.c, s.p + i);
          this.later = window.setTimeout(() => this.chore(), 30);
          return;
        }
  }
  /** Like `beside`, but it does not lay out anything for that. */
  private near(way: 1 | -1): Spot | null {
    const next = this.at.p + way * sides(open.format);
    if (next >= 0 && next < this.chapter(this.at.c).pages) return { c: this.at.c, p: next };
    return this.laid.has(this.at.c + way) ? this.beside(way) : null;
  }

  /** Somebody stands in front of it, or leaves. */
  come(on: boolean): void {
    this.here = on;
    if (on) {
      if (this.volume && !this.sees(teller.letter) && (teller.on || !this.laid.size)) void this.go(teller.letter, false);
    } else {
      if (this.leaf) this.drop();
      this.away();
    }
  }
  /** Whoever steps back sees the same pages from further away. */
  private away(): void {
    open.repaint = null;
    if (!open.room || !this.volume || !this.laid.has(this.at.c)) return;
    const { c, p } = this.at;
    open.faces = open.format.two ? { left: this.face(c, p), right: this.face(c, p + 1), front: 'blank', back: 'blank' } : { left: 'blank', right: this.face(c, p), front: 'blank', back: 'blank' };
  }
}

/** The one book there is. */
export const reader = new Reader();
table.listen(() => void reader.show(table.volume));
teller.listen(() => reader.hear());
