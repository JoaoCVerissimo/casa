import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { called, moves, play } from '../../src/games/patience/rules';
import { dayOf, dealOfDay } from '../../src/games/patience/today';
import { expect, land, PATIENT, photo, settled, SILENCE, tab, test, touch } from './kit';
import { binance, GOLD } from './market';
import { NIGHT } from './space';
import { world } from './world';

/** The morning paper on the table in the library. */

const sheet = (page: Page) => page.locator('[data-paper] .sheet');
const story = (page: Page, from: string) => sheet(page).locator(`article[data-from="${from}"]`);
const WAYS = { answers: world, at: NIGHT };
/** Something that is in this browser before anybody comes in. */
const has = (page: Page, what: Record<string, unknown>) => page.addInitScript((what) => Object.entries(what).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), what);

test('every room has a story in it, and each of them leads there', { tag: '@core' }, async ({ visit }) => {
  const page = await visit('', WAYS);
  await touch(page, 'paper');
  await land(page, 'paper');
  await expect(sheet(page).getByRole('heading', { level: 2 })).toHaveText('The Morning Paper');
  await expect(sheet(page).locator('.dateline')).toHaveText(/^Lisbon, Thursday,? 24 December 2026 Late edition Sun up at 07:5\d, and down at 17:\d\d$/);
  await expect(sheet(page).locator('.special')).toContainText('It is Christmas in the library');
  await expect(sheet(page).locator('article h3')).toHaveText([/^Push day/, /^Falcon 9 flies at 02:23$/, /\bace\b|\baces\b/, 'Tokyo and Sydney are open', /./]);
  await expect(story(page, 'planetarium')).toContainText('SpaceX takes A Telescope up from Cape Canaveral SFS, FL, USA. It looks at the stars.');
  await expect(story(page, 'finance').locator('.costs div')).toHaveCount(4);
  await expect(story(page, 'finance').locator('.costs')).toContainText(`Gold, an ounce$${GOLD.toLocaleString('en-US')}.00+1.0%`);
  await story(page, 'gym').getByRole('link').click();
  await land(page, 'gym/workout');
});

test('shows the cards that lie on the table in the games room', async ({ visit }) => {
  const page = await visit('paper/', WAYS);
  const tops = dealOfDay(dayOf(Date.now())).piles.map((p) => called(p.cards.at(-1)!));
  const cards = story(page, 'games').getByRole('img', { name: /^On top lie/ });
  await expect(cards).toHaveAccessibleName(`On top lie the ${tops.slice(0, -1).join(', ')} and ${tops.at(-1)}.`);
  await story(page, 'games').getByRole('link').click();
  await land(page, 'games/patience');
  await expect(page.getByRole('radio', { name: 'The cards of the day' })).toBeChecked();
});

test('knows how far somebody is: with the cards, with a book, and with today’s workout', async ({ visit, page }) => {
  const day = dayOf(Date.now());
  const [first] = moves(dealOfDay(day));
  const then = play(dealOfDay(day), first!).piles.flatMap((p) => p.cards.at(-1) ?? []);
  await has(page, {
    'games:patience-today': { day, moves: [[first!.from, first!.to, first!.many]] },
    'reading:places': { all: { franklin: { letter: 400, of: 1000, when: 5 }, other: { letter: 900, of: 1000, when: 2 } }, open: 'other' },
    'gym:diary': [{ at: '2026-12-24T00:20:00.000Z', zone: 'push', minutes: 20, planned: 20, sets: { 'push-up': 3 } }],
  });
  await visit('paper/', WAYS);
  await expect(story(page, 'games').getByRole('heading')).toHaveText('You are one move in');
  await expect(story(page, 'games').locator('.cards span')).toHaveCount(then.length);
  await expect(story(page, 'reading').getByRole('heading')).toHaveText(/^You are 40 percent into /);
  await expect(story(page, 'gym').getByRole('heading')).toHaveText('That is it for today');
  // Whoever has trained already may sit down with a book.
  await expect(sheet(page).locator('article').first()).toHaveAttribute('data-from', 'reading');
  await story(page, 'reading').getByRole('link').click();
  await land(page, 'reading/book');
  expect(new URL(page.url()).hash).toBe('#franklin');
});

