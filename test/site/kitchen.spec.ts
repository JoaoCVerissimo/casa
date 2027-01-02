import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { hear, listen } from './ear';
import { text } from './files';
import { address, expect, land, PATIENT, saves, tab, test, touch } from './kit';

/** The kitchen: the box with the recipes, the shopping list, and everything that rings. */

const sheet = (page: Page, id: 'recipes' | 'list' | 'timers') => page.locator(`[data-kitchen="${id}"]`);
const box = (page: Page) => sheet(page, 'recipes');
const press = (page: Page, name: string) => page.locator('.place.here').getByRole('button', { name, exact: true }).click();
/** What is needed, line by line, with ordinary spaces. */
const lines = async (page: Page) => (await box(page).locator('[data-lines] li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const cook = (page: Page) => page.getByRole('dialog', { name: 'Cooking along' });
const due = (page: Page) => page.locator('[data-kitchen-due]');
/** Whatever somebody has done before they come here. */
const has = (page: Page, all: Record<string, unknown>) => page.addInitScript((all) => {
  for (const [name, value] of Object.entries(all)) if (!localStorage.getItem(name)) localStorage.setItem(name, JSON.stringify(value));
}, all);
const keeps = (page: Page, name: string) => page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? 'null') as Record<string, Record<string, unknown>> | null, name);
/** A timer that somebody has started before. It is over in so many seconds. */
const starts = (page: Page, name: string, seconds: number) => page.addInitScript(([name, seconds]) => {
  if (!localStorage.getItem('kitchen:timers')) localStorage.setItem('kitchen:timers', JSON.stringify({ all: { a: { name, of: '', long: 60_000, ends: Date.now() + seconds * 1000, left: 0, at: 1 } } }));
}, [name, seconds] as const);

