import { unzlibSync } from 'fflate';

/**
 * Opens a font, the way a printer opens a case of type: which letter is where, how wide it is, which ones stand closer
 * together, and which ones are cast as one piece. A PDF has to bring its letters along, so this also makes a smaller
 * case, with nothing in it but what a book needs.
 */

/** A letter, or a few that are cast as one. */
export interface Glyph {
  id: number;
  /** How far it is to the next one, in thousandths of the size. */
  wide: number;
  /** What it says. */
  text: string;
}

type Table = DataView;
type Pair = (left: number, right: number) => number | undefined;

const tagged = (t: Table, at: number) => String.fromCharCode(t.getUint8(at), t.getUint8(at + 1), t.getUint8(at + 2), t.getUint8(at + 3));
const list = (t: Table, at: number, many: number, step = 2) => Array.from({ length: many }, (_, i) => t.getUint16(at + i * step));
const ones = (n: number): number => (n ? (n & 1) + ones(n >> 1) : 0);

/** Which letters a rule is about, and the number each of them has in there. */
function coverage(t: Table, at: number): Map<number, number> {
  const out = new Map<number, number>();
  const many = t.getUint16(at + 2);
  if (t.getUint16(at) === 1) list(t, at + 4, many).forEach((id, i) => out.set(id, i));
  else
    for (let i = 0; i < many; i++) {
      const [first, last, from] = list(t, at + 4 + i * 6, 3) as [number, number, number];
      for (let id = first; id <= last; id++) out.set(id, from + id - first);
    }
  return out;
}

/** Letters with the same shape on one side are in one class. Whoever is in none is in class 0. */
function classes(t: Table, at: number): Map<number, number> {
  const out = new Map<number, number>();
  if (t.getUint16(at) === 1) {
    const first = t.getUint16(at + 2);
    list(t, at + 6, t.getUint16(at + 4)).forEach((it, i) => out.set(first + i, it));
  } else
    for (let i = 0, many = t.getUint16(at + 2); i < many; i++) {
      const [first, last, it] = list(t, at + 4 + i * 6, 3) as [number, number, number];
      for (let id = first; id <= last; id++) out.set(id, it);
    }
  return out;
}

/** Where the rules for some features are, in a table of them. `far` is the kind that only says where the real one is. */
function rules(t: Table | undefined, features: readonly string[], kind: number, far: number): number[] {
  if (!t) return [];
  const [, , , named, all] = list(t, 0, 5) as number[] as [number, number, number, number, number];
  const wanted = new Set<number>();
  for (let i = 0, many = t.getUint16(named); i < many; i++) {
    if (!features.includes(tagged(t, named + 2 + i * 6))) continue;
    const at = named + t.getUint16(named + 6 + i * 6);
    for (const it of list(t, at + 4, t.getUint16(at + 2))) wanted.add(it);
  }
  return [...wanted].sort((a, b) => a - b).flatMap((i) => {
    const at = all + t.getUint16(all + 2 + i * 2);
    const is = t.getUint16(at);
    return list(t, at + 6, t.getUint16(at + 4)).flatMap((it) => {
      const here = at + it;
      if (is === kind) return [here];
      return is === far && t.getUint16(here + 2) === kind ? [here + t.getUint32(here + 4)] : [];
    });
  });
}

/** Which letters stand closer together than others, and how much. */
function pairs(t: Table | undefined): Pair[] {
  return rules(t, ['kern'], 2, 9).map((at): Pair => {
    const covered = coverage(t!, at + t!.getUint16(at + 2));
    const [one, two] = [t!.getUint16(at + 4), t!.getUint16(at + 6)];
    const size = (ones(one) + ones(two)) * 2;
    // Only how far it is to the next letter matters in here, and not everybody says that.
    const value = (from: number) => (one & 4 ? t!.getInt16(from + ones(one & 3) * 2) : 0);
    if (t!.getUint16(at) === 1) {
      const sets = list(t!, at + 10, t!.getUint16(at + 8)).map((it) => {
        const set = new Map<number, number>();
        for (let i = 0, many = t!.getUint16(at + it); i < many; i++) set.set(t!.getUint16(at + it + 2 + i * (size + 2)), value(at + it + 4 + i * (size + 2)));
        return set;
      });
      return (a, b) => sets[covered.get(a) ?? -1]?.get(b);
    }
    const [left, right] = [classes(t!, at + t!.getUint16(at + 8)), classes(t!, at + t!.getUint16(at + 10))];
    const across = t!.getUint16(at + 14);
    return (a, b) => (covered.has(a) ? value(at + 16 + ((left.get(a) ?? 0) * across + (right.get(b) ?? 0)) * size) : undefined);
  });
}

