import { deflate, unfilter } from './png';

/**
 * What a PDF is made of: numbered things that point at each other. This reads them, and writes them down again,
 * either all of them, or only what is new, behind everything that was there before.
 *
 * It does not repair anything. A file with a mistake in its table, or one with a password, goes through PDF.js
 * first, which writes down a tidy one. See `kit/tidy.ts`.
 */

/** Points at a thing by its number. */
export class Ref {
  constructor(readonly n: number, readonly g = 0) {}
}
/** Words, exactly as they are written down, with their brackets. Nobody in here needs to know what they say. */
export class Words {
  constructor(readonly raw: string) {}
}
/** Something that means something in the drawing of a page: `cm`, `Do`. */
export class Op {
  constructor(readonly name: string) {}
}
export class Stream {
  constructor(readonly dict: Dict, readonly data: Uint8Array) {}
}
/** Its names begin with a slash, the way they do in the file. */
export type Dict = Map<string, Thing>;
/** A string is a name, with its slash. */
export type Thing = null | boolean | number | string | Words | Ref | Stream | Op | Thing[] | Dict;

export const isDict = (it: unknown): it is Dict => it instanceof Map;

/** Bytes as letters, one for one. */
export function letters(b: Uint8Array, from = 0, to = b.length): string {
  let out = '';
  for (let i = from; i < to; i += 8192) out += String.fromCharCode(...b.subarray(i, Math.min(to, i + 8192)));
  return out;
}
export const bytes = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(text, (c) => c.charCodeAt(0));

const [SPACE, SPECIAL] = [new Uint8Array(256), new Uint8Array(256)];
for (const c of [0, 9, 10, 12, 13, 32]) SPACE[c] = SPECIAL[c] = 1;
for (const c of '()<>[]{}/%') SPECIAL[c.charCodeAt(0)] = 1;

/** Reads one thing after the other. */
export class Reader {
  constructor(readonly b: Uint8Array, public at = 0) {}

  skip(): void {
    const { b } = this;
    for (; this.at < b.length; this.at++) {
      if (b[this.at] === 37) while (this.at < b.length && b[this.at] !== 10 && b[this.at] !== 13) this.at++;
      else if (!SPACE[b[this.at]!]) return;
    }
  }

  /** After a number: whether it goes on with "0 R", and then it points at something. */
  private points(): number | null {
    const { b } = this;
    let i = this.at;
    const run = (is: (c: number) => boolean) => {
      const from = i;
      while (i < b.length && is(b[i]!)) i++;
      return i > from;
    };
    if (!run((c) => !!SPACE[c])) return null;
    const from = i;
    if (!run((c) => c >= 48 && c <= 57)) return null;
    const to = i;
    if (!run((c) => !!SPACE[c]) || b[i] !== 82 || (i + 1 < b.length && !SPECIAL[b[i + 1]!])) return null;
    this.at = i + 1;
    return Number(letters(b, from, to));
  }

