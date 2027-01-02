import { type Block, LOOK, type Run, type Strip } from './blocks.ts';
import type { Box } from './figures.ts';
import { tidy } from './markup.ts';

/**
 * A printed page only knows where on the paper which letters are. Lines, paragraphs and titles are things people see
 * in it. This finds them again, and leaves out what is on every page anyway.
 */

/** A few letters: where they begin on their line, how wide they are, and how large. */
export interface Ink {
  text: string;
  x: number;
  /** From the bottom of the page, the way printers count. */
  y: number;
  wide: number;
  size: number;
  font: string;
}
export interface Sheet {
  wide: number;
  high: number;
  ink: Ink[];
  /** Pictures that are on it, and what they are called. */
  pictures?: (Box & { src: string })[];
}

interface Line {
  sheet: number;
  x: number;
  end: number;
  y: number;
  size: number;
  font: string;
  runs: Run[];
  text: string;
}

const count = <T>(all: Iterable<readonly [T, number]>): Map<T, number> => {
  const out = new Map<T, number>();
  for (const [it, n] of all) out.set(it, (out.get(it) ?? 0) + n);
  return out;
};
const most = <T>(all: Map<T, number>): T | undefined => [...all].sort((a, b) => b[1] - a[1])[0]?.[0];
const middle = (all: number[]) => all.sort((a, b) => a - b)[all.length >> 1] ?? 0;
const half = (n: number) => Math.round(n * 2) / 2;

/** Puts letters that stand next to each other into lines. */
function lined({ ink }: Sheet, sheet: number): Line[] {
  const rows: Ink[][] = [];
  for (const it of ink) {
    if (!it.text.trim()) continue;
    const row = rows.at(-1);
    const last = row?.at(-1);
    // Small numbers stand a little higher than the rest of their line.
    const same = last && Math.abs(last.y - it.y) < Math.max(last.size, it.size) * 0.45 && it.x > last.x - last.size * 0.5;
    if (same) row!.push(it);
    else rows.push([it]);
  }
  return rows.map((row): Line => {
    const size = most(count(row.map((it) => [half(it.size), it.text.length] as const)))!;
    const main = row.filter((it) => half(it.size) === size);
    const font = most(count(main.map((it) => [it.font, it.text.length] as const)))!;
    const y = main[0]!.y;
    const runs: Run[] = [];
    let end = row[0]!.x;
    for (const it of row) {
      const gap = it.x - end;
      const text = it.text.replace(/\s+/g, ' ');
      const before = runs.at(-1);
      if (before && gap > it.size * 0.16 && !/\s$/.test(before.text) && !/^\s/.test(text)) before.text += ' ';
      const raised = it.y > y + size * 0.15 && it.size < size * 0.85;
      const look = raised ? LOOK.raised | (/^\s*[\d*†‡]+\s*$/.test(text) ? LOOK.mute : 0) : it.font === font ? 0 : LOOK.italic;
      if (before && (before.look ?? 0) === look) before.text += text;
      else runs.push({ text, ...(look && { look }) });
      end = it.x + it.wide;
    }
    return { sheet, x: row[0]!.x, end, y, size, font, runs, text: runs.map((r) => r.text).join('') };
  });
}

/** What stands on many pages in the same place: the title of the book, the chapter, the number of the page. */
function furniture(sheets: readonly Sheet[], pages: readonly Line[][]): Set<Line> {
  const edge = pages.flatMap((lines, i) => {
    const high = sheets[i]!.high;
    const sorted = [...lines].sort((a, b) => b.y - a.y);
    return [...new Set([...sorted.slice(0, 2), ...sorted.slice(-2)])].filter((l) => l.y > high * 0.84 || l.y < high * 0.16);
  });
  const said = (l: Line) => `${Math.round(l.y / 4)} ${tidy(l.text).toLowerCase().replace(/\d+/g, '#').replace(/^[ivxlc]+$/, '#')}`;
  const often = count(edge.map((l) => [said(l), 1] as const));
  const spots = count(edge.filter((l) => /^\W*(?:\d{1,4}|[ivxlc]{1,7})\W*$/i.test(tidy(l.text))).map((l) => [Math.round(l.y / 4), 1] as const));
  return new Set(edge.filter((l) => {
    const near = [-1, 0, 1].reduce((sum, d) => sum + (often.get(said(l).replace(/^-?\d+/, (n) => String(Number(n) + d))) ?? 0), 0);
    if (near >= Math.min(3, pages.length)) return pages.length > 2;
    // A number on its own, where other pages have one as well.
    return /^\W*(?:\d{1,4}|[ivxlc]{1,7})\W*$/i.test(tidy(l.text)) && [-1, 0, 1].reduce((sum, d) => sum + (spots.get(Math.round(l.y / 4) + d) ?? 0), 0) > pages.length * 0.3 && pages.length > 2;
  }));
}