/** Which letters are cast as one piece, by the first of them. */
function joins(t: Table | undefined): Map<number, { rest: number[]; id: number }[]> {
  const out = new Map<number, { rest: number[]; id: number }[]>();
  for (const at of rules(t, ['liga', 'rlig'], 4, 7)) {
    for (const [first, i] of coverage(t!, at + t!.getUint16(at + 2))) {
      const set = at + t!.getUint16(at + 6 + i * 2);
      const all = list(t!, set + 2, t!.getUint16(set)).map((it) => ({ id: t!.getUint16(set + it), rest: list(t!, set + it + 4, t!.getUint16(set + it + 2) - 1) }));
      out.set(first, [...(out.get(first) ?? []), ...all]);
    }
  }
  return out;
}

/** Which letter has which number. */
function letters(t: Table): Map<number, number> {
  const out = new Map<number, number>();
  const all = Array.from({ length: t.getUint16(2) }, (_, i) => t.getUint32(8 + i * 8));
  for (const at of all) {
    const how = t.getUint16(at);
    if (how === 12)
      for (let i = 0, many = t.getUint32(at + 12); i < many; i++) {
        const [first, last, id] = [0, 4, 8].map((d) => t.getUint32(at + 16 + i * 12 + d)) as [number, number, number];
        for (let c = first; c <= last; c++) out.set(c, id + c - first);
      }
    if (how !== 4) continue;
    const twice = t.getUint16(at + 6);
    const [ends, starts] = [at + 14, at + 16 + twice];
    for (let i = 0; i < twice; i += 2) {
      const [last, first, shift, far] = [t.getUint16(ends + i), t.getUint16(starts + i), t.getUint16(starts + twice + i), t.getUint16(starts + twice * 2 + i)];
      for (let c = first; c <= last && c < 0xffff; c++) {
        const id = far ? t.getUint16(starts + twice * 2 + i + far + (c - first) * 2) : c;
        if (id) out.set(c, far && !shift ? id : (id + shift) & 0xffff);
      }
    }
  }
  return out;
}

