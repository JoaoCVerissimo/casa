import { describe, expect, test } from 'vitest';
import { bare, close, findable, plainly, search } from './search';

test('takes a name apart', () => {
  expect(bare('Łódź, São Paulo, Boötes')).toBe('Lodz, Sao Paulo, Bootes');
  expect(plainly('  L’Oréal S.A. (Paris) ')).toBe('loreal sa paris');
  expect(findable('Berkshire Hathaway', 'buffett omaha', 'BRK.B')).toEqual({ plain: 'berkshire hathaway', words: ['berkshire', 'hathaway'], letters: 'brkb', more: ['buffett', 'omaha'] });
});

test('one letter may be wrong, missing, too many, or in the wrong place', () => {
  for (const wrong of ['saturm', 'satrn', 'satturn', 'satrun', 'saturn', 'aturn', 'saturnn']) expect(close('saturn', wrong), wrong).toBe(true);
  for (const wrong of ['satrm', 'sat', 'uranus', 'satunrx', '']) expect(close('saturn', wrong), wrong).toBe(false);
});

describe('looking for something', () => {
  const all = [findable('Orion', 'hunter orionte'), findable('Great Bear', 'plough ursa', 'UMa'), findable('Little Bear', 'ursa', 'UMi'), findable('Great Dog'), findable('Bear Watcher')];
  const names = (text: string, most?: number) => search(all, text, most).map((it) => it.plain);

  test('small words say nothing, unless there is nothing else', () => {
    expect(names('a bear in the plough')).toEqual(['great bear']);
    expect(names('the hunter')).toEqual(['orion']);
    // Nothing in here begins with one of these.
    expect(names('in the')).toEqual([]);
  });

  test('the whole name comes first, then how it begins, then the words in it', () => {
    expect(names('Orion')).toEqual(['orion']);
    expect(names('great')).toEqual(['great bear', 'great dog']);
    expect(names('bear')).toEqual(['bear watcher', 'great bear', 'little bear']);
    expect(names('GREATBEAR')).toEqual(['great bear']);
  });
  test('it knows short names and other names', () => {
    expect(names('umi')).toEqual(['little bear']);
    expect(names('ursa')).toEqual(['great bear', 'little bear']);
    expect(names('plou')).toEqual(['great bear']);
  });
  test('the order of the words does not matter', () => expect(names('bear great')).toEqual(['great bear']));
  test('somebody may mistype it', () => {
    expect(names('oroin')).toEqual(['orion']);
    expect(names('litle')).toEqual(['little bear']);
  });
  test('nothing leads to nothing', () => {
    expect(names('')).toEqual([]);
    expect(names(' . ')).toEqual([]);
    expect(names('zebra')).toEqual([]);
  });
  test('there are never more than somebody wants', () => expect(names('ear', 2)).toHaveLength(2));
});
