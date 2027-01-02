import { beforeEach, describe, expect, it, vi } from 'vitest';
import { read } from '../sums/read';
import { needs, waits } from '../sums/times';
import { aisleOf } from '../sums/words';
import { HOUSE } from './house';
import { found, fromText, plainly, written } from './ld';
import { fits, hours, idFor, type Recipe, tidy } from './recipe';

const mine: Recipe = { id: 'soup', title: 'My “soup” & more', serves: 3, makes: 'bowls', minutes: 75, lines: ['1 onion', 'salt to taste', 'a secret'], steps: ['Cut the onion.', 'Simmer for 20 minutes.'], note: 'Two lines.\nReally.', source: 'My neighbour', words: ['soup', 'quick'], changed: 5 };
const bare = ({ id: _, changed: __, ...rest }: Recipe) => rest;

describe('a recipe in a file', () => {
  it('comes back the way it was, one or all of them', () => {
    expect(found(written([mine])).map(bare)).toEqual([bare(mine)]);
    const all = [mine, ...HOUSE.map((h) => tidy({ ...h }))];
    expect(found(written(all)).map(bare)).toEqual(all.map(bare));
  });
  it('is one that others can read', () => {
    const it = JSON.parse(written([mine]));
    expect(it).toMatchObject({ '@context': 'https://schema.org', '@type': 'Recipe', name: mine.title, recipeIngredient: mine.lines, totalTime: 'PT75M' });
    expect(it.recipeInstructions[0]).toEqual({ '@type': 'HowToStep', text: 'Cut the onion.' });
  });
  it('can be a whole page somebody has saved', () => {
    const page = `<!doctype html><html><head><script type="application/ld+json">{"@type":"Organization"}</script>
      <script data-x="1" type='application/ld+json'>{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Recipe","NewsArticle"],"name":"Ma&ccedil;&atilde; &amp;amp; p&atilde;o","recipeYield":["4","4 servings"],"prepTime":"PT15M","cookTime":"PT1H",
      "recipeIngredient":["&frac12; kg flour","2 <b>eggs</b>"],"author":{"@type":"Person","name":"Ana"},"keywords":"cake, apple",
      "recipeInstructions":[{"@type":"HowToSection","name":"Dough","itemListElement":[{"@type":"HowToStep","text":"Mix.\nKnead."},{"@type":"HowToStep","name":"Rest."}]},{"@type":"HowToStep","text":"<p>Bake.</p>"}]}]}</script></head><body><div>Buy things</div></body></html>`;
    expect(found(page).map(bare)).toEqual([{ title: 'Maçã & pão', serves: 4, makes: 'people', minutes: 75, lines: ['½ kg flour', '2 eggs'], steps: ['Dough: Mix. Knead.', 'Rest.', 'Bake.'], note: '', source: 'Ana', words: ['cake', 'apple'] }]);
  });
  it('is nothing at all if there is no recipe in it', () => {
    for (const text of ['', '   ', '{}', '{"@type":"Person"}', '[1,2]', '<html><body>Hello</body></html>', '<script type="application/ld+json">{broken</script>']) expect(found(text), text).toEqual([]);
  });
});

describe('a recipe somebody has pasted', () => {
  it('has its parts in the right places', () => {
    expect(bare(fromText('Caldo verde\nPara 4 pessoas\nTempo: 40 minutos\n\nIngredientes:\n- 500 g de batatas\n- 1 cebola\n\nPreparação\n1. Coza as batatas.\n2) Junte a couve.\n\nFonte: a avó'))).toEqual({
      title: 'Caldo verde', serves: 4, makes: 'people', minutes: 40, lines: ['500 g de batatas', '1 cebola'], steps: ['Coza as batatas.', 'Junte a couve.'], note: '', source: 'a avó', words: [],
    });
  });
  it('needs no headings', () => {
    expect(fromText('Pancakes\n2 eggs\n200 g flour\nsalt\nMix everything and fry it.\nEat.')).toMatchObject({ title: 'Pancakes', lines: ['2 eggs', '200 g flour', 'salt'], steps: ['Mix everything and fry it.', 'Eat.'] });
  });
  it('comes back from a message the way it was', () => {
    expect(bare(fromText(plainly(mine)))).toEqual(bare({ ...mine, words: [] }));
  });
  it('loses nothing, whatever it is', () => {
    const text = 'Dear Ana\nhere is what you wanted\n3 eggs\nsomething else entirely\n!!!\nIngredients\nblue things\nMethod\nDo it.';
    const it = fromText(text);
    const all = [it.title, ...it.lines, ...it.steps, it.note].join('\n');
    for (const line of text.split('\n').filter((l) => !/^(Ingredients|Method)$/.test(l))) expect(all).toContain(line);
  });
});

