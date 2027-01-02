import { expect, test } from 'vitest';
import { dice } from '../../lib/dice';
import { compare, matches, type Compared, type Same } from './compare';

const codes = (text: string) => [...text].map((c) => c.charCodeAt(0));
/** How many letters have to go or come. */
const steps = (a: readonly unknown[], b: readonly unknown[], same: Same) => a.length + b.length - 2 * same.length;
/** The same, the long way round: a table with a place for every pair. */
function table(a: number[], b: number[]): number {
  const row = new Array<number>(b.length + 1).fill(0);
  for (const x of a) for (let j = 1, left = 0; j <= b.length; j++) [left, row[j]] = [row[j]!, x === b[j - 1] ? left + 1 : Math.max(row[j]!, row[j - 1]!)];
  return a.length + b.length - 2 * row[b.length]!;
}
/** Whether it is a way from one to the other at all. */
const sound = (a: number[], b: number[], same: Same) => same.every(([i, j], n) => a[i] === b[j] && (!n || (i > same[n - 1]![0] && j > same[n - 1]![1])));

test('finds the way that is in the paper it is from', () => {
  // Myers, 1986, figure 2: from ABCABBA to CBABAC takes five steps, and four letters stay.
  const [a, b] = [codes('ABCABBA'), codes('CBABAC')];
  const same = matches(a, b);
  expect(sound(a, b, same)).toBe(true);
  expect(steps(a, b, same)).toBe(5);
});

test('never takes a longer way than it has to', () => {
  const roll = dice(11);
  for (let n = 0; n < 400; n++) {
    const make = () => Array.from({ length: Math.floor(roll() * 24) }, () => Math.floor(roll() * 4));
    const [a, b] = [make(), make()];
    const same = matches(a, b);
    expect(sound(a, b, same), `${a} and ${b}`).toBe(true);
    expect(steps(a, b, same), `${a} and ${b}`).toBe(table(a, b));
  }
});

const text = (it: Compared, sort: 'gone' | 'new') => it.rows.flatMap((r) => (r.sort === sort ? [r.pieces.map(([t, only]) => (only ? `[${t}]` : t)).join('')] : []));

test('says which words of a line have changed', () => {
  const it = compare('one\nthe cat sat on the mat\nthree', 'one\nthe dog sat on a mat\nthree\nfour');
  expect(it).toMatchObject({ changed: 1, gone: 0, added: 1, notes: [], more: 0 });
  expect(text(it, 'gone')).toEqual(['the [cat] sat on [the] mat']);
  expect(text(it, 'new')).toEqual(['the [dog] sat on [a] mat', 'four']);
  expect(it.rows[0]).toEqual({ sort: 'same', a: 1, b: 1, text: 'one' });
});

test('knows which line has turned into which, even if there are new ones in between', () => {
  const it = compare('const a = 1;\nconst b = 2;', '// Something new\nconst a = 10;\n\nconst b = 20;');
  expect(it).toMatchObject({ changed: 2, gone: 0, added: 2 });
  expect(text(it, 'gone')).toEqual(['const a = [1];', 'const b = [2];']);
  expect(text(it, 'new')).toEqual(['// Something new', 'const a = [10];', '', 'const b = [20];']);
  // Two lines that have nothing to do with each other are not one line that has changed.
  expect(compare('apples and pears', 'who was that')).toMatchObject({ changed: 0, gone: 1, added: 1 });
});

test('leaves out what is the same, and says how much that was', () => {
  const long = Array.from({ length: 100 }, (_, i) => `line ${i}`);
  const other = long.with(50, 'something else');
  const { rows } = compare(long.join('\n'), other.join('\n'));
  expect(rows[0]).toEqual({ sort: 'skip', many: 47 });
  expect(rows.at(-1)).toEqual({ sort: 'skip', many: 46 });
  expect(rows).toHaveLength(2 + 3 + 2 + 3);
  expect(compare('a\nb', 'a\nb').rows).toEqual([{ sort: 'skip', many: 2 }]);
});

test('can do without spaces, and notices the ends of the lines', () => {
  expect(compare('a  b\n c', 'a b\nc', { loose: true })).toMatchObject({ changed: 0, gone: 0, added: 0, notes: ['Only their spaces are different.'] });
  expect(compare('a  b', 'a b')).toMatchObject({ changed: 1 });
  expect(compare('a\r\nb', 'a\nb').notes).toEqual(['Only the ends of their lines are different: the first one has those of Windows, and the second one those of Unix.']);
  expect(compare('a', 'a').notes).toEqual([]);
});

test('puts both texts back together out of what it says', () => {
  const roll = dice(5);
  const some = ['let x = 1', 'let y = x + 1', '', '}', 'return x', 'if (x) {', '🏠 is home'];
  for (let n = 0; n < 200; n++) {
    const make = () => Array.from({ length: Math.floor(roll() * 12) + 1 }, () => some[Math.floor(roll() * some.length)]! + (roll() < 0.2 ? '!' : ''));
    const [a, b] = [make(), make()];
    const { rows } = compare(a.join('\n'), b.join('\n'), { around: 100 });
    const whole = (sort: 'gone' | 'new') => rows.flatMap((r) => (r.sort === 'same' ? [r.text] : r.sort === sort ? [r.pieces.map(([t]) => t).join('')] : []));
    expect(whole('gone')).toEqual(a);
    expect(whole('new')).toEqual(b);
  }
});

test('gets through a hundred thousand lines, even if they have nothing in common', () => {
  const many = (word: string) => Array.from({ length: 100_000 }, (_, i) => `${word} ${i}`);
  const [a, b] = [many('a'), many('b')];
  const from = performance.now();
  expect(compare(a.join('\n'), a.with(777, 'new').toSpliced(50_000, 3).join('\n'))).toMatchObject({ gone: 4, added: 1, changed: 0 });
  const none = compare(a.join('\n'), b.join('\n'), { most: 500 });
  expect(none.rows).toHaveLength(500);
  expect(none.gone + none.changed).toBe(100_000);
  // The same few lines over and over, which is the hardest of all.
  compare(many('a').map((_, i) => `${i % 7}`).join('\n'), many('b').map((_, i) => `${(i * i) % 11}`).join('\n'), { most: 500 });
  expect(performance.now() - from).toBeLessThan(20_000);
});
