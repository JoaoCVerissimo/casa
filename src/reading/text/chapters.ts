import { type Block, type Strip, textOf } from './blocks.ts';
import { tidy } from './markup.ts';

/** One line of a table of contents: where something begins, counted in blocks, and how deep in the list it is. */
export interface Mark {
  title: string;
  at: number;
  level: number;
}

export interface Chapter {
  title: string;
  /** What it is a part of, if that is not clear from the title. */
  part?: string;
  blocks: Block[];
  /** What else begins in here, counted from its own first block. */
  marks: Mark[];
  /** Nothing but notes. Nobody reads those one after the other. */
  notes?: true;
}

/** A book, whatever kind of file it came in. */
export interface Text {
  title: string;
  author: string;
  /** Like `en-GB`. Empty if nobody knows. */
  lang: string;
  chapters: Chapter[];
  /** The chapter where the story begins, after all the pages nobody reads. */
  start: number;
  /** Where links lead: a chapter, and a block in it. */
  places: Map<string, readonly [chapter: number, block: number]>;
  /** Somebody has put its pages on a scanner. There are only pictures of them, and nothing to read aloud. */
  scanned?: true;
  /** What is in one of its pictures. */
  picture?: (src: string) => Promise<Blob | null>;
  cover?: () => Promise<Blob | null>;
  /** What the picture on its cover is called. Most books have it once more, on their first page. */
  front?: string;
}

/** More letters than this, and nobody wants to lay it out in one piece. */
const MOST = 90_000;
/** A chapter that somebody has cut out of a longer one because of that. */
const PIECE = 40_000;
/** A chapter longer than this, made of others that are longer than that, is only the name of a part. */
const [PART, ENOUGH] = [60_000, 9_000];

const lettersIn = (blocks: readonly Block[]) => blocks.reduce((sum, b) => sum + b.runs.reduce((n, r) => n + r.text.length, 1), 0);

/** If a book brings no table of contents, its headings are one. Only the ones that are as large as most others. */
export function headings(blocks: readonly Block[]): Mark[] {
  const all = blocks.flatMap((b, at) => (b.kind === 'h' && textOf(b).trim() ? [{ title: tidy(textOf(b).replace(/\n/g, ' ')), at, level: b.level ?? 1 }] : []));
  const levels = [...new Set(all.map((m) => m.level))].sort();
  // The largest one is often only the name of the book.
  const top = levels.find((level) => all.filter((m) => m.level === level).length > 1) ?? levels[0];
  if (top === undefined) return [];
  return joined(all.filter((m) => m.level >= top).map((m) => ({ ...m, level: m.level - top + 1 })));
}

/** A number and a name right after each other are one title: "Chapter 1", "The Beginning". */
export function joined(marks: Mark[]): Mark[] {
  const out: Mark[] = [];
  for (const m of marks) {
    const last = out.at(-1);
    if (last && m.at === last.at + 1 && last.title.length < 40 && m.level >= last.level) out[out.length - 1] = { ...last, title: `${last.title}: ${m.title}`, at: last.at };
    else out.push(m);
  }
  return out;
}

