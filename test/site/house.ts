import type { Page } from '@playwright/test';
import { PASSWORD } from '../lock';

/** What only whoever lives here may do. The house at home has a lock whose password everybody knows, see `test/lock.ts`. */
export const REAL = !!process.env.SITE;
export const ONLY_HERE = 'The real house has a real password, and no test knows it.';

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
