import { type Block, LOOK, type Run, textOf } from '../text/blocks.ts';
import type { Text } from '../text/chapters.ts';
import { type Case, type Face, faceOf, LEFTWARD, type Setting } from './case.ts';
import { type Bit, broken } from './lines.ts';

/**
 * Lays out a book on paper: which words are on which line, which lines are on which page, and where. All of it is in
 * points, 72 to an inch, from the top left of the page. Nothing is written down yet. That is up to `press.ts`.
 */

const MM = 72 / 25.4;
export const PAPERS = { a5: [148 * MM, 210 * MM], a4: [210 * MM, 297 * MM], letter: [612, 792] } as const;
export type Paper = keyof typeof PAPERS;
/** How large the letters are, in points. A larger sheet is held further away. */
export const SIZES = { a5: { small: 9.5, medium: 10.5, large: 13.5 }, a4: { small: 11, medium: 12.5, large: 16 }, letter: { small: 11, medium: 12.5, large: 16 } } as const;
export type Size = keyof (typeof SIZES)['a5'];
/** What the pages need besides the letters in the book. */
export const MORE: Partial<Record<Face, string>> = { plain: ' 0123456789-*…•', italic: ' …' };

/** Words that look the same. `rise` is how far above the line they stand. */
export interface Ink {
  set: Setting;
  size: number;
  rise: number;
  to?: string;
}
interface Word extends Bit {
  inks: Ink[];
  leftward?: boolean;
}
/** A line, in the order somebody sees it. `y` is where its letters stand. */
export interface Line {
  x: number;
  y: number;
  /** How wide the spaces are. A word without one sticks to the next. */
  space: number;
  words: { inks: readonly Ink[]; gap: boolean }[];
}
export interface Placed {
  src: string;
  alt?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Link {
  to: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Page {
  lines: Line[];
  pictures: Placed[];
  links: Link[];
  /** Which chapter it shows, and whether that begins here. Pages before the book have none. */
  chapter?: number;
  opens?: boolean;
}
export interface Spot {
  page: number;
  y: number;
}
export interface Laid {
  wide: number;
  high: number;
  pages: Page[];
  /** Where every block went, by chapter. */
  spots: Spot[][];
  contents: (Spot & { title: string; level: number })[];
}
export interface About {
  title: string;
  author: string;
}
export interface Wish {
  paper: Paper;
  size: Size;
  /** How many pixels each picture has. */
  pictures: ReadonlyMap<string, { width: number; height: number }>;
  /** The one that goes on the first page, all of it, and what the book itself calls it. */
  cover?: string;
  front?: string;
}

/** Something that is never cut in two, on its way to a page. */
interface Row {
  /** How much room there is above it, unless it is the first thing on a page. */
  gap: number;
  high: number;
  /** Nobody may turn the page right after it. */
  holds?: boolean;
  /** The first of a block. */
  begins?: number;
  put?(page: Page, y: number): void;
}

/** A pixel of a picture is this many points wide, as long as there is room. */
const PIXEL = 0.6;
const LEAD = 1.32;
/** How large headings are, from the first on a page down. */
const HEADS: readonly (readonly [size: number, face: number])[] = [[1.75, 0], [1.3, 0], [1.12, LOOK.italic], [1, LOOK.italic]];
const middle = (all: number[]) => [...all].sort((a, b) => a - b)[all.length >> 1] ?? 0;
/** Many books begin with a page that has their name on it. They do not need another one. */
const titled = (blocks: readonly Block[] | undefined, title: string) => !!blocks && long(blocks) < 400 && blocks.some((b) => bare(textOf(b)) === bare(title));
const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const long = (blocks: readonly Block[]) => blocks.reduce((n, b) => n + b.runs.reduce((m, r) => m + r.text.length, 0), 0);
/** Chinese and Japanese have no spaces. A line can end after any letter, but not in front of these. */
const IDEOGRAPH = /[\u2e80-\u2fdf\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const CLINGS = /^[\u3001\u3002\u300d\u300f\u3011\uff01\uff09\uff0c\uff1a\uff1b\uff1f\u30fc]/;

export class Setter {
  readonly size: number;
  readonly lead: number;
  readonly wide: number;
  readonly high: number;
  /** Where the text is on the page. */
  readonly left: number;
  readonly across: number;
  readonly top: number;
  readonly bottom: number;

  constructor(private type: Case, private wish: Wish) {
    [this.wide, this.high] = PAPERS[wish.paper];
    this.size = SIZES[wish.paper][wish.size];
    this.lead = this.size * LEAD;
    // Nobody finds the next line any more when they are longer than this.
    this.across = Math.min(this.wide * 0.77, this.size * 33);
    this.left = (this.wide - this.across) / 2;
    [this.top, this.bottom] = [this.high * 0.115, this.high * 0.885];
  }

  /* Words -------------------------------------------------------------------------------------- */

  private gap = (face: Face, size: number): number => (this.type.set(' ', face).wide * size) / 1000;

  /** Cuts a paragraph into words, one list for every line somebody has ended on purpose. */
  words(runs: readonly Run[], size: number, most: number, always = 0): Word[][] {
    const all: Word[][] = [[]];
    let open: Word | null = null;
    const ink = (text: string, face: Face, at: number, rise: number, to?: string) => {
      const set = this.type.set(text, face);
      if (!set.pieces.length) return;
      open ??= all.at(-1)![all.at(-1)!.push({ wide: 0, inks: [] }) - 1]!;
      open.inks.push({ set, size: at, rise, to });
      open.wide += (set.wide * at) / 1000;
      if (LEFTWARD.test(text)) open.leftward = true;
    };
    const close = (after: Bit['after']) => {
      const last = open ?? all.at(-1)!.at(-1);
      if (last) last.after = after;
      open = null;
    };
    /** Which way the paragraph goes, as its first letter says. */
    const leftward = LEFTWARD.test(runs.map((r) => /\p{L}/u.exec(r.text)?.[0]).find(Boolean) ?? '');
    for (const { text, look: own = 0, to } of runs) {
      const look = own | always;
      const face = faceOf(look);
      const raised = look & LOOK.raised;
      const at = size * (raised || look & LOOK.lowered ? 0.66 : face === 'code' ? 0.84 : 1);
      const rise = raised ? size * 0.33 : look & LOOK.lowered ? -size * 0.14 : 0;
      for (const { 0: token, index } of text.matchAll(/\n|[ \t\u2002-\u200a\u205f\u3000]+|[\u00a0\u202f]|[^\s\u00a0\u2002-\u200a\u202f\u205f\u3000]+|\s/gu)) {
        if (token === '\n') {
          open = null;
          all.push([]);
        } else if (token === '\u00a0' && face === 'code') {
          // In code, every space counts.
          ink(' ', face, at, rise, to);
          close('here');
        } else if (/^[\u00a0\u202f]$/.test(token)) close('tie');
        else if (/^\s/.test(token)) close('space');
        else
          for (const { part, after } of !LEFTWARD.test(token) ? cut(token) : leftward ? [{ part: token }] : apart(token, text.slice(Math.max(0, index - 60), index), text.slice(index + token.length, index + token.length + 60))) {
            if (look & LOOK.small) for (const [some] of part.matchAll(/\p{Ll}+|\P{Ll}+/gu)) ink(some.toUpperCase(), face, /^\p{Ll}/u.test(some) ? at * 0.8 : at, rise, to);
            else ink(part, face, at, rise, to);
            if (after) close(after);
          }
      }
    }
    // An address can be longer than a line. Then it ends wherever the line does.
    return all.map((line) => line.flatMap((w) => (w.wide > most ? chopped(w) : [w])));
  }

  /** Sets a paragraph. Its lines begin at `x`, and have this much room. */
  paragraph(runs: readonly Run[], { x = this.left, wide = this.across, size = this.size, lead = size * LEAD, first = 0, align, look = 0, hang = 0 }: Sets = {}): Row[] {
    const all = this.words(runs, size, wide - hang, look);
    const space = this.gap('plain', size);
    const hyphen = (this.type.set('-', 'plain').wide * size) / 1000;
    const rows: Row[] = [];
    const { up, down } = this.type.reach('plain');
    const stands = (lead - ((up - down) * size) / 1000) / 2 + (up * size) / 1000;
    const verse = all.length > 1;
    for (const words of all) {
      if (!words.length) {
        // Somebody wanted an empty line here.
        if (rows.length) rows.push({ gap: 0, high: lead * 0.6 });
        continue;
      }
      const leftward = LEFTWARD.test(firstOf(words));
      const side = align ?? (leftward ? 'right' : undefined);
      const lines = broken(words, { wide: wide - hang, first: first - hang, space, hyphen, loose: !!side || (verse && words.length < 40) || wide < size * 17 });
      lines.forEach((line, i) => {
        const some = words.slice(line.from, line.to);
        const seen = ordered(some, leftward).map((w) => ({ inks: w.inks, gap: w.after === 'space' || w.after === 'tie' }));
        const last = some.at(-1)!.inks.at(-1);
        if (line.hyphen && last) seen.at(-1)!.inks = [...seen.at(-1)!.inks, { ...last, set: this.type.set('-', 'plain') }];
        const inset = i ? hang : first;
        const from = side === 'center' ? x + (wide - line.wide) / 2 : side === 'right' ? x + wide - line.wide : x + inset;
        rows.push({ gap: 0, high: lead, put: (page, y) => this.put(page, { x: from, y: y + stands, space: line.space, words: seen }, size) });
      });
    }
    // Neither the first line of a paragraph is alone at the end of a page, nor the last at the top of the next.
    if (rows.length > 1) rows[0]!.holds = rows.at(-2)!.holds = true;
    return rows;
  }

  /** Puts a line on a page, and finds out where its links are. */
  private put(page: Page, line: Line, size: number): void {
    page.lines.push(line);
    let x = line.x;
    let link: Link | null = null;
    for (const { inks, gap } of line.words) {
      for (const { set, size: at, to } of inks) {
        const wide = (set.wide * at) / 1000;
        if (to && link?.to === to) link.w = x + wide - link.x;
        else if (to) page.links.push((link = { to, x, y: line.y - size * 0.8, w: wide, h: size * 1.1 }));
        else link = null;
        x += wide;
      }
      if (gap) x += line.space;
    }
  }

  /** One line that nobody breaks, in the middle. What does not fit is left out. */
  centred(text: string, face: Face, size: number, y: number, most = this.across): Line {
    const space = this.gap(face, size);
    let words = text.split(/\s+/).filter(Boolean);
    const wide = (some: string[]) => some.reduce((sum, w) => sum + (this.type.set(w, face).wide * size) / 1000, 0) + space * (some.length - 1);
    while (words.length > 1 && wide(words) > most) words = [...words.slice(0, words.at(-1) === '…' ? -2 : -1), '…'];
    return { x: (this.wide - wide(words)) / 2, y, space, words: words.map((w, i) => ({ inks: [{ set: this.type.set(w, face), size, rise: 0 }], gap: i < words.length - 1 })) };
  }

  /* Blocks ------------------------------------------------------------------------------------- */

  /** A chapter as one long column. */
  column(blocks: readonly Block[]): Row[] {
    const { size, lead } = this;
    const em = size;
    const rows: Row[] = [];
    /** How much room the last one wants below it. */
    let below = 0;
    let indent = false;
    let opening = true;
    const levels = [...new Set(blocks.flatMap((b) => (b.kind === 'h' ? [b.level ?? 1] : [])))].sort();
    const add = (at: number, some: Row[], above: number, after: number) => {
      if (!some.length) return;
      some[0]!.gap = Math.max(above, below);
      some[0]!.begins = at;
      rows.push(...some);
      below = after;
    };
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]!;
      const before = blocks[i - 1];
      const quote = b.quote ?? 0;
      const inset = Math.min(quote, 4) * em * 1.5;
      const box = { x: this.left + inset, wide: this.across - inset * 2 };
      const edge = quote !== (before?.quote ?? 0) ? lead * 0.5 : 0;
      switch (b.kind) {
        case 'h': {
          const rank = opening ? 0 : Math.min(HEADS.length - 1, Math.max(1, levels.indexOf(b.level ?? 1)));
          const [large, look] = HEADS[rank]!;
          const some = this.paragraph(b.runs, { ...box, size: size * large, lead: size * large * 1.2, align: rank < 3 ? 'center' : undefined, look });
          // Whatever it is the heading of has to be on the same page.
          for (const row of some) row.holds = true;
          add(i, some, before?.kind === 'h' ? lead * 0.4 : lead * 1.5, lead * (blocks[i + 1]?.kind === 'h' ? 0.4 : rank ? 0.6 : 1.6));
          indent = false;
          // A number and a name below each other are both the title of the chapter.
          opening &&= blocks[i + 1]?.kind === 'h' && i < 1;
          continue;
        }
        case 'rule': {
          const stars = this.paragraph([{ text: '*\u00a0 *\u00a0 *' }], { ...box, align: 'center' });
          add(i, stars, lead * 0.6, lead * 0.6);
          indent = false;
          break;
        }
        case 'picture': {
          const pixels = b.src && this.wish.pictures.get(b.src);
          if (!pixels) break;
          const most = this.bottom - this.top;
          const scale = Math.min(PIXEL, box.wide / pixels.width, most / pixels.height);
          const [w, h] = [pixels.width * scale, pixels.height * scale];
          add(i, [{ gap: 0, high: h, put: (page, y) => page.pictures.push({ src: b.src!, alt: b.alt, x: box.x + (box.wide - w) / 2, y, w, h }) }], lead * 0.7, lead * 0.7);
          indent = false;
          break;
        }
        case 'pre': {
          const small = size * 0.95;
          // A tab is as good as four spaces, and every space counts.
          const runs = b.runs.map((r) => ({ ...r, text: r.text.replace(/\t/g, '    ').replace(/ /g, '\u00a0'), look: (r.look ?? 0) | LOOK.code }));
          add(i, this.code(runs, box, small), lead * 0.6, lead * 0.6);
          indent = false;
          break;
        }
        case 'li': {
          const deep = Math.min(b.level ?? 1, 6) * em * 1.5;
          const some = this.paragraph(b.runs, { x: box.x + deep, wide: box.wide - deep });
          const mark = this.type.set(b.mark || '•', 'plain');
          const first = some[0];
          const put = first?.put;
          if (first && put)
            first.put = (page, y) => {
              put(page, y);
              const wide = (mark.wide * size) / 1000;
              // In front of its line in the file as well, for whoever copies it.
              page.lines.splice(-1, 0, { x: box.x + deep - em * 0.5 - wide, y: page.lines.at(-1)!.y, space: 0, words: [{ inks: [{ set: mark, size, rise: 0 }], gap: true }] });
            };
          add(i, some, before?.kind === 'li' ? 0 : Math.max(edge, lead * 0.4), lead * (blocks[i + 1]?.kind === 'li' ? 0 : 0.4));
          indent = false;
          break;
        }
        case 'row': {
          const some: Block[] = [b];
          while (blocks[i + some.length]?.kind === 'row' && blocks[i + some.length]!.level === b.level) some.push(blocks[i + some.length]!);
          this.table(some, box).forEach((lines, k) => add(i + k, lines, k ? lead * 0.2 : lead * 0.6, k === some.length - 1 ? lead * 0.6 : 0));
          i += some.length - 1;
          indent = false;
          break;
        }
        default: {
          const verse = b.runs.some((r) => r.text.includes('\n'));
          const near = before?.kind === 'p' && before.runs.some((r) => r.text.includes('\n'));
          const some = this.paragraph(b.runs, { ...box, align: b.align, first: indent && !b.align && !verse ? em * 1.3 : 0, hang: verse && !b.align ? em * 1.3 : 0 });
          add(i, some, Math.max(edge, verse !== near || verse ? lead * 0.5 : 0), 0);
          indent = true;
        }
      }
      opening = false;
    }
    return rows;
  }

  /** Something a typewriter has written: every line on its own, and every space is there. */
  private code(runs: readonly Run[], box: { x: number; wide: number }, size: number): Row[] {
    return this.paragraph(runs, { ...box, size, lead: size * 1.25, hang: size }).map((row) => ({ ...row, holds: false }));
  }

  /** Every row of a table, as the lines that are next to each other in it. */
  private table(all: readonly Block[], box: { x: number; wide: number }): Row[][] {
    const cells = all.map((b) => {
      let from = 0;
      return (b.cells ?? [b.runs.length]).map((n) => b.runs.slice(from, (from += n)));
    });
    const many = Math.max(...cells.map((c) => c.length));
    const between = this.size * 1.2;
    /** How wide each column would like to be, and how wide it has to be. */
    const wants = Array.from({ length: many }, () => 0);
    const needs = Array.from({ length: many }, () => 0);
    const space = this.gap('plain', this.size);
    for (const row of cells)
      row.forEach((runs, k) => {
        for (const line of this.words(runs, this.size, Infinity)) {
          wants[k] = Math.max(wants[k]!, line.reduce((sum, w) => sum + w.wide + (w.after === 'space' || w.after === 'tie' ? space : 0), 0) + 0.5);
          needs[k] = Math.max(needs[k]!, ...line.map((w) => w.wide + 0.5));
        }
      });
    const sum = (some: number[]) => some.reduce((a, b) => a + b, 0);
    const room = box.wide - between * (many - 1);
    let wides = wants;
    if (sum(wants) > room) {
      const spare = room - sum(needs);
      const more = sum(wants) - sum(needs);
      wides = spare > 0 ? needs.map((n, k) => n + (spare * (wants[k]! - n)) / more) : needs.map((n) => (n * room) / sum(needs));
    }
    const left = box.x + (box.wide - sum(wides) - between * (many - 1)) / 2;
    return cells.map((row) => {
      const columns = row.map((runs, k) => this.paragraph(runs, { x: left + sum(wides.slice(0, k)) + between * k, wide: Math.max(wides[k]!, 1), align: undefined }));
      const deep = Math.max(1, ...columns.map((c) => c.length));
      return Array.from({ length: deep }, (_, n): Row => ({
        gap: 0,
        high: Math.max(0, ...columns.map((c) => c[n]?.high ?? 0)) || this.lead,
        // A row stays in one piece, unless it is as long as a page.
        holds: n < deep - 1 && deep < 12,
        put: (page, y) => columns.forEach((c) => c[n]?.put?.(page, y)),
      }));
    });
  }

  /* Pages -------------------------------------------------------------------------------------- */

  /** All of it, page by page. */
  book({ chapters, start }: Pick<Text, 'chapters' | 'start'>, about: About, report: (share: number) => void = () => {}): Laid {
    const pages: Page[] = [];
    const spots: Spot[][] = chapters.map(() => []);
    let y = this.top;
    const turn = (chapter?: number) => {
      pages.push({ lines: [], pictures: [], links: [], chapter });
      y = this.top;
    };
    const empty = () => !pages.at(-1)!.lines.length && !pages.at(-1)!.pictures.length;

    const { cover } = this.wish;
    const front = cover && this.wish.pictures.get(cover);
    if (front) {
      turn();
      const scale = Math.min(this.wide / front.width, this.high / front.height);
      const [w, h] = [front.width * scale, front.height * scale];
      pages[0]!.pictures.push({ src: cover, x: (this.wide - w) / 2, y: (this.high - h) / 2, w, h });
    } else if (!titled(chapters[0]?.blocks, about.title)) {
      turn();
      y = this.high * 0.27;
      const large = this.size * 2.3;
      const rows = [...this.paragraph([{ text: about.title }], { size: large, lead: large * 1.15, align: 'center' }), { gap: 0, high: this.lead * 1.5 }, ...this.paragraph([{ text: about.author }], { size: this.size * 1.3, align: 'center' })];
      for (const row of rows) {
        if (y + row.high > this.bottom) break;
        row.put?.(pages[0]!, y);
        y += row.high;
      }
    }

    // In a book of a few hundred short poems or letters, nobody wants a new page for each.
    const short = middle(chapters.map((c) => long(c.blocks))) < 500 && chapters.length > 12;
    const total = long(chapters.flatMap((c) => c.blocks)) || 1;
    let done = 0;
    chapters.forEach(({ blocks, title, part }, c) => {
      const here = spots[c]!;
      // Most books have their cover once more, as the first thing in them. Nobody needs to see it twice.
      const twice = front && c < Math.max(1, start) && blocks[0]?.kind === 'picture' && (blocks.length === 1 || blocks[0].src === this.wish.front);
      const rest = twice ? [{ ...blocks[0]!, src: undefined }, ...blocks.slice(1)] : blocks;
      const rows = this.column(rest);
      // Nothing of it is left, so it does not get a page either.
      if (!rows.length) return void here.push(...blocks.map(() => ({ page: Math.max(0, pages.length - 1), y })));
      const goes = c > 0 && ((!title && !!part) || short);
      if (goes && pages.at(-1)?.chapter !== undefined) y += this.lead * (title ? 2 : 0);
      else {
        turn(c);
        pages.at(-1)!.opens = true;
        // A title that stands a little lower is how everybody knows that something begins.
        if (rest[twice ? 1 : 0]?.kind === 'h') y += this.high * (c === 0 && titled(blocks, about.title) ? 0.16 : 0.11);
      }
      for (let i = 0; i < rows.length; ) {
        let [at, end, good] = [y, i, i];
        while (end < rows.length) {
          const { gap, high, holds } = rows[end]!;
          const next = at + (end === i && empty() ? 0 : gap) + high;
          if (next > this.bottom + 0.01) break;
          at = next;
          end++;
          if (!holds) good = end;
        }
        // Something that wants to stay together, and is longer than a page, has to put up with it.
        const to = end === rows.length ? end : good > i ? good : empty() ? Math.max(end, i + 1) : i;
        for (; i < to; i++) {
          const { gap, high, begins, put } = rows[i]!;
          if (!empty()) y += gap;
          if (begins !== undefined) here[begins] = { page: pages.length - 1, y };
          put?.(pages.at(-1)!, y);
          y += high;
        }
        if (i < rows.length) turn(c);
      }
      // What left nothing on the paper is where the next thing is.
      for (let k = blocks.length - 1, next: Spot = { page: pages.length - 1, y }; k >= 0; k--) next = here[k] ??= next;
      done += long(blocks);
      report(done / total);
    });

    const contents: Laid['contents'] = [];
    let above = '';
    chapters.forEach(({ title, part, marks }, c) => {
      const inner = !!part && part === above;
      const spot = spots[c]![0] ?? { page: 0, y: 0 };
      if (title) {
        contents.push({ title, level: inner ? 2 : 1, ...spot });
        if (!inner) above = title;
      }
      const top = marks.reduce((least, m) => Math.min(least, m.level), Infinity);
      for (const m of marks) contents.push({ title: m.title, level: (inner ? 2 : 1) + 1 + m.level - top, ...(spots[c]![m.at] ?? spot) });
    });

    // The page with the name of the book on it has nothing else, whoever made it.
    const own = titled(chapters[0]?.blocks, about.title);
    pages.forEach((page, i) => {
      if (page.chapter === undefined || (own && !page.chapter)) return;
      const small = this.size * 0.9;
      page.lines.push(this.centred(String(i + 1), 'plain', small, this.bottom + (this.high - this.bottom) * 0.5));
      if (page.opens) return;
      const { title, part } = chapters[page.chapter]!;
      const says = i % 2 ? about.title : title || part || about.title;
      page.lines.push(this.centred(says, 'italic', small, this.top * 0.62, this.across * 0.86));
    });
    return { wide: this.wide, high: this.high, pages, spots, contents };
  }
}

interface Sets {
  x?: number;
  wide?: number;
  size?: number;
  lead?: number;
  /** How much further in the first line begins, and how much all others do. */
  first?: number;
  hang?: number;
  align?: 'center' | 'right';
  look?: number;
}

/** Where a line may end inside of something without spaces. */
function cut(token: string): { part: string; after?: 'here' | 'hyphen' }[] {
  if (IDEOGRAPH.test(token)) {
    const all = [...token.matchAll(/[\u0021-\u02ff]+|./gsu)].map(([c]) => c);
    return all.map((part, i) => ({ part, after: i < all.length - 1 && !CLINGS.test(all[i + 1]!) && !/[\u300c\u300e\u3010\uff08]$/.test(part) ? 'here' : undefined }));
  }
  if (!/[-\u2010–—\u00ad/]/.test(token) || LEFTWARD.test(token)) return [{ part: token }];
  const out: { part: string; after?: 'here' | 'hyphen' }[] = [];
  const all = [...token.matchAll(/[^-\u2010–—\u00ad/]*[-\u2010–—\u00ad/]*/g)].map(([part]) => part).filter(Boolean);
  all.forEach((part, i) => {
    const last = i === all.length - 1;
    const soft = part.endsWith('\u00ad');
    // A dash in front of what somebody says stays there. So does the one in "-5", and in "a-t-il".
    const may = /[\p{L}\p{N}][^\p{L}\p{N}]*$/u.test(part) && part.length > 2 && (!part.endsWith('/') || token.length > 16) && /[\p{L}\p{N}]/u.test(all[i + 1] ?? '');
    out.push({ part, after: last ? undefined : soft ? 'hyphen' : may ? 'here' : undefined });
  });
  return out;
}

/** An Arabic word in an English sentence: what is in front of it and behind it belongs to the sentence, unless there is one more. */
function apart(token: string, before: string, behind: string): { part: string; after?: 'held' }[] {
  const [, a = '', it = '', b = ''] = /^([^\p{L}\p{N}\p{M}]*)(.*?)([^\p{L}\p{N}\p{M}]*)$/su.exec(token) ?? [];
  const same = (letter?: string) => !!letter && LEFTWARD.test(letter);
  const left = same(before.match(/[\p{L}\p{N}]/gu)?.at(-1)) ? '' : a;
  const right = same(/[\p{L}\p{N}]/u.exec(behind)?.[0]) ? '' : b;
  const parts = [left, token.slice(left.length, token.length - right.length), right].filter(Boolean);
  return it ? parts.map((part, i) => ({ part, after: i < parts.length - 1 ? 'held' : undefined })) : [{ part: token }];
}

/** A word that is too long for any line, letter by letter. */
function chopped(word: Word): Word[] {
  const out: Word[] = [];
  for (const { set, ...ink } of word.inks)
    for (const { font, glyphs } of set.pieces)
      for (const g of glyphs) out.push({ wide: (g.wide * ink.size) / 1000, after: 'here', inks: [{ ...ink, set: { pieces: [{ font, glyphs: [g], wide: g.wide }], wide: g.wide } }] });
  out.at(-1)!.after = word.after;
  return out;
}

const firstOf = (words: readonly Word[]): string => {
  for (const { inks } of words) for (const { set } of inks) for (const { glyphs } of set.pieces) for (const { text } of glyphs) if (/\p{L}/u.test(text)) return text;
  return '';
};

/** The order in which somebody sees the words of a line. Some are written from right to left, and some lines are. */
function ordered(words: readonly Word[], leftward: boolean): readonly Word[] {
  if (!leftward && !words.some((w) => w.leftward)) return words;
  const runs: Word[][] = [];
  for (const w of words) {
    const last = runs.at(-1);
    if (last && !!last[0]!.leftward === !!w.leftward) last.push(w);
    else runs.push([w]);
  }
  if (leftward) runs.reverse();
  // What was between two of them stays between them.
  return runs.flatMap((run, r) => {
    const turned = !!run[0]!.leftward;
    const seen = turned ? [...run].reverse() : run;
    const next = runs[r + 1] && (leftward ? runs[r + 1]! : run).at(-1)!.after;
    return seen.map((w, i) => ({ ...w, after: i < seen.length - 1 ? (turned ? seen[i + 1]! : w).after : next }));
  });
}