test('hears about a move with the cards, and about a shorter workout, without being loaded again', async ({ visit }) => {
  const page = await visit('paper/', WAYS);
  await expect(story(page, 'gym')).toContainText('The coach has 30 minutes in mind');
  await story(page, 'games').getByRole('link').click();
  await land(page, 'games/patience');
  await page.locator('[data-games=patience]').getByRole('button', { name: /^Stock, 24 cards/ }).press('Enter');
  await page.goBack();
  await land(page, 'paper');
  await expect(story(page, 'games').getByRole('heading')).toHaveText('You are one move in');
  await story(page, 'gym').getByRole('link').click();
  await land(page, 'gym/workout');
  await page.locator('[data-gym=workout]').getByRole('slider', { name: 'How long' }).fill('20');
  await page.goBack();
  await land(page, 'paper');
  await expect(story(page, 'gym')).toContainText('The coach has 20 minutes in mind');
});

test('asks nobody before somebody opens it, and then only once', async ({ visit, page }) => {
  const asked: string[] = [];
  page.on('request', (r) => {
    const { hostname, searchParams } = new URL(r.url());
    if (/\.(com|org|net|dev|space|at)$/.test(hostname)) asked.push(`${hostname} ${searchParams.get('symbol') ?? ''}`.trim());
  });
  await visit('', WAYS);
  await page.waitForTimeout(1500);
  expect(asked).toEqual([]);
  await touch(page, 'paper');
  await expect(story(page, 'finance').locator('.costs div')).toHaveCount(4);
  await expect(story(page, 'planetarium')).toContainText('SpaceX');
  // The board in the finance room would ask again after 15 seconds.
  await page.waitForTimeout(16_500);
  expect(asked.sort()).toEqual(['fapi.binance.com BTCUSDT', 'fapi.binance.com EURUSDUSDC', 'fapi.binance.com SPYUSDT', 'fapi.binance.com XAUUSDT', 'll.thespacedevs.com']);
});

test('gets printed even if nobody answers', async ({ visit }) => {
  const page = await visit('paper/', { at: NIGHT, answers: { 'fapi.binance.com': () => null, 'll.thespacedevs.com': () => null }, fine: SILENCE });
  await expect(story(page, 'planetarium').getByRole('heading')).toHaveText('No word from the launch pads');
  await expect(story(page, 'finance').getByRole('heading')).toHaveText('Tokyo and Sydney are open');
  await expect(story(page, 'finance').locator('.costs')).toBeHidden();
  await expect(sheet(page).locator('article')).toHaveCount(5);
});

test('says what it can about prices if only some of them come', async ({ visit }) => {
  const page = await visit('paper/', { at: NIGHT, answers: { ...world, 'fapi.binance.com': (url) => (url.searchParams.get('symbol') === 'BTCUSDT' ? null : binance(url)) }, fine: SILENCE });
  await expect(story(page, 'finance').locator('.costs dt')).toHaveText(['S&P 500, as a fund', 'Gold, an ounce', 'Euro']);
});

test('nobody loses their place in it when news comes in', async ({ visit }) => {
  let ring = () => {};
  const phone = new Promise<void>((go) => (ring = go));
  const page = await visit('', WAYS);
  await page.route('**/ll.thespacedevs.com/**', async (route) => {
    await phone;
    await route.fallback();
  });
  await touch(page, 'paper');
  await land(page, 'paper');
  await expect(story(page, 'planetarium').getByRole('heading')).toHaveText('What flies next?');
  const link = story(page, 'planetarium').getByRole('link');
  for (let i = 0; i < 8 && !(await link.evaluate((a) => a === document.activeElement)); i++) await tab(page);
  await expect(link).toBeFocused();
  ring();
  await expect(link).toHaveText('Falcon 9 flies at 02:23');
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await land(page, 'planetarium/launches');
});

test.describe('on the table', () => {
  test.use({ drawn: true });

  /** How much of the picture next to the sheet is paper, and how much of it is ink. */
  const looks = async (page: Page): Promise<{ paper: number; ink: number }> => {
    const { data } = await sharp(await photo(page, { clip: { x: 60, y: 210, width: 560, height: 450 } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let [paper, ink] = [0, 0];
    for (let i = 0; i < data.length; i += 3) {
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      if (r > 190 && g > 160 && b > 110) paper++;
      else if (r < 90 && Math.abs(r - g) < 25) ink++;
    }
    const all = data.length / 3;
    return { paper: paper / all, ink: ink / all };
  };

  test('it is folded, and lies open and printed once somebody is there', async ({ visit }) => {
    test.setTimeout(test.info().timeout * 2);
    const page = await visit('', { ...WAYS, at: '2026-03-21T15:00' });
    await touch(page, 'paper');
    await land(page, 'paper');
    await expect(story(page, 'planetarium')).toContainText(/\w/);
    await settled(page);
    await expect.poll(async () => (await looks(page)).paper, { timeout: 20_000 * PATIENT }).toBeGreaterThan(0.25);
    expect((await looks(page)).ink).toBeGreaterThan(0.01);
  });
});