/** Where the lines of a page begin, if nobody has moved them in: the leftmost place where there are several. On a page where people talk to each other that is not the most common one. */
function marginOf(lines: readonly Line[]): number {
  const all = count(lines.map((l) => [Math.round(l.x), 1] as const));
  const enough = Math.max(2, lines.length * 0.12);
  return [...all].filter(([, n]) => n >= enough).sort(([x], [z]) => x - z)[0]?.[0] ?? most(all) ?? 0;
}

const DONE = /[.!?:;…]["”’»)\]]*\s*$/;
/** In Portuguese and French, whoever says something begins with a dash and a space. */
const FRESH = /^["“‘«(¿¡…—–\-\s]*[\p{Lu}\d]/u;

/** One paragraph on its way: the lines it has so far. */
interface Part {
  lines: Line[];
  kind: 'p' | 'h' | 'note' | 'picture';
  center: boolean;
  src?: string;
}

/** All of them as one strip. `lies` says which block something on a page is in, for tables of contents. */
export function printed(sheets: readonly Sheet[]): Strip & { lies(sheet: number, y?: number): number } {
  const raw = sheets.map(lined);
  const gone = furniture(sheets, raw);
  const pages = raw.map((lines) => lines.filter((l) => !gone.has(l)));
  const all = pages.flat();
  const body = bodyOf(all);
  const font = most(count(all.filter((l) => half(l.size) === body).map((l) => [l.font, l.text.length] as const)));
  const steps = pages.flatMap((lines) => lines.slice(1).flatMap((l, i) => {
    const d = lines[i]!.y - l.y;
    return half(l.size) === body && d > body * 0.8 && d < body * 3 ? [half(d)] : [];
  }));
  const leading = most(count(steps.map((d) => [d, 1] as const))) ?? body * 1.3;

  // Whoever sets a book moves the first line of a paragraph in a little, and always as much.
  const firsts = pages.flatMap((lines) => {
    const left = marginOf(lines.filter((l) => half(l.size) === body && l.text.length > 12));
    return lines.flatMap((l) => (half(l.size) === body && l.x > left + body * 0.7 && l.x < left + body * 4 ? [Math.round(l.x - left)] : []));
  });
  const inset = most(count(firsts.map((d) => [d, 1] as const))) ?? 0;

  const parts: Part[] = [];
  /** Notes that wait for the end of a paragraph. */
  const later: Part[] = [];
  const where: { sheet: number; y: number; part: number }[] = [];
  pages.forEach((lines, sheet) => {
    const text = lines.filter((l) => half(l.size) === body && l.text.length > 12);
    // Left and right pages often have different margins.
    const left = marginOf(text);
    const ends = text.map((l) => l.end).sort((a, b) => a - b);
    const right = ends[Math.floor(ends.length * 0.85)] ?? sheets[sheet]!.wide;
    const wide = right - left;
    const centred = (l: Line) => l.x > left + body * 1.8 && Math.abs(l.x + l.end - left - right) < body * 1.6;
    // What is in smaller letters at the bottom of a page belongs to something above.
    let foot = lines.length;
    while (foot > 1 && lines[foot - 1]!.size < body * 0.93 && lines[foot - 1]!.y < sheets[sheet]!.high * 0.5) foot--;

    // From the top of the page down. A picture waits for the end of the paragraph it is in, like the notes do.
    const pictures = [...(sheets[sheet]!.pictures ?? [])].sort((a, b) => b.y + b.high - a.y - a.high);
    const show = (down: number) => {
      while (pictures[0] && pictures[0].y + pictures[0].high / 2 > down) {
        const { src, y, high } = pictures.shift()!;
        where.push({ sheet, y: y + high, part: parts.length + later.length });
        later.push({ lines: [], kind: 'picture', center: false, src });
      }
    };
    lines.forEach((l, i) => {
      show(l.y);
      const last = parts.at(-1);
      const before = last?.lines.at(-1);
      const note = i >= foot;
      const large = l.size > body * 1.14;
      const alone = (d: number) => {
        const other = lines[i + d];
        return !other || Math.abs(other.y - l.y) > leading * 1.35;
      };
      const loud = !note && l.text.length < 80 && centred(l) && alone(-1) && (alone(1) || !lines[i + 1]) && (l.font !== font || l.text === l.text.toUpperCase()) && /\p{L}/u.test(l.text);
      const kind: Part['kind'] = note ? 'note' : large || loud ? 'h' : 'p';
      const drop = l.size > body * 1.8 && /^\W?\p{Lu}$/u.test(l.text.trim());
      const add = () => {
        if (!last || last.kind === 'picture') return false;
        // A picture in the middle of a sentence does not end it.
        if (later.some((p) => p.kind === 'picture') && (DONE.test(before!.text) || FRESH.test(l.text))) return false;
        const cut = before!.sheet !== l.sheet || later.some((p) => p.kind === 'picture');
        // A large first letter belongs to the line next to it.
        if (last.lines.length === 1 && before!.size > body * 1.8 && /^\W?\p{Lu}$/u.test(before!.text.trim()) && !large) return (last.kind = 'p'), true;
        if (drop || last.kind !== kind) return false;
        if (kind === 'h') return !cut && Math.abs(l.size - before!.size) < 1 && before!.y - l.y < l.size * 1.9 && before!.y > l.y;
        if (kind === 'note') return !cut && !/^\s*(?:\d{1,3}|[*†‡§])[\s.)]?\s*\p{L}/u.test(l.text) && before!.y - l.y < l.size * 1.8;
        if (cut) return !(l.x > left + body * 0.7) && !(DONE.test(before!.text) && before!.end < before!.x + wide * 0.9);
        const step = before!.y - l.y;
        if (step > leading * 1.32 || step < 0) return false;
        if (Math.abs(l.size - before!.size) > 0.8) return false;
        const inner = centred(l) && centred(before!);
        if (last.center) return inner;
        // Everything in it stands further in, such as a letter somebody quotes. Or both are short, and somebody is talking.
        if (Math.abs(l.x - before!.x) < body * 0.35) return !(DONE.test(before!.text) && FRESH.test(l.text) && (before!.end < right - wide * 0.14 || (inset > 0 && Math.abs(l.x - left - inset) < 1.5)));
        if (l.x > before!.x + body * 0.35) return false;
        return true;
      };
      if (note && last && last.kind === 'p' && last.lines.at(-1)!.sheet === l.sheet) {
        // The paragraph may go on above the next page's text. So the note has to wait for it.
        where.push({ sheet, y: l.y, part: parts.length });
        return void later.push({ lines: [l], kind: 'note', center: false });
      }
      const waits = later.at(-1);
      if (note && waits?.kind === 'note') {
        if (/^\s*(?:\d{1,3}|[*†‡§])[\s.)]?\s*\p{L}/u.test(l.text)) later.push({ lines: [l], kind: 'note', center: false });
        else waits.lines.push(l);
        return;
      }
      if (add()) last!.lines.push(l);
      else {
        parts.push(...later.splice(0), { lines: [l], kind, center: kind === 'p' && centred(l) && !!l.text.trim() });
        where.push({ sheet, y: l.y, part: parts.length - 1 });
      }
    });
    show(-Infinity);
  });
  parts.push(...later.splice(0));

  const words = vocabulary(all);
  const sizes = [...new Set(parts.filter((p) => p.kind === 'h').map((p) => half(p.lines[0]!.size)))].sort((a, b) => b - a);
  const blocks = parts.map(({ lines, kind, center, src }): Block => {
    if (kind === 'picture') return { kind: 'picture', runs: [], src };
    if (/^[*•·⁂_=~\s-]{1,12}$/.test(lines.map((l) => l.text).join(''))) return { kind: 'rule', runs: [] };
    const runs = joined(lines, words, center);
    if (kind === 'h') return { kind: 'h', level: Math.min(6, sizes.indexOf(half(lines[0]!.size)) + 1), runs: runs.map(({ text, look }) => ({ text, ...((look ?? 0) & LOOK.raised && { look }) })) };
    // Notes are there to look at. Whoever listens would only wonder.
    if (kind === 'note') return { kind: 'p', quote: 1, runs: runs.map(({ text, look = 0 }) => ({ text, look: look | LOOK.mute })) };
    return { kind: 'p', runs, ...(center && { align: 'center' as const }) };
  });
  return {
    blocks,
    places: new Map(),
    lies(sheet, y = Infinity) {
      const here = where.filter((w) => w.sheet === sheet);
      // Links point at the top of a line, or a little above it.
      const it = here.find((w) => w.y <= y + 4) ?? here[0] ?? where.find((w) => w.sheet > sheet);
      return it?.part ?? Math.max(0, blocks.length - 1);
    },
  };
}
/** Every word that stands somewhere in one piece. */
function vocabulary(lines: readonly Line[]): Set<string> {
  const words = new Set<string>();
  for (const { text } of lines) {
    const all = text.toLowerCase().match(/[\p{L}\p{M}’']+(?:-[\p{L}\p{M}’']+)*/gu) ?? [];
    // The first and the last one may only be a part of something.
    for (const w of all.slice(/^\s*\p{Ll}/u.test(text) ? 1 : 0, /-\s*$/.test(text) ? -1 : undefined)) words.add(w);
  }
  return words;
}

