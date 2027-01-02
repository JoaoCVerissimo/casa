import { h } from '../../casa/dom';
import type { Chapter } from '../text/chapters';
import { type Format, pitch, sides } from './format';
import { type Piece, type Setting, type Typeset, typeset } from './type';

/** Something on a page, measured from the upper left corner of the text. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What goes between two pieces of the same line, in pixels. */
const GAP = 14;

/**
 * One chapter, laid out in columns, a page each. The browser does all of that: it knows how to break lines, and where to
 * hyphenate in most languages. All pages stand next to each other, and only the ones that are open can be seen.
 */
export class Laid {
  /** The part of the window with text in it. The chapter gets pushed along behind it. */
  readonly el: HTMLElement;
  /** Behind the letters, for whatever gets marked. */
  readonly marks = h('div', { class: 'marks', 'aria-hidden': 'true' });
  readonly set: Typeset;
  private end = h('i', { class: 'end' });
  private where: Map<Node, number>;
  /** How many pages it takes. */
  pages = 1;
  /** One page after the other, in pixels. */
  private step = 1;
  /** How wide the text on one of them is. */
  private wide = 1;

  constructor(readonly chapter: Chapter, readonly index: number, private setting: Setting) {
    this.set = typeset(chapter, setting);
    this.where = new Map(this.set.pieces.map((p) => [p.node, p.from]));
    this.el = h('div', { class: 'pane', inert: true }, this.marks, this.set.el, this.end);
  }

  /** Lays it out again for pages of another size. */
  fit(f: Format): void {
    const { style } = this.el;
    this.step = pitch(f);
    this.wide = f.text;
    for (const [name, v] of Object.entries({ text: f.text, tall: f.tall, gap: this.step - f.text, size: f.size, line: f.line })) style.setProperty(`--${name}`, `${v}px`);
    this.end.style.left = '0';
    this.pages = Math.max(1, Math.round((this.set.el.scrollWidth + this.step - f.text) / this.step));
    // If the last page is a left one, there still is a right one next to it.
    const many = sides(f);
    this.end.style.left = `${Math.ceil(this.pages / many) * many * this.step - (this.step - f.text) - 1}px`;
  }

  /** Opens it at some page. */
  open(page: number): void {
    this.el.scrollLeft = page * this.step;
  }
  /** Where it has been pushed to by somebody else, like the browser's own search. */
  get at(): number {
    return this.el.scrollLeft / this.step;
  }

  /* Letters and pages ------------------------------------------------------------------------- */

  private range = document.createRange();
  private get left(): number {
    return this.set.el.getBoundingClientRect().left;
  }
  private pieceAt(letter: number): number {
    const { pieces } = this.set;
    let [low, high] = [0, pieces.length - 1];
    while (low < high) {
      const m = (low + high + 1) >> 1;
      if (pieces[m]!.from <= letter) low = m;
      else high = m - 1;
    }
    return low;
  }
  /** The page a place in a text is on. */
  private pageIn({ node }: Piece, at: number, left: number): number {
    this.range.setStart(node, Math.min(at, node.length));
    this.range.setEnd(node, Math.min(at + 1, node.length));
    const box = this.range.getClientRects()[0] ?? node.parentElement!.getBoundingClientRect();
    return Math.floor((box.left - left + 1) / this.step);
  }

  /** Which page a letter is on. */
  pageOf(letter: number): number {
    // Every picture of a page counts as one letter.
    if (this.setting.scanned) return Math.min(this.pages - 1, Math.max(0, letter));
    const piece = this.set.pieces[this.pieceAt(letter)];
    if (!piece) return 0;
    return Math.min(this.pages - 1, Math.max(0, this.pageIn(piece, Math.min(piece.node.length - 1, Math.max(0, letter - piece.from)), this.left)));
  }

  /** The first letter on a page. */
  letterAt(page: number): number {
    const { pieces } = this.set;
    if (this.setting.scanned) return Math.max(0, page);
    if (page <= 0 || !pieces.length) return 0;
    const { left } = this;
    // Nothing stands before anything that is on an earlier page, except in a table, and there it does not matter.
    let [low, high] = [0, pieces.length];
    const last = (p: Piece) => this.pageIn(p, Math.max(0, p.node.length - 1), left);
    while (low < high) {
      const m = (low + high) >> 1;
      if (last(pieces[m]!) < page) low = m + 1;
      else high = m;
    }
    const piece = pieces[low];
    if (!piece) return pieces.at(-1)!.from + pieces.at(-1)!.node.length;
    let [a, b] = [0, Math.max(0, piece.node.length - 1)];
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.pageIn(piece, m, left) < page) a = m + 1;
      else b = m;
    }
    return piece.from + a;
  }

  /** Where some letters are, line by line. */
  rects(from: number, to: number): Rect[] {
    const { pieces } = this.set;
    if (!pieces.length || to <= from) return [];
    const { left, top } = this.set.el.getBoundingClientRect();
    const out: Rect[] = [];
    for (let i = this.pieceAt(from); i < pieces.length && pieces[i]!.from < to; i++) {
      const { node, from: first } = pieces[i]!;
      const [a, b] = [Math.max(0, from - first), Math.min(node.length, to - first)];
      if (b <= a) continue;
      this.range.setStart(node, a);
      this.range.setEnd(node, b);
      for (const r of this.range.getClientRects()) {
        if (r.width < 0.5) continue;
        const it = { x: r.left - left, y: r.top - top, w: r.width, h: r.height };
        const last = out.at(-1);
        // Words of different looks on one line belong together.
        if (last && Math.abs(last.y + last.h / 2 - it.y - it.h / 2) < it.h * 0.4 && it.x - last.x - last.w < GAP && it.x >= last.x) {
          const low = Math.max(last.y + last.h, it.y + it.h);
          last.w = it.x + it.w - last.x;
          last.y = Math.min(last.y, it.y);
          last.h = low - last.y;
        } else out.push(it);
      }
    }
    return out;
  }

  /** The letter at a point of the window, if there is one. */
  letterFrom(x: number, y: number): number | null {
    const doc = document as Document & { caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null; caretRangeFromPoint?(x: number, y: number): Range | null };
    const at = doc.caretPositionFromPoint?.(x, y);
    const range = at ? null : doc.caretRangeFromPoint?.(x, y);
    const [node, offset] = at ? [at.offsetNode, at.offset] : range ? [range.startContainer, range.startOffset] : [null, 0];
    return node && this.letterIn(node, offset);
  }
  /** The letter at a place in one of the pieces of text. */
  letterIn(node: Node, offset: number): number | null {
    const from = this.where.get(node);
    return from === undefined ? null : from + offset;
  }

  /** The page an element is on, and all of what is on that page. */
  get text(): HTMLElement {
    return this.set.el;
  }
  /** Where a page begins, from the left end of the text. */
  edge(page: number): number {
    return page * this.step;
  }
  get width(): number {
    return this.wide;
  }
}
