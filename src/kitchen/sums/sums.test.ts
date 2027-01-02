import { describe, expect, it } from 'vitest';
import { CUP } from './dense';
import { read } from './read';
import { aisleOf, core, GOODS, idOf } from './words';
import { figure, parted, say } from './write';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');
/** The parts of a line, as far as there are any. */
const parts = (text: string) => {
  const { from, to, unit, what } = read(text);
  return [from, to, unit?.id ?? '', what];
};
const times = (text: string, n: number, way: 'as' | 'metric' | 'cups' = 'as') => plain(say(read(text), n, way).text);

describe('a line of a recipe', () => {
  it('says how much of what, in English', () => {
    expect(parts('200 g flour')).toEqual([200, null, 'g', 'flour']);
    expect(parts('250ml milk')).toEqual([250, null, 'ml', 'milk']);
    expect(parts('1 1/2 cups flour')).toEqual([1.5, null, 'cup', 'flour']);
    expect(parts('1½ tsp salt')).toEqual([1.5, null, 'tsp', 'salt']);
    expect(parts('3–4 cloves of garlic')).toEqual([3, 4, 'clove', 'garlic']);
    expect(parts('4 garlic cloves, crushed')).toEqual([4, null, 'clove', 'garlic, crushed']);
    expect(parts('2 eggs, beaten')).toEqual([2, null, '', 'eggs, beaten']);
    expect(parts('half an onion')).toEqual([0.5, null, '', 'onion']);
    expect(parts('a pinch of salt')).toEqual([1, null, 'pinch', 'salt']);
    expect(parts('200 g to 250 g sugar')).toEqual([200, 250, 'g', 'sugar']);
  });

  it('says it in Portuguese as well', () => {
    expect(parts('2 colheres de sopa de azeite')).toEqual([2, null, 'tbsp', 'azeite']);
    expect(parts('1/2 kg de farinha')).toEqual([0.5, null, 'kg', 'farinha']);
    expect(parts('1 a 2 dentes de alho')).toEqual([1, 2, 'clove', 'alho']);
    expect(parts('1,5 l de água')).toEqual([1.5, null, 'l', 'água']);
    expect(parts('1 e 1/2 colher de chá de sal')).toEqual([1.5, null, 'tsp', 'sal']);
    expect(parts('3 c. de sopa de açúcar')).toEqual([3, null, 'tbsp', 'açúcar']);
    expect(parts('meia dúzia de ovos')).toEqual([6, null, '', 'ovos']);
    expect(parts('uma cebola grande, picada')).toEqual([1, null, '', 'cebola grande, picada']);
    expect(parts('um fio de azeite')).toEqual([1, null, 'drizzle', 'azeite']);
    // A bay leaf is one thing, and not a leaf of something.
    expect(parts('1 folha de louro')).toEqual([1, null, '', 'folha de louro']);
  });

  it('knows a thousand from one and a bit', () => {
    expect(read('1.000 g de arroz').from).toBe(1000);
    expect(read('1,500 g potatoes').from).toBe(1500);
    expect(read('1,500 kg de batatas').from).toBe(1.5);
    expect(read('0,125 l de natas').from).toBe(0.125);
  });

  it('may say the amount last, or in the middle', () => {
    expect(parts('Flour: 200 g')).toEqual([200, null, 'g', 'Flour']);
    expect(parts('Ovos: 3')).toEqual([3, null, '', 'Ovos']);
    expect(read('juice of 2 lemons')).toMatchObject({ before: 'juice of ', from: 2, what: 'lemons' });
    expect(read('Sumo de 1 limão')).toMatchObject({ before: 'Sumo de ', from: 1, what: 'limão' });
  });

  it('stays as it is when nobody can tell how much that is', () => {
    for (const text of ['salt to taste', 'Sal q.b.', 'pimenta a gosto', 'oil for frying', 'a little oil', 'Flour type 55', '2% milk', 'For the topping:', '???', 'um pouco de sal']) {
      expect(read(text), text).toMatchObject({ raw: text, from: null, what: text });
      for (const n of [0.5, 1, 3]) expect(times(text, n)).toBe(text);
    }
    expect(read('').raw).toBe('');
    expect(read('  •  2 eggs ').raw).toBe('2 eggs');
  });

  it('never loses a word, whatever it makes of it', () => {
    for (const text of ['2 x 400 g tins of tomatoes', '1 (400 g) tin of tomatoes', 'about 500 g of clams, well washed', '5 large potatoes, peeled and cut', '1 chávena de chá de arroz', '10 cm piece of ginger'])
      expect(plain(say(read(text)).text)).toBe(text);
  });
});