/** Puts the lines of a paragraph together again, with whatever was cut at the end of one. */
function joined(lines: readonly Line[], words: ReadonlySet<string>, keep: boolean): Run[] {
  const out: Run[] = [];
  const add = (text: string, look = 0) => {
    const last = out.at(-1);
    if (!text) return;
    if (last && (last.look ?? 0) === look) last.text += text;
    else out.push({ text, ...(look && { look }) });
  };
  lines.forEach((l, i) => {
    const last = out.at(-1);
    let runs = l.runs;
    if (last) {
      const first = l.text.trimStart();
      const cut = /((?:[\p{L}\p{M}’']+-)*)([\p{L}\p{M}’']+)[-\u00ad\u2010]\s*$/u.exec(last.text);
      const rest = /^[\p{L}\p{M}’']+/u.exec(first)?.[0];
      if (keep) add('\n', last.look);
      else if (/\u00ad\s*$/.test(last.text) || (cut && rest && /^\p{Ll}/u.test(rest))) {
        // To-day has a hyphen of its own. Whether a word does, the rest of the book may know.
        const [, more = '', one = ''] = cut ?? [];
        const [whole, two] = [`${one}${rest}`.toLowerCase(), `${one}-${rest}`.toLowerCase()];
        // Something like by-and-by goes on the way it began. But self-accusatory does not.
        const known = !!more && words.has(rest!.toLowerCase()) && words.has(one.toLowerCase());
        last.text = last.text.replace(/[-\u00ad\u2010]\s*$/, !words.has(whole) && (known || (more && /^(?:and|the|of|to|in|a|by|or|e|de|da|do|a)$/i.test(one)) || words.has(two)) ? '-' : '');
      } else if (!/[—–-]\s*$/.test(last.text)) add(' ', runs[0]?.look);
      else last.text = last.text.trimEnd();
      runs = runs.map((r, k) => (k ? r : { ...r, text: r.text.trimStart() }));
      // A large first letter and the rest of its word.
      if (i === 1 && /^\W?\p{Lu}\s$/u.test(out.map((r) => r.text).join('')) && lines[0]!.size > l.size * 1.5 && /^\p{L}/u.test(first)) out[out.length - 1]!.text = out.at(-1)!.text.trimEnd();
    }
    for (const r of runs) add(r.text, r.look);
  });
  const end = out.at(-1);
  if (end) end.text = end.text.trimEnd();
  if (out[0]) out[0].text = out[0].text.trimStart();
  return out.map((r) => ({ ...r, text: r.text.replace(/[ \t]+/g, ' ') })).filter((r) => r.text);
}

/** How large most of the letters are. */
export const bodyOf = (all: readonly { size: number; text: string }[]): number => most(count(all.map((l) => [half(l.size), l.text.length] as const))) ?? 10;
/** How many letters a page has on it. Pictures of pages have none. */
export const lettersOn = (sheets: readonly Sheet[]): number => middle(sheets.map((s) => s.ink.reduce((n, it) => n + it.text.trim().length, 0)));
