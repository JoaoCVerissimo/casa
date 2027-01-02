/**
 * What is different between two texts: line by line, and word by word where a line has only changed a bit.
 *
 * The heart of it is from Eugene Myers: "An O(ND) Difference Algorithm and Its Variations", 1986. It always finds the
 * shortest way from one to the other, but takes long if they have little in common. Then the lines that are there exactly
 * once in both are matched first, and what lies between them one after the other. If there are none, it says that all of
 * it is different. That is true as well, only less exact.
 */

/** So many steps, and then it is too much. The notes it keeps grow with the square of that. */
const PATIENCE = 2000;

/** Pairs of places that are the same in both, in order. */
export type Same = [a: number, b: number][];

/** Myers. False when they are too different. */
function shortest(a: readonly number[], b: readonly number[], a0: number, a1: number, b0: number, b1: number, same: Same): boolean {
  const [n, m] = [a1 - a0, b1 - b0];
  const most = Math.min(n + m, PATIENCE);
  const far = new Int32Array(2 * most + 3);
  const mid = most + 1;
  const before: Int32Array[] = [];
  for (let d = 0; d <= most; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && far[mid + k - 1]! < far[mid + k + 1]!) ? far[mid + k + 1]! : far[mid + k - 1]! + 1;
      while (x < n && x - k < m && a[a0 + x] === b[b0 + x - k]) x++;
      far[mid + k] = x;
      if (x < n || x - k < m) continue;
      // There. Now the same way back, and everything that was the same goes onto the list.
      const found: Same = [];
      let [i, j] = [n, m];
      for (let e = d; e > 0; e--) {
        const old = before[e - 1]!;
        // `old` only holds what could be reached with e - 1 steps, from -(e - 1) to e - 1.
        const at = (q: number) => (q < -(e - 1) || q > e - 1 ? -1 : old[q + e - 1]!);
        const q = i - j;
        const down = q === -e || (q !== e && at(q - 1) < at(q + 1));
        const [pi, pk] = down ? [at(q + 1), q + 1] : [at(q - 1), q - 1];
        const start = down ? pi : pi + 1;
        while (i > start) found.push([a0 + --i, b0 + --j]);
        [i, j] = [pi, pi - pk];
      }
      while (i > 0) found.push([a0 + --i, b0 + --j]);
      for (let f = found.length - 1; f >= 0; f--) same.push(found[f]!);
      return true;
    }
    before.push(far.slice(mid - d, mid + d + 1));
  }
  return false;
}

/** Everything that is there exactly once in both parts, in the longest row that keeps its order. */
function anchors(a: readonly number[], b: readonly number[], a0: number, a1: number, b0: number, b1: number): Same {
  const count = new Map<number, { a: number; b: number; at: number; on: number }>();
  for (let i = a0; i < a1; i++) {
    const it = count.get(a[i]!);
    if (it) it.a++;
    else count.set(a[i]!, { a: 1, b: 0, at: i, on: 0 });
  }
  for (let j = b0; j < b1; j++) {
    const it = count.get(b[j]!);
    if (!it) continue;
    it.b++;
    it.on = j;
  }
  const once = [...count.values()].filter((it) => it.a === 1 && it.b === 1);
  // The longest row that only ever goes up: every pile keeps its smallest card on top.
  const tops: number[] = [];
  const under: number[] = [];
  once.forEach(({ on }, i) => {
    let [low, high] = [0, tops.length];
    while (low < high) {
      const half = (low + high) >> 1;
      if (once[tops[half]!]!.on < on) low = half + 1;
      else high = half;
    }
    under[i] = low ? tops[low - 1]! : -1;
    tops[low] = i;
  });
  const row: Same = [];
  for (let i = tops.at(-1) ?? -1; i >= 0; i = under[i]!) row.push([once[i]!.at, once[i]!.on]);
  return row.reverse();
}

