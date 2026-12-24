import { type APIRequestContext, type BrowserContext, expect, type Locator, type Page, test as plain } from '@playwright/test';
import { letIn } from '../door';

/**
 * These tests go through the pages that are online, like anybody else, and ask all neighbours for real. They run every
 * Monday, see `.github/workflows/rounds.yml`. When one of them fails, what it is called ends up in the letter that says
 * what broke (`scripts/letter.ts`), so that has to be a sentence somebody understands without having seen the test.
 */
export { expect };

interface Ways {
  /** Whom nobody can reach this time, to see whether somebody else steps in. */
  without?: string[];
}
interface Kit {
  /** Goes to a page, and waits until there is something to do there. Nothing of our own may break on the way. */
  open(path?: string, ways?: Ways): Promise<Page>;
}

/** Whoever goes through all rooms, one after the other. What their browser has kept from the last page is there on the next one, so nobody gets asked too often. */
let visitor: BrowserContext | undefined;
/** What everybody has said to a visitor so far, by the name of the server: the status of the best answer. */
const heard = new WeakMap<BrowserContext, Map<string, number>>();

/** What TradingView draws is closed, so that no page can do anything with it. A test at least has to look inside. */
function unlocked(): void {
  const { attachShadow } = Element.prototype;
  Element.prototype.attachShadow = function (how) {
    return attachShadow.call(this, { ...how, mode: 'open' });
  };
}
/**
 * TradingView would like to know who has looked at what, and the house does not let it. That is how it should be. What
 * does not arrive is counted already, and neither is it the fault of the house if somebody else does not want to talk to it.
 */
const FINE = /snowplow|xstaging\.tv|^Failed to load resource|^Access to fetch at|GPU stall|GL Driver|ScriptProcessorNode|was preloaded using link preload/;

export const test = plain.extend<Kit>({
  open: async ({ browser, baseURL }, use) => {
    const home = new URL(baseURL!).origin;
    const ours = (url: string) => !url || url.startsWith(home);
    const wrong: string[] = [];
    const pages: Page[] = [];
    const others: BrowserContext[] = [];
    await use(async (path = '', { without = [] } = {}) => {
      const come = async () => {
        const it = await browser.newContext();
        await it.addInitScript(unlocked);
        return it;
      };
      let who = (visitor ??= await come());
      if (without.length) {
        others.push((who = await come()));
        await who.route((url) => without.includes(url.host), (route) => route.abort());
        await who.routeWebSocket((url) => without.includes(url.host), (line) => void line.close());
      }
      const page = await who.newPage();
      pages.push(page);
      if (!heard.has(who)) heard.set(who, new Map());
      const answers = heard.get(who)!;
      const said = (url: string, status: number) => {
        const { host } = new URL(url);
        answers.set(host, Math.min(answers.get(host) ?? 999, status));
      };
      // What somebody else does wrong has a test of its own. Often nobody would even notice, because there is a second way.
      page.on('pageerror', (e) => void wrong.push(e.message));
      page.on('console', (m) => void (m.type() === 'error' && ours(m.location().url) && !FINE.test(m.text()) && wrong.push(m.text())));
      page.on('response', (r) => {
        said(r.url(), r.status());
        if (r.status() >= 400 && ours(r.url())) wrong.push(`${r.url()} said ${r.status()}`);
      });
      page.on('websocket', (line) => line.on('framereceived', () => said(line.url(), 200)));
      letIn(await page.goto(`/${path}`));
      await expect(page.locator('.casa'), 'the house should open').toHaveClass(/\bready\b/, { timeout: 60_000 });
      return page;
    });
    for (const it of [...pages, ...others]) await it.close();
    expect([...new Set(wrong)], 'something went wrong on the way').toEqual([]);
  },
});

/** Waits until somebody has told this visitor something, on this page or on one before. */
export async function from(page: Page, host: string): Promise<void> {
  let status: number | undefined;
  await expect.poll(() => (status = heard.get(page.context())!.get(host)), { message: `${host} should answer` }).toBeTruthy();
  // They do answer. But this computer, or the one next to it, has asked too often, and that has nothing to do with the house.
  test.skip(status === 429 || (status === 403 && host === 'celestrak.org'), `${host} has had enough questions from this computer for now`);
  expect(status, `${host} should not refuse`).toBeLessThan(400);
}

/** An amount on a page, as a number. */
export async function amount(it: Locator): Promise<number> {
  await expect(it, 'there should be a price').toHaveText(/\d/);
  return Number((await it.innerText()).replace(/[^\d.]/g, ''));
}

/** Binance has to keep out some countries, and GitHub's computers may stand in one of them. Then nobody can check it from there. */
export async function binance(request: APIRequestContext, host = 'https://fapi.binance.com/fapi/v1/ping'): Promise<void> {
  const status = await request.get(host, { timeout: 20_000 }).then((r) => r.status(), () => 0);
  test.skip(status === 451 || status === 403, 'Binance does not talk to computers in the country this one is in');
}