  /** The next thing, or undefined when there is nothing left, or when a bracket closes. */
  next(deep = 0): Thing | undefined {
    this.skip();
    const { b } = this;
    if (this.at >= b.length) return undefined;
    if (deep > 200) throw new Error('Too deep.');
    const from = this.at;
    const c = b[from]!;
    if (c === 47) {
      this.at++;
      while (this.at < b.length && !SPECIAL[b[this.at]!]) this.at++;
      return letters(b, from, this.at);
    }
    if (c === 40) {
      for (let open = 0; this.at < b.length; this.at++) {
        const k = b[this.at]!;
        if (k === 92) this.at++;
        else if (k === 40) open++;
        else if (k === 41 && !--open) break;
      }
      return new Words(letters(b, from, ++this.at));
    }
    if (c === 60 && b[from + 1] !== 60) {
      const end = b.indexOf(62, from);
      if (end < 0) throw new Error('Words without an end.');
      this.at = end + 1;
      return new Words(letters(b, from, this.at));
    }
    if (c === 60) {
      this.at += 2;
      const dict: Dict = new Map();
      for (;;) {
        const name = this.next(deep + 1);
        if (name === undefined) break;
        if (typeof name !== 'string') continue;
        const value = this.next(deep + 1);
        if (value === undefined) break;
        // Whatever is said first counts.
        if (!dict.has(name)) dict.set(name, value);
      }
      this.at += b[this.at] === 62 && b[this.at + 1] === 62 ? 2 : 0;
      return dict;
    }
    if (c === 91) {
      this.at++;
      const list: Thing[] = [];
      for (let it = this.next(deep + 1); it !== undefined; it = this.next(deep + 1)) list.push(it);
      this.at += b[this.at] === 93 ? 1 : 0;
      return list;
    }
    if (c === 93 || c === 62) return undefined;
    if (c === 41 || c === 123 || c === 125) {
      this.at++;
      return new Op(String.fromCharCode(c));
    }
    while (this.at < b.length && !SPECIAL[b[this.at]!]) this.at++;
    const word = letters(b, from, this.at);
    if ((c >= 48 && c <= 57) || c === 45 || c === 43 || c === 46) {
      const n = Number(word);
      // Some programs write "--5" or "5.-3". Everybody reads what is there before that.
      if (Number.isNaN(n)) return parseFloat(word.replace(/^[-+]+(?=[-+])/, '')) || 0;
      if (c >= 48 && c <= 57 && Number.isInteger(n)) {
        const pointed = this.points();
        if (pointed !== null) return new Ref(n, pointed);
      }
      return n;
    }
    return word === 'true' ? true : word === 'false' ? false : word === 'null' ? null : new Op(word);
  }
}

/** Where to find a thing: at this place in the file, or in a box with others. */
type Place = { at: number; g: number } | { box: number };

export class Pdf {
  readonly places = new Map<number, Place>();
  readonly trailer: Dict = new Map();
  /** Where the newest table begins, and whether it is one of the packed ones. */
  table = 0;
  packed = false;
  private readonly known = new Map<number, Thing>();
  private readonly boxes = new Map<number, Map<number, Thing>>();

  constructor(readonly b: Uint8Array) {}

  /** The first number that nobody has. */
  get size(): number {
    return Math.max(Number(this.trailer.get('/Size')) || 0, Math.max(0, ...this.places.keys()) + 1);
  }

  /** Goes where something points. What is not there is null, the way the format wants it. */
  get(it: Thing | undefined): Thing {
    for (let i = 0; it instanceof Ref; i++) {
      if (i > 32) return null;
      it = this.thing(it.n);
    }
    return it ?? null;
  }
  dict(it: Thing | undefined): Dict | null {
    const got = this.get(it);
    return isDict(got) ? got : got instanceof Stream ? got.dict : null;
  }
  list(it: Thing | undefined): Thing[] | null {
    const got = this.get(it);
    return Array.isArray(got) ? got : null;
  }
  numbers(it: Thing | undefined): number[] | null {
    const got = this.list(it)?.map((n) => this.get(n));
    return got?.every((n) => typeof n === 'number') ? got : null;
  }

  private thing(n: number): Thing {
    const had = this.known.get(n);
    if (had !== undefined) return had;
    const place = this.places.get(n);
    // In case it points at itself.
    this.known.set(n, null);
    const got = !place ? null : 'box' in place ? (this.boxes.get(place.box)?.get(n) ?? null) : this.at(place.at, n);
    this.known.set(n, got);
    return got;
  }