describe('the recipes that came with the house', () => {
  it('can be read, scaled and bought by the house itself', () => {
    expect(HOUSE).toHaveLength(6);
    expect(new Set(HOUSE.map((h) => h.id)).size).toBe(6);
    for (const h of HOUSE) {
      for (const line of h.lines) {
        expect(aisleOf(read(line).what) === 'rest', `${h.title}: ${line}`).toBe(/water/.test(line));
      }
      expect(h.lines.filter((l) => read(l).from === null).length, h.title).toBeLessThanOrEqual(2);
    }
  });
  it('say where they are from, and somebody official says that they are safe', () => {
    for (const h of HOUSE) {
      expect(h.from.length, h.title).toBeGreaterThanOrEqual(2);
      for (const [, url] of [...h.from, ...h.safe]) expect(new URL(url).protocol).toBe('https:');
    }
    for (const h of HOUSE.filter((h) => /\b(eggs?|clams|chicken|rice)\b/.test(h.lines.join(' ')))) expect(h.safe.length, h.title).toBeGreaterThan(0);
    expect(HOUSE.find((h) => h.id === 'frango-assado')!.steps.join(' ')).toContain('74 °C');
  });
  it('need every ingredient in some step, and have something to wait for', () => {
    for (const h of HOUSE) {
      const used = new Set(h.steps.flatMap((s) => needs(s, h.lines)));
      expect(h.lines.filter((_, i) => !used.has(i)), h.title).toEqual([]);
      const long = h.steps.flatMap(waits).reduce((sum, w) => sum + w.from, 0) / 60;
      expect(long, h.title).toBeGreaterThan(0);
      expect(long, h.title).toBeLessThan(h.minutes);
    }
  });
});

describe('a recipe', () => {
  it('never breaks the page, whatever comes in', () => {
    expect(tidy({ title: 5, serves: 'many', lines: 'no', steps: [null, ' a  b ', {}], words: ['A', 'a'], changed: NaN })).toEqual({ id: '', title: '5', serves: 4, makes: 'people', minutes: 0, lines: [], steps: ['a b'], note: '', source: '', words: ['a'], changed: 0 });
  });
  it('gets an address nobody else has', () => {
    expect(idFor('Bolo de maçã!', () => false)).toBe('bolo-de-maca');
    expect(idFor('Bolo', (id) => id === 'bolo')).toBe('bolo-2');
    expect(idFor('???', () => false)).toBe('recipe');
    // That is where somebody writes one down.
    expect(idFor('New', () => false)).toBe('new-2');
  });
  it('can be found by what is in it, without accents', () => {
    expect(fits(HOUSE[0]!, 'chourico SOUP')).toBe(true);
    expect(fits(HOUSE[0]!, 'chocolate')).toBe(false);
    expect(hours(105)).toBe('1 h 45 min');
    expect(hours(60)).toBe('1 h');
  });
});

describe('the recipe box', () => {
  beforeEach(() => {
    const shelf = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => shelf.set(k, v) });
    vi.resetModules();
  });
  it('keeps what somebody writes, and gives back what somebody throws away', async () => {
    const box = await import('./box');
    const it = box.write({ ...mine, id: '' });
    expect(it.id).toBe('my-soup-more');
    expect(box.recipe(it.id)!.title).toBe(mine.title);
    expect(box.search('secret').map((r) => r.id)).toEqual([it.id]);
    box.throwAway(it.id);
    expect(box.recipe(it.id)).toBeUndefined();
    expect(box.bin().map((r) => r.id)).toEqual([it.id]);
    box.back(it.id);
    expect(box.recipe(it.id)!.lines).toEqual(mine.lines);
    expect(box.bin()).toEqual([]);
  });
  it('has the recipes of the house, and never loses them', async () => {
    const box = await import('./box');
    expect(box.all()).toHaveLength(6);
    const soup = box.recipe('caldo-verde')!;
    box.write({ ...soup, serves: 2 });
    expect(box.all()).toHaveLength(6);
    expect(box.recipe('caldo-verde')!.serves).toBe(2);
    box.throwAway('caldo-verde');
    expect(box.recipe('caldo-verde')!.serves).toBe(6);
  });
});