describe('somebody who cooks for more or for fewer', () => {
  it('gets amounts that a person would write', () => {
    expect(times('200 g flour', 2)).toBe('400 g flour');
    expect(times('250 g flour', 1 / 3)).toBe('85 g flour');
    expect(times('500 g de batatas', 2.5)).toBe('1,25 kg de batatas');
    expect(times('500 g potatoes', 2.5)).toBe('1.25 kg potatoes');
    expect(times('1 cup sugar', 1 / 2)).toBe('½ cup sugar');
    expect(times('1 cup sugar', 0.4999)).toBe('½ cup sugar');
    expect(times('1 tbsp olive oil', 1 / 3)).toBe('1 tsp olive oil');
    expect(times('1 tsp salt', 3)).toBe('1 tbsp salt');
    expect(times('1 cup milk', 1 / 8)).toBe('2 tbsp milk');
    expect(times('1 colher de sopa de azeite', 2)).toBe('2 colheres de sopa de azeite');
    expect(times('1/8 tsp salt', 1 / 2)).toBe('1 pinch salt');
    expect(times('1.5 l water', 1 / 2)).toBe('750 ml water');
    expect(times('3–4 cloves of garlic', 2)).toBe('6–8 cloves of garlic');
    expect(times('1 clove of garlic', 2)).toBe('2 cloves of garlic');
    expect(times('Flour: 200 g', 2)).toBe('Flour: 400 g');
    expect(times('juice of 1 lemon', 2)).toBe('juice of 2 lemons');
  });

  it('gets one onion, and two onions', () => {
    expect(times('1 onion, chopped', 2)).toBe('2 onions, chopped');
    expect(times('2 large potatoes', 1 / 2)).toBe('1 large potato');
    expect(times('1 cebola grande, picada', 2)).toBe('2 cebolas grandes, picada');
    expect(times('2 limões', 1 / 2)).toBe('1 limão');
    expect(times('1 onion', 1 / 2)).toBe('½ onion');
    expect(times('1 kohlrabi', 2)).toBe('2 kohlrabi');
  });

  it('never gets a part of an egg without a word about it', () => {
    const egg = (n: number) => say(read('3 eggs'), n);
    expect(egg(1 / 2)).toMatchObject({ text: '2 eggs', note: '1½ by the sums: beat the last one, and only use part of it.' });
    expect(egg(1 / 6)).toMatchObject({ text: '1 egg', note: '½ by the sums: beat it, and leave the rest.' });
    expect(egg(2)).toMatchObject({ text: '6 eggs', note: '' });
    expect(times('1 bay leaf', 1 / 2)).toBe('1 bay leaf');
    expect(times('1 cinnamon stick', 1.4)).toBe('1 cinnamon stick');
  });

  it('does not get two amounts of which one is wrong', () => {
    expect(times('400 g (14 oz) tinned tomatoes', 2)).toBe('800 g tinned tomatoes');
    expect(times('400g/14oz flour', 2)).toBe('800 g flour');
    expect(times('2 x 400 g tins of tomatoes', 2)).toBe('4 x 400 g tins of tomatoes');
  });
});