  /** The thing that is written down here. */
  at(place: number, n?: number): Thing {
    const r = new Reader(this.b, place);
    const head = [r.next(), r.next(), r.next()];
    if (!(head[2] instanceof Op) || head[2].name !== 'obj' || (n !== undefined && head[0] !== n)) throw new Error(`Nothing at ${place}.`);
    const it = r.next();
    if (!isDict(it)) return it ?? null;
    r.skip();
    if (letters(this.b, r.at, r.at + 6) !== 'stream') return it;
    let from = r.at + 6;
    if (this.b[from] === 13) from++;
    if (this.b[from] === 10) from++;
    const long = this.get(it.get('/Length'));
    if (typeof long === 'number' && long >= 0) {
      const end = new Reader(this.b, from + long);
      end.skip();
      if (letters(this.b, end.at, end.at + 9) === 'endstream') return new Stream(it, this.b.subarray(from, from + long));
    }
    // It does not say the truth about its length.
    let to = find(this.b, 'endstream', from);
    if (to < 0) throw new Error('Data without an end.');
    if (this.b[to - 1] === 10) to--;
    if (this.b[to - 1] === 13) to--;
    return new Stream(it, this.b.subarray(from, Math.max(from, to)));
  }

  /** Opens the boxes, because only this takes a moment. */
  async unpack(): Promise<void> {
    const all = new Set<number>();
    for (const place of this.places.values()) if ('box' in place) all.add(place.box);
    await Promise.all([...all].map(async (n) => {
      const it = this.get(new Ref(n));
      const plain = it instanceof Stream ? await contents(this, it) : null;
      if (!(it instanceof Stream) || !plain) throw new Error('A box that does not open.');
      const r = new Reader(plain);
      const [count, first] = [Number(this.get(it.dict.get('/N'))), Number(this.get(it.dict.get('/First')))];
      const where = Array.from({ length: count }, () => [Number(r.next()), Number(r.next())] as const);
      const box = new Map<number, Thing>();
      for (const [id, at] of where) if (!box.has(id)) box.set(id, new Reader(plain, first + at).next() ?? null);
      this.boxes.set(n, box);
    }));
  }
}

function find(b: Uint8Array, word: string, from: number): number {
  const first = word.charCodeAt(0);
  for (let i = b.indexOf(first, from); i >= 0; i = b.indexOf(first, i + 1)) if (letters(b, i, i + word.length) === word) return i;
  return -1;
}

/** Opens a PDF. Fails when there is anything wrong with it. */
export async function read(file: Uint8Array): Promise<Pdf> {
  const head = letters(file, 0, 1024).indexOf('%PDF-');
  if (head < 0) throw new Error('Not a PDF.');
  // Everything counts from here.
  const b = file.subarray(head);
  const tail = Math.max(0, b.length - 2048);
  const last = letters(b, tail).lastIndexOf('startxref');
  if (last < 0) throw new Error('No table.');
  const pdf = new Pdf(b);
  pdf.table = Number(new Reader(b, tail + last + 9).next());
  const seen = new Set<number>();
  /** What a newer table has crossed out. */
  const gone = new Set<number>();
  for (let at: Thing | undefined = pdf.table; typeof at === 'number' && !seen.has(at); ) {
    seen.add(at);
    const { dict, packed, free } = await table(pdf, at, gone);
    if (seen.size === 1) pdf.packed = packed;
    for (const [name, value] of dict) if (!pdf.trailer.has(name)) pdf.trailer.set(name, value);
    // A table for old programs crosses out what only new ones can read, and says where they have to look.
    const other = dict.get('/XRefStm');
    if (typeof other === 'number') await table(pdf, other, gone);
    for (const n of free) if (!pdf.places.has(n)) gone.add(n);
    at = dict.get('/Prev');
  }
  if (pdf.trailer.has('/Encrypt')) throw new Error('It is locked.');
  await pdf.unpack();
  if (!pdf.dict(pdf.dict(pdf.trailer.get('/Root'))?.get('/Pages'))) throw new Error('No pages.');
  return pdf;
}