/** What is the same in both, in order. Whatever is not in there is different. */
export function matches(a: readonly number[], b: readonly number[]): Same {
  const same: Same = [];
  const todo: [a0: number, a1: number, b0: number, b1: number][] = [[0, a.length, 0, b.length]];
  while (todo.length) {
    let [a0, a1, b0, b1] = todo.pop()!;
    while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) same.push([a0++, b0++]);
    while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) same.push([--a1, --b1]);
    if (a0 === a1 || b0 === b1 || shortest(a, b, a0, a1, b0, b1, same)) continue;
    let [x, y] = [a0, b0];
    const row = anchors(a, b, a0, a1, b0, b1);
    for (const [i, j] of row) {
      todo.push([x, i, y, j]);
      same.push([i, j]);
      [x, y] = [i + 1, j + 1];
    }
    // Without a single one of them, all of it is different.
    if (row.length) todo.push([x, a1, y, b1]);
  }
  return same.sort((p, q) => p[0] - q[0]);
}

/** Numbers instead of words, because those are quicker to compare. */
function numbered(a: readonly string[], b: readonly string[]): [number[], number[]] {
  const known = new Map<string, number>();
  const number = (it: string) => {
    let n = known.get(it);
    if (n === undefined) known.set(it, (n = known.size));
    return n;
  };
  return [a.map(number), b.map(number)];
}

/** A piece of a line, and whether only this side has it. */
export type Piece = [text: string, only: boolean];
export type Row =
  | { sort: 'same'; a: number; b: number; text: string }
  /** Only in the first one, or only in the second. With `like`, it is another version of a line on the other side. */
  | { sort: 'gone'; a: number; pieces: Piece[]; like: boolean }
  | { sort: 'new'; b: number; pieces: Piece[]; like: boolean }
  /** So many lines that are the same, and that nobody has to see. */
  | { sort: 'skip'; many: number };
export interface Compared {
  rows: Row[];
  changed: number;
  gone: number;
  added: number;
  /** What is different although every line is the same. */
  notes: string[];
  /** So many rows were left out, because nobody can read that many. */
  more: number;
}

const WORDS = /[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s]/gu;
const wordsOf = (line: string): string[] => line.match(WORDS) ?? [];
const lines = (text: string): string[] => text.split(/\r\n|[\r\n]/);

/** Every piece, with neighbours of the same kind put together. */
function pieces(words: readonly string[], same: Set<number>): Piece[] {
  const out: Piece[] = [];
  words.forEach((word, i) => {
    const only = !same.has(i);
    const last = out.at(-1);
    if (last && last[1] === only) last[0] += word;
    else out.push([word, only]);
  });
  return out;
}

/** How much two lines have in common, from 0 to 1. Spaces do not count, or all lines would be alike. */
function alike(a: readonly string[], b: readonly string[]): number {
  const bag = new Map<string, number>();
  let [all, both] = [0, 0];
  const size = (word: string) => (/^\s/.test(word) ? 0 : word.length);
  for (const word of a) {
    bag.set(word, (bag.get(word) ?? 0) + 1);
    all += size(word);
  }
  for (const word of b) {
    all += size(word);
    const left = bag.get(word) ?? 0;
    if (left) {
      both += size(word) * 2;
      bag.set(word, left - 1);
    }
  }
  return all ? both / all : 0;
}
/** Below that, somebody has written another line instead of changing this one. */
const LIKE = 0.4;

/** Which of the old lines has turned into which of the new ones, in order. */
function twins(a: readonly string[][], b: readonly string[][]): Same {
  const [n, m] = [a.length, b.length];
  // Too many to try every pair.
  if (n * m > 10_000) return a.slice(0, m).flatMap((line, i) => (alike(line, b[i]!) >= LIKE ? [[i, i]] : []) as Same);
  const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const value = a.map((x) => b.map((y) => alike(x, y)));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) {
      const v = value[i]![j]!;
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, v >= LIKE ? v + best[i + 1]![j + 1]! : 0);
    }
  const pairs: Same = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    const v = value[i]![j]!;
    if (v >= LIKE && best[i]![j] === v + best[i + 1]![j + 1]!) pairs.push([i++, j++]);
    else if (best[i]![j] === best[i + 1]![j]) i++;
    else j++;
  }
  return pairs;
}

