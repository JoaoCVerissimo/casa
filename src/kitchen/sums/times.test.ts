import { describe, expect, it } from 'vitest';
import { advice, needs, waits } from './times';

const found = (step: string) => waits(step).map(({ at, end, from, to, name }) => [step.slice(at, end), from / 60, to && to / 60, name]);

describe('a step of a recipe', () => {
  it('says how long something takes, in English', () => {
    expect(found('Simmer for 20 minutes.')).toEqual([['20 minutes', 20, null, 'Simmer']]);
    expect(found('Bake for 35–40 min, then rest for 10 minutes.')).toEqual([['35–40 min', 35, 40, 'Bake'], ['10 minutes', 10, null, 'Rest']]);
    expect(found('Roast for 1 hour 20 minutes')).toEqual([['1 hour 20 minutes', 80, null, 'Roast']]);
    expect(found('Leave to soak for half an hour')).toEqual([['half an hour', 30, null, 'Soak']]);
    expect(found('Boil for an hour and a half')).toEqual([['an hour and a half', 90, null, 'Boil']]);
    expect(found('Fry for 30 seconds')).toEqual([['30 seconds', 0.5, null, 'Fry']]);
    expect(found('Cook 20 to 25 minutes')).toEqual([['20 to 25 minutes', 20, 25, 'Cook']]);
    expect(found('Chill for 2 hours')).toEqual([['2 hours', 120, null, 'Chill']]);
  });
  it('says it in Portuguese as well', () => {
    expect(found('Deixe cozer durante 20 minutos.')).toEqual([['20 minutos', 20, null, 'Cook']]);
    expect(found('Leve ao forno 1h30.')).toEqual([['1h30', 90, null, 'Bake']]);
    expect(found('Ferva uma hora e meia')).toEqual([['uma hora e meia', 90, null, 'Boil']]);
    expect(found('Deixe repousar meia hora')).toEqual([['meia hora', 30, null, 'Rest']]);
    expect(found('Coza 1 hora e 15 minutos')).toEqual([['1 hora e 15 minutos', 75, null, 'Cook']]);
    expect(found('Refogue vinte minutos')).toEqual([['vinte minutos', 20, null, 'Fry']]);
  });
  it('does not ring for what nobody waits for', () => {
    for (const step of ['Stir every 5 minutes.', 'Put it into the fridge within 2 hours.', 'Add 2 handfuls of kale.', 'Heat to 180 °C.', 'Mexa a cada 5 minutos.', 'Use 250 ml', 'a few minutes', 'Cut it into 3 cm pieces'])
      expect(found(step), step).toEqual([]);
  });
  it('says what one needs for it', () => {
    const lines = ['600 g potatoes', '1 onion', '2 cloves of garlic', '1.5 l water', '250 g kale, in thin strips', '1 chouriço', '3 tbsp olive oil', 'salt'];
    expect(needs('Put the potatoes, the onion and the garlic into the water.', lines)).toEqual([0, 1, 2, 3]);
    expect(needs('Add the kale and the oil.', lines)).toEqual([4, 6]);
    expect(needs('Salt it, and serve.', lines)).toEqual([7]);
    expect(needs('Wait.', lines)).toEqual([]);
    expect(needs('Junte as batatas e o azeite.', lines)).toEqual([0, 6]);
  });
});

describe('somebody who makes more of it', () => {
  const cake = { lines: ['3 eggs', '2 tsp baking powder'], steps: ['Pour it into a 22 cm ring tin.', 'Bake for 40 minutes.'] };
  const soup = { lines: ['1 tsp salt'], steps: ['Bring to the boil.'] };
  it('hears about the tin', () => {
    expect(advice(cake, 2)[0]).toContain('about 31 cm instead of 22');
    expect(advice(cake, 0.5)[0]).toContain('about 16 cm instead of 22');
  });
  it('hears about the pot and the salt', () => {
    expect(advice(soup, 2)).toEqual([expect.stringContaining('longer to come to the boil'), expect.stringContaining('less salt')]);
    expect(advice(soup, 0.5)).toHaveLength(1);
  });
  it('hears nothing if it is about the same', () => {
    expect(advice(cake, 1)).toEqual([]);
    expect(advice(soup, 1.1)).toEqual([]);
  });
});