/** One table, and what it says about the whole file. */
async function table(pdf: Pdf, at: number, gone: ReadonlySet<number>): Promise<{ dict: Dict; packed: boolean; free: number[] }> {
  const free: number[] = [];
  const add = (n: number, place: Place | null) => {
    if (!place) free.push(n);
    else if (!pdf.places.has(n) && !gone.has(n)) pdf.places.set(n, place);
  };
  const r = new Reader(pdf.b, at);
  const word = r.next();
  if (word instanceof Op && word.name === 'xref') {
    for (;;) {
      const first = r.next();
      if (first instanceof Op && first.name === 'trailer') break;
      const count = r.next();
      if (typeof first !== 'number' || typeof count !== 'number') throw new Error('A table with a mistake in it.');
      for (let i = 0; i < count; i++) {
        const [where, g, how] = [r.next(), r.next(), r.next()];
        if (typeof where !== 'number' || typeof g !== 'number' || !(how instanceof Op)) throw new Error('A table with a mistake in it.');
        add(first + i, how.name === 'n' && where ? { at: where, g } : null);
      }
    }
    const dict = r.next();
    if (!isDict(dict)) throw new Error('A table with a mistake in it.');
    return { dict, packed: false, free };
  }
  const it = pdf.at(at);
  const plain = it instanceof Stream && it.dict.get('/Type') === '/XRef' ? await contents(pdf, it) : null;
  if (!(it instanceof Stream) || !plain) throw new Error('No table.');
  const wide = pdf.numbers(it.dict.get('/W'));
  if (wide?.length !== 3) throw new Error('A table with a mistake in it.');
  const parts = pdf.numbers(it.dict.get('/Index')) ?? [0, Number(it.dict.get('/Size'))];
  let k = 0;
  const number = (long: number) => {
    let n = 0;
    for (let i = 0; i < long; i++) n = n * 256 + plain[k++]!;
    return n;
  };
  for (let i = 0; i + 1 < parts.length; i += 2)
    for (let n = parts[i]!; n < parts[i]! + parts[i + 1]! && k < plain.length; n++) {
      const [kind, one, two] = [wide[0] ? number(wide[0]) : 1, number(wide[1]!), number(wide[2]!)];
      add(n, kind === 1 ? { at: one, g: two } : kind === 2 ? { box: one } : null);
    }
  return { dict: it.dict, packed: true, free };
}

/** How something is packed, from the outside in. */
export function filters(pdf: Pdf, { dict }: Stream): { name: string; how: Dict | null }[] {
  const names = pdf.get(dict.get('/Filter') ?? dict.get('/F'));
  const hows = pdf.get(dict.get('/DecodeParms') ?? dict.get('/DP'));
  return (Array.isArray(names) ? names : [names]).map((n, i) => ({ name: LONG[String(pdf.get(n))] ?? String(pdf.get(n)), how: pdf.dict(Array.isArray(hows) ? hows[i] : i ? null : hows) })).filter(({ name }) => name.startsWith('/'));
}
const LONG: Record<string, string> = { '/Fl': '/FlateDecode', '/AHx': '/ASCIIHexDecode', '/A85': '/ASCII85Decode', '/DCT': '/DCTDecode' };

/** Takes everything off that is easy to take off. What is left is what the picture itself is packed with. */
export async function peel(pdf: Pdf, it: Stream): Promise<{ data: Uint8Array; left: { name: string; how: Dict | null }[] }> {
  const left = filters(pdf, it);
  let { data } = it;
  for (; left[0]; left.shift()) {
    const { name, how } = left[0];
    if (name === '/FlateDecode') data = unpredicted(await inflated(data), pdf, how);
    else if (name === '/ASCIIHexDecode') data = unhex(data);
    else if (name === '/ASCII85Decode') data = un85(data);
    else break;
  }
  return { data, left };
}

/** What is in it, or null if it is packed in a way I do not know. */
export async function contents(pdf: Pdf, it: Stream): Promise<Uint8Array | null> {
  const { data, left } = await peel(pdf, it);
  return left.length ? null : data;
}

/** Many files have a few bytes too many or too few at the end, and nobody minds. */
async function inflated(data: Uint8Array): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const from = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  try {
    for (let it = await from.read(); !it.done; it = await from.read()) parts.push(it.value);
  } catch (e) {
    if (!parts.length) throw e;
  }
  if (parts.length === 1) return parts[0]!;
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}