const ENDS = (text: string) => (/\r\n/.test(text) ? 'Windows' : /\n/.test(text) ? 'Unix' : null);

/** `loose` does not care about spaces. `around` is how many lines that are the same are shown next to one that is not. */
export function compare(before: string, after: string, { loose = false, around = 3, most = 3000 }: { loose?: boolean; around?: number; most?: number } = {}): Compared {
  const [a, b] = [lines(before), lines(after)];
  const plain = (line: string) => (loose ? line.replace(/\s+/g, ' ').trim() : line);
  const same = matches(...numbered(a.map(plain), b.map(plain)));
  const all: Row[] = [];
  let [changed, gone, added] = [0, 0, 0];
  const between = (a0: number, a1: number, b0: number, b1: number) => {
    const [old, fresh] = [a.slice(a0, a1).map(wordsOf), b.slice(b0, b1).map(wordsOf)];
    const pairs = old.length && fresh.length ? twins(old, fresh) : [];
    changed += pairs.length;
    gone += old.length - pairs.length;
    added += fresh.length - pairs.length;
    let [i, j] = [0, 0];
    const rest = (to: number, on: number) => {
      for (; i < to; i++) all.push({ sort: 'gone', a: a0 + i + 1, pieces: [[a[a0 + i]!, false]], like: false });
      for (; j < on; j++) all.push({ sort: 'new', b: b0 + j + 1, pieces: [[b[b0 + j]!, false]], like: false });
    };
    for (const [p, q] of pairs) {
      rest(p, q);
      const words = matches(...numbered(old[p]!.map(plainWord), fresh[q]!.map(plainWord)));
      all.push({ sort: 'gone', a: a0 + ++i, pieces: pieces(old[p]!, new Set(words.map(([x]) => x))), like: true });
      all.push({ sort: 'new', b: b0 + ++j, pieces: pieces(fresh[q]!, new Set(words.map(([, y]) => y))), like: true });
    }
    rest(old.length, fresh.length);
  };
  const plainWord = (word: string) => (loose && /^\s/.test(word) ? ' ' : word);
  let [x, y] = [0, 0];
  for (const [i, j] of [...same, [a.length, b.length] as const]) {
    if (i > x || j > y) between(x, i, y, j);
    if (i < a.length) all.push({ sort: 'same', a: i + 1, b: j + 1, text: b[j]! });
    [x, y] = [i + 1, j + 1];
  }

  // Only what is different, and what is right next to it.
  const near = new Uint8Array(all.length);
  all.forEach((row, i) => row.sort !== 'same' && near.fill(1, Math.max(0, i - around), i + around + 1));
  const rows: Row[] = [];
  let more = 0;
  all.forEach((row, i) => {
    const last = rows.at(-1);
    // One line less is not worth a remark.
    const shown = near[i] || (near[i - 1] && near[i + 1]);
    if (!shown && last?.sort === 'skip') last.many++;
    else if (rows.length >= most) more++;
    else rows.push(shown ? row : { sort: 'skip', many: 1 });
  });

  const notes: string[] = [];
  if (!changed && !gone && !added && before !== after) {
    const [p, q] = [ENDS(before), ENDS(after)];
    if (p && q && p !== q) notes.push(`Only the ends of their lines are different: the first one has those of ${p}, and the second one those of ${q}.`);
    else notes.push(loose ? 'Only their spaces are different.' : 'Only the ends of their lines are different.');
  }
  return { rows, changed, gone, added, notes, more };
}
