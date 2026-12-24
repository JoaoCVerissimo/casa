import type { Page } from '@playwright/test';
import { pages, rooms } from './addresses';
import { expect, land, PATIENT, test } from './kit';
import { ways } from './world';

test.describe('every page', () => {
  for (const id of pages) {
    test(`/${id}`, async ({ visit, page }) => {
      // Only the finance room and the planetarium ask other people for something, all by themselves.
      await visit(id && `${id}/`, /^(finance|planetarium)/.test(id) ? ways(id) : {});
      await expect(page.locator('.casa')).toHaveAttribute('data-here', id);
      await expect(page.locator('.place.here')).toHaveCount(1);
      // The way back leads one step up. From the library there is none.
      const home = page.locator('.home');
      if (id) await expect(home).toHaveAttribute('href', id.includes('/') ? `/${id.split('/')[0]}/` : '/');
      else await expect(home).toBeHidden();
    });
  }
});

test('an address nobody lives at leads back to the library', async ({ page }) => {
  const answer = await page.goto('/attic/of/my/neighbour/');
  expect(answer!.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'There is no such room' })).toBeVisible();
  await expect.poll(() => page.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Back to the library' }).click();
  await land(page, '');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const id of [...rooms, 'shelf', 'book', 'tv', 'rules', 'music/records']) {
    test(`/${id} can still be read`, async ({ page }) => {
      await page.goto(`/${id && `${id}/`}`);
      const words = (await page.locator('.place.here').innerText()).trim();
      expect(words.length).toBeGreaterThan(id.includes('/') || ['shelf', 'book', 'tv', 'rules'].includes(id) ? 80 : 15);
      // Somebody can get to the other rooms from here, or back.
      expect(await page.locator('a[href^="/"]:visible').count()).toBeGreaterThan(0);
      // And whatever leads to another part of the page does.
      const within = await page.locator('a[href^="#"]:visible').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
      for (const to of within) await expect(page.locator(`[id="${to.slice(1)}"]`), to).toHaveCount(1);
    });
  }
});

test.describe('without a graphics card', () => {
  for (const id of [...rooms, 'shelf', 'book', 'tv', 'rules', 'workshop/random', 'music/records']) {
    test(`/${id} turns into something to read`, async ({ page }) => {
      const wrong: string[] = [];
      page.on('pageerror', (e) => wrong.push(e.message));
      await page.addInitScript(() => {
        const ask = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
          return kind.startsWith('webgl') ? null : (ask as (...all: unknown[]) => unknown).call(this, kind, ...more);
        } as typeof ask;
      });
      await page.goto(`/${id && `${id}/`}`);
      await expect(page.locator('html')).not.toHaveClass(/live/);
      expect((await page.locator('.place.here').innerText()).trim().length).toBeGreaterThan(15);
      expect(wrong).toEqual([]);
    });
  }
});

test.describe('with a bad connection', () => {
  /** Loses the first so many of them. */
  const lose = (page: Page, what: RegExp, many: number) => {
    let left = many;
    return page.route(what, (route) => (left-- > 0 ? route.abort() : route.continue()));
  };
  const alive = (page: Page) => expect(page.locator('.casa.ready')).toBeAttached({ timeout: 20_000 * PATIENT });
  const toRead = async (page: Page) => {
    await expect(page.locator('html')).not.toHaveClass(/live/);
    await expect(page.locator('.place.here')).toBeVisible();
  };

  test('asks again for the light of a room', async ({ page }) => {
    // The first one is only the page thinking ahead.
    await lose(page, /light\.[\w-]+\.webp$/, 3);
    await page.goto('/gym/');
    await alive(page);
  });
  test('starts again when a script gets lost', async ({ page }) => {
    await lose(page, /_astro\/room\.[\w-]+\.js$/, 1);
    await page.goto('/music/');
    await alive(page);
    // The next one that gets lost gets another try as well.
    expect(await page.evaluate(() => sessionStorage.lost)).toBeUndefined();
  });
  test('turns into something to read when a script never arrives', async ({ page }) => {
    await lose(page, /_astro\/.*\.js$/, Infinity);
    await page.goto('/workshop/');
    await toRead(page);
  });
  test('turns into something to read when the light never arrives', async ({ page }) => {
    await lose(page, /light\.[\w-]+\.webp$/, Infinity);
    await page.goto('/');
    await toRead(page);
  });
  test('stays where it is when the postcard gets lost', async ({ page }) => {
    let visits = 0;
    page.on('request', (it) => it.isNavigationRequest() && visits++);
    await lose(page, /\.avif$/, Infinity);
    await page.goto('/');
    await alive(page);
    expect(visits).toBe(1);
  });
});