describe('grams and cups', () => {
  it('only become each other when somebody has weighed it', () => {
    expect(times('1 cup flour', 1, 'metric')).toBe('about 125 g flour');
    expect(times('250 g flour', 1, 'cups')).toBe('about 2 cups flour');
    expect(times('200 g de açúcar', 1, 'cups')).toBe('cerca de 1 cup de açúcar');
    // Nobody has told me how much a cup of these weighs.
    expect(times('1 cup lentils', 1, 'metric')).toBe('240 ml lentils');
    expect(times('100 g lentils', 1, 'cups')).toBe('3½ oz lentils');
  });

  it('go both ways without a guess when it is only another unit', () => {
    expect(times('1 cup milk', 1, 'metric')).toBe('240 ml milk');
    expect(times('1 lb potatoes', 1, 'metric')).toBe('450 g potatoes');
    expect(times('1 kg potatoes', 1, 'cups')).toBe('2¼ lb potatoes');
    expect(times('500 ml milk', 1, 'cups')).toBe('2 cups milk');
    expect(times('1 tsp salt', 1, 'metric')).toBe('1 tsp salt');
    expect(times('2 eggs', 1, 'cups')).toBe('2 eggs');
    expect(times('200 g rice', 1, 'metric')).toBe('200 g rice');
  });

  it('say where that is from, for things that have a name in here', () => {
    const ids = new Set(GOODS.map((g) => g.id));
    for (const [id, [grams, from]] of Object.entries(CUP)) {
      expect(ids.has(id), id).toBe(true);
      // Honey is the heaviest thing in a cupboard, and nothing in a cup is lighter than oats.
      expect(grams).toBeGreaterThan(80);
      expect(grams).toBeLessThan(340);
      expect(from).toBeGreaterThan(100_000);
    }
  });
});

describe('numbers', () => {
  it('are never further off than somebody could measure', () => {
    for (let n = 0.13; n < 40; n += 0.0137) expect(Math.abs(parted(n).n - n), String(n)).toBeLessThanOrEqual(n < 4 ? 0.126 : n < 10 ? 0.251 : 0.501);
    for (const n of [7, 33.3, 48, 187.5, 333, 999, 1240, 2870]) {
      const { n: got, unit } = figure(n, read('1 g x').unit, 'en');
      expect(Math.abs((got * unit!.size) / n - 1), String(n)).toBeLessThan(0.025);
    }
  });
  it('never come out as nothing', () => {
    for (const text of ['1 g yeast', '1 ml vanilla', '1 tsp salt', '1 onion', '1 cup flour', '1 tin beans', '1 oz butter', '1 dl de leite', '1 cl de rum'])
      for (const way of ['as', 'metric', 'cups'] as const) expect(times(text, 1 / 12, way), `${text}, ${way}`).not.toMatch(/^(0 |NaN|\s)/);
  });
});

describe('a thing by its name', () => {
  it('is the same in both languages, and however it gets cut', () => {
    expect([idOf('onions, finely chopped'), idOf('cebola picada'), idOf('cebolas grandes'), idOf('large onion')]).toEqual(['onion', 'onion', 'onion', 'onion']);
    expect([idOf('azeite'), idOf('extra virgin olive oil'), idOf('olive oil')]).toEqual(['olive oil', 'olive oil', 'olive oil']);
    expect([idOf('x 400 g tins of tomatoes'), idOf('(400 g) tins tomatoes'), idOf('chopped tomatoes')]).toEqual(['chopped tomatoes', 'chopped tomatoes', 'chopped tomatoes']);
    expect(idOf('tomatoes, chopped')).toBe('tomato');
  });
  it('is not taken for something else that sounds like it', () => {
    expect(idOf('coconut milk')).not.toBe(idOf('milk'));
    expect(idOf('sweet potatoes')).not.toBe(idOf('potatoes'));
    expect(idOf('tomato paste')).not.toBe(idOf('tomatoes'));
    expect(core('peanut butter')).toBe('peanut butter');
    expect(idOf('peanut butter')).not.toBe('butter');
  });
  it('lies where it does in a shop', () => {
    expect([aisleOf('potatoes, peeled'), aisleOf('bacalhau demolhado'), aisleOf('semi-skimmed milk'), aisleOf('red kidney beans'), aisleOf('candles')]).toEqual(['greens', 'fish', 'dairy', 'tins', 'rest']);
  });
});