function unpredicted(data: Uint8Array, pdf: Pdf, how: Dict | null): Uint8Array {
  const say = (name: string, or: number) => Number(pdf.get(how?.get(name)) ?? or);
  const kind = say('/Predictor', 1);
  if (kind < 2) return data;
  const [colours, bits, wide] = [say('/Colors', 1), say('/BitsPerComponent', 8), say('/Columns', 1)];
  const row = Math.ceil((wide * colours * bits) / 8);
  const step = Math.max(1, (colours * bits) >> 3);
  if (kind >= 10) return unfilter(data, row, step, Math.ceil(data.length / (row + 1)));
  if (bits !== 8) throw new Error('Nobody writes these any more.');
  const out = data.slice();
  for (let y = 0; y + row <= out.length; y += row) for (let x = step; x < row; x++) out[y + x]! += out[y + x - step]!;
  return out;
}

function unhex(data: Uint8Array): Uint8Array {
  const text = letters(data).split('>')[0]!.replace(/[^\da-f]/gi, '');
  return Uint8Array.from({ length: Math.ceil(text.length / 2) }, (_, i) => parseInt(text.slice(i * 2, i * 2 + 2).padEnd(2, '0'), 16));
}
function un85(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length * 4);
  let [n, count, at] = [0, 0, 0];
  const put = (value: number, long: number) => {
    for (let i = 0; i < long; i++) out[at++] = (value / 256 ** (3 - i)) & 255;
  };
  for (const c of data) {
    if (c === 126) break;
    if (c === 122 && !count) put(0, 4);
    if (c < 33 || c > 117) continue;
    n = n * 85 + c - 33;
    if (++count === 5) {
      put(n, 4);
      n = count = 0;
    }
  }
  if (count > 1) {
    for (let i = count; i < 5; i++) n = n * 85 + 84;
    put(n, count - 1);
  }
  return out.slice(0, at);
}

/** A page, with what it has from the ones above it. */
export interface Sheet {
  ref: Ref;
  dict: Dict;
  /** What it needs: fonts, pictures. */
  resources: Dict;
}

/** Every page, in order. */
export function sheets(pdf: Pdf): Sheet[] {
  const out: Sheet[] = [];
  const seen = new Set<number>();
  const walk = (it: Thing | undefined, above: Thing | undefined) => {
    if (!(it instanceof Ref) || seen.has(it.n)) return;
    seen.add(it.n);
    const dict = pdf.dict(it);
    if (!dict) return;
    const own = dict.get('/Resources') ?? above;
    const kids = pdf.list(dict.get('/Kids'));
    if (kids) for (const kid of kids) walk(kid, own);
    else out.push({ ref: it, dict, resources: pdf.dict(own) ?? new Map() });
  };
  walk(pdf.dict(pdf.trailer.get('/Root'))?.get('/Pages'), undefined);
  return out;
}

/** The way it is written down. `where` is what the numbers become. */
export function written(it: Thing, where: (ref: Ref) => string = ({ n, g }) => `${n} ${g} R`): string {
  if (it === null) return 'null';
  if (typeof it === 'number') return plainly(it);
  if (typeof it === 'string' || typeof it === 'boolean') return String(it);
  if (it instanceof Words) return it.raw;
  if (it instanceof Op) return it.name;
  if (it instanceof Ref) return where(it);
  if (it instanceof Stream) throw new Error('Data only goes where a number points.');
  if (Array.isArray(it)) return `[${it.map((k) => written(k, where)).join(' ')}]`;
  return `<<${[...it].map(([name, value]) => `${name} ${written(value, where)}`).join('')}>>`;
}
/** Without the "1e-7" that no other program would understand. */
export const plainly = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(6).replace(/\.?0+$/, '').replace(/^-0$/, '0'));

/** Collects the pieces of a file, and knows how long it is by now. */
class Pile {
  readonly parts: Uint8Array[] = [];
  constructor(public long = 0) {}
  put(it: string | Uint8Array): void {
    const part = typeof it === 'string' ? bytes(it) : it;
    this.parts.push(part);
    this.long += part.length;
  }
  thing(n: number, g: number, it: Thing, where?: (ref: Ref) => string): number {
    const at = this.long;
    this.put(`${n} ${g} obj\n`);
    if (it instanceof Stream) {
      this.put(`${written(new Map(it.dict).set('/Length', it.data.length), where)}\nstream\n`);
      this.put(it.data);
      this.put('\nendstream');
    } else this.put(written(it, where));
    this.put('\nendobj\n');
    return at;
  }
  all(): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(this.parts.reduce((n, p) => n + p.length, 0));
    this.parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
    return out;
  }
}