test.describe('the recipe box', () => {
  test('is on the table, and has a recipe in it for any number of people', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('kitchen/');
    await touch(page, 'kitchen/recipes');
    await land(page, 'kitchen/recipes');
    expect(address(page)).toBe('/kitchen/recipes/');
    await box(page).getByRole('link', { name: /Caldo verde/ }).click();
    await expect(page).toHaveURL(/#caldo-verde$/);
    await expect(box(page).getByRole('heading', { name: 'Caldo verde' })).toBeFocused();
    expect((await lines(page)).slice(0, 4)).toEqual(['600 g floury potatoes, peeled', '1 onion', '2 cloves of garlic', '1.5 l water']);
    for (let i = 0; i < 3; i++) await press(page, 'Fewer');
    expect((await lines(page)).slice(0, 4)).toEqual(['300 g floury potatoes, peeled', '½ onion', '1 clove of garlic', '750 ml water']);
    // Salt has no number, so nobody has divided it.
    expect(await lines(page)).toContain('salt to taste');
    await page.goBack();
    await expect(box(page).getByRole('textbox', { name: 'Find a recipe' })).toBeVisible();
  });

  test('says what else changes when it becomes a lot more', async ({ visit, page }) => {
    await visit('kitchen/recipes/', { hash: 'bolo-de-iogurte' });
    await expect(box(page).getByRole('list', { name: 'What changes' })).toBeHidden();
    for (let i = 0; i < 10; i++) await press(page, 'More');
    await expect(box(page).getByRole('list', { name: 'What changes' })).toContainText(/tin/);
    expect(await lines(page)).toContain('6 eggs');
  });

  test('knows cups, and remembers who wants them', async ({ visit, page }) => {
    await visit('kitchen/recipes/', { hash: 'bolo-de-iogurte' });
    await box(page).getByRole('radio', { name: 'Cups and oz' }).check();
    await expect.poll(async () => (await lines(page)).find((l) => /flour/.test(l))).toMatch(/cups/);
    await visit('kitchen/recipes/', { hash: 'arroz-doce' });
    await expect(box(page).getByRole('radio', { name: 'Cups and oz' })).toBeChecked();
    expect((await lines(page)).find((l) => /sugar/.test(l))).toMatch(/cup/);
  });

  test('takes what somebody writes down, lets them change it, and gives back what they have thrown away', { tag: '@core' }, async ({ visit, page }) => {
    await visit('kitchen/recipes/');
    await press(page, 'Write one down');
    await box(page).getByLabel('What it is called').fill('Açorda da avó');
    await box(page).getByLabel('For how many').fill('2');
    await box(page).getByLabel('Ingredients, one in every line').fill('1/2 kg de pão\n2 colheres de sopa de azeite\n3–4 dentes de alho\nsal q.b.\na little of whatever is there');
    // It says what it has understood before anybody keeps it.
    await expect(box(page).getByRole('list', { name: 'What I make of it' }).getByRole('listitem')).toHaveCount(5);
    await expect(box(page).getByRole('list', { name: 'What I make of it' })).toContainText('0.5 kg');
    await box(page).getByLabel('Steps, one in every line').fill('1. Soak the bread.\n2. Simmer for 10 minutes.');
    await box(page).getByLabel('Words to find it by').fill('bread, grandmother');
    await press(page, 'Keep it');
    await expect(page).toHaveURL(/#acorda-da-avo$/);
    await press(page, 'More');
    await press(page, 'More');
    const four = await lines(page);
    expect(four[0]).toMatch(/^1 kg de pão$/);
    expect(four[2]).toMatch(/^6.8 dentes de alho$/);
    expect(four.slice(3)).toEqual(['sal q.b.', 'a little of whatever is there']);

    await press(page, 'Change it');
    await expect(box(page).getByLabel('Ingredients, one in every line')).toHaveValue(/a little of whatever is there$/);
    await box(page).getByLabel('What it is called').fill('Açorda');
    await press(page, 'Keep it');
    await expect(box(page).getByRole('heading', { name: 'Açorda', exact: true })).toBeVisible();

    // It is still there the next time, and can be found.
    await visit('kitchen/recipes/');
    await box(page).getByRole('textbox', { name: 'Find a recipe' }).fill('grandmother');
    await expect(box(page).locator('[data-cards] li')).toHaveCount(1);
    await box(page).getByRole('link', { name: /Açorda/ }).click();
    await press(page, 'Throw it away');
    await expect(box(page).getByRole('link', { name: /Açorda/ })).toHaveCount(0);
    await box(page).getByText('Thrown away (1)').click();
    await press(page, 'Take it back');
    await box(page).getByRole('textbox', { name: 'Find a recipe' }).fill('');
    await expect(box(page).getByRole('link', { name: /Açorda/ })).toBeVisible();
  });

  test('wants a name, and does not lose the rest for that', async ({ visit, page }) => {
    await visit('kitchen/recipes/', { hash: 'new' });
    await box(page).getByLabel('Ingredients, one in every line').fill('1 egg');
    await press(page, 'Keep it');
    await expect(box(page).getByRole('alert')).toContainText('It needs a name');
    await expect(box(page).getByLabel('What it is called')).toBeFocused();
    await expect(box(page).getByLabel('Ingredients, one in every line')).toHaveValue('1 egg');
  });

  test('lets somebody change one that came with the house, and go back to how it was', async ({ visit, page }) => {
    await visit('kitchen/recipes/', { hash: 'caldo-verde/change' });
    await box(page).getByLabel('Ingredients, one in every line').fill('1 kg potatoes');
    await press(page, 'Keep it');
    expect(await lines(page)).toEqual(['1 kg potatoes']);
    await press(page, 'Back to how it was');
    await expect.poll(async () => (await lines(page)).length).toBeGreaterThan(5);
  });

  test('gives a recipe away as a file, and reads it again', { tag: '@core' }, async ({ visit, friend, page }) => {
    await visit('kitchen/recipes/', { hash: 'frango-assado' });
    const [one] = await saves(page, () => press(page, 'Save as a file'));
    const said = JSON.parse(one!.data.toString()) as Record<string, unknown>;
    expect(JSON.stringify(said)).toContain('"https://schema.org"');
    expect(JSON.stringify(said)).toContain('"recipeIngredient"');
    await box(page).getByRole('link', { name: 'All recipes' }).click();
    await press(page, 'Write one down');
    await box(page).getByLabel('What it is called').fill('Toast');
    await box(page).getByLabel('Ingredients, one in every line').fill('2 slices of bread');
    await press(page, 'Keep it');
    await box(page).getByRole('link', { name: 'All recipes' }).click();
    const [all] = await saves(page, () => press(page, 'Save all in one file'));
    const other = await friend('kitchen/recipes/', { hash: 'bring' });
    await box(other).locator('input[type=file]').setInputFiles({ name: 'recipes.json', mimeType: 'application/json', buffer: readFileSync(all!.path) });
    await expect(box(other).getByText('New in the box: one recipe. You had 6 others already.')).toBeVisible();
  });

  test('finds the recipe in a page that somebody has saved', async ({ visit, page }) => {
    const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name: 'Somebody' }, { '@type': ['Recipe'], name: 'Lentil soup &amp; bread', recipeYield: ['4', '4 servings'], totalTime: 'PT1H5M', recipeIngredient: ['250 g lentils', '1 onion'], recipeInstructions: [{ '@type': 'HowToStep', text: 'Wash the lentils.' }, { '@type': 'HowToStep', text: 'Simmer for 25 minutes.' }] }] };
    await visit('kitchen/recipes/', { hash: 'bring' });
    await box(page).locator('input[type=file]').setInputFiles({ ...text('soup.html', `<!doctype html><title>x</title><script>window.stolen = true</script><script type="application/ld+json">${JSON.stringify(ld)}</script><p>Hello`), mimeType: 'text/html' });
    // Nobody keeps something they have not seen.
    await expect(box(page).getByRole('heading', { name: 'Is that right?' })).toBeVisible();
    await expect(box(page).getByLabel('What it is called')).toHaveValue('Lentil soup & bread');
    await expect(box(page).getByLabel('For how many')).toHaveValue('4');
    await expect(box(page).getByLabel('Minutes')).toHaveValue('65');
    await expect(box(page).getByLabel('Steps, one in every line')).toHaveValue('Wash the lentils.\nSimmer for 25 minutes.');
    expect(await page.evaluate(() => 'stolen' in window)).toBe(false);
    await press(page, 'Keep it');
    await expect(box(page).getByRole('heading', { name: 'Lentil soup & bread' })).toBeVisible();
    await visit('kitchen/recipes/', { hash: 'bring' });
    await box(page).getByRole('textbox', { name: 'A recipe as text' }).fill('   ');
    await press(page, 'Read it');
    await expect(box(page).getByText(/I can’t find a recipe in that/)).toBeVisible();
  });
});

