import { describe, expect, it } from 'vitest';
import { gather, heading } from './gather';

const list = (...all: [title: string, times: number, ...lines: string[]][]) => gather(all.map(([title, times, ...lines]) => ({ title, times, lines }))).map((w) => `${w.much} ${w.what}`.replace(/\u00a0/g, ' ').trim());

describe('a shopping list', () => {
  it('has the same thing only once, whatever it is called', () => {
    expect(list(['soup', 1, '1 onion, chopped', '600 g potatoes'], ['cod', 2, '2 cebolas', '400 g de batatas'])).toEqual(['5 onions', '1.4 kg potatoes']);
    expect(list(['a', 1, '3 tbsp olive oil'], ['b', 1, '2 colheres de sopa de azeite'])).toEqual(['5 tbsp olive oil']);
    expect(list(['a', 1, '2 garlic cloves'], ['b', 1, '3 cloves of garlic'])).toEqual(['5 cloves garlic']);
    expect(list(['a', 1, '500 ml milk'], ['b', 1, '1 l de leite'])).toEqual(['1.5 l milk']);
    expect(list(['a', 1, 'juice of 1 lemon'], ['b', 1, 'peel of 1 lemon'])).toEqual(['2 lemons']);
  });
  it('adds up what goes together, and leaves apart what does not', () => {
    expect(list(['a', 1, '200 g flour', '1 cup flour'])).toEqual(['about 325 g flour']);
    expect(list(['a', 1, '200 g lentils', '1 cup lentils'])).toEqual(['200 g + 240 ml lentils']);
    expect(list(['a', 1, '1 bunch of parsley', '2 tbsp parsley, chopped'])).toEqual(['2 tbsp + 1 bunch parsley']);
    expect(list(['a', 1, '2 x 400 g tins of tomatoes'], ['b', 1, '1 tin chopped tomatoes'])).toEqual(['3 tins tomatoes']);
    expect(list(['a', 1, '4 tomatoes'], ['b', 1, '1 tin chopped tomatoes'])).toHaveLength(2);
  });
  it('has enough on it: the larger end of a range, and no half onions', () => {
    expect(list(['a', 1, '3–4 cloves of garlic'])).toEqual(['4 cloves garlic']);
    expect(list(['a', 0.5, '3 onions'])).toEqual(['2 onions']);
    expect(list(['a', 0.5, '1 onion'])).toEqual(['1 onion']);
    expect(list(['a', 0.5, '3 eggs'])).toEqual(['2 eggs']);
  });
  it('has no water on it, and no headings', () => {
    expect(list(['a', 1, '1.5 l water', 'For the topping:', '100 g sugar'])).toEqual(['100 g sugar']);
    expect(heading('For the topping:')).toBe(true);
    expect(heading('Salt: 1 tsp')).toBe(false);
  });
  it('has on it what nobody gives an amount for', () => {
    expect(list(['a', 1, 'salt to taste'], ['b', 1, 'Sal q.b.'], ['c', 1, '1 tsp salt'])).toEqual(['1 tsp salt']);
    expect(list(['a', 1, 'something only I know'])).toEqual(['something only I know']);
  });
  it('goes through the shop in one go, and says what it is for', () => {
    const all = gather([{ title: 'Soup', times: 1, lines: ['1 chouriço', 'salt', '2 onions', '400 g salt cod', '250 ml milk'] }, { title: 'Pie', times: 1, lines: ['1 onion'] }]);
    expect(all.map((w) => w.aisle)).toEqual(['greens', 'meat', 'fish', 'dairy', 'spices']);
    expect(all[0]!.for).toEqual(['Soup', 'Pie']);
  });

  it('knows pepper from peppers', () => {
    const all = gather([{ title: 'Soup', lines: ['pepper to taste', '2 peppers', '1 tsp pepper'], times: 1 }]);
    expect(all.map((it) => [it.aisle, it.what])).toEqual([['greens', 'peppers'], ['spices', 'black pepper']]);
  });
});
