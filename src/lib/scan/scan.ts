import { Crew } from '../crew';
import type { ScanJobs } from './scan.worker';
import type { Read } from './words';

/** Reads what is on pictures of pages, in a worker of its own. What happens there is in `scan.worker.ts`. */
const readers = new Crew<ScanJobs>(() => new Worker(new URL('./scan.worker.ts', import.meta.url), { type: 'module' }));

/** What it can read, in the words of Tesseract. */
export type Tongue = 'eng' | 'por' | 'eng+por';
export const TONGUES: readonly (readonly [Tongue, string, string])[] = [
  ['eng+por', 'Either of them', 'For a mixture as well, or if you are not sure. 5.5 MB, sent for once'],
  ['eng', 'English', '4 MB, sent for once'],
  ['por', 'Portuguese', '2.5 MB, sent for once'],
];
/**
 * Whoever reads Portuguese and expects English gets every accent wrong, and is quite sure of it. Expecting both is just as
 * exact as expecting the right one, and hardly any slower. So that is what happens unless somebody knows better.
 */
export const USUAL: Tongue = 'eng+por';

const SMALL = [
  ['pt', new Set('o a os as de do da dos das e em no na um uma que não se por com para ao às'.split(' '))],
  ['en', new Set('the and of to in that was with his her it is he she for on had at'.split(' '))],
] as const;
/**
 * Tells English from Portuguese on a page with only a few lines. `languageOf` knows more languages and needs more words
 * for that. The smallest ones are in every sentence, and these two hardly have any in common.
 */
export function seems(text: string): 'en' | 'pt' | '' {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length < 12) return '';
  const [pt, en] = SMALL.map(([, set]) => words.filter((w) => set.has(w)).length / words.length) as [number, number];
  return pt > 0.2 && pt > en * 2 ? 'pt' : en > 0.2 && en > pt * 2 ? 'en' : '';
}

const NAMES: Record<string, string> = { en: 'English', pt: 'Portuguese', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', nl: 'Dutch' };
/** What to say if a text turns out to be in another language than somebody thought. `lang` is what `languageOf` says. */
export function surprise(lang: string, tongue: Tongue): { says: string; better?: Tongue } | null {
  const name = NAMES[lang.slice(0, 2)];
  const code = ({ en: 'eng', pt: 'por' } as const)[lang.slice(0, 2)];
  if (!name || (code && tongue.includes(code))) return null;
  return code ? { says: `This looks like ${name} to me, and I was told to expect something else.`, better: code } : { says: `This looks like ${name} to me. I have only learned English and Portuguese, so I get the letters wrong that those two do not have.` };
}

/** Drops everything, and gives the memory back. */
export const halt = (): void => readers.stop();

/** Reads one page, and takes the picture away from whoever hands it over. */
export function read(page: ImageBitmap, tongue: Tongue, { quarters = 0, picture = false, report }: { quarters?: number; picture?: boolean; report?: (share: number) => void } = {}): Promise<Read & { picture?: Blob }> {
  const it = readers.do('page', [page, tongue, quarters, picture], report);
  // The worker has one of its own by now, and a page is some thirty megabytes.
  page.close();
  return it;
}

/**
 * Reads many pages, one after the other, and never has more than two of them in memory: while one is being read, the next one
 * gets drawn. `each` gets every page as soon as it is there.
 */
export async function readAll(count: number, draws: (n: number) => Promise<ImageBitmap>, tongue: Tongue, each: (n: number, it: Read & { picture?: Blob }) => void, { picture, report, goes = () => true }: { picture?: boolean; report?: (share: number) => void; goes?: () => boolean } = {}): Promise<void> {
  let next = count ? draws(0) : undefined;
  try {
    for (let n = 0; n < count && goes(); n++) {
      const page = await next!;
      next = n + 1 < count ? draws(n + 1) : undefined;
      // If it goes wrong, that is for whoever asks for it, and by then nobody may.
      next?.catch(() => {});
      if (!goes()) return page.close();
      const it = await read(page, tongue, { picture, report: (share) => report?.((n + share) / count) });
      if (!goes()) return;
      each(n, it);
      report?.((n + 1) / count);
    }
  } finally {
    // Somebody has stopped, and this one is on its way already.
    void next?.then((page) => page.close(), () => {});
  }
}