test.describe('cooking along', () => {
  test('shows one step at a time, with what it needs, and starts the timer in it', { tag: '@core' }, async ({ visit, page }) => {
    await page.addInitScript(() => {
      const calls: string[] = [];
      Object.assign(window, { lamp: calls });
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
        calls.push('on');
        return Object.assign(new EventTarget(), { released: false, release: async () => void calls.push('off') });
      } } });
    });
    const lamp = () => page.evaluate(() => (window as unknown as { lamp: string[] }).lamp);
    await visit('kitchen/recipes/', { hash: 'caldo-verde' });
    await press(page, 'Cook along');
    await expect(cook(page)).toContainText('Step 1 of 5');
    await expect.poll(lamp).toEqual(['on']);
    await page.keyboard.press('ArrowRight');
    await expect(cook(page)).toContainText('Step 2 of 5');
    await expect(cook(page).getByRole('list', { name: 'What you need for this' })).toContainText('600 g');
    await cook(page).getByRole('button', { name: /^20 minutes\. Start a timer/ }).click();
    const row = cook(page).getByRole('list', { name: 'Timers' }).getByRole('listitem');
    await expect(row).toContainText('Simmer');
    await expect(row.getByRole('timer')).toHaveText(/^(20:00|19:5\d)$/);
    // It waits when somebody asks it to, and then it stays where it is.
    await row.getByRole('button', { name: 'Wait' }).click();
    const held = await row.getByRole('timer').textContent();
    await page.waitForTimeout(1300);
    expect(await row.getByRole('timer').textContent()).toBe(held);
    await row.getByRole('button', { name: 'Go on' }).click();
    // Escape puts the dialog away, and not the recipe behind it.
    await page.keyboard.press('Escape');
    await expect(cook(page)).toBeHidden();
    await expect(page.locator('.casa')).toHaveAttribute('data-here', 'kitchen/recipes');
    expect((await lamp()).at(-1)).toBe('off');
    await expect(due(page)).toContainText(/Simmer/);
    // And it knows where somebody was.
    await press(page, 'Go on with step 2');
    await expect(cook(page)).toContainText('Step 2 of 5');
  });

  test('fits onto a phone, with keys for a wet thumb', async ({ visit, page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await visit('kitchen/recipes/', { hash: 'bacalhau-a-bras' });
    expect(await box(page).evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
    await press(page, 'Cook along');
    for (const name of ['Back', 'Next']) {
      const at = (await cook(page).getByRole('button', { name, exact: true }).boundingBox())!;
      expect(at.height).toBeGreaterThan(60);
      expect(at.width).toBeGreaterThan(110);
      expect(at.y + at.height).toBeLessThanOrEqual(568);
    }
    expect(await cook(page).evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('the timers', () => {
  test('run side by side, and each has a name', { tag: '@core' }, async ({ visit, page }) => {
    await visit('kitchen/timers/');
    const it = sheet(page, 'timers');
    await it.getByRole('button', { name: '10 min', exact: true }).click();
    await it.getByLabel('How long').fill('1:30:00');
    await it.getByLabel('What for').fill('Chicken');
    await it.getByLabel('What for').press('Enter');
    const rows = it.getByRole('list', { name: 'Timers' }).getByRole('listitem');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('10 minutes');
    await expect(rows.nth(1)).toContainText('Chicken');
    await expect(rows.nth(1).getByRole('timer')).toHaveText(/^(1:30:00|1:29:5\d)$/);
    await rows.nth(0).getByRole('button', { name: 'One minute more' }).click();
    await expect(rows.nth(0).getByRole('timer')).toHaveText(/^(11:00|10:5\d)$/);
    await it.getByLabel('How long').fill('soon');
    await press(page, 'Start');
    await expect(it.getByRole('alert')).toContainText('How long?');
    await rows.nth(0).getByRole('button', { name: 'Remove' }).click();
    await expect(rows).toHaveCount(1);
  });

  test('ring in every room, until somebody has heard it', { tag: '@core' }, async ({ visit, page }) => {
    await starts(page, 'Potatoes', 4);
    await visit('study/');
    await expect(due(page)).toContainText('Potatoes');
    await expect(due(page)).toContainText('Potatoes: time is up', { timeout: 12_000 * PATIENT });
    await expect(page).toHaveTitle('Potatoes: time is up');
    await expect(page.getByRole('alert').filter({ hasText: 'Potatoes' })).toHaveText('Potatoes: time is up');
    await due(page).getByRole('button', { name: 'Stop' }).click();
    await expect(due(page)).toBeHidden();
    await expect(page).toHaveTitle(/study/i);
    expect((await keeps(page, 'kitchen:timers'))!.all).toEqual({});
  });

  test('are right even if nobody was there when it was time', async ({ visit, page }) => {
    await starts(page, 'Eggs', -65);
    await visit('kitchen/timers/');
    const row = sheet(page, 'timers').getByRole('list', { name: 'Timers' }).getByRole('listitem');
    await expect(row.getByRole('timer')).toHaveText(/^\+1:\d\d$/);
    // Safari forgets a press if the word under it changes, and it counts as a change to write the same word again.
    const stop = row.getByRole('button', { name: 'Stop' });
    const word = await stop.evaluateHandle((key) => key.firstChild);
    await expect(row.getByRole('timer')).not.toHaveText((await row.getByRole('timer').textContent())!);
    expect(await stop.evaluate((key, before) => key.firstChild === before, word)).toBe(true);
    await stop.click();
    await expect(row).toHaveCount(0);
  });

  test('can be heard, and not when somebody wants it quiet', { tag: '@heard' }, async ({ visit, page }) => {
    await listen(page);
    await visit('kitchen/timers/');
    const it = sheet(page, 'timers');
    const loud = async () => {
      const heard = await hear(page, 5, async () => {
        await it.getByLabel('How long').fill('0:02');
        await it.getByLabel('How long').press('Enter');
      });
      await it.getByRole('button', { name: 'Stop' }).click();
      return heard.data.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
    };
    expect(await loud()).toBeGreaterThan(0.05);
    await it.getByLabel('Let it ring').uncheck();
    expect(await loud()).toBeLessThan(0.001);
  });
});

test.describe('the shopping list', () => {
  const list = (page: Page) => sheet(page, 'list');
  const rows = async (page: Page) => (await list(page).locator('[data-aisles] li').allInnerTexts()).map((t) => t.trim().split('\n')[0]!.replace(/\s+/g, ' '));

  test('adds up what several recipes need, in the order of a shop', { tag: '@core' }, async ({ visit, page }) => {
    await visit('kitchen/recipes/', { hash: 'caldo-verde' });
    await press(page, 'Onto the shopping list');
    await expect(box(page).getByText('It is on the shopping list, for 6 people.')).toBeVisible();
    await box(page).getByRole('link', { name: 'the shopping list' }).click();
    await land(page, 'kitchen/list');
    await list(page).getByLabel('Put a recipe on the list').selectOption({ label: 'Bacalhau à Brás' });
    // Three spoons of oil here and three there, and onions in both.
    await expect.poll(() => rows(page)).toEqual(expect.arrayContaining(['3 onions', '600 g potatoes', '6 eggs']));
    expect((await rows(page)).filter((t) => /olive oil/.test(t))).toHaveLength(1);
    // Nobody has to buy water.
    expect((await rows(page)).filter((t) => /water/.test(t))).toEqual([]);

    await list(page).getByRole('textbox', { name: 'Something else' }).fill('Candles');
    await list(page).getByRole('textbox', { name: 'Something else' }).press('Enter');
    await expect.poll(async () => (await rows(page)).at(-1)).toMatch(/^Candles/);
    const eggs = list(page).getByRole('checkbox', { name: /eggs/ });
    // With the keyboard, because in Safari a click leaves the focus where it was. The list is written anew, and it has to stay.
    await eggs.press('Space');
    await expect(eggs).toBeChecked();
    await expect(eggs).toBeFocused();
    // For more people six eggs are not enough, so somebody has to go back.
    await list(page).getByRole('group', { name: 'Bacalhau à Brás: for how many' }).getByRole('button', { name: 'More' }).click();
    await expect(eggs).not.toBeChecked();
    await visit('kitchen/list/');
    await expect.poll(async () => (await rows(page)).length).toBeGreaterThan(8);
  });

  test('can be begun anew, and brought back by whoever did not mean it', async ({ visit, page }) => {
    await has(page, { 'kitchen:list': { recipes: {}, own: { a: { text: 'Milk', at: 1 } }, ticked: {} } });
    await visit('kitchen/list/');
    await press(page, 'Begin a new one');
    await expect(list(page).locator('[data-aisles] li')).toHaveCount(0);
    await press(page, 'I did not mean that');
    await expect(list(page).getByRole('checkbox', { name: 'Milk' })).toBeVisible();
  });

  test('has rows for a thumb on a phone, and nothing sticks out', async ({ visit, page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await has(page, { 'kitchen:list': { recipes: { x: { title: 'Something with a very long name that goes on', serves: 4, base: 4, lines: ['600 g floury potatoes', '1 lemon'] } }, own: {}, ticked: {} } });
    await visit('kitchen/list/');
    for (const row of await list(page).locator('[data-aisles] label').all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await list(page).evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test('everything on the table can be reached with a keyboard', async ({ visit, page }) => {
  await visit('kitchen/');
  const said: string[] = [];
  for (let i = 0; i < 6; i++) {
    await tab(page);
    said.push(await page.evaluate(() => (document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!).trim()));
  }
  expect(said).toEqual(expect.arrayContaining(['The recipe box', 'The shopping list', 'The egg timer']));
});
