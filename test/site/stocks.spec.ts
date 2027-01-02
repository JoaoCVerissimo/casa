import type { Page } from '@playwright/test';
import { address, expect, land, PATIENT, SILENCE, test } from './kit';
import { binance, everybody, SHARE, SHARES, tradingview, without } from './market';

const TV = 'widgets.tradingview-widget.com';

const stocks = (page: Page) => page.locator('[data-finance=stocks]');
/** Looks something up, and takes the first one that comes up. */
async function look(page: Page, words: string, name: string): Promise<void> {
  const field = stocks(page).getByRole('combobox', { name: 'Look something up' });
  await field.fill(words);
  await expect(stocks(page).getByRole('option').first()).toContainText(name);
  await field.press('Enter');
  await expect(stocks(page).locator('.one h3')).toHaveText(name);
}
const rows = (page: Page) => stocks(page).locator('.watch tbody tr');

test.describe('stock prices', () => {
  test('finds a share, and shows what it costs and where it has been', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('finance/stocks/', { answers: everybody });
    const sheet = stocks(page);
    const field = sheet.getByRole('combobox', { name: 'Look something up' });
    await field.pressSequentially('appl');
    const found = sheet.getByRole('option');
    await expect(found.first()).toHaveText('AppleAAPL, Nasdaq');
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await expect(sheet.locator('.finder').getByRole('status')).toHaveText(/ Enter opens Apple\.$/);
    // Down to the second, and back up again.
    await field.press('ArrowDown');
    await field.press('ArrowDown');
    await expect(found.nth(1)).toHaveAttribute('aria-selected', 'true');
    await field.press('ArrowUp');
    await expect(field).toHaveAttribute('aria-activedescendant', (await found.first().getAttribute('id'))!);
    await field.press('Enter');

    await expect(sheet.locator('.one h3')).toHaveText('Apple');
    await expect(sheet.locator('.one h3')).toBeFocused();
    await expect(sheet.locator('.one .hero')).toHaveText(`$${SHARE}.00`);
    await expect(sheet.locator('.one')).toContainText('+1.00% in a day, between $194.06 and $204.00.');
    await expect(sheet.locator('.one .live-dot')).toHaveText('live');
    expect(address(page)).toBe('/finance/stocks/#NASDAQ:AAPL');
    await expect(page).toHaveTitle(/^\$200\.00 Apple/);

    const chart = sheet.locator('tv-mini-chart');
    await expect(chart).toHaveAttribute('symbol', 'NASDAQ:AAPL');
    await expect(chart).toHaveAttribute('time-frame', '12M');
    await sheet.getByRole('radio', { name: 'Month' }).check();
    await expect(chart).toHaveAttribute('time-frame', '1M');
    await expect(chart).toHaveCount(1);
    // Nobody waits for the numbers of a company before they want them.
    await expect(sheet.locator('tv-company-profile')).toHaveCount(0);
    await sheet.getByText('More about it').click();
    for (const kind of ['symbol-info', 'company-profile', 'fundamental-data']) await expect(sheet.locator(`tv-${kind}`)).toHaveAttribute('symbol', 'NASDAQ:AAPL');

    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(sheet.locator('.one')).toBeHidden();
    expect(address(page)).toBe('/finance/stocks/');
    await expect(page).toHaveTitle(/^Stock prices/);
  });

  test('closes the list with Escape, before it closes anything else', async ({ visit }) => {
    const page = await visit('finance/stocks/', { answers: everybody });
    const field = stocks(page).getByRole('combobox');
    await field.pressSequentially('gold');
    await expect(stocks(page).getByRole('option').first()).toBeVisible();
    await field.press('Escape');
    await expect(stocks(page).getByRole('option').first()).toBeHidden();
    expect(address(page)).toBe('/finance/stocks/');
    await field.press('Escape');
    await land(page, 'finance');
  });

  test('says so when there is nothing by that name, and can still ask for what is not on its list', async ({ visit }) => {
    const page = await visit('finance/stocks/', { answers: everybody });
    const sheet = stocks(page);
    await sheet.getByRole('combobox').fill('a shop around the corner');
    await expect(sheet.getByText('Nothing by that name.')).toBeVisible();
    await sheet.getByRole('combobox').fill('xetr:abcd');
    await sheet.getByRole('option', { name: 'Ask TradingView for XETR:ABCD' }).click();
    await expect(sheet.locator('tv-mini-chart')).toHaveAttribute('symbol', 'XETR:ABCD');
  });

  test('says so when its list does not get here, still asks for what somebody knows, and tries again', async ({ visit, page }) => {
    let gone = true;
    await page.route(/\/names\.[^/]*\.txt$/, (route) => (gone ? route.abort() : route.fallback()));
    await visit('finance/stocks/', { answers: everybody, fine: /./ });
    const field = stocks(page).getByRole('combobox');
    await field.fill('coca cola');
    await expect(stocks(page).getByText('The list did not get here. Is there a connection?')).toBeVisible();
    await field.fill('xetr:abcd');
    await expect(stocks(page).getByRole('option')).toHaveText('Ask TradingView for XETR:ABCD');
    gone = false;
    await field.fill('coca col');
    await expect(stocks(page).getByRole('option').first()).toContainText('Coca-Cola');
  });

  test('keeps a list, the first ten of it on the wall', async ({ visit }) => {
    const page = await visit('finance/stocks/', { answers: everybody });
    const sheet = stocks(page);
    await expect(rows(page)).toHaveCount(10);
    const tesla = rows(page).filter({ hasText: 'Tesla' });
    const [price, before] = SHARES.TSLAUSDT!;
    await expect(tesla).toContainText(`$${price}.00−${((1 - price / before) * 100).toFixed(2)}%`);
    await expect(sheet.locator('.watch caption')).toHaveText('All of these are on the wall.');

    // In Lisbon there is no live price, only the one of the stock exchange.
    await look(page, 'edp', 'EDP');
    await expect(sheet.locator('.one .now')).toBeHidden();
    await expect(sheet.locator('.one tv-symbol-info')).toHaveAttribute('symbol', 'EURONEXT:EDP');
    await sheet.getByRole('button', { name: 'Keep it on the list' }).click();
    await expect(sheet.locator('.one [role=status]')).toHaveText('It is on your list. On the wall there is only what has a live price.');
    await expect(rows(page)).toHaveCount(11);
    await expect(rows(page).first().locator('tv-ticker-tag')).toHaveAttribute('symbol', 'EURONEXT:EDP');
    await expect(sheet.locator('.watch caption')).toHaveText('The first 10 with a live price are on the wall.');

    // The browser remembers it.
    await page.goto('/finance/stocks/');
    await expect(rows(page)).toHaveCount(11);
    // The small thing from TradingView leads to our own page about it.
    await rows(page).first().getByRole('button', { name: 'EURONEXT:EDP' }).click();
    await expect(sheet.locator('.one h3')).toHaveText('EDP');
    await sheet.getByRole('button', { name: 'Take Tesla off the list' }).click();
    await expect(tesla).toHaveCount(0);
    await sheet.getByRole('button', { name: 'The way it was' }).click();
    await expect(rows(page)).toHaveCount(10);
    await expect(sheet.getByRole('button', { name: 'The way it was' })).toBeHidden();
  });

  test('opens a line of the board on the wall when somebody touches it', async ({ visit }) => {
    const page = await visit('finance/stocks/', { answers: everybody });
    const layer = stocks(page).locator('.touch');
    // From the top of the window to the bottom, there are ten lines somewhere.
    const names = new Set<string>();
    for (let y = 60; y < 780; y += 24) {
      await page.mouse.move(380, y);
      if ((await layer.evaluate((it) => it.style.cursor)) !== 'pointer') continue;
      await page.mouse.click(380, y);
      await expect(stocks(page).locator('.one')).toBeVisible();
      names.add(new URL(page.url()).hash);
    }
    expect([...names]).toHaveLength(10);
    expect([...names].slice(0, 3)).toEqual(['#AMEX:SPY', '#NASDAQ:QQQ', '#NASDAQ:AAPL']);
  });

  test('goes by the address', async ({ visit }) => {
    const page = await visit('finance/stocks/', { answers: everybody, hash: 'XETR:VWCE' });
    await expect(stocks(page).locator('.one h3')).toHaveText('Vanguard FTSE All-World, accumulating');
    await page.evaluate(() => (location.hash = '#nothing that makes sense'));
    await page.waitForTimeout(300);
    await expect(stocks(page).locator('.one h3')).toHaveText('Vanguard FTSE All-World, accumulating');
  });

  test('asks TradingView for nothing before somebody wants to see something', async ({ visit, page }) => {
    const asked: string[] = [];
    page.on('request', (r) => new URL(r.url()).host === TV && asked.push(r.url()));
    await visit('finance/', { answers: everybody });
    await page.evaluate(() => window.casa.go('finance/stocks'));
    await land(page, 'finance/stocks');
    await expect(rows(page).first()).toContainText('$');
    expect(asked).toEqual([]);
    await look(page, 'apple', 'Apple');
    await expect.poll(() => asked).toEqual([`https://${TV}/w/en/tv-mini-chart.js`]);
  });

  test('has the prices of TradingView as long as nobody says what anything costs', async ({ visit }) => {
    const answers = { ...without('fapi.binance.com') };
    const page = await visit('finance/stocks/', { answers, fine: SILENCE });
    const sheet = stocks(page);
    await expect(sheet.getByText('Nobody is telling me the live prices at the moment. I keep trying.')).toBeVisible();
    const apple = rows(page).filter({ hasText: 'Apple' });
    await expect(apple.locator('tv-ticker-tag')).toHaveAttribute('symbol', 'NASDAQ:AAPL');
    await look(page, 'apple', 'Apple');
    await expect(sheet.locator('tv-mini-chart')).toHaveAttribute('symbol', 'NASDAQ:AAPL');
    await expect(sheet.locator('.one tv-symbol-info')).toHaveAttribute('symbol', 'NASDAQ:AAPL');
    await expect(sheet.locator('.one .now')).toBeHidden();
    // As soon as somebody says it again, it is live.
    answers['fapi.binance.com'] = everybody['fapi.binance.com']!;
    await expect(sheet.locator('.one .hero')).toHaveText(`$${SHARE}.00`, { timeout: 30_000 * PATIENT });
    await expect(sheet.locator('.one tv-symbol-info')).toHaveCount(0);
    await expect(apple).toContainText(`AAPL$${SHARE}.00+1.00%`);
    await expect(sheet.getByText('Nobody is telling me')).toBeHidden();
  });

  test('does not call a price live when its contract has ended', async ({ visit }) => {
    // Binance still answers for it, with the last price from a few days ago.
    const ended = (url: URL) => ({ ...(binance(url) as object), ...(url.searchParams.get('symbol') === 'AAPLUSDT' && { closeTime: Date.now() - 4 * 86_400_000 }) });
    const page = await visit('finance/stocks/', { answers: { ...everybody, 'fapi.binance.com': ended } });
    const sheet = stocks(page);
    await expect(rows(page).filter({ hasText: 'Tesla' })).toContainText('$');
    await expect(rows(page).filter({ hasText: 'Apple' }).locator('tv-ticker-tag')).toHaveAttribute('symbol', 'NASDAQ:AAPL');
    await look(page, 'apple', 'Apple');
    await expect(sheet.locator('.one tv-symbol-info')).toHaveAttribute('symbol', 'NASDAQ:AAPL');
    await expect(sheet.locator('.one .now')).toBeHidden();
    await expect(sheet.getByText('Nobody is telling me')).toBeHidden();
  });

  test('says so when Binance keeps out a whole country', async ({ visit, page }) => {
    // From the United States it answers everybody that it may not. A page is not even allowed to read that much.
    await page.addInitScript(() => {
      const { fetch } = window;
      window.fetch = (what, how) => (!String(what).includes('fapi.binance.com') ? fetch(what, how) : how?.mode === 'no-cors' ? Promise.resolve(new Response()) : Promise.reject(new TypeError('Failed to fetch')));
    });
    await visit('finance/stocks/', { answers: everybody });
    const sheet = stocks(page);
    await expect(sheet.getByText('Binance does not tell me what these cost. In some countries, like the United States, it may not.')).toBeVisible();
    await expect(rows(page).locator('tv-ticker-tag')).toHaveCount(10);
  });

  test('still has prices when there are no charts, and tries again', async ({ visit }) => {
    const answers = { ...without(TV) };
    const page = await visit('finance/stocks/', { answers, fine: SILENCE });
    const sheet = stocks(page);
    await look(page, 'apple', 'Apple');
    await expect(sheet.locator('.one .hero')).toHaveText(`$${SHARE}.00`);
    await expect(sheet.getByText('TradingView does not answer.')).toBeVisible();
    answers[TV] = tradingview;
    await sheet.getByRole('button', { name: 'Try again' }).click();
    await expect(sheet.locator('tv-mini-chart').getByRole('button')).toHaveText('NASDAQ:AAPL');
  });
});

