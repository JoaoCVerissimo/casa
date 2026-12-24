import { expect, test as plain, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

export { expect };

/** What other people's servers answer, by the name of the server. No test ever asks a real one. */
export type Answers = Record<string, (url: URL) => unknown>;
/** An answer that is not data, but a page or a script. */
export class Text {
  constructor(readonly type: 'text/html' | 'text/javascript' | 'text/plain', readonly body: string) {}
}

export interface Ways {
  /** The moment it is in the house. A spring afternoon, unless somebody wants something else. */
  at?: string;
  answers?: Answers;
  /** What comes after the `#`. */
  hash?: string;
  /** What the browser may complain about, because the test wants something to go wrong. */
  fine?: RegExp;
}

interface Kit {
  /** Goes to a page of the house, and waits until there is something to do there. */
  visit(path?: string, ways?: Ways): Promise<Page>;
  /** Everything that went wrong on the way. A test only passes when nothing did. */
  wrong: string[];
}

export const test = plain.extend<Kit>({
  wrong: async ({}, use) => {
    const wrong: string[] = [];
    await use(wrong);
    expect(wrong, 'what went wrong on the way').toEqual([]);
  },
  visit: async ({ page, context, baseURL, wrong }, use) => {
    const home = new URL(baseURL!).origin;
    let answers: Answers = {};
    let fine: RegExp | undefined;
    page.on('pageerror', (e) => wrong.push(`error: ${e.message}`));
    page.on('console', (m) => {
      // Reading a picture back for a test makes the graphics card wait, and the ear is of an old kind. Chrome says so.
      if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|ScriptProcessorNode/.test(m.text()) && !fine?.test(m.text())) wrong.push(`${m.type()}: ${m.text()}`);
    });
    page.on('response', (r) => r.status() >= 400 && wrong.push(`${r.status()}: ${r.url()}`));
    await context.route((url) => url.origin !== home, async (route) => {
      const url = new URL(route.request().url());
      const answer = answers[url.host]?.(url);
      if (answer === undefined) wrong.push(`asked a stranger: ${url.href}`);
      if (answer === undefined || answer === null) return route.abort();
      const headers = { 'access-control-allow-origin': '*' };
      if (answer instanceof Text) return route.fulfill({ contentType: answer.type, body: answer.body, headers });
      return route.fulfill({ json: answer, headers });
    });
    // Nobody picks up. A test that needs a live line lays one itself.
    await context.routeWebSocket(() => true, (line) => void line.close());
    await use(async (path = '', { at = '2026-03-21T15:00', answers: some = {}, hash = '', fine: may } = {}) => {
      answers = some;
      fine = may;
      await page.goto(`/${path}?at=${at}${hash && `#${hash}`}`);
      await expect(page.locator('.casa')).toHaveClass(/\bready\b/, { timeout: 30_000 });
      return page;
    });
  },
});

/** Waits until somebody has arrived somewhere. */
export async function land(page: Page, id: string): Promise<void> {
  const casa = page.locator('.casa');
  await expect(casa).toHaveAttribute('data-here', id, { timeout: 15_000 });
  await expect(casa).not.toHaveAttribute('data-walking', /.*/, { timeout: 15_000 });
}

/** Touches something in a room, the way somebody with a mouse does. */
export async function touch(page: Page, id: string): Promise<void> {
  const { x, y } = await page.locator(`.here [data-spot="${id}"]`).evaluate((a) => a.getBoundingClientRect().toJSON() as DOMRect);
  await page.mouse.click(x, y);
}

/** The address, without the moment that the tests put into it. */
export const address = (page: Page): string => {
  const { pathname, hash } = new URL(page.url());
  return pathname + hash;
};

/** What a page saves while somebody does something. */
export async function saves(page: Page, act: () => Promise<unknown>, many = 1): Promise<{ name: string; path: string; data: Buffer }[]> {
  const all = new Promise<{ name: string; path: string; data: Buffer }[]>((done) => {
    const got: Promise<{ name: string; path: string; data: Buffer }>[] = [];
    page.on('download', (d) => {
      got.push(d.path().then((path) => ({ name: d.suggestedFilename(), path, data: readFileSync(path) })));
      if (got.length === many) void Promise.all(got).then(done);
    });
  });
  await act();
  return all;
}
