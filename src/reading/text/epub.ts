import { unzip, type Unzipped } from 'fflate';
import { Plainly } from '../../lib/plainly.ts';
import { blocksOf, resolved, type Strip } from './blocks.ts';
import { chaptered, type Mark, type Text } from './chapters.ts';
import { type El, every, first, markup, tidy, wordsOf } from './markup.ts';
import { type Sheet, sheetOf } from './styles.ts';

/** Why a book could not be opened, in words for whoever wanted to read it. */
export class Shut extends Plainly {}

const PICTURES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp' };
const typeOf = (name: string) => PICTURES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()];

/** Only what is asked for gets unpacked. Pictures can wait until somebody turns to them. */
const unpacked = (zip: Uint8Array, wanted: (name: string) => boolean): Promise<Unzipped> =>
  new Promise((done, fail) => unzip(zip, { filter: ({ name }) => wanted(name) }, (e, files) => (e ? fail(e) : done(files))));

/** Text in whatever letters it says it is written in. */
export function decoded(data: Uint8Array): string {
  const [a, b, c] = data;
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(data);
  if (a === 0xfe && b === 0xff) return new TextDecoder('utf-16be').decode(data);
  const says = a === 0xef && b === 0xbb && c === 0xbf ? null : /(?:encoding|charset)\s*=\s*["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(data.subarray(0, 400)));
  if (says && !/^utf-?8$/i.test(says[1]!)) {
    try {
      return new TextDecoder(says[1]!).decode(data);
    } catch {
      // Letters that nobody has heard of. The next best guess is what everybody uses.
    }
  }
  return new TextDecoder().decode(data);
}

/** One of the pictures in an EPUB. */
export async function pictureIn(zip: Uint8Array, src: string): Promise<Blob | null> {
  const type = typeOf(src);
  if (!type) return null;
  const found = Object.values(await unpacked(zip, (name) => name.toLowerCase() === src.toLowerCase()))[0];
  return found ? new Blob([found as Uint8Array<ArrayBuffer>], { type }) : null;
}

/** Opens an EPUB: a zip with web pages in it, and a list that says in which order to read them. */
export async function epub(zip: Uint8Array): Promise<Text> {
  let files: Unzipped;
  try {
    files = await unpacked(zip, (name) => /\.(?:x?html?|xml|opf|ncx|css)$/i.test(name) || /^(?:mimetype|META-INF\/)/i.test(name));
  } catch {
    throw new Shut('This file is damaged, or it is not a book.');
  }
  const names = new Map(Object.keys(files).map((name) => [name.toLowerCase(), name]));
  const read = (name: string): string | undefined => {
    const data = files[name] ?? files[names.get(name.toLowerCase()) ?? ''];
    return data && decoded(data);
  };

  const container = read('META-INF/container.xml');
  const opf = (container && first(markup(container), 'rootfile')?.attrs['full-path']) || [...names.values()].find((n) => /\.opf$/i.test(n));
  const list = opf && read(opf);
  if (!opf || !list) throw new Shut('This is not an EPUB, or something is missing in it.');

  const pack = markup(list);
  const items = new Map([...every(first(pack, 'manifest') ?? pack, 'item')].map((it) => [it.attrs.id ?? '', { path: resolved(opf, it.attrs.href ?? ''), type: it.attrs['media-type'] ?? '', is: it.attrs.properties ?? '' }]));
  const spine = [...every(first(pack, 'spine') ?? pack, 'itemref')].flatMap((it) => items.get(it.attrs.idref ?? '')?.path ?? []);
  if (locked(read('META-INF/encryption.xml'), spine)) throw new Shut('This book is locked. Only the program of the shop it comes from can open it.');

  // The style sheets say what is in italics.
  const sheet: Sheet = new Map();
  for (const { path, type } of items.values()) if (type === 'text/css' || /\.css$/i.test(path)) sheetOf(read(path) ?? '', sheet);
  const strip: Strip = { blocks: [], places: new Map() };
  let since = performance.now();
  for (const path of spine) {
    const text = read(path);
    if (!text) continue;
    const page = markup(text);
    const own = [...every(first(page, 'head') ?? page, 'style')].flatMap((it) => it.kids).join('\n');
    blocksOf(first(page, 'body') ?? page, path, own ? sheetOf(own, new Map(sheet)) : sheet, strip);
    // A long book should not hold everything else up.
    if (performance.now() - since > 12) {
      await new Promise((done) => setTimeout(done));
      since = performance.now();
    }
  }
  if (!strip.blocks.length) throw new Shut('There is nothing to read in this book.');

  const nav = [...items.values()].find((it) => /\bnav\b/.test(it.is))?.path;
  const ncx = [...items.values()].find((it) => it.type === 'application/x-dtbncx+xml' || /\.ncx$/i.test(it.path))?.path;
  let marks = nav ? fromNav(read(nav) ?? '', nav, strip.places) : [];
  if (marks.length < 2 && ncx) marks = fromNcx(read(ncx) ?? '', ncx, strip.places);
  const begins = bodyOf(nav ? (read(nav) ?? '') : '', nav ?? '', pack, opf, strip.places);

  const say = (name: string) => tidy(wordsOf(first(pack, name) ?? { name: '', attrs: {}, kids: [] }));
  const front = [...items.values()].find((it) => /cover-image/.test(it.is))?.path ?? coverOf(pack, items);
  const picture = (src: string) => pictureIn(zip, src);
  return {
    title: say('title') || 'A book without a name',
    author: [...every(first(pack, 'metadata') ?? pack, 'creator')].filter((it) => !/^(?:trl|ill|edt|nrt)$/.test(it.attrs['opf:role'] ?? '')).map((it) => tidy(wordsOf(it))).filter(Boolean).join(', '),
    lang: say('language').replace(/_/g, '-'),
    ...chaptered(strip, marks, begins),
    picture,
    ...(front && { cover: () => picture(front), front }),
  };
}

/** Whether somebody has put a lock on the text itself. Fonts are often scrambled a little, and that does not matter in here. */
function locked(text: string | undefined, spine: readonly string[]): boolean {
  if (!text) return false;
  const all = new Set([...every(markup(text), 'cipherreference', 'enc:cipherreference', 'xenc:cipherreference')].map((it) => resolved('', it.attrs.uri ?? '')));
  return spine.some((path) => all.has(path));
}

type Places = Strip['places'];
/** A page, or a point on it. If the point is not there, the page is close enough. */
const placeOf = (places: Places, to: string) => places.get(to) ?? places.get(to.split('#')[0]!);

function fromNav(text: string, path: string, places: Places): Mark[] {
  const page = markup(text);
  const toc = [...every(page, 'nav')].find((n) => /\btoc\b/.test(n.attrs['epub:type'] ?? n.attrs.role ?? '')) ?? first(page, 'nav');
  const marks: Mark[] = [];
  const walk = (el: El, level: number) => {
    for (const kid of el.kids) {
      if (typeof kid === 'string') continue;
      if (kid.name === 'a' && kid.attrs.href) {
        const at = placeOf(places, resolved(path, kid.attrs.href));
        if (at !== undefined) marks.push({ title: tidy(wordsOf(kid)), at, level });
      } else walk(kid, level + (kid.name === 'ol' || kid.name === 'ul' ? 1 : 0));
    }
  };
  if (toc) walk(toc, 0);
  return marks;
}

function fromNcx(text: string, path: string, places: Places): Mark[] {
  const marks: Mark[] = [];
  const walk = (el: El, level: number) => {
    for (const kid of el.kids) {
      if (typeof kid === 'string') continue;
      if (kid.name === 'navpoint') {
        const to = kid.kids.find((k): k is El => typeof k !== 'string' && k.name === 'content')?.attrs.src;
        const name = kid.kids.find((k): k is El => typeof k !== 'string' && k.name === 'navlabel');
        const at = to && placeOf(places, resolved(path, to));
        if (typeof at === 'number') marks.push({ title: tidy(name ? wordsOf(name) : ''), at, level });
        walk(kid, level + 1);
      } else walk(kid, level);
    }
  };
  walk(first(markup(text), 'navmap') ?? markup(text), 1);
  return marks;
}

/** Where the story begins, if the book says so. */
function bodyOf(nav: string, path: string, pack: El, opf: string, places: Places): number | undefined {
  for (const it of every(markup(nav), 'a')) if (/\bbodymatter\b/.test(it.attrs['epub:type'] ?? '') && it.attrs.href) return placeOf(places, resolved(path, it.attrs.href));
  for (const it of every(pack, 'reference')) if (/^(?:text|start)$/i.test(it.attrs.type ?? '') && it.attrs.href) return placeOf(places, resolved(opf, it.attrs.href));
  return undefined;
}

/** Older books say in another way which picture is on their cover. */
function coverOf(pack: El, items: Map<string, { path: string; type: string }>): string | undefined {
  const id = [...every(pack, 'meta')].find((m) => m.attrs.name === 'cover')?.attrs.content;
  const it = (id && items.get(id)) || [...items].find(([key, { type }]) => /cover/i.test(key) && type.startsWith('image/'))?.[1];
  return it && typeOf(it.path) ? it.path : undefined;
}
