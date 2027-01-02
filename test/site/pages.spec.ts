import type { Page } from '@playwright/test';
import { wayTo } from '../../src/casa/house';
import { person } from '../../src/data/profile';
import { pages, rooms } from './addresses';
import { expect, land, PATIENT, test, touch } from './kit';
import { ways } from './world';

test.describe('every page', { tag: '@core' }, () => {
  for (const id of pages) {
    test(`/${id}`, async ({ visit, page }) => {
      // Only the finance room, the planetarium and the paper on the table ask other people for something, all by themselves.
      await visit(id && `${id}/`, /^(finance|planetarium|paper)/.test(id) ? ways(id) : {});
      await expect(page.locator('.casa')).toHaveAttribute('data-here', id);
      await expect(page.locator('.place.here')).toHaveCount(1);
      // The way back leads one step up. From the library there is none.
      const home = page.locator('.home');
      const up = id.includes('/') ? id.split('/')[0] : wayTo(id)?.from;
      if (id) await expect(home).toHaveAttribute('href', up ? `/${up}/` : '/');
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

test.describe('an address that is nearly right', () => {
  const meant = (page: Page) => page.getByRole('status');
  // A Mac takes `Study/CV/` for the real address. So the one with capitals is wrong in another way as well.
  for (const [path, name, where, to] of [['chess/', 'Chess', 'in the games room', 'games/chess'], ['My/CV/', 'The CV', 'in the study', 'study/cv'], ['tools/slim', 'Smaller PDF', 'in the workshop', 'workshop/slim']] as const)
    test(`/${path} says what somebody may have meant`, async ({ page }) => {
      const answer = await page.goto(`/${path}`);
      // It is only a guess, and nobody should keep the address because of it.
      expect(answer!.status()).toBe(404);
      await expect(meant(page)).toContainText(/^Did you mean/);
      await expect(meant(page)).toContainText(`${name}, ${where}`);
      await meant(page).getByRole('link', { name, exact: true }).click();
      await land(page, to);
    });

  test('shows at most three, and none if nothing is called like that', async ({ page }) => {
    await page.goto('/push/');
    await expect(meant(page).getByRole('link')).toHaveCount(3);
    for (const path of ['/zebra/', '/%3Cimg%20src=x%3E/', '/']) {
      const list = page.waitForResponse('**/everything.json');
      await page.goto(`/attic${path}`);
      await (await list).finished();
      await expect(page.getByRole('link')).toHaveText(['Back to the library']);
    }
  });

  test('leads back to the library if there is no list', async ({ page }) => {
    await page.route('**/everything.json', (route) => route.abort());
    const lost = page.waitForEvent('requestfailed');
    await page.goto('/chess/');
    await lost;
    await expect(page.getByRole('link')).toHaveText(['Back to the library']);
    await page.getByRole('link').click();
    await land(page, '');
  });
});

test.describe('an address from before the house had a study', { tag: '@core' }, () => {
  for (const [old, now, hash] of [['shelf', 'study/shelf', 'shop'], ['book', 'study/book', 'paper'], ['tv', 'study/tv', '400'], ['cv', 'study/cv', '']] as const) {
    test(`/${old} still leads there`, async ({ page, request }) => {
      const answer = await request.get(`/${old}/?at=2026-03-21T15:00`, { maxRedirects: 0 });
      // For good, so that whoever keeps a link writes down the new one.
      expect(answer.status()).toBe(308);
      expect(answer.headers().location).toBe(`/${now}/?at=2026-03-21T15:00`);
      // Without the slash at the end, and with a page of it, the way people have written it down.
      await page.goto(`/${old}${hash && `#${hash}`}`);
      await land(page, now);
      expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe(`/${now}/${hash && `#${hash}`}`);
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const id of [...rooms, 'study/cv', 'study/shelf', 'study/book', 'study/tv', 'rules', 'music/records', 'games/books']) {
    test(`/${id} can still be read`, async ({ page }) => {
      await page.goto(`/${id && `${id}/`}`);
      const words = (await page.locator('.place.here').innerText()).trim();
      expect(words.length).toBeGreaterThan(id.includes('/') || id === 'rules' ? 80 : 15);
      // Somebody can get to the other rooms from here, or back.
      expect(await page.locator('a[href^="/"]:visible').count()).toBeGreaterThan(0);
      // And whatever leads to another part of the page does.
      const within = await page.locator('a[href^="#"]:visible').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
      for (const to of within) await expect(page.locator(`[id="${to.slice(1)}"]`), to).toHaveCount(1);
    });
  }
});

test('whoever gets no room still reads whose house it is', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${baseURL}/`);
  await expect(page.locator('.here').getByText(person.name)).toBeVisible();
  await context.close();
});

test.describe('without a graphics card', () => {
  for (const id of [...rooms, 'study/cv', 'study/shelf', 'study/book', 'study/tv', 'rules', 'workshop/random', 'music/records']) {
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
  /** Keeps an answer back until somebody lets it through, and then gives the page a moment to do something about it. */
  const slow = async (page: Page, what: RegExp) => {
    let open!: () => void;
    const soon = new Promise<void>((done) => (open = done));
    await page.route(what, (route) => soon.then(() => route.continue()));
    return async () => {
      const answer = page.waitForResponse(what);
      open();
      await (await answer).finished();
      await page.waitForTimeout(1000);
    };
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
  test('does not mind when somebody else has put a script in here, and that one gets lost', async ({ page }) => {
    let visits = 0;
    page.on('request', (it) => it.isNavigationRequest() && visits++);
    // An extension of the browser does this, and so does Vercel in its previews. The rules of the page keep it out.
    await page.route('**/music/', async (route) => {
      const answer = await route.fetch();
      const body = (await answer.text()).replace('</head>', '<script src="https://stranger.test/toolbar.js"></script></head>');
      await route.fulfill({ response: answer, body });
    });
    const turnedAway = page.waitForEvent('console', (it) => it.text().includes('https://stranger.test/toolbar.js'));
    await page.goto('/music/');
    await turnedAway;
    await alive(page);
    await expect(page.locator('html')).toHaveClass(/live/);
    expect(visits).toBe(1);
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
  test('opens the address of a room when its script gets lost on the way there', async ({ page }) => {
    await page.goto('/');
    await alive(page);
    await lose(page, /_astro\/room\.[\w-]+\.js$/, 1);
    await touch(page, 'music');
    await expect(page.locator('.casa')).toHaveAttribute('data-here', 'music', { timeout: 20_000 * PATIENT });
    await alive(page);
    await expect(page).toHaveURL(/\/music\/$/);
    await expect(page.getByRole('link', { name: 'The records' })).toBeVisible();
  });
  test('does not open the address of a room that somebody has turned away from', async ({ page }) => {
    let visits = 0;
    page.on('request', (it) => it.isNavigationRequest() && visits++);
    await page.goto('/');
    await alive(page);
    let lose!: () => void;
    const soon = new Promise<void>((done) => (lose = done));
    await page.route(/_astro\/room\.[\w-]+\.js$/, (route) => soon.then(() => route.abort()));
    const sent = page.waitForRequest(/_astro\/room\.[\w-]+\.js$/);
    await touch(page, 'music');
    await sent;
    await expect(page).toHaveURL(/\/music\/$/);
    await page.goBack();
    await expect(page).not.toHaveURL(/music/);
    lose();
    await page.waitForTimeout(1500);
    expect(visits).toBe(1);
    await land(page, '');
  });
  test('asks again for a sheet, as soon as somebody wants it to', async ({ page }) => {
    await page.goto('/workshop/');
    await alive(page);
    await lose(page, /_astro\/random\.[\w-]+\.js$/, 1);
    await page.getByRole('link', { name: 'Random number' }).first().click();
    const it = page.locator('[data-tool=random]');
    await expect(it).toContainText('This tool did not arrive. Are you online?');
    await it.getByRole('button', { name: 'Try again' }).click();
    await expect(it.getByLabel('From')).toBeVisible();
  });
  // While nobody has said yet whether the house is still the same.
  test('leaves a sheet alone that has arrived in the meantime', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome asks twice for the same script within one visit');
    await page.goto('/workshop/');
    await alive(page);
    const open = await slow(page, /\/workshop\/random\/$/);
    await lose(page, /_astro\/random\.[\w-]+\.js$/, 1);
    const knocks = page.waitForRequest(/\/workshop\/random\/$/);
    await page.getByRole('link', { name: 'Random number' }).first().click();
    await knocks;
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/workshop\/$/);
    await page.getByRole('link', { name: 'Random number' }).first().click();
    const it = page.locator('[data-tool=random]');
    await expect(it.getByLabel('From')).toBeVisible();
    await open();
    await expect(it.getByLabel('From')).toBeVisible();
    await expect(it).not.toContainText('did not arrive');
  });
  test('does not come in again when they have gone somewhere else', async ({ page }) => {
    let visits = 0;
    page.on('request', (it) => it.isNavigationRequest() && visits++);
    await page.goto('/workshop/');
    await alive(page);
    await lose(page, /_astro\/random\.[\w-]+\.js$/, Infinity);
    await page.getByRole('link', { name: 'Random number' }).first().click();
    const again = page.locator('[data-tool=random]').getByRole('button', { name: 'Try again' });
    await expect(again).toBeVisible();
    const open = await slow(page, /\/workshop\/random\/$/);
    const knocks = page.waitForRequest(/\/workshop\/random\/$/);
    await again.click();
    await knocks;
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/workshop\/$/);
    await open();
    expect(visits).toBe(1);
    await page.getByRole('link', { name: 'Random number' }).first().click();
    await expect(again).toBeVisible();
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

test.describe('when it gets rebuilt while somebody is inside', () => {
  test('a sheet that is only in the new house asks them to come in again', async ({ page }) => {
    let moved = true;
    await page.goto('/workshop/');
    await expect(page.locator('.casa.ready')).toBeAttached({ timeout: 20_000 * PATIENT });
    // From now on the old parts are gone, and the page names others.
    await page.route(/_astro\/.*\.js$/, (route) => (moved ? route.fulfill({ status: 404 }) : route.continue()));
    await page.route(/\/workshop\/random\/$/, async (route) => {
      if (!moved) return route.continue();
      const answer = await route.fetch();
      return route.fulfill({ response: answer, body: (await answer.text()).replaceAll(/(\/_astro\/Casa\.[^"]*)\.js"/g, '$1-new.js"') });
    });
    await page.getByRole('link', { name: 'Random number' }).first().click();
    const it = page.locator('[data-tool=random]');
    await expect(it).toContainText('The house has been rebuilt since you came in');
    moved = false;
    await it.getByRole('button', { name: 'Come in again' }).click();
    await expect(it.getByLabel('From')).toBeVisible({ timeout: 20_000 * PATIENT });
    await expect(it).not.toContainText('rebuilt');
  });
});
