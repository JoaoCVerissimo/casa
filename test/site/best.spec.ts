import type { Page } from '@playwright/test';
import { solve } from '../../src/games/patience/solve';
import { dayOf, dealOfDay } from '../../src/games/patience/today';
import { clear } from '../pool';
import { onlyAsks, REAL } from './house';
import { expect, PATIENT, SILENCE, test } from './kit';

/** The lists of the best in the games room. The house at home plays everything again, the way the real one does. There, nobody in here gets on a list, see `onlyAsks`. */
const sheet = (page: Page) => page.locator('[data-games].here');
const list = (page: Page) => sheet(page).locator('.best');
const says = (page: Page) => list(page).getByRole('status');
const sign = async (page: Page, name: string) => {
  await list(page).getByLabel('Your three letters').fill(name);
  await list(page).getByRole('button', { name: 'Put me on it' }).click();
};
/** Somebody has cleared the table, and gone away before they could tell anybody. */
const cleared = (page: Page, strokes: string[], shots = strokes.length) =>
  page.addInitScript((kept) => localStorage.getItem('games:pool') ?? localStorage.setItem('games:pool', kept), JSON.stringify({ balls: [[0, 0.3, 0.1]], shots, best: shots, over: true, strokes }));

test.describe('the list of the best', () => {
  test('in pool takes three letters from whoever has cleared the table', async ({ visit, page }) => {
    const strokes = clear(0.0113);
    await cleared(page, strokes);
    await visit('games/pool/');
    await expect(sheet(page).getByRole('status').first()).toHaveText(`The table is empty after ${strokes.length} shots.`);
    await expect(says(page)).toHaveText(/^That is good enough for number \d+\.$/);
    await sign(page, 'wtf');
    await expect(list(page).getByRole('alert')).toHaveText('Other letters, please.');
    await sign(page, 'a1na');
    await expect(says(page)).toHaveText(/^You are number \d+\.$/);
    await expect(list(page).locator('[aria-current]')).toHaveText(`ANA ${strokes.length}`);
    await expect(list(page).getByRole('alert')).toBeHidden();
    // Nobody has to do that twice.
    await page.reload();
    await expect(says(page)).toHaveText(/^You are number \d+\.$/);
    await expect(list(page).getByRole('button')).toBeHidden();
    // And a table for two has no list.
    await sheet(page).getByRole('button', { name: 'Play with somebody' }).click();
    await expect(list(page)).toBeHidden();
  });

  test('does not believe whoever only says so', async ({ visit, page }) => {
    await cleared(page, clear(0.0113).slice(3), 12);
    await visit('games/pool/');
    await sign(page, 'EVA');
    await expect(list(page).getByRole('alert')).toHaveText('I have played it again, and it came out differently. So it cannot go on the list.');
    await expect(list(page).getByRole('listitem').filter({ hasText: 'EVA' })).toHaveCount(0);
  });

  test('never has anybody on it who is only made up for a round through the real house', { tag: '@core' }, async ({ visit, page, request }) => {
    test.skip(REAL, 'Somebody real may have the same three letters.');
    await onlyAsks(page.context());
    const strokes = clear(0.0113);
    await cleared(page, strokes);
    await visit('games/pool/');
    await sign(page, 'ZOE');
    await expect(list(page).locator('[aria-current]')).toHaveText(`ZOE ${strokes.length}`);
    await page.reload();
    await expect(says(page)).toHaveText('You are number 1.');
    expect(await (await request.get('/api/scores/?board=pool')).text()).not.toContain('ZOE');
  });

  test('of the day is for the same cards everybody has', { tag: '@core' }, async ({ visit, page }) => {
    const day = dayOf(Date.now());
    const moves = solve(dealOfDay(day), 400_000)!;
    // All of it is done, apart from the last card.
    await page.addInitScript((kept) => localStorage.getItem('games:patience-today') ?? localStorage.setItem('games:patience-today', kept), JSON.stringify({ day, moves: moves.slice(0, -1).map((m) => [m.from, m.to, m.many]) }));
    await visit('games/patience/', { hash: 'today' });
    const cards = sheet(page).getByRole('group', { name: 'Which cards' });
    await expect(cards.getByLabel('The cards of the day')).toBeChecked();
    await sheet(page).getByRole('button', { name: 'Put the rest home' }).click();
    await expect(sheet(page).getByRole('status').first()).toContainText(`You have won, with ${moves.length} moves.`, { timeout: 10_000 * PATIENT });
    await sign(page, 'RUI');
    await expect(list(page).locator('[aria-current]')).toHaveText(`RUI ${moves.length}`);
    // The other game is still there, and it has no list.
    await cards.getByLabel('My own').check();
    await expect(sheet(page).locator('.figures dd').first()).toHaveText('0');
    await expect(list(page)).toBeHidden();
    await cards.getByLabel('The cards of the day').check();
    await expect(sheet(page).locator('.figures dd').first()).toHaveText(String(moves.length));
    await expect(list(page).getByRole('listitem').filter({ hasText: 'RUI' })).toBeVisible();
  });

  test('in pinball comes out the same when the house plays it again', async ({ visit }) => {
    test.setTimeout(150_000 * PATIENT);
    const page = await visit('games/pinball/');
    await sheet(page).getByRole('button', { name: 'Play', exact: true }).click();
    const news = sheet(page).getByRole('status').first();
    let flips = 0;
    await expect.poll(async () => {
      const now = (await news.textContent())!;
      if (/^(Ball \d|The same ball)/.test(now)) {
        await page.keyboard.down('Space');
        await page.waitForTimeout(700 * PATIENT);
        await page.keyboard.up('Space');
      } else if (flips++ < 25) await page.keyboard.press(flips % 2 ? 'ArrowLeft' : 'ArrowRight', { delay: 70 });
      return now;
    }, { timeout: 140_000 * PATIENT, intervals: [150] }).toContain('That was the last ball.');
    const points = await sheet(page).locator('.figures dd').first().textContent();
    await sign(page, 'TOM');
    await expect(list(page).locator('[aria-current]')).toHaveText(`TOM ${points}`, { timeout: 15_000 * PATIENT });
  });

  test('is not there without a server, and nobody misses it', async ({ visit, page }) => {
    await cleared(page, clear(0.0113));
    await page.route('**/api/scores/**', (route) => route.fulfill({ json: { why: 'closed' } }));
    await visit('games/pool/');
    await expect(sheet(page).getByRole('button', { name: 'New game' })).toBeVisible();
    await expect(list(page)).toBeHidden();
    await page.route('**/api/scores/**', (route) => route.abort());
    await visit('games/pinball/', { fine: SILENCE });
    await expect(sheet(page).getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await expect(list(page)).toBeHidden();
  });
});