/** Everything a PDF needs of a font. The rest is for computers that write with it. */
const KEPT = ['cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'prep'];

export class Type {
  /** How far the letters go up and down, in thousandths of their size. */
  readonly up: number;
  readonly down: number;
  readonly many: number;
  private tables = new Map<string, Uint8Array>();
  private em: number;
  private wides: number[];
  private where: number[];
  private cmap: Map<number, number>;
  private pairs: Pair[];
  private joins: ReturnType<typeof joins>;

  /** `file` is a WOFF: the same as any other font, with each of its tables packed like in a zip. */
  constructor(file: Uint8Array) {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
    if (tagged(view, 0) !== 'wOFF') throw new Error('This is not a WOFF');
    for (let i = 0, many = view.getUint16(12); i < many; i++) {
      const at = 44 + i * 20;
      const [from, packed, size] = [4, 8, 12].map((d) => view.getUint32(at + d)) as [number, number, number];
      const data = file.subarray(from, from + packed);
      this.tables.set(tagged(view, at), packed < size ? unzlibSync(data) : data);
    }
    const [head, hhea, hmtx, loca] = ['head', 'hhea', 'hmtx', 'loca'].map((it) => this.table(it)!) as [Table, Table, Table, Table];
    this.em = head.getUint16(18);
    this.many = this.table('maxp')!.getUint16(4);
    [this.up, this.down] = [this.share(hhea.getInt16(4)), this.share(hhea.getInt16(6))];
    const measured = hhea.getUint16(34);
    this.wides = Array.from({ length: this.many }, (_, id) => hmtx.getUint16(Math.min(id, measured - 1) * 4));
    this.where = Array.from({ length: this.many + 1 }, (_, id) => (head.getInt16(50) ? loca.getUint32(id * 4) : loca.getUint16(id * 2) * 2));
    this.cmap = letters(this.table('cmap')!);
    this.pairs = pairs(this.table('GPOS'));
    this.joins = joins(this.table('GSUB'));
  }

  private table(name: string): Table | undefined {
    const it = this.tables.get(name);
    return it && new DataView(it.buffer, it.byteOffset, it.byteLength);
  }
  private share = (n: number) => (n * 1000) / this.em;

  has(letter: string): boolean {
    return this.cmap.has(letter.codePointAt(0)!);
  }
  /** How wide a letter is that stands on its own. */
  wide(id: number): number {
    return this.share(this.wides[id] ?? 0);
  }

  /** Puts the letters of a word next to each other. All of them have to be in here. */
  set(text: string): Glyph[] {
    const row = [...text].map((c) => ({ id: this.cmap.get(c.codePointAt(0)!) ?? 0, text: c }));
    for (let i = 0; i < row.length; i++) {
      const it = this.joins.get(row[i]!.id)?.find(({ rest }) => rest.every((id, k) => row[i + 1 + k]?.id === id));
      if (it) row.splice(i, it.rest.length + 1, { id: it.id, text: row.slice(i, i + 1 + it.rest.length).map((g) => g.text).join('') });
    }
    return row.map(({ id, text }, i) => {
      const next = row[i + 1];
      let closer: number | undefined;
      // The first rule that knows the two has the last word.
      for (let k = 0; next && k < this.pairs.length && closer === undefined; k++) closer = this.pairs[k]!(id, next.id);
      return { id, text, wide: this.share(this.wides[id]! + (closer ?? 0)) };
    });
  }

  /** The same font, with nothing drawn in it but these letters. Their numbers stay what they are. */
  only(ids: Iterable<number>): Uint8Array<ArrayBuffer> {
    const glyf = this.tables.get('glyf')!;
    const view = this.table('glyf')!;
    const wanted = new Set([0]);
    // An é may be made of an e and an accent, which are letters of their own.
    const add = (id: number) => {
      if (wanted.has(id) && id) return;
      wanted.add(id);
      const from = this.where[id]!;
      if (this.where[id + 1]! <= from || view.getInt16(from) >= 0) return;
      for (let at = from + 10, more = true; more; ) {
        const [how, part] = list(view, at, 2) as [number, number];
        add(part);
        at += 4 + (how & 1 ? 4 : 2) + (how & 8 ? 2 : how & 64 ? 4 : how & 128 ? 8 : 0);
        more = !!(how & 32);
      }
    };
    for (const id of ids) add(id);

    const where = new DataView(new ArrayBuffer((this.many + 1) * 4));
    const drawn: Uint8Array[] = [];
    let size = 0;
    for (let id = 0; id < this.many; id++) {
      where.setUint32(id * 4, size);
      if (!wanted.has(id)) continue;
      const it = glyf.subarray(this.where[id], this.where[id + 1]);
      drawn.push(it);
      size += it.length;
    }
    where.setUint32(this.many * 4, size);
    const inked = new Uint8Array(size);
    drawn.reduce((at, it) => (inked.set(it, at), at + it.length), 0);
    const head = this.tables.get('head')!.slice();
    // Where the letters are is written down in long numbers now.
    new DataView(head.buffer).setInt16(50, 1);
    new DataView(head.buffer).setUint32(8, 0);
    const parts = new Map([...this.tables, ['glyf', inked], ['head', head], ['loca', new Uint8Array(where.buffer)]] as [string, Uint8Array][]);
    return bundled(KEPT.flatMap((name) => (parts.has(name) ? [[name, parts.get(name)!] as const] : [])));
  }
}

const sumOf = (data: Uint8Array): number => {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum = (sum + (((data[i]! << 24) | ((data[i + 1] ?? 0) << 16) | ((data[i + 2] ?? 0) << 8) | (data[i + 3] ?? 0)) >>> 0)) >>> 0;
  return sum;
};

/** Ties the tables of a font together again. */
function bundled(tables: readonly (readonly [name: string, data: Uint8Array])[]): Uint8Array<ArrayBuffer> {
  const round = (n: number) => (n + 3) & ~3;
  const many = tables.length;
  const out = new Uint8Array(12 + many * 16 + tables.reduce((sum, [, data]) => sum + round(data.length), 0));
  const view = new DataView(out.buffer);
  const deep = Math.floor(Math.log2(many));
  view.setUint32(0, 0x00010000);
  [many, 2 ** deep * 16, deep, (many - 2 ** deep) * 16].forEach((n, i) => view.setUint16(4 + i * 2, n));
  let at = 12 + many * 16;
  let head = 0;
  tables.forEach(([name, data], i) => {
    const line = 12 + i * 16;
    [...name].forEach((c, k) => (out[line + k] = c.charCodeAt(0)));
    view.setUint32(line + 4, sumOf(data));
    view.setUint32(line + 8, at);
    view.setUint32(line + 12, data.length);
    out.set(data, at);
    if (name === 'head') head = at;
    at += round(data.length);
  });
  view.setUint32(head + 8, (0xb1b0afba - sumOf(out)) >>> 0);
  return out;
}
