import { expect, PATIENT, SILENCE, test } from './kit';
import { BITCOIN, BLOCK, everybody, EURO, GOLD, live, SILVER, TODAY, without } from './market';

/** Amounts, the way the house writes them. */
const euros = (v: number, digits = 2) => `€${v.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const dollars = (v: number, digits = 2) => euros(v, digits).replace('€', '$');

test.describe('gold and silver', () => {
  test('shows what an ounce costs, in any currency and by any weight', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: everybody });
    const tool = page.locator('[data-finance=gold]');
    const [gold, silver] = [tool.locator('.tiles label').nth(0), tool.locator('.tiles label').nth(1)];
    await expect(gold.locator('strong')).toHaveText(euros(GOLD * EURO));
    await expect(silver.locator('strong')).toHaveText(euros(SILVER * EURO));
    await expect(gold.locator('small')).toHaveText('+1.0% in a day');
    await expect(tool).toContainText('An ounce of gold buys 80 ounces of silver.');
    await expect(tool).toContainText('Prices from gold-api.com');

    await tool.getByRole('radio', { name: 'Dollar' }).check();
    await expect(gold.locator('strong')).toHaveText(dollars(GOLD));
    await tool.getByRole('radio', { name: 'Gram', exact: true }).check();
    await expect(gold.locator('strong')).toHaveText(dollars(GOLD / 31.1034768));
    await tool.getByRole('radio', { name: 'Kilo' }).check();
    await expect(silver.locator('strong')).toHaveText(dollars((SILVER * 1000) / 31.1034768));
  });

  test('knows what a ring is worth', async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: everybody });
    const tool = page.locator('[data-finance=gold]');
    // Ten grams of the gold that Portuguese jewellers use, to begin with.
    await expect(tool.locator('.answer .total')).toHaveText(euros((10 / 31.1034768) * 0.8 * GOLD * EURO));
    await tool.getByLabel('It weighs').fill('3,5');
    await tool.getByLabel('It says').selectOption({ label: '18 carat (750)' });
    await expect(tool.locator('.answer .total')).toHaveText(euros((3.5 / 31.1034768) * 0.75 * GOLD * EURO));
    await tool.locator('.tiles label').nth(1).click();
    await expect(tool.getByLabel('It says')).toContainText('Sterling (925)');
    await expect(tool.locator('.answer .total')).toHaveText(euros((3.5 / 31.1034768) * 0.925 * SILVER * EURO));
    await tool.getByLabel('It weighs').fill('a lot');
    await expect(tool.locator('.answer .total')).toHaveText('…');
  });

  test('draws a line for every span of time', async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: everybody });
    const tool = page.locator('[data-finance=gold]');
    const line = tool.locator('.chart path.line').first();
    const seen = new Set<string>();
    for (const span of ['Day', 'Week', 'Month', 'Year']) {
      await tool.getByRole('radio', { name: span, exact: true }).check();
      await expect(tool.locator('.chart')).not.toHaveClass(/waiting/);
      seen.add((await line.getAttribute('d'))!);
      expect((await line.getAttribute('d'))!.length).toBeGreaterThan(200);
      // Whoever points at it gets to read the price of that moment.
      const box = (await tool.locator('.chart svg').boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect(tool.locator('.chart')).toContainText('€');
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  test('follows the price while somebody is there', async ({ visit }) => {
    let gold = GOLD;
    const page = await visit('finance/gold/', { answers: { ...everybody, 'api.gold-api.com': ({ pathname }) => ({ price: pathname.endsWith('XAU') ? gold : SILVER }) } });
    const it = page.locator('[data-finance=gold] .tiles strong').first();
    await expect(it).toHaveText(euros(GOLD * EURO));
    gold = 4100;
    await expect(it).toHaveText(euros(4100 * EURO), { timeout: 15_000 * PATIENT });
  });

  test('asks somebody else when nobody answers', async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: without('api.gold-api.com'), fine: SILENCE });
    const tool = page.locator('[data-finance=gold]');
    await expect(tool.locator('.tiles strong').first()).toHaveText(euros(GOLD * EURO));
    await expect(tool).toContainText('Prices from Binance');
  });

  test('says who knows the past, and when nobody does', async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: everybody });
    const tool = page.locator('[data-finance=gold]');
    await expect(tool).toContainText('Prices from gold-api.com, the chart from futures on Binance, which follow them closely, and exchange rates from the European Central Bank.');
    await visit('finance/gold/', { answers: without('fapi.binance.com', 'api.frankfurter.dev'), fine: SILENCE });
    await expect(tool).toContainText('Prices from gold-api.com, the chart from a coin on Coinbase that stands for an ounce of gold in a vault, and exchange rates from Coinbase.');
    await expect(tool.locator('.chart path.line')).toHaveCount(1);
    // There is no such coin for silver. The line of the gold would be worse than none.
    await tool.locator('.tiles label').nth(1).click();
    await expect(tool.getByText('Nobody tells me what silver has cost so far. I only know what it costs now.')).toBeVisible();
    await expect(tool.locator('.chart')).toBeHidden();
    await expect(tool).toContainText('Prices from gold-api.com and exchange rates from Coinbase.');
    await tool.locator('.tiles label').nth(0).click();
    await expect(tool.locator('.chart path.line')).toBeVisible();
    await expect(tool.getByText('Nobody tells me')).toBeHidden();
  });

  test('says so when nobody answers at all', async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: without(...Object.keys(everybody)), fine: SILENCE });
    await expect(page.locator('[data-finance=gold]')).toContainText('The price did not arrive. I keep trying.');
  });
});

test.describe('bitcoin', () => {
  test('shows every trade as it happens', { tag: '@core' }, async ({ visit, page }) => {
    const market = await live(page);
    await visit('finance/bitcoin/', { answers: everybody });
    const tool = page.locator('[data-finance=bitcoin]');
    await expect(tool.locator('.hero')).toHaveText(euros(BITCOIN, 0));
    await expect(tool.locator('.live-dot')).toHaveText('live');
    await expect(tool).toContainText(`+2.0% in a day, between ${euros(BITCOIN * 0.97, 0)} and ${euros(BITCOIN * 1.03, 0)}.`);
    await expect(page).toHaveTitle(`${euros(BITCOIN, 0)} Bitcoin`);
    await page.waitForTimeout(300);
    market.trade(61_234);
    await expect(tool.locator('.hero')).toHaveText('€61,234');
    await expect(page).toHaveTitle('€61,234 Bitcoin');
    await tool.getByRole('radio', { name: 'Dollar' }).check();
    await expect(tool.locator('.hero')).toHaveText(dollars(BITCOIN / EURO, 0));
    // The price stays behind when somebody leaves.
    await page.keyboard.press('Escape');
    await expect(page).toHaveTitle(/finance/i);
  });

  test('turns bitcoins into satoshis and money, and back', async ({ visit, page }) => {
    await live(page);
    await visit('finance/bitcoin/', { answers: everybody });
    const tool = page.locator('[data-finance=bitcoin]');
    const [btc, sats, cash] = [tool.getByLabel('Bitcoin', { exact: true }), tool.getByLabel('Satoshis'), tool.getByLabel('Euros')];
    await expect(cash).toHaveValue('60000.00');
    await btc.fill('0,5');
    await expect(sats).toHaveValue('50000000');
    await expect(cash).toHaveValue('30000.00');
    await cash.fill('100');
    await expect(sats).toHaveValue('166667');
    await expect(btc).toHaveValue('0.00166667');
    await sats.fill('1');
    await expect(btc).toHaveValue('0.00000001');
  });

  test('knows the block, the next halving, and the whole past', async ({ visit, page }) => {
    await live(page);
    await visit('finance/bitcoin/', { answers: everybody });
    const tool = page.locator('[data-finance=bitcoin]');
    await expect(tool).toContainText(`This is block ${BLOCK.toLocaleString('en-GB')}. The next halving comes in 120,000 blocks`);
    // 140 bytes at 4 satoshis each.
    await expect(tool).toContainText('To send some costs about €0.34 at the moment.');
    for (const span of ['Day', 'Year', 'All']) {
      await tool.getByRole('radio', { name: span, exact: true }).check();
      await expect(tool.locator('.chart')).not.toHaveClass(/waiting/);
      expect((await tool.locator('.chart path.line').first().getAttribute('d'))!.length).toBeGreaterThan(200);
    }
  });

  test('asks now and then when the live line is gone', async ({ visit, page }) => {
    await page.routeWebSocket('wss://ws-feed.exchange.coinbase.com', (line) => line.close());
    await visit('finance/bitcoin/', { answers: everybody, fine: /WebSocket/ });
    const tool = page.locator('[data-finance=bitcoin]');
    await expect(tool.locator('.hero')).toHaveText(euros(BITCOIN, 0));
    await expect(tool.locator('.live-dot')).toHaveText('every 15 seconds');
  });
});

test.describe('the cycles', () => {
  test('puts the price next to its realized, balanced and terminal price', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('finance/cycles/', { answers: everybody });
    const tool = page.locator('[data-finance=cycles]');
    const row = (name: string) => tool.getByRole('row', { name });
    await expect(tool.locator('.lines caption')).toHaveText('Today');
    await expect(row('Realized price')).toContainText(dollars(TODAY.realized, 0));
    await expect(row('Realized price')).toContainText('the price is 40% above it');
    await expect(row('Balanced price')).toContainText('the price is 75% above it');
    await expect(row('Terminal price')).toContainText('the price is 75% below it');
    await expect(tool).toContainText('It has been above it for');
    await expect(tool.locator('.chart path.line')).toHaveCount(4);
    // Whoever points at a day gets the numbers of that day.
    const box = (await tool.locator('.chart svg').boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
    await expect(tool.locator('.lines caption')).toHaveText(/^\d+ \w+ 20\d\d$/);
    await expect(row('Realized price')).not.toContainText(dollars(TODAY.realized, 0));
    const whole = await tool.locator('.chart path.line').last().getAttribute('d');
    await tool.getByRole('radio', { name: 'A year' }).check();
    await expect.poll(() => tool.locator('.chart path.line').last().getAttribute('d')).not.toBe(whole);
  });

  test('has a copy of its own, for when nobody answers', async ({ visit }) => {
    const page = await visit('finance/cycles/', { answers: without('bitview.space'), fine: SILENCE });
    const tool = page.locator('[data-finance=cycles]');
    // It says how old it is, instead of "Today".
    await expect(tool.locator('.lines caption')).toHaveText(/^\d+ \w+ 20\d\d$/);
    await expect(tool.locator('.chart path.line')).toHaveCount(4);
    await expect(tool.getByRole('row', { name: 'Realized price' })).toContainText(/\$\d/);
  });
});
