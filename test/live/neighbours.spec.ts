import { readdirSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { neighbours } from '../../src/data/neighbours';
import { FILM } from '../../src/finance/film';
import { CAMERA } from '../../src/planetarium/live/satellites';
import { missions } from '../../src/planetarium/missions';
import { amount, binance, expect, from, test } from './kit';

/**
 * Everybody the house asks for something, in the order of the rooms. Many things can come from two places. Then there is
 * one test for each: as long as only one of them breaks, no visitor notices, but it is time to look for another one.
 */
const HOUR = 3_600_000;
/** Whether a number can be true at all. */
function between(v: number, least: number, most: number, what: string): void {
  expect(v, `${what} can hardly be true`).toBeGreaterThan(least);
  expect(v, `${what} can hardly be true`).toBeLessThan(most);
}

test('Cloudflare tells two devices what they look like from outside, so that files can go from one to the other', async ({ open }) => {
  const page = await open('workshop/post/');
  // Only what kind of address it is. Nobody needs to read in a report where it was.
  const kinds = await page.evaluate(async (urls) => {
    const link = new RTCPeerConnection({ iceServers: [{ urls }] });
    link.createDataChannel('files');
    const all = new Set<string>();
    const done = new Promise<void>((go) => {
      link.onicecandidate = ({ candidate }) => {
        if (candidate?.type) all.add(candidate.type);
        if (!candidate || candidate.type === 'srflx') go();
      };
      setTimeout(go, 15_000);
    });
    await link.setLocalDescription();
    await done;
    link.close();
    return [...all];
  }, neighbours.flatMap((n) => n.finds ?? []));
  expect(kinds, 'it should say what the address is from outside').toContain('srflx');
});

test.describe('Gold and silver', () => {
  const sheet = (page: Page) => page.locator('[data-finance=gold]');
  /** Prices change, but nobody expects them to have another number of digits. Then somebody has started to count in something else. */
  async function makesSense(page: Page): Promise<void> {
    await sheet(page).getByRole('radio', { name: 'Dollar', exact: true }).check();
    await sheet(page).getByRole('radio', { name: 'Ounce', exact: true }).check();
    const [gold, silver] = [await amount(sheet(page).locator('.tiles strong').nth(0)), await amount(sheet(page).locator('.tiles strong').nth(1))];
    between(gold, 1000, 30_000, 'dollars for an ounce of gold');
    between(silver, 10, 1000, 'dollars for an ounce of silver');
  }

  test('Gold-API.com says what they cost', async ({ open }) => {
    const page = await open('finance/gold/');
    await expect(sheet(page), 'the prices should come from there').toContainText('Prices from gold-api.com');
    await makesSense(page);
  });
  test('Binance steps in when Gold-API.com does not answer', async ({ open, request }) => {
    await binance(request);
    const page = await open('finance/gold/', { without: ['api.gold-api.com'] });
    await expect(sheet(page), 'the prices should come from there').toContainText('Prices from Binance');
    await makesSense(page);
  });
  test('Binance knows what they have cost so far', async ({ open, request }) => {
    await binance(request);
    const page = await open('finance/gold/');
    for (const metal of [0, 1]) {
      await sheet(page).locator('.tiles label').nth(metal).click();
      for (const span of ['Year', 'Day']) {
        await sheet(page).getByRole('radio', { name: span, exact: true }).check();
        await line(page, '[data-finance=gold]');
      }
    }
  });
  test('Coinbase steps in with the past of gold when Binance does not answer', async ({ open }) => {
    const page = await open('finance/gold/', { without: ['fapi.binance.com'] });
    await from(page, 'api.exchange.coinbase.com');
    await line(page, '[data-finance=gold]');
  });
});

/** Waits for the line of a chart. */
async function line(page: Page, sheet: string): Promise<void> {
  const chart = page.locator(sheet).locator('.chart').first();
  await expect(chart, 'the chart should not wait for ever').not.toHaveClass(/waiting/);
  await expect.poll(async () => (await chart.locator('path.line').first().getAttribute('d'))?.length ?? 0, { message: 'there should be a line in the chart' }).toBeGreaterThan(200);
}

test.describe('Dollars, euros and pounds', () => {
  const euros = async (page: Page) => {
    const tiles = page.locator('[data-finance=gold]');
    const price = async (name: string) => {
      await tiles.getByRole('radio', { name, exact: true }).check();
      return amount(tiles.locator('.tiles strong').first());
    };
    const rate = (await price('Euro')) / (await price('Dollar'));
    between(rate, 0.5, 1.5, 'euros for a dollar');
    expect(rate, 'a euro should not be a dollar').not.toBe(1);
  };
  test('Frankfurter knows what a dollar is in euros', async ({ open }) => {
    const page = await open('finance/gold/');
    await from(page, 'api.frankfurter.dev');
    await euros(page);
  });
  test('Coinbase steps in when Frankfurter does not answer', async ({ open }) => {
    const page = await open('finance/gold/', { without: ['api.frankfurter.dev'] });
    await from(page, 'api.coinbase.com');
    await euros(page);
  });
});

test.describe('Bitcoin', () => {
  const sheet = (page: Page) => page.locator('[data-finance=bitcoin]');

  test('Coinbase tells every trade as it happens', async ({ open }) => {
    const page = await open('finance/bitcoin/');
    await expect(sheet(page).locator('.live-dot'), 'the price should be live').toHaveText('live');
    await from(page, 'ws-feed.exchange.coinbase.com');
    between(await amount(sheet(page).locator('.hero')), 5000, 5_000_000, 'euros for a bitcoin');
  });
  test('Coinbase knows what it has cost so far', async ({ open }) => {
    const page = await open('finance/bitcoin/');
    await from(page, 'api.exchange.coinbase.com');
    await line(page, '[data-finance=bitcoin]');
  });
  test('Binance steps in when Coinbase does not answer', async ({ open, request }) => {
    await binance(request, 'https://api.binance.com/api/v3/ping');
    const page = await open('finance/bitcoin/', { without: ['api.exchange.coinbase.com', 'ws-feed.exchange.coinbase.com'] });
    await from(page, 'api.binance.com');
    await line(page, '[data-finance=bitcoin]');
  });
  test('mempool.space knows the newest block, and what a payment costs', async ({ open }) => {
    const page = await open('finance/bitcoin/');
    await from(page, 'mempool.space');
    await expect(sheet(page), 'it should know the block').toContainText(/This is block \d,?\d{3},\d{3}|This is block \d{3},\d{3}/);
    await expect(sheet(page), 'it should know what a payment costs').toContainText(/To send some costs about \D\d/);
  });
  test('Bitview knows the realized, the balanced and the terminal price', async ({ open }) => {
    const page = await open('finance/cycles/');
    const it = page.locator('[data-finance=cycles]');
    // Without an answer there would be a date, because then it is the copy that comes with the page.
    await expect(it.locator('.lines caption'), 'the numbers should be from today').toHaveText('Today');
    await expect(it.locator('.chart path.line'), 'there should be four lines').toHaveCount(4);
    const price = async (name: string) => Number(/\$([\d,]+)/.exec(await it.getByRole('row', { name }).innerText())![1]!.replaceAll(',', ''));
    const [realized, balanced, terminal] = [await price('Realized price'), await price('Balanced price'), await price('Terminal price')];
    // What people have paid on average is always more than the balanced price, and that is far below the terminal one.
    between(realized, balanced, terminal, 'the realized price');
    between(balanced, 1000, terminal, 'the balanced price');
  });
});

test.describe('Shares', () => {
  const sheet = (page: Page) => page.locator('[data-finance=stocks]');

  test('Binance has live prices for the shares on the board', async ({ open, request }) => {
    await binance(request);
    const page = await open('finance/stocks/');
    const rows = sheet(page).locator('.watch tbody tr');
    await expect(rows.filter({ hasText: /\d\.\d\d/ }), 'ten of them should have a price').toHaveCount(10);
    await page.goto('/finance/stocks/#NASDAQ:AAPL');
    await expect(sheet(page).locator('.one .live-dot'), 'the price of Apple should be live').toHaveText('live');
    between(await amount(sheet(page).locator('.one .hero')), 20, 5000, 'dollars for a share of Apple');
  });

  test('TradingView steps in when Binance does not answer', async ({ open }) => {
    const page = await open('finance/stocks/#NASDAQ:AAPL', { without: ['fapi.binance.com'] });
    await expect(sheet(page).locator('tv-symbol-info'), 'it should say what a share of Apple costs').toContainText(/\d+\.\d\d/);
    const tags = sheet(page).locator('tv-ticker-tag');
    await expect(tags, 'all ten should be on the list').toHaveCount(10);
    for (const it of await tags.all()) await expect(it, 'it should say how each of them is doing').toContainText(/\d\.\d+%/);
  });
  test('TradingView draws the chart of a share, and knows the company', async ({ open }) => {
    const page = await open('finance/stocks/#NASDAQ:AAPL');
    await expect(page.locator('tv-mini-chart canvas').first(), 'there should be a chart').toBeVisible();
    await sheet(page).getByText('More about it').click();
    await expect(page.locator('tv-company-profile'), 'it should say what Apple does').toContainText(/Apple/);
    await expect(page.locator('tv-fundamental-data dd').filter({ hasText: /\d/ }), 'there should be numbers about Apple').not.toHaveCount(0);
  });
  test('TradingView shows how the markets are doing', async ({ open }) => {
    const page = await open('finance/markets/');
    const each = page.locator('tv-tickers tv-ticker-chart-item');
    await expect(each, 'there should be a list of indices').not.toHaveCount(0);
    for (const it of await each.all()) await expect(it, 'each of them should have a number').toContainText(/\d[\d,]*\.\d/);
  });
});

test.describe('Space', () => {
  const sheet = (page: Page, id: string) => page.locator(`[data-planetarium=${id}]`);

  test('Spaceflight News has a paper for today', async ({ open, request }) => {
    const page = await open('planetarium/news/');
    await expect(sheet(page, 'news').locator('.stories li'), 'there should be stories').not.toHaveCount(0);
    const { results } = (await (await request.get('https://api.spaceflightnewsapi.net/v4/articles/?limit=1')).json()) as { results: { published_at: string }[] };
    expect((Date.now() - Date.parse(results[0]!.published_at)) / HOUR, 'the newest story should not be three days old').toBeLessThan(72);
  });

  test('The Launch Library knows what flies next, and what has flown', async ({ open }) => {
    const page = await open('planetarium/launches/');
    await from(page, 'll.thespacedevs.com');
    const it = sheet(page, 'launches');
    await expect(it.locator('.one h3'), 'there should be a flight').toHaveText(/\S/);
    await expect(it.locator('.count'), 'there should be a countdown').toHaveText(/^T[−+] /);
    await expect(it.locator('.flights li'), 'there should be more flights below it').not.toHaveCount(0);
    await it.getByRole('radio', { name: 'Just flown' }).check();
    await expect(it.locator('.one h3'), 'there should be a flight').toHaveText(/\S/);
    await expect(it.locator('.flights li'), 'there should be more flights below it').not.toHaveCount(0);
  });

  test('The Launch Library knows who is up there', async ({ open }) => {
    const page = await open('planetarium/orbit/');
    await from(page, 'll.thespacedevs.com');
    await expect.poll(() => sheet(page, 'orbit').locator('.crew li').count(), { message: 'more than two people should be up there' }).toBeGreaterThan(2);
  });

  test('CelesTrak knows where everything is that goes around the earth', async ({ open }) => {
    const page = await open('planetarium/orbit/');
    await from(page, 'celestrak.org');
    const it = sheet(page, 'orbit');
    await expect(it.locator('h3.over'), 'it should say where it is').toHaveText(/^Right now /);
    await expect(it.locator('.passes li'), 'it should say when to look up').not.toHaveCount(0);
    for (const name of ['Tiangong', 'Hubble', 'The new ones']) {
      await it.getByRole('radio', { name }).check();
      await expect(it.locator('h3.over'), 'it should say where it is').toHaveText(/^Right now /);
      await expect(it.getByText('CelesTrak does not answer'), `it should know about ${name}`).toHaveCount(0);
    }
  });

  test('Where the ISS at? steps in when CelesTrak does not answer', async ({ open }) => {
    const page = await open('planetarium/orbit/', { without: ['celestrak.org'] });
    await from(page, 'api.wheretheiss.at');
    await expect(sheet(page, 'orbit').locator('h3.over'), 'it should say where it is').toHaveText(/^Right now /);
  });
});

test.describe('Films', () => {
  /** YouTube tells everybody whether a film is still there, whether it may be shown elsewhere, and whose it is. */
  const about = (id: string) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;

  const folder = new URL('../../src/music/records/', import.meta.url);
  const records = readdirSync(folder, { withFileTypes: true }).filter((it) => it.isDirectory()).map(({ name }) =>
    JSON.parse(readFileSync(new URL(`${name}/record.json`, folder), 'utf8')) as { title: string; sides: { title: string; youtube?: string }[][] });
  for (const { title, sides } of records) {
    const films = sides.flat().filter((it) => it.youtube);
    if (!films.length) continue;
    test(`Every piece of “${title}” is still on YouTube`, async ({ request }) => {
      for (const film of films) {
        const answer = await request.get(about(film.youtube!));
        expect.soft(answer.status(), `“${film.title}” (${film.youtube})`).toBe(200);
      }
    });
  }

  test('The film in the vault is still on YouTube, and may be shown in here', async ({ request }) => {
    expect((await request.get(about(FILM.id))).status(), `“${FILM.title}”, see src/finance/film.ts`).toBe(200);
  });

  test('There are still live pictures from the space station', async ({ open, request }) => {
    const page = await open('planetarium/orbit/');
    await expect(page.locator('[data-planetarium=orbit]').getByRole('button', { name: 'Look down from there' }), 'there should be a button for them').toBeVisible();
    expect((await request.get(about(CAMERA))).status(), 'the film should still be there, see CAMERA in src/planetarium/live/satellites.ts').toBe(200);
  });

  test('YouTube’s player gets along with our record player', async ({ open }) => {
    const page = await open('music/player/#youtube=1fnzcAFy8d8');
    await page.locator('[data-music=player]').getByRole('button', { name: 'Put it on' }).click();
    await from(page, 'www.youtube.com');
    await expect(page.frameLocator('iframe[src*="youtube-nocookie.com"]').locator('#movie_player'), 'the player should be there').toBeVisible();
  });
});

test.describe('Books that somebody reads aloud', () => {
  const folder = new URL('../../src/reading/books/', import.meta.url);
  for (const id of readdirSync(folder)) {
    let heard: { parts: { file: string }[] };
    let title: string;
    try {
      heard = JSON.parse(readFileSync(new URL(`${id}/heard.json`, folder), 'utf8')) as typeof heard;
      ({ title } = JSON.parse(readFileSync(new URL(`${id}/book.json`, folder), 'utf8')) as { title: string });
    } catch {
      // Not every book has been recorded, and not everything in there is a book.
      continue;
    }
    test(`The recording of “${title}” is still at the Internet Archive`, async ({ request }) => {
      const { parts } = heard;
      for (const { file } of [parts[0]!, parts.at(-1)!]) {
        const answer = await request.get(`https://archive.org/download/${file}`, { headers: { range: 'bytes=0-1' }, timeout: 40_000 });
        expect.soft(answer.status(), file).toBe(206);
      }
    });
  }

  test('One of them can be heard on the page', async ({ open }) => {
    const page = await open('reading/book/#a-christmas-carol');
    const book = page.locator('[data-reading=book]');
    await book.locator('.bar .play').click();
    await expect.poll(() => page.evaluate(() => window.teller.on && !window.teller.waiting), { message: 'somebody should read', timeout: 60_000 }).toBe(true);
    const at = await page.evaluate(() => window.teller.letter);
    await expect.poll(() => page.evaluate(() => window.teller.letter), { message: 'and get on with it', timeout: 60_000 }).toBeGreaterThan(at);
    await from(page, 'archive.org');
  });
});

test('Every link that leads out of the house leads somewhere', async ({ request, open }) => {
  const page = await open('rules/');
  const written = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')].map((a) => a.href));
  const all = [...new Set([...written, ...neighbours.map((n) => n.link), ...missions.map((m) => m.page)])].filter((url) => !url.startsWith(new URL(page.url()).origin));
  const dead: string[] = [];
  // Six at a time, and nobody gets asked for more than the head of a page.
  const queue = [...all];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      const status = await request.get(url, { timeout: 25_000, maxRedirects: 8 }).then((r) => r.status(), (e: Error) => (/ENOTFOUND/.test(e.message) ? 404 : 0));
      // Many pages do not like to be asked by a program. That does not mean that they are gone.
      if (status === 404 || status === 410) dead.push(url);
    }
  }));
  expect(all.length).toBeGreaterThan(30);
  expect(dead, 'these do not').toEqual([]);
});