/** A packed table: what kind of place, where, and which one in the box. */
async function tableOf(rows: readonly (readonly [kind: number, one: number, two: number])[], dict: Dict): Promise<Stream> {
  const wide = [1, 4, 2];
  const long = 7;
  const raw = new Uint8Array(rows.length * (long + 1));
  let above = new Uint8Array(long);
  rows.forEach((row, y) => {
    const now = new Uint8Array(long);
    let k = 0;
    row.forEach((n, i) => {
      for (let s = wide[i]! - 1; s >= 0; s--) now[k++] = Math.floor(n / 256 ** s) & 255;
    });
    // Only the difference to the row above, which packs a lot better.
    raw[y * (long + 1)] = 2;
    for (let i = 0; i < long; i++) raw[y * (long + 1) + 1 + i] = now[i]! - above[i]!;
    above = now;
  });
  return new Stream(new Map<string, Thing>([['/Type', '/XRef'], ['/W', wide], ['/Filter', '/FlateDecode'], ['/DecodeParms', new Map<string, Thing>([['/Predictor', 12], ['/Columns', long]])], ...dict]), await deflate(raw));
}

/** What a table says about the file, without how it is packed. */
const about = ({ trailer }: Pdf): Dict => new Map([...trailer].filter(([name]) => ['/Root', '/Info', '/ID'].includes(name)));

/**
 * The same file, and behind it whatever has changed. Every byte that was there before stays where it is,
 * which is also how other programs save a form.
 */
export async function append(pdf: Pdf, changes: ReadonlyMap<number, Thing>): Promise<Uint8Array<ArrayBuffer>> {
  const pile = new Pile();
  pile.put(pdf.b);
  if (pdf.b.at(-1) !== 10) pile.put('\n');
  const numbers = [...changes.keys()].sort((a, b) => a - b);
  const age = (n: number) => {
    const place = pdf.places.get(n);
    return place && 'g' in place ? place.g : 0;
  };
  const rows = numbers.map((n) => [n, pile.thing(n, age(n), changes.get(n)!), age(n)] as const);
  const size = Math.max(pdf.size, (numbers.at(-1) ?? 0) + 1);
  const start = pile.long;
  const said = about(pdf).set('/Prev', pdf.table);
  if (pdf.packed) {
    const all = [...rows, [size, start, 0] as const];
    said.set('/Size', size + 1).set('/Index', all.flatMap(([n]) => [n, 1]));
    pile.thing(size, 0, await tableOf(all.map(([, at, g]) => [1, at, g]), said));
  } else {
    pile.put(`xref\n${rows.map(([n, at, g]) => `${n} 1\n${String(at).padStart(10, '0')} ${String(g).padStart(5, '0')} n \n`).join('')}trailer\n${written(said.set('/Size', size))}\n`);
  }
  pile.put(`startxref\n${start}\n%%EOF\n`);
  return pile.all();
}

/** What may be there once when it was there twice. A page may not, even if two of them are blank. */
const SHARED = new Set<Thing | undefined>(['/Font', '/FontDescriptor', '/ExtGState', '/Encoding']);

const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && (a === b || a.every((v, i) => v === b[i]));

/**
 * Writes the whole file anew, as small as it goes without changing anything on the pages: whatever nothing points
 * at stays behind, what is there twice is there once, and all the small things go into boxes together.
 * `swap` has what takes the place of something, by its number.
 */
