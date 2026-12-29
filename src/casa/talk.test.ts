import { expect, it } from 'vitest';
import { talk } from './talk';

it('the music only gets louder again once nobody talks any more', () => {
  const [reader, film] = [{}, {}];
  const heard: boolean[] = [];
  talk.listen((on) => heard.push(on));
  talk.says(reader, true);
  talk.says(film, true);
  talk.says(film, true);
  talk.says(film, false);
  expect(talk.on).toBe(true);
  // Whoever has not said anything can’t stop either.
  talk.says({}, false);
  talk.says(reader, false);
  expect(talk.on).toBe(false);
  expect(heard).toEqual([true, false]);
});