test.describe('the markets', () => {
  const day = (page: Page) => page.locator('[data-finance=markets] .day li');
  const said = async (page: Page) => (await day(page).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());

  test('knows which of them are open, on a plain day', async ({ visit }) => {
    const page = await visit('finance/markets/', { at: '2026-12-23T15:20:00Z', answers: everybody });
    expect(await said(page)).toEqual([
      'New York 10:20 Open until 21:00',
      'London 15:20 Open until 16:30',
      'Lisbon 15:20 Open until 16:30',
      'Frankfurt 16:20 Open until 16:30',
      'Hong Kong 23:20 Closed until tomorrow, 01:30',
      'Tokyo 00:20 Closed until tomorrow, 00:00',
      'Sydney 02:20 Closed until 23:00',
    ]);
    // The bars say the same. In Tokyo there are two of them, because everybody goes to lunch.
    await expect(day(page).locator('.bars .on')).toHaveCount(4);
    await expect(day(page).nth(5).locator('.bars i')).toHaveCount(2);
  });

  test('and on Christmas Day', async ({ visit }) => {
    const page = await visit('finance/markets/', { at: '2026-12-25T10:00:00Z', answers: everybody });
    const all = await said(page);
    expect(all[2]).toBe('Lisbon 10:00 Closed for Christmas Day until Monday, 08:00');
    expect(all[5]).toBe('Tokyo 19:00 Closed until Monday, 00:00');
    await expect(day(page).locator('.bars .on')).toHaveCount(0);
  });

  test('shows how they are doing, and more about one of them', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('finance/markets/', { answers: everybody });
    const sheet = page.locator('[data-finance=markets]');
    await expect(sheet.locator('tv-tickers')).toHaveAttribute('symbols', /^FOREXCOM:SPXUSD,/);
    await sheet.getByRole('radio', { name: 'Europe' }).check();
    await expect(sheet.locator('tv-tickers')).toHaveAttribute('symbols', /^EURONEXT:PSI20,INDEX:DEU40,/);
    await sheet.getByRole('button', { name: 'INDEX:DEU40' }).click();
    await land(page, 'finance/stocks');
    expect(address(page)).toBe('/finance/stocks/#INDEX:DEU40');
    await expect(stocks(page).locator('.one h3')).toHaveText('DAX');
    await page.goBack();
    await land(page, 'finance/markets');
    // It is still the one somebody chose.
    await expect(sheet.getByRole('radio', { name: 'Europe' })).toBeChecked();
  });
});