export async function write(pdf: Pdf, swap: ReadonlyMap<number, Thing> = new Map(), leave: ReadonlySet<string> = new Set()): Promise<Uint8Array<ArrayBuffer>> {
  // Everything that somebody can get to.
  const all = new Map<number, Thing>();
  const queue: Thing[] = [about(pdf)];
  const without = (dict: Dict): Dict => ([...leave].some((name) => dict.has(name)) ? new Map([...dict].filter(([name]) => !leave.has(name))) : dict);
  for (let it = queue.pop(); it !== undefined; it = queue.pop()) {
    if (it instanceof Ref) {
      if (all.has(it.n)) continue;
      let got = swap.has(it.n) ? swap.get(it.n)! : pdf.get(new Ref(it.n));
      if (got instanceof Stream) got = new Stream(without(new Map([...got.dict].filter(([name]) => name !== '/Length'))), got.data);
      else if (isDict(got)) got = without(got);
      all.set(it.n, got);
      queue.push(got instanceof Stream ? got.dict : got);
    } else if (Array.isArray(it) || isDict(it)) for (const kid of it.values()) queue.push(kid);
  }

  // What is the same as something else. Two fonts only are when what they point at is, so it takes a few turns.
  const twin = new Map<number, number>();
  const real = (n: number): number => (twin.has(n) ? real(twin.get(n)!) : n);
  const point = ({ n }: Ref) => `${real(n)} 0 R`;
  for (let found = true, turn = 0; found && turn < 6; turn++) {
    found = false;
    const seen = new Map<string, number[]>();
    for (const [n, it] of all) {
      if (twin.has(n)) continue;
      const looks = it instanceof Stream ? `${it.data.length} ${written(it.dict, point)}` : isDict(it) && SHARED.has(it.get('/Type')) ? written(it, point) : null;
      if (looks === null) continue;
      const others = seen.get(looks) ?? [];
      const other = others.find((o) => !(it instanceof Stream) || same((all.get(o) as Stream).data, it.data));
      if (other === undefined) seen.set(looks, [...others, n]);
      else {
        twin.set(n, other);
        found = true;
      }
    }
  }
  for (const n of twin.keys()) all.delete(n);

  const numbers = new Map([...all.keys()].map((n, i) => [n, i + 1]));
  const where = ({ n }: Ref) => `${numbers.get(real(n))} 0 R`;
  const pile = new Pile();
  const version = /^%PDF-(\d\.\d)/.exec(letters(pdf.b, 0, 8))?.[1] ?? '1.7';
  pile.put(`%PDF-${version < '1.5' ? '1.5' : version}\n`);
  pile.put(Uint8Array.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const rows: [number, number, number][] = [[0, 0, 65535]];
  let next = all.size + 1;
  const small: [number, string][] = [];
  for (const [n, it] of all) {
    const id = numbers.get(n)!;
    if (it instanceof Stream) {
      const bare = !filters(pdf, it).length && it.data.length > 60 ? await deflate(it.data) : null;
      const packed = bare && bare.length < it.data.length ? new Stream(new Map(it.dict).set('/Filter', '/FlateDecode'), bare) : it;
      rows[id] = [1, pile.thing(id, 0, packed, where), 0];
    } else small.push([id, written(it, where)]);
  }
  for (let i = 0; i < small.length; i += 200) {
    const box = next++;
    let long = 0;
    const heads = small.slice(i, i + 200).map(([id, text], k) => {
      rows[id] = [2, box, k];
      const head = `${id} ${long}`;
      long += text.length + 1;
      return head;
    }).join(' ');
    const data = await deflate(bytes(`${heads}\n${small.slice(i, i + 200).map(([, text]) => `${text}\n`).join('')}`));
    rows[box] = [1, pile.thing(box, 0, new Stream(new Map<string, Thing>([['/Type', '/ObjStm'], ['/N', Math.min(200, small.length - i)], ['/First', heads.length + 1], ['/Filter', '/FlateDecode']]), data)), 0];
  }
  const start = pile.long;
  rows[next] = [1, start, 0];
  pile.thing(next, 0, await tableOf(rows, about(pdf).set('/Size', next + 1)), where);
  pile.put(`startxref\n${start}\n%%EOF\n`);
  return pile.all();
}
