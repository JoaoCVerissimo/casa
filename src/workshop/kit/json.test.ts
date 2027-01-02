import { expect, test } from 'vitest';
import { lay, whereabouts } from './json';

const laid = (text: string, indent: string | null = '  ') => {
  const it = lay(text, indent);
  if ('fault' in it) throw new Error(it.fault.says);
  return it;
};
const fault = (text: string) => {
  const it = lay(text, '  ');
  if (!('fault' in it)) throw new Error(`Nothing was wrong with ${text}`);
  const { says, line, column } = it.fault;
  return [line, column, says];
};

test('looks like what every browser makes of it, laid out and packed', () => {
  const some = [
    { name: 'casa', rooms: [1, 2, [3, { deep: null }]], empty: {}, none: [], yes: true, words: 'a "b" \\ \n é 🏠' },
    [], {}, 'just a text', 12, -0.5e-7, null, false, [[[]]], [{}, {}], { a: { b: { c: [] } } },
  ];
  for (const it of some)
    for (const before of [JSON.stringify(it), JSON.stringify(it, null, 3), JSON.stringify(it, null, '\t').replaceAll('\n', '\r\n')]) {
      for (const [indent, same] of [['  ', 2], ['    ', 4], ['\t', '\t'], [null, undefined]] as const) expect(laid(before, indent).text).toBe(JSON.stringify(it, null, same));
    }
});

test('leaves every number, every name and every escape the way it was', () => {
  const text = '{"id":12345678901234567890,"price":1.0,"far":1E400,"a":1,"a":2,"o":"\\u00e9\\/"}';
  expect(laid(text, null).text).toBe(text);
  expect(laid(laid(text).text, null).text).toBe(text);
  // A browser would change four of them.
  expect(JSON.stringify(JSON.parse(text))).not.toBe(text);
});

test('mentions a name that is there twice, and a mark that nobody sees', () => {
  expect(laid('{"a":1,\n"a":2}').notes).toEqual(['The name a is in the same place twice, the second time in line 2. Most programs only see the last one.']);
  expect(laid('{"a":1,"\\u0061":2}').notes).toHaveLength(1);
  expect(laid('{"a":{"a":1},"b":{"a":1}}').notes).toEqual([]);
  expect(laid('\ufeff[1]', null)).toMatchObject({ text: '[1]', notes: [expect.stringContaining('nobody can see')] });
});

test('says where it is wrong, and what', () => {
  expect(fault('')).toEqual([1, 1, 'There is nothing in it.']);
  expect(fault('{"a": 1,}')).toEqual([1, 8, 'There is a comma, and nothing comes after it.']);
  expect(fault('[1, 2,\n]')).toEqual([1, 6, 'There is a comma, and nothing comes after it.']);
  expect(fault('[,1]')).toEqual([1, 2, 'There is a comma, and nothing in front of it.']);
  expect(fault('{"a": 1\n "b": 2}')).toEqual([2, 2, 'There has to be a comma in front of this.']);
  expect(fault("{'a': 1}")).toEqual([1, 2, 'JSON wants double quotes, not single ones.']);
  expect(fault('{“a”: 1}')).toEqual([1, 2, 'These are the curly quotes of a word processor. JSON only knows the straight ones.']);
  expect(fault('{a: 1}')).toEqual([1, 2, 'The name a needs double quotes around it.']);
  expect(fault('{"a" 1}')).toEqual([1, 6, 'After the name a there has to be a colon.']);
  expect(fault('{"a": }')).toEqual([1, 7, 'The name a has no value.']);
  expect(fault('{"a": True}')).toEqual([1, 7, 'JSON does not know True. It says true.']);
  expect(fault('[NaN]')).toEqual([1, 2, 'JSON has no number called NaN.']);
  expect(fault('[01]')).toEqual([1, 2, 'A number cannot begin with a zero, unless a point comes after it.']);
  expect(fault('[.5]')).toEqual([1, 2, 'A number needs a digit in front of its point.']);
  expect(fault('[5.]')).toEqual([1, 2, 'A number needs a digit after its point.']);
  expect(fault('[+5]')).toEqual([1, 2, 'A number cannot begin with a plus.']);
  expect(fault('[1 // one\n]')).toEqual([1, 4, 'This looks like a comment. JSON has none.']);
  expect(fault('["a\nb"]')).toEqual([1, 4, 'The line ends in the middle of a text. Either a quote is missing, or there should be \\n instead.']);
  expect(fault('["a]')).toEqual([1, 2, 'A text begins here and never ends. Its second quote is missing.']);
  expect(fault('["C:\\Users"]')).toEqual([1, 5, '\\U means nothing in JSON. If you want a backslash, write two of them.']);
  expect(fault('["\\u12g4"]')).toEqual([1, 3, 'After \\u there have to be four digits, from 0 to 9 and from a to f.']);
  expect(fault('[1]]')).toEqual([1, 4, 'It is already complete here, but something comes after it.']);
  expect(fault('\n\n{"a": [1, 2}')).toEqual([3, 12, 'There is a }, but the [ from line 3 comes first. It needs a ].']);
  expect(fault('{\n  "a": [\n    1\n')).toEqual([4, 1, 'It ends too soon. The [ from line 2 still needs its ].']);
  expect(fault('[1, 2')).toEqual([1, 6, 'It ends too soon. The [ from line 1 still needs its ].']);
});

test('agrees with the browser about what is JSON and what is not', () => {
  const seeds = ['{"a":[1,2.5e3,"x\\n"],"b":{"c":null}}', '[true,false,[{"k":"v"}]]', '"\\ud83c\\udfe0"', '-0'];
  let [fine, wrong] = [0, 0];
  // Every letter goes missing once, and every place gets a letter too many.
  for (const seed of seeds)
    for (let i = 0; i <= seed.length; i++)
      for (const it of [seed.slice(0, i) + seed.slice(i + 1), ...',:[]{}"0- e.\\tx'.split('').map((c) => seed.slice(0, i) + c + seed.slice(i))]) {
        let valid = true;
        try {
          JSON.parse(it);
        } catch {
          valid = false;
        }
        valid ? fine++ : wrong++;
        expect('text' in lay(it, '  '), it).toBe(valid);
      }
  expect(Math.min(fine, wrong)).toBeGreaterThan(100);
});

test('does not mind how deep it goes', () => {
  const deep = `${'['.repeat(200_000)}${']'.repeat(200_000)}`;
  expect(laid(deep, null).text).toBe(deep);
});

test('counts lines and letters like an editor does', () => {
  expect(whereabouts('a\r\nb\rc\nd🏠e', 10)).toMatchObject({ line: 4, column: 3, near: 'd🏠e', before: 3 });
  expect(whereabouts('abc', 3)).toMatchObject({ line: 1, column: 4, near: 'abc', before: 3 });
  const long = whereabouts(`${'🏠'.repeat(40)}x`, 80);
  expect(long.near).not.toMatch(/^[\udc00-\udfff]/);
  expect(long.near[long.before]).toBe('x');
});
