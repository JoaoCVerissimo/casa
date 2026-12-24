import { expect, test } from 'vitest';
import type { Chapter } from './chapters';
import { find, folded } from './find';

const chapter = (...texts: string[]): Chapter => ({ title: '', marks: [], blocks: texts.map((text) => ({ kind: 'p', runs: [{ text }] })) });
const all = (chapters: Chapter[], words: string) => [...find(chapters, words)].filter((f) => f !== null);

test('finds words no matter how somebody types them', () => {
  const book = [chapter('“Don’t be cross, uncle!” said the nephew.'), chapter('O banqueiro não disse nada.', 'Nem coração, nem razão.')];
  expect(all(book, "don't BE cross").map(({ chapter: c, hit }) => [c, hit])).toEqual([[0, 'Don’t be cross']]);
  expect(all(book, 'coracao').map((f) => f.hit)).toEqual(['coração']);
  expect(all(book, '"dont')).toEqual([]);
});

test('says where it is, letter by letter', () => {
  const text = 'It was the best of times, it was the worst of times.';
  const [first, second] = all([chapter('One.', text)], 'it was');
  const whole = `One.\n${text}\n`;
  expect(whole.slice(first!.from, first!.to)).toBe('It was');
  expect(whole.slice(second!.from, second!.to)).toBe('it was');
  expect(second!.before.endsWith('best of times, ')).toBe(true);
});

test('letters nobody sees do not get in the way, and neither do line breaks', () => {
  expect(all([chapter('An extra\u00adordi\u2060nary\nthing')], 'extraordinary thing').map((f) => f.hit)).toEqual(['extraordinary thing']);
});

test('what looks like a formula is only words here', () => {
  expect(all([chapter('What? (Yes.) $5.00 + 2')], '(yes.) $5.00 +').length).toBe(1);
  expect(all([chapter('aaaa')], '.*')).toEqual([]);
});

test('folding never moves a letter', () => {
  for (const text of ['Ærøskøbing', 'STRASSE straße', '«Olá», disse', 'Ὀδυσσεύς', '日本語 text']) expect(folded(text).length).toBe(text.length);
});
