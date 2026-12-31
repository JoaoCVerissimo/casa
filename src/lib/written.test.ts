import { expect, it } from 'vitest';
import { and, shortened } from './written';

it('ends where a sentence ends, if there is enough left', () => {
  expect(shortened('It flies. It lands.', 40)).toBe('It flies. It lands.');
  expect(shortened('It flies to the Moon and back. Then it lands in the sea.', 40)).toBe('It flies to the Moon and back.');
  expect(shortened('Built by Example Inc. and others. It weighs 3.5 tons and more than that.', 45)).toBe('Built by Example Inc. and others.');
});
it('or else where a word ends, with three dots', () => {
  expect(shortened('It flies. After that it goes all the way around the sun, and comes back.', 40)).toBe('It flies. After that it goes all the way…');
  expect(shortened('One, two, three, four', 9)).toBe('One, two…');
  for (const most of [10, 25, 60]) expect(shortened('word '.repeat(50).trim(), most).length).toBeLessThanOrEqual(most + 1);
});
it('puts words in a row the way people do', () => expect([and([]), and(['Ana']), and(['Ana', 'Rui']), and(['Ana', 'Rui', 'Eva'])]).toEqual(['', 'Ana', 'Ana and Rui', 'Ana, Rui and Eva']));
