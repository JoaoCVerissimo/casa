import type { Page } from '@playwright/test';
import { expect, PATIENT } from './kit';

/** What the tests for the tables in the back room have in common. Everybody at such a table has a browser of their own. */
export const sheet = (page: Page) => page.locator('[data-backroom].here');
export const news = (page: Page) => sheet(page).locator('.news');
export const button = (page: Page, name: string | RegExp) => sheet(page).getByRole('button', { name, exact: true });
export const link = (page: Page) => sheet(page).getByLabel('Send this link to whoever you want to play with');
export const called = (page: Page, name: string) => sheet(page).getByLabel('What the others call you').fill(name);
/** It takes a few seconds until somebody finds out what the others have done. */
export const soon = { timeout: 14_000 * PATIENT };
/** The code of a table, the way the server knows it. */
export const bare = (code: string) => code.replace('-', '');

/** Opens a table, and says what its code is. */
export async function open(page: Page, name = 'Ana'): Promise<string> {
  await called(page, name);
  await button(page, 'Open a table').click();
  await expect(link(page)).toHaveValue(/\/backroom\/[a-z]+\/#[a-z2-9]{3}-[a-z2-9]{3}$/);
  const url = new URL(await link(page).inputValue());
  expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe(url.pathname + url.hash);
  return url.hash.slice(1);
}
/** Somebody who has no browser, and asks the server all by themselves. */
export const asker = <Ask, Reply>(game: string) => (page: Page, it: Ask): Promise<Reply> =>
  page.evaluate(async ([game, it]) => (await fetch(`/api/${game}/`, { method: 'POST', body: JSON.stringify(it) })).json() as Promise<Reply>, [game, it] as const);
