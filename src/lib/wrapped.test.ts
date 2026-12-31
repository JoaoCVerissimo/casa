import { expect, it } from 'vitest';
import { wrapped } from './wrapped';

/** Every letter is as wide as every other one. */
const pen = { measureText: (text: string) => ({ width: text.length }) as TextMetrics };

it('breaks a text where there is a space', () => {
  expect(wrapped(pen, 'one two three four', 9, 9)).toEqual(['one two', 'three', 'four']);
  expect(wrapped(pen, 'short', 9, 9)).toEqual(['short']);
});
it('lets a long word stand out rather than cutting it', () => expect(wrapped(pen, 'a constellation b', 6, 9)).toEqual(['a', 'constellation', 'b']));
it('says with three dots that there would be more', () => {
  expect(wrapped(pen, 'one two, three four', 9, 1)).toEqual(['one two…']);
  expect(wrapped(pen, 'one two three four', 9, 2)).toEqual(['one two', 'three…']);
});
