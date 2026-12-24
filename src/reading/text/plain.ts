import { type Block, blocksOf, type Run, type Strip, textOf } from './blocks.ts';
import { chaptered, headings, type Mark, type Text } from './chapters.ts';
import { every, first, markup, tidy, wordsOf } from './markup.ts';
import { sheetOf } from './styles.ts';

/** Books that are only one file: plain text, Markdown, or a web page. */

/** What the first line of a chapter looks like in most of the languages people here can read. */
const CHAPTER = /^(?:(?:chapter|book|part|volume|act|scene|stave|canto|section|letter|cap[ií]tulo|parte|livro|libro|carta|chapitre|partie|livre|kapitel|teil|buch|capitolo|hoofdstuk)\s+(?:the\s+)?(?:\d{1,3}|[ivxlcdm]{1,7}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|first|second|third|fourth|fifth|last|primeir[oa]|segund[oa]|terceir[oa]|um|dois|tr[eê]s)\b.{0,80}|prologue|epilogue|preface|foreword|introduction|conclusion|appendix|contents|pr[oó]logo|ep[ií]logo|pref[aá]cio|introdu[cç][aã]o|conclus[aã]o|[ivxlc]{1,7}\.?|\d{1,2}\.)$/i;

/** A line of capitals, which is how people without a printer make a heading. */
const LOUD = (line: string) => line.length > 3 && line.length < 70 && line === line.toUpperCase() && /\p{Lu}{3}/u.test(line) && !/[.,;:]$/.test(line);

/** Words between stars or underscores are in italics, as long as there are two of them. */
export function starred(text: string): Run[] {
  const runs: Run[] = [];
  const add = (it: string, look?: number) => it && runs.push({ text: it, ...(look && { look }) });
  let at = 0;
  for (const m of text.matchAll(/(?<![\p{L}\d_*])(?:_([^_\n]{1,300})_|\*\*([^*\n]{1,300})\*\*|\*([^*\s][^*\n]{0,300})\*)(?![\p{L}\d_*])/gu)) {
    add(text.slice(at, m.index));
    add((m[1] ?? m[2] ?? m[3])!, m[2] ? 2 : 1);
    at = m.index + m[0].length;
  }
  add(text.slice(at));
  return runs;
}

/** Paragraphs out of plain text. */
export function paragraphs(text: string): Block[] {
  const lines = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').split('\n');
  const full = lines.filter((l) => l.trim());
  // If there is hardly an empty line in it, every line is a paragraph. Otherwise the lines are only as wide as somebody's screen was.
  const gaps = lines.filter((l, i) => !l.trim() && lines[i - 1]?.trim()).length;
  const long = full.filter((l) => l.length > 100).length;
  const each = gaps < full.length / 60 || long > full.length / 3;

  const blocks: Block[] = [];
  let part: string[] = [];
  const put = () => {
    const some = part;
    part = [];
    if (!some.length) return;
    const line = some.map((l) => l.trim()).join(' ');
    const hashes = /^(#{1,6})\s+(.+)$/.exec(line);
    if (hashes) return void blocks.push({ kind: 'h', level: hashes[1]!.length, runs: starred(hashes[2]!.replace(/\s*#+$/, '')) });
    if (/^(?:[*\-_=~•·⁂]\s*){3,}$/.test(line)) return void (blocks.length && blocks.push({ kind: 'rule', runs: [] }));
    if (some.length < 3 && (CHAPTER.test(line) || LOUD(line))) return void blocks.push({ kind: 'h', level: 1, runs: [{ text: line }] });
    // Lines that are all short and begin further in are a poem, or a letter.
    const poem = some.length > 1 && some.every((l) => l.length < 60 && /^\s{2,}/.test(l));
    blocks.push(poem ? { kind: 'p', quote: 1, runs: starred(some.map((l) => l.trim()).join('\n')) } : { kind: 'p', runs: starred(broken(some)) });
  };
  for (const line of lines) {
    if (!line.trim()) put();
    else {
      part.push(line);
      if (each) put();
    }
  }
  put();
  return blocks;
}

/** Puts lines together. A word that was cut at the end of one is whole again. */
export function broken(lines: readonly string[]): string {
  let out = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (/\p{Ll}[-\u00ad\u2010]$/u.test(out) && /^\p{Ll}/u.test(line)) out = out.slice(0, -1) + line;
    else out += (out && ' ') + line;
  }
  return out.replace(/[ \t]+/g, ' ');
}

const LICENCE = /^\*{3}\s*(START|END) OF (?:THE|THIS) PROJECT GUTENBERG/;

/** A plain text, and what its file was called. */
export function plain(text: string, name: string): Text {
  // Some come with a lot of small print on both ends, which says itself where it stops.
  const lines = text.split('\n');
  const from = lines.findIndex((l) => LICENCE.exec(l)?.[1] === 'START');
  const to = lines.findIndex((l) => LICENCE.exec(l)?.[1] === 'END');
  const about = (what: string) => new RegExp(`^${what}:\\s*(.+)$`, 'm').exec(text.slice(0, 3000))?.[1]?.trim();
  const blocks = paragraphs(lines.slice(from + 1, to > from ? to : undefined).join('\n'));
  const marks: Mark[] = headings(blocks);
  // The one large line at the very top is the name of all of it, and not of a chapter.
  const [top] = blocks;
  const named = top?.kind === 'h' && top.level === 1 && blocks.filter((b) => b.kind === 'h' && b.level === 1).length === 1 ? tidy(textOf(top).replace(/\n/g, ' ')) : '';
  return { title: about('Title') ?? (named || name), author: about('Author') ?? '', lang: '', ...chaptered({ blocks, places: new Map() }, marks) };
}

/** A web page that somebody has saved. */
export function page(text: string, name: string): Text {
  const root = markup(text);
  const css = [...every(root, 'style')].flatMap((it) => it.kids).join('\n');
  const strip: Strip = blocksOf(first(root, 'body') ?? root, 'page', sheetOf(css));
  return { title: tidy(wordsOf(first(root, 'title') ?? { name: '', attrs: {}, kids: [] })) || name, author: '', lang: first(root, 'html')?.attrs.lang ?? '', ...chaptered(strip, []) };
}
