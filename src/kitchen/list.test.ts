import { describe, expect, it } from 'vitest';
import { entries, type Kept } from './list';

const list: Kept = {
  recipes: { a: { title: 'Soup', serves: 4, base: 2, lines: ['1 onion', '100 g rice'] }, b: { title: 'Pie', serves: 2, base: 2, lines: ['2 onions', 'salt'] } },
  own: { x: { text: 'Candles', at: 2 }, y: { text: 'milk', at: 1 } },
  ticked: {},
};
describe('the shopping list', () => {
  it('has everything on it once, in the order of a shop', () => {
    expect(entries(list).map(({ much, what }) => `${much} ${what}`.trim().replace(/\u00a0/g, ' '))).toEqual(['4 onions', 'milk', '200 g rice', 'salt', 'Candles']);
  });
  it('unticks what has become more since', () => {
    const ticked = { onion: '4', 'own:x': '', salt: '' };
    const done = (it: Kept) => entries(it).filter((e) => e.done).map((e) => e.what);
    expect(done({ ...list, ticked })).toEqual(['onions', 'salt', 'Candles']);
    expect(done({ ...list, ticked, recipes: { ...list.recipes, a: { ...list.recipes.a!, serves: 8 } } })).toEqual(['salt', 'Candles']);
  });
  it('can be empty', () => {
    expect(entries({ recipes: {}, own: {}, ticked: { onion: '4' } })).toEqual([]);
  });
});
