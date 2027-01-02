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
    // The change is the one in dollars, and says so next to a price in something else.
    await expect(gold.locator('small')).toHaveText('+1.0% in a day, in dollars');
    await expect(tool).toContainText('An ounce of gold buys 80 ounces of silver.');
    await expect(tool).toContainText('Prices from gold-api.com');

    await tool.getByRole('radio', { name: 'Dollar', exact: true }).check();
    await expect(gold.locator('strong')).toHaveText(dollars(GOLD));
    await expect(gold.locator('small')).toHaveText('+1.0% in a day');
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
    // An ounce on a kitchen scale is not the one that gold and silver are weighed in.
    await tool.getByRole('radio', { name: 'troy ounces' }).check();
    await expect(tool.locator('.answer .total')).toHaveText(euros(3.5 * 0.925 * SILVER * EURO));
    await tool.getByRole('radio', { name: 'kitchen ounces' }).check();
    await expect(tool.locator('.answer .total')).toHaveText(euros(((3.5 * 28.349523125) / 31.1034768) * 0.925 * SILVER * EURO));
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

  test('tells a screen reader what the chart shows, wherever the slider stands', async ({ visit }) => {
    const page = await visit('finance/gold/', { answers: everybody });
    const tool = page.locator('[data-finance=gold]');
    const time = tool.getByRole('slider', { name: 'Price over time' });
    // Before anybody has touched it, it stands at the end.
    await expect(time).toHaveAttribute('aria-valuetext', new RegExp(`: ${euros(GOLD * EURO)}$`));
    await tool.getByRole('radio', { name: 'Dollar', exact: true }).check();
    await expect(time).toHaveAttribute('aria-valuetext', /: \$4,000\.00$/);
    await expect(time).toHaveAccessibleName(/^Price over time\. From \d+ \w+ 20\d\d to \d+ \w+ 20\d\d it goes from \$3,960 to \$4,000\. The lowest is \$3,960, and the highest \$4,000\.$/);
    await time.focus();
    await page.keyboard.press('Home');
    await expect(time).toHaveAttribute('aria-valuetext', /: \$3,960\.40$/);
    // What floats above the line says the same, and nobody needs to hear it twice.
    await expect(tool.locator('.chart .flag')).toHaveText(/: \$3,960\.40$/);
    await expect(tool.locator('.chart .flag')).toHaveAttribute('aria-hidden', 'true');
    // Another span of time begins at its end again, and so do the words.
    await tool.getByRole('radio', { name: 'Year', exact: true }).check();
    await expect(time).toHaveAttribute('aria-valuetext', /^\d+ \w+ 20\d\d: \$4,000\.00$/);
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
    await expect(tool).toContainText('Prices from gold-api.com, the chart from futures on Binance, which follow them closely, and exchange rates of 31 December from the European Central Bank.');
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

  test('tells a screen reader all four prices, and not only the day', async ({ visit }) => {
    const page = await visit('finance/cycles/', { answers: everybody });
    const tool = page.locator('[data-finance=cycles]');
    await expect(tool.locator('.lines caption')).toHaveText('Today');
    const time = tool.getByRole('slider', { name: 'Bitcoin and what it is worth to those who hold it, over time' });
    const all = (['price', 'terminal', 'realized', 'balanced'] as const).map((id) => `${id === 'price' ? id : `${id} price`} ${dollars(TODAY[id], 0)}`).join(', ');
    await expect(time).toHaveAttribute('aria-valuetext', new RegExp(`^\\d+ \\w+ 20\\d\\d: ${all.replaceAll('$', '\\$')}$`));
    await time.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(time).toHaveAttribute('aria-valuetext', /: price \$\d\d,\d{3}, terminal price \$\d{3},\d{3}, realized price \$49,\d{3}, balanced price \$39,\d{3}$/);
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

test.describe('savings over time', () => {
  const sheet = '[data-finance=savings]';
  /** What a hundred at the end of every month and a thousand to begin with become. */
  const grown = (years: number, growth: number) => {
    const i = (1 + growth) ** (1 / 12) - 1;
    return 1000 * (1 + growth) ** years + (i ? (100 * ((1 + i) ** (years * 12) - 1)) / i : 1200 * years);
  };

  /** This month, so many years from now. */
  const later = (years: number) => new Date(new Date().getFullYear() + years, new Date().getMonth(), 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  test('says what becomes of it, and what that still buys', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('finance/savings/', { answers: everybody });
    const tool = page.locator(sheet);
    await expect(tool.locator('.answer')).toHaveText(`${euros(grown(20, 0.04), 0)}after 20 years, if it goes like that`);
    const cells = tool.locator('.lines .number');
    await expect(cells).toHaveText([euros(25_000, 0), euros(grown(20, 0.04), 0), euros(grown(20, 0.04) / 1.02 ** 20, 0)]);
    await expect(tool.locator('caption')).toHaveText(`At the end, in ${later(20)}`);
    await tool.getByLabel('For so many years').fill('30');
    await tool.getByLabel('Growth a year, in %').fill('5,5');
    await tool.getByRole('radio', { name: 'Dollar' }).check();
    await expect(tool.locator('.total')).toHaveText(dollars(grown(30, 0.055), 0));
    // With nothing but prices going up, it only shrinks.
    await tool.getByLabel('Growth a year, in %').fill('0');
    await expect(cells).toHaveText([dollars(37_000, 0), dollars(37_000, 0), dollars(37_000 / 1.02 ** 30, 0)]);
    // It is nobody's business to say what to do with that.
    await expect(tool).toContainText('This is a sum, not advice.');
  });

  test('shows any month on the way there', async ({ visit }) => {
    const page = await visit('finance/savings/', { answers: everybody });
    const tool = page.locator(sheet);
    const time = tool.getByRole('slider', { name: 'What you put in, and what there is, over time' });
    await time.focus();
    await page.keyboard.press('Home');
    await expect(tool.locator('caption')).toHaveText('Today');
    await expect(tool.locator('.lines .number')).toHaveText(Array(3).fill(euros(1000, 0)));
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
    await expect(tool.locator('caption')).toHaveText(later(1));
    await expect(tool.locator('.lines .number').nth(1)).toHaveText(euros(grown(1, 0.04), 0));
    await expect(time).toHaveAttribute('aria-valuetext', `${later(1)}: you put in ${euros(2200, 0)}, there is ${euros(grown(1, 0.04), 0)}, and that buys what ${euros(grown(1, 0.04) / 1.02, 0)} does today`);
  });

  test('says so when there is nothing to work with, and remembers the rest', async ({ visit }) => {
    const page = await visit('finance/savings/', { answers: everybody });
    const tool = page.locator(sheet);
    await tool.getByLabel('Every month').fill('a lot');
    await expect(tool).toContainText('“Every month” should be a number from 0 to 10,000,000,000.');
    await expect(tool.getByLabel('Every month')).toHaveClass(/wrong/);
    await expect(tool.locator('.answer')).toBeHidden();
    await tool.getByLabel('Every month').fill('0');
    await tool.getByLabel('To begin with').fill('0');
    await expect(tool).toContainText('Nothing goes in, so nothing comes out.');
    await tool.getByLabel('Every month').fill('250');
    await expect(tool.locator('.answer')).toBeVisible();
    await page.reload();
    await expect(tool.getByLabel('Every month')).toHaveValue('250');
  });
});