/** Cuts a strip into chapters. `begins` is the block where the book itself begins. */
export function chaptered({ blocks, places }: Strip, given: readonly Mark[], begins?: number): Pick<Text, 'chapters' | 'places' | 'start'> {
  const from = given.length ? given : headings(blocks);
  const seen = new Set<number>();
  // Two lines of a table of contents can lead to the same place. The first one is as good as any.
  const marks = [...from].filter((m) => m.at < blocks.length && tidy(m.title)).sort((a, b) => a.at - b.at || a.level - b.level).filter((m) => !seen.has(m.at) && seen.add(m.at));
  const top = marks.reduce((least, m) => Math.min(least, m.level), Infinity);

  const cuts: { at: number; title: string; part?: string }[] = [];
  const cut = (first: number, last: number, title: string, level: number, part?: string) => {
    cuts.push({ at: first, title, part });
    const long = lettersIn(blocks.slice(first, last));
    // The next level of the contents says where else to cut it.
    const inside = marks.filter((m) => m.at > first && m.at < last && m.level > level);
    const next = inside.reduce((least, m) => Math.min(least, m.level), Infinity);
    const some = inside.filter((m) => m.level === next);
    if (long <= MOST && (long < PART || some.length < 2 || long / (some.length + 1) < ENOUGH)) return;
    if (some.length) {
      cuts.pop();
      if (some[0]!.at > first) cut(first, some[0]!.at, title, level, part);
      some.forEach((m, i) => cut(m.at, some[i + 1]?.at ?? last, m.title, next, title));
      return;
    }
    let letters = 0;
    for (let i = first; i < last; i++) {
      letters += textOf(blocks[i]!).length;
      if (letters < PIECE || i + 1 >= last || lettersIn(blocks.slice(i + 1, last)) < PIECE / 4) continue;
      cuts.push({ at: i + 1, title: '', part: title });
      letters = 0;
    }
  };
  const tops = marks.filter((m) => m.level === top);
  if (!tops.length) cut(0, blocks.length, '', 0);
  else {
    if (tops[0]!.at > 0) cut(0, tops[0]!.at, '', top);
    tops.forEach((m, i) => cut(m.at, tops[i + 1]?.at ?? blocks.length, m.title, top));
  }

  const chapters: Chapter[] = [];
  const firsts: number[] = [];
  cuts.forEach(({ at, title, part }, i) => {
    const to = cuts[i + 1]?.at ?? blocks.length;
    const some = blocks.slice(at, to);
    if (!some.some((b) => b.kind !== 'rule')) return;
    firsts.push(at);
    chapters.push({ title: tidy(title), ...(part && { part }), blocks: some, marks: marks.filter((m) => m.at > at && m.at < to).map((m) => ({ ...m, title: tidy(m.title), at: m.at - at })) });
  });
  const lies = (block: number): readonly [number, number] => {
    let c = firsts.length - 1;
    while (c > 0 && firsts[c]! > block) c--;
    return [Math.max(0, c), Math.max(0, block - (firsts[c] ?? 0))];
  };
  const all = new Map([...places].map(([name, block]) => [name, lies(block)]));
  noted(chapters, all);
  return { chapters, start: begins === undefined ? 0 : lies(begins)[0], places: all };
}

/** Finds the chapters that only have notes: most of what is in there is what some number in the text leads to. */
function noted(chapters: Chapter[], places: Text['places']): void {
  const wanted = chapters.map(() => new Set<number>());
  for (const { blocks } of chapters) for (const { runs } of blocks) for (const { to } of runs) {
    const lies = to?.startsWith('note:') && places.get(to.slice(5));
    if (lies) wanted[lies[0]]!.add(lies[1]);
  }
  chapters.forEach((c, i) => {
    if (wanted[i]!.size > c.blocks.length * 0.3 || (wanted[i]!.size && /^(?:end|foot)?notes?$|^notas?$/i.test(c.title))) c.notes = true;
  });
}

/** Where each block of a chapter begins, if the chapter is one long text with a line for each. And where all of it ends. */
export function offsets({ blocks }: Pick<Chapter, 'blocks'>): number[] {
  const all = [0];
  for (const b of blocks) all.push(all.at(-1)! + b.runs.reduce((n, r) => n + r.text.length, 1));
  return all;
}
/** All of a chapter as one text. */
export const lettersOf = ({ blocks }: Pick<Chapter, 'blocks'>): string => blocks.map((b) => `${textOf(b)}\n`).join('');

/** Where each chapter begins, if the whole book is one long text. And where that ends. */
export function begins({ chapters }: Pick<Text, 'chapters'>): number[] {
  const all = [0];
  for (const c of chapters) all.push(all.at(-1)! + offsets(c).at(-1)!);
  return all;
}

/** The block that a letter is in, by its number in the chapter. Works for the chapters of a book as well. */
export function blockAt(starts: readonly number[], letter: number): number {
  let [low, high] = [0, starts.length - 2];
  while (low < high) {
    const m = (low + high + 1) >> 1;
    if (starts[m]! <= letter) low = m;
    else high = m - 1;
  }
  return Math.max(0, low);
}
