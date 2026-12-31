import type { Chapter } from '../text/chapters';
import { lettersOf } from '../text/chapters';

/** What a chapter is called in a list. */
export interface Name {
  /** Its title, or the title of what it is a piece of. */
  name: string;
  /** The first few words of it, if it only has a number. */
  begins?: string;
  /** Set where a new part begins. */
  part?: string;
}

const ONLY = /^(?:(?:chapter|cap[ií]tulo|chapitre|kapitel|capitolo|hoofdstuk|book|part)\s+)?[\divxlc]+\.?$/i;
/** How much of its first sentence is enough to know which one that was. */
const ENOUGH = 44;

/** The names of all the chapters of a book. */
export function names(chapters: readonly Chapter[]): Name[] {
  let part: string | undefined;
  let piece = 1;
  return chapters.map((c, i) => {
    piece = !c.title && c.part && c.part === (chapters[i - 1]?.part ?? chapters[i - 1]?.title) ? piece + 1 : 1;
    const name = c.title || (c.part ? `${c.part} (${piece})` : i ? 'More' : 'The first pages');
    const out: Name = { name };
    if (ONLY.test(c.title)) {
      const text = lettersOf({ blocks: c.blocks.filter((b) => b.kind === 'p').slice(0, 2) }).replace(/[\s\u2060\u00ad]+/g, ' ').trim();
      if (text) out.begins = text.length > ENOUGH ? `${text.slice(0, text.lastIndexOf(' ', ENOUGH))}…` : text;
    }
    // A chapter that is one of several in a part says so once.
    const of = c.title ? c.part : undefined;
    if (of && of !== part) out.part = of;
    part = of;
    return out;
  });
}

/** What to call it where nothing else is around that says what a lonely `IX` is. */
export const called = ({ name }: Name): string => (/^[\divxlc]+\.?$/i.test(name) ? `Chapter ${name.replace('.', '')}` : name);

/** The same for a book that is open. Nobody wants to work them out twice. */
const known = new WeakMap<object, Name[]>();
export function namesOf(volume: { chapters: readonly Chapter[] }): Name[] {
  let some = known.get(volume);
  if (!some) known.set(volume, (some = names(volume.chapters)));
  return some;
}

/** Letters somebody reads in a second if they do not move their lips. */
export const SILENT = 24;
/** How long something takes, in words that fit on a line. */
export function lasts(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return 'less than a minute';
  if (minutes < 90) return `${minutes} min`;
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return h >= 10 || !m ? `${Math.round(minutes / 60)} h` : `${h} h ${m} min`;
}
