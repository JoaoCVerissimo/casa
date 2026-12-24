import { type Block, LOOK } from './blocks.ts';
import type { Chapter } from './chapters.ts';

/** Cuts a chapter into what somebody says in one breath, and writes it the way it is spoken. */

/** One sentence, or a part of a very long one. */
export interface Line {
  /** Where it is in the text of the chapter. */
  from: number;
  to: number;
  /** What there is to say. That is not quite what is printed. */
  say: string;
  /** For every letter of that, which one of the chapter it stands for. */
  at: number[];
  /** How long to wait after it, in seconds. */
  rest: number;
}

/** A dot after one of these is not the end of anything. */
const SHORT = new Set((
  'mr mrs ms messrs dr prof rev hon gen col maj capt cpt lt sgt st mt ft jr sr esq vs viz cf eg ie al ed eds vol vols no nos pp pg fig figs inc ltd co corp dept est approx art ch cap sec jan feb mar apr jun jul aug sep sept oct nov dec mon tue tues wed thu thur thurs fri sat sun ' +
  'sra srs dra d exmo exma ilmo ex pág págs núm ud uds dña mme mlle mm mgr hr fr nr bzw ca evtl ggf usw str sig dott ing dhr mevr bijv enz blz resp').split(' '));
const QUOTES = /["“”„‟«»‹›]/;
/** What may stand between the end of one sentence and the beginning of the next. */
const AFTER = /["”’»›)\]]/;
const BEFORE = /["“‘„«‹(\[¿¡—–-]/;

/** Where sentences end in a piece of text: the place right after each of them. What is `mute`, like the number of a note, does not count. */
export function ends(text: string, mute?: readonly boolean[]): number[] {
  const all: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c !== '.' && c !== '!' && c !== '?' && c !== '…') continue;
    let to = i + 1;
    while (to < text.length && /[.!?…]/.test(text[to]!)) to++;
    const dots = c === '.' && to === i + 1;
    while (to < text.length && (AFTER.test(text[to]!) || mute?.[to])) to++;
    const space = /^\s+/.exec(text.slice(to, to + 8));
    if (!space) {
      i = to - 1;
      continue;
    }
    let next = to + space[0].length;
    while (next < text.length && (BEFORE.test(text[next]!) || text[next] === ' ')) next++;
    // Nobody begins a sentence with a small letter, and “Bah!” said Scrooge is one.
    if (next < text.length && !/[\p{Lu}\p{Lt}\p{Nd}]/u.test(text[next]!)) {
      i = to - 1;
      continue;
    }
    if (dots) {
      const [word = ''] = /[\p{L}\p{M}.’']*$/u.exec(text.slice(Math.max(0, i - 14), i)) ?? [];
      const bare = word.toLowerCase().replace(/[^\p{L}]/gu, '');
      // J. P. Morgan, U.S. bonds, Mr. Scrooge, No. 5.
      if ((/^\p{Lu}$/u.test(word) && word !== 'I') || /^(?:\p{L}\.)+\p{L}$/u.test(word) || (SHORT.has(bare) && word.length < 7 && !(bare === 'no' && !/^\p{Nd}/u.test(text[next] ?? '')) && !(/^(?:sun|sat|mar|art|ex|co|ed|al)$/.test(bare) && word === word.toLowerCase()))) {
        i = to - 1;
        continue;
      }
    }
    all.push(to);
    i = to - 1;
  }
  return all;
}

const ROMAN = /^(?=[ivxlcdm])m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/i;
const WORTH: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
export const roman = (text: string): number | null => {
  if (!ROMAN.test(text)) return null;
  const all = [...text.toLowerCase()].map((c) => WORTH[c]!);
  return all.reduce((sum, v, i) => sum + (v < (all[i + 1] ?? 0) ? -v : v), 0);
};

/** Writes some letters the way they are said, and remembers where every one of them came from. */
function spoken(text: string, mute: readonly boolean[], from: number, to: number, base: number, heading: boolean, lang: string): { say: string; at: number[] } {
  let say = '';
  const at: number[] = [];
  const add = (what: string, i: number) => {
    for (const c of what) {
      if (c === ' ' && (!say || say.endsWith(' '))) continue;
      say += c;
      for (let k = 0; k < c.length; k++) at.push(base + i);
    }
  };
  for (let i = from; i < to; i++) {
    const c = text[i]!;
    if (mute[i] || /[\u00ad\u2060\ufeff\u200b-\u200d_*#|~^]/.test(c) || QUOTES.test(c)) continue;
    if (/\s/.test(c)) add(' ', i);
    else if (c === '…') add('...', i);
    else if (c === '’' || c === '‘' || c === "'") {
      // Between two letters it is part of a word. Anywhere else it is a quote.
      if (/\p{L}/u.test(text[i - 1] ?? '') && /\p{L}/u.test(text[i + 1] ?? '')) add("'", i);
    } else if (c === '—' || c === '―' || (c === '–' && /\s/.test(text[i + 1] ?? ' '))) {
      say = say.trimEnd();
      at.length = say.length;
      if (say && !/[,;:.!?]$/.test(say)) add(',', i);
      add(' ', i);
    } else if (c === '[' && /^\[\s*(?:\d{1,4}|[a-z*†])\s*\]/.test(text.slice(i, i + 9))) i = text.indexOf(']', i);
    else if (c === 'V' && lang === 'pt' && /^V\.(?=[\s,;:!?)]|$)(?!\s*(?:Ex|S)[.ª])/.test(text.slice(i, i + 8)) && !/[\p{L}\p{M}.]/u.test(text[i - 1] ?? '')) {
      // Older Portuguese books write it like this, and everybody says the whole word.
      add('você', i);
      i++;
    } else if (/[\p{Lu}]/u.test(c) && !/[\p{L}\p{M}'’]/u.test(text[i - 1] ?? '')) {
      const [word = c] = /^\p{Lu}+(?![\p{Ll}])/u.exec(text.slice(i, to)) ?? [];
      const lone = !/[\p{L}\p{Nd}]/u.test(text[i + word.length] ?? '');
      const n = lone && (word.length > 1 || heading) ? roman(word) : null;
      // Chapter XIV is chapter 14. In the middle of a sentence, only what cannot be a word.
      if (n && (heading || (word.length > 2 && !/^(?:MIX|DIM|MIL|CIV|VIM|LID|MILL|CIVIL)$/.test(word)) || /(?:chapter|book|part|volume|act|scene|stave|canto|louis|henry|george|edward|charles|pius|cap[ií]tulo|livro)\s$/i.test(text.slice(Math.max(0, i - 10), i)))) {
        add(String(n), i);
        i += word.length - 1;
      } else if (word.length > (heading ? 1 : 4)) {
        // Capitals are for the eye. Some voices would spell them.
        add(word[0]!, i);
        for (let k = 1; k < word.length; k++) add(word[k]!.toLowerCase(), i + k);
        i += word.length - 1;
      } else add(c, i);
    } else add(c, i);
  }
  const end = say.trimEnd().replace(/,$/, '');
  return { say: end, at: at.slice(0, end.length) };
}

/** Finds good places to breathe in something that is longer than `most`. */
export function breaths(text: string, from: number, to: number, most: number): number[] {
  const cuts: number[] = [];
  let at = from;
  while (to - at > most) {
    const some = text.slice(at, at + most);
    const best = [/[;:]["”’»)]*\s/g, /[—–]/g, /,["”’»)]*\s/g, /\s/g].map((sign) => {
      const all = [...some.matchAll(sign)].map((m) => m.index + m[0].length).filter((i) => i > most * 0.35);
      return all.at(-1);
    }).find((i) => i !== undefined);
    at += best ?? most;
    cuts.push(at);
  }
  return cuts;
}

/** How long somebody waits after a paragraph, and after a heading. */
const REST = { p: 0.32, h: 0.75, rule: 0.9 } as const;

/**
 * All there is to say in a chapter. Nothing in it gets longer than `most` letters, because some voices run out of breath.
 * `lang` only changes what is said, never where a line begins.
 */
export function linesOf(chapter: Pick<Chapter, 'blocks'>, most = 280, lang = ''): Line[] {
  const tongue = lang.slice(0, 2).toLowerCase();
  const lines: Line[] = [];
  let base = 0;
  for (const block of chapter.blocks) {
    if (block.kind === 'rule' && lines.length) lines.at(-1)!.rest = REST.rule;
    lines.push(...inBlock(block, base, most, tongue));
    base += block.runs.reduce((n, r) => n + r.text.length, 1);
  }
  return lines;
}

function inBlock(block: Block, base: number, most: number, lang: string): Line[] {
  let text = '';
  const mute: boolean[] = [];
  let run = 0;
  /** After each cell of a table there is a small break: which runs are the last ones in theirs, and where those end. */
  const last = new Set<number>();
  block.cells?.reduce((sum, n) => (last.add(sum + n), sum + n), 0);
  const cells: number[] = [];
  for (const r of block.runs) {
    text += r.text;
    const quiet = !!((r.look ?? 0) & LOOK.mute);
    for (let i = 0; i < r.text.length; i++) mute.push(quiet);
    if (last.has(++run)) cells.push(text.length);
  }
  const heading = block.kind === 'h';
  const cuts = heading ? [] : [...ends(text, mute), ...cells].sort((a, b) => a - b);
  const lines: Line[] = [];
  let from = 0;
  for (const to of [...cuts, text.length]) {
    if (to <= from) continue;
    let a = from;
    for (const b of [...breaths(text, from, to, most), to]) {
      const { say, at } = spoken(text, mute, a, b, base, heading, lang);
      // The spaces around it do not belong to it.
      const [lead] = /^\s*/.exec(text.slice(a, b))!;
      const [tail] = /\s*$/.exec(text.slice(a, b))!;
      if (/[\p{L}\p{N}]/u.test(say)) lines.push({ from: base + a + lead.length, to: base + b - tail.length, say, at, rest: 0 });
      a = b;
    }
    from = to;
  }
  if (lines.length) lines.at(-1)!.rest = heading ? REST.h : REST.p;
  return lines;
}

/** The line that is being said at that letter, or the next one after it. */
export function lineAt(lines: readonly Line[], letter: number): number {
  let [low, high] = [0, lines.length];
  while (low < high) {
    const m = (low + high) >> 1;
    if (lines[m]!.to <= letter) low = m + 1;
    else high = m;
  }
  return Math.min(low, lines.length - 1);
}

/** How many letters somebody says in a second, as long as nobody has measured it. */
export const PACE = 15.5;
/** How long it takes to say all of that, in seconds. */
export const longOf = (letters: number, pace = PACE): number => letters / pace;
