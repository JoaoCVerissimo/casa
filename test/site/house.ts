import type { BrowserContext, Page } from '@playwright/test';
import type { Best, Claim, Reply } from '../../src/games/scores/wire';
import { PASSWORD } from '../lock';

/** What only whoever lives here may do. The house at home has a lock whose password everybody knows, see `test/lock.ts`. */
export const REAL = !!process.env.SITE;
export const ONLY_HERE = 'The real house has a real password, and no test knows it.';

/**
 * Nobody in a test is real, so none of them belongs on a real list of the best. With this, whoever signs one only asks: the
 * house plays their game again, and writes nothing down. What it says to that is the list they get to see from then on.
 * Until then it is empty, or one day ten people are better than the tests, and there is no place to ask for.
 */
export async function onlyAsks(context: BrowserContext): Promise<void> {
  const lists = new Map<string, Best[]>();
  await context.route('**/api/scores/**', async (route) => {
    const claim = route.request().postDataJSON() as Claim | null;
    const answer = await route.fetch(claim ? { postData: { ...claim, name: `${claim.name}?` } } : {});
    const said = answer.ok() ? ((await answer.json()) as Reply) : null;
    // Closed, or not true, or nobody there. That is what a test should hear about.
    if (!said || !('best' in said)) return route.fulfill({ response: answer });
    const board = claim?.board ?? new URL(route.request().url()).searchParams.get('board')!;
    if (claim) lists.set(board, said.best);
    return route.fulfill({ json: { best: lists.get(board) ?? [] } });
  });
}

let street = 0;
/** From a place of their own, so that whoever types something wrong in one test does not have to wait in the next one. */
export const from = (page: Page): Promise<void> => page.context().setExtraHTTPHeaders({ 'x-real-ip': `192.0.2.${process.pid % 1000}.${++street}` });
/** Opens the lock with the password, or with something that is none. */
export async function unlock(page: Page, id: string, password = PASSWORD): Promise<void> {
  const it = page.locator(`[data-tool=${id}]`);
  await it.getByLabel('Password', { exact: true }).fill(password);
  await it.getByRole('button', { name: 'Open', exact: true }).click();
}
/** Whatever a page says to one of the doors, and what it gets to hear. */
export function overheard(page: Page, door: string): string[] {
  const all: string[] = [];
  page.on('request', (r) => r.url().includes(`/api/${door}/`) && all.push(r.postData() ?? ''));
  page.on('response', async (r) => r.url().includes(`/api/${door}/`) && all.push(await r.text().catch(() => '')));
  return all;
}
