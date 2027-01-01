import { part } from '../../lib/part';
import { report, serve } from '../../lib/serve';
import { type Print, printJpeg, printPixels, printPng } from '../../workshop/kit/pdf';
import type { Words } from '../own/store';
import type { Text } from '../text/chapters';
import { opened, type Sort } from '../text/open';
import { Case, lettersIn } from './case';
import { drawing } from './drawn';
import { MORE, type Paper, Setter, type Size } from './pages';
import { press } from './press';
import { type Imprint, type Plates, written } from './write';

const LETTERS = import.meta.glob<string>('./letters/*.woff', { eager: true, query: '?url', import: 'default' });
const gets = (file: string) => part(LETTERS[`./letters/${file}.woff`]!, 'A part of the letters');

/** What somebody wants to have on paper. */
export interface Order {
  title: string;
  author: string;
  paper: Paper;
  size: Size;
}
const COVER = 'the cover';

/** The pictures of a book that nobody can draw in the back room, because they are drawings themselves. */
const isDrawing = (src: string) => /\.svg$/i.test(src);
const picturesIn = ({ chapters }: Pick<Text, 'chapters'>): string[] => [...new Set(chapters.flatMap((c) => c.blocks).flatMap((b) => b.src ?? []))];

/** Gets a picture ready for paper. If a PDF knows the kind, it goes in as it is. */
async function printed(blob: Blob): Promise<Print | null> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const it = bytes[0] === 0xff && bytes[1] === 0xd8 ? printJpeg(bytes, blob) : bytes[0] === 0x89 && bytes[1] === 0x50 ? await printPng(bytes) : null;
  if (it) return it;
  const picture = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const pen = canvas.getContext('2d')!;
  pen.drawImage(picture, 0, 0);
  picture.close();
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  let clear = false;
  for (let i = 3; i < data.length && !clear; i += 4) clear = data[i] !== 255;
  if (clear || canvas.width * canvas.height < 40_000) return printPixels(data, canvas.width, canvas.height);
  const again = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  return printJpeg(new Uint8Array(await again.arrayBuffer()), again);
}

const jobs = {
  /** What there is to know about a book before somebody does something with it. */
  async look(data: Uint8Array, file: string, sort: Sort) {
    const { title, author, lang, chapters, picture, cover, front } = await opened(data, file, sort);
    const all = picturesIn({ chapters });
    const drawings: [string, Blob][] = [];
    for (const src of all.filter(isDrawing)) {
      const it = await picture?.(src);
      if (it) drawings.push([src, it]);
    }
    // Nobody would call the cover a picture in the book. And a web page only says where its pictures are.
    return { title, author, lang, pictures: picture ? all.filter((src) => src !== front).length : 0, drawings, cover: (await cover?.().catch(() => null)) ?? null };
  },

  /** From words to paper. `drawings` are the ones somebody else has made into pictures. */
  async print(data: Uint8Array, file: string, sort: Sort, { title, author, paper, size }: Order, drawings: ReadonlyMap<string, Blob>, front: Blob | null) {
    const text = await opened(data, file, sort);
    Object.assign(text, { title, author });
    report(0.06);
    const prints = new Map<string, Print>();
    let lost = 0;
    const all = text.picture ? picturesIn(text) : [];
    for (const [i, src] of all.entries()) {
      const it = await Promise.resolve(drawings.get(src) ?? text.picture!(src)).then((blob) => blob && printed(blob)).catch(() => null);
      if (it) prints.set(src, it);
      else lost++;
      report(0.06 + (0.3 * (i + 1)) / all.length);
    }
    const cover = front && (await printed(front).catch(() => null));
    if (cover) prints.set(COVER, cover);

    const type = await Case.of(lettersIn(text, { ...MORE, plain: MORE.plain! + title + author, italic: MORE.italic! + title }), gets, drawing());
    // A picture that lies on its side is as wide as it is high.
    const pictures = new Map([...prints].map(([src, { width, height, turn }]) => [src, turn > 4 ? { width: height, height: width } : { width, height }]));
    const laid = new Setter(type, { paper, size, pictures, cover: cover ? COVER : undefined, front: text.front }).book(text, { title, author }, (share) => report(0.36 + share * 0.34));
    const out = await press(laid, type, prints, text, (share) => report(0.7 + share * 0.3));
    return { file: out, pages: laid.pages.length, lost };
  },

  /** From anything to an e-book. */
  write: (text: Words, about: Imprint, plates: Plates): Uint8Array => written(text, about, plates),
  /** The same for a text or a web page, which nobody has opened yet. */
  async rewrite(data: Uint8Array, file: string, sort: Sort, about: Omit<Imprint, 'lang'>): Promise<Uint8Array> {
    const text = await opened(data, file, sort);
    return written(text, { ...about, lang: text.lang || 'und' }, { pictures: new Map() });
  },
};

export type BinderyJobs = typeof jobs;
serve(jobs);
