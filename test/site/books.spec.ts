import type { Page } from '@playwright/test';
import { books } from '../../src/games/books';
import { games, TITLES, type GameId } from '../../src/games/pages';
import { BOOKS } from '../../src/games/plan';
import { address, expect, land, swipe, test, touch } from './kit';
import { points } from './tables';

/** The books in the games room that teach how to play. What their pictures show is checked in `src/games/books/books.test.ts`. */

const book = (page: Page, id: GameId) => page.getByRole('dialog', { name: TITLES[id].title });
const picture = (page: Page) => page.locator('.reading .picture');
const heading = (page: Page) => page.locator('.reading .paper h2');
/** What can be seen of a picture right now. */
const drawn = (page: Page) => picture(page).locator('.print svg').innerHTML();

test('a book comes off the shelf, its pages turn, and it goes back again', { tag: '@core' }, async ({ visit }) => {
  const page = await visit('games/');
  await touch(page, 'games/books');
  await land(page, 'games/books');
  await page.getByRole('link', { name: TITLES.chess.title }).click();
  const it = book(page, 'chess');
  await expect(it.getByRole('heading', { name: TITLES.chess.title })).toBeFocused();
  await expect(it.getByRole('navigation', { name: 'Contents' }).getByRole('link')).toHaveCount(books.chess.length);

  await it.getByRole('link', { name: 'The knight' }).click();
  await expect(heading(page)).toHaveText('The knight');
  await expect(it.locator('.where')).toHaveText(`6 of ${books.chess.length}`);
  expect(address(page)).toBe('/games/books/#chess/6');
  await it.getByRole('button', { name: 'The next page' }).click();
  await expect(heading(page)).toHaveText('The pawn');
  await expect(it.getByRole('status')).toHaveText(`Page 7 of ${books.chess.length}. The pawn`);
  // Nothing is left of the page that has just turned.
  await expect(it.locator('.flap, .old')).toHaveCount(0);
  await expect(it.locator('h2')).toHaveCount(1);

  await it.getByRole('button', { name: 'Put it back' }).click();
  await expect(it).toBeHidden();
  // The browser says that a book has been closed a moment after it is gone.
  await expect.poll(() => address(page)).toBe('/games/books/');
  await expect(page.locator('.casa')).toHaveAttribute('data-here', 'games/books');
});

/** The middle of each of the four, on the picture of the shelf. */
const spines = async (page: Page) => {
  const at = await points(page, 'books');
  return games.map(({ id }, i) => ({ id, ...at(BOOKS.x + (i - 1.5) * (BOOKS.thick + 0.002), BOOKS.y + BOOKS.high / 2, BOOKS.z) }));
};

test('a book can be taken by its back as well', async ({ visit }) => {
  const page = await visit('games/books/');
  expect(Object.keys(BOOKS.colours)).toEqual(games.map(({ id }) => id));
  const layer = page.locator('[data-games="books"] .touch');
  for (const { id, x, y } of await spines(page)) {
    await page.mouse.move(x, y);
    await expect(layer).toHaveCSS('cursor', 'pointer');
    await page.mouse.click(x, y);
    await expect(book(page, id)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(book(page, id)).toBeHidden();
  }
  // Next to them there is only the wood of the shelf.
  const { x, y } = (await spines(page))[0]!;
  await page.mouse.move(x, y - 400);
  await expect(layer).toHaveCSS('cursor', 'auto');
  await page.mouse.click(x, y - 400);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('a book can be taken by its back, and the page still scrolls from there', async ({ visit, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chrome lends its fingers to a test');
    const page = await visit('games/books/');
    const { id, x, y } = (await spines(page))[2]!;
    await swipe(page, { x, y }, { x, y: y - 160 });
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    const sheet = page.locator('.place.here');
    await expect.poll(() => sheet.evaluate((it) => Math.max(it.scrollTop, scrollY))).toBeGreaterThan(90);
    // By now, the paper may lie on top of the books. So back up again, as soon as it does not glide on any more.
    await expect.poll(() => sheet.evaluate((it) => (it.scrollTo({ top: 0, behavior: 'instant' }), scrollTo({ top: 0, behavior: 'instant' }), new Promise((go) => setTimeout(() => go(Math.max(it.scrollTop, scrollY)), 200))))).toBe(0);
    const back = (await spines(page)).find((it) => it.id === id)!;
    await page.touchscreen.tap(back.x, back.y);
    await expect(book(page, 'patience')).toBeVisible();
  });
});

test('whoever is in a hurry does not have to wait for a page to turn', async ({ visit }) => {
  const page = await visit('games/books/', { hash: 'chess/2' });
  await expect(heading(page)).toBeFocused();
  const { flaps, moving } = await page.evaluate(async () => {
    const next = document.querySelector<HTMLElement>('.reading [aria-label="The next page"]')!;
    const soon = () => new Promise((go) => setTimeout(go, 90));
    let flaps = 0;
    for (let i = 0; i < 4; i++) {
      next.click();
      await soon();
      flaps = Math.max(flaps, document.querySelectorAll('.reading .flap').length);
    }
    // The picture waits until its page has arrived.
    return { flaps, moving: document.querySelector('.reading .picture .key:not(.quiet)')!.textContent };
  });
  expect(flaps).toBe(1);
  expect(moving).toBe('Play');
  await expect(heading(page)).toHaveText(books.chess[5]!.title);
  await expect(picture(page).getByRole('button', { name: 'Stop' })).toBeVisible();
  await expect(page.locator('.reading .flap')).toHaveCount(0);
  // A book that is closed in the middle of it stays quiet.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.waitForTimeout(900);
  expect(await page.locator('.reading .picture .key:not(.quiet)').textContent()).toBe('Play');
});

test('from a game to its book, and from there back to the game', async ({ visit }) => {
  const page = await visit('games/patience/');
  await page.locator('[data-games=patience]').getByRole('link', { name: 'How to play' }).click();
  await land(page, 'games/books');
  await expect(book(page, 'patience')).toBeVisible();
  await book(page, 'patience').getByRole('link', { name: 'Play it' }).click();
  await land(page, 'games/patience');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // The way back leads into the book again.
  await page.goBack();
  await land(page, 'games/books');
  await expect(book(page, 'patience')).toBeVisible();
});

test.describe('the address', () => {
  for (const [hash, title] of [['pool/4', 'Where the white one goes'], ['pool', TITLES.pool.title], ['pool/999', 'At this table'], ['pool/-3', TITLES.pool.title], ['pool/what', TITLES.pool.title], ['pool/%', TITLES.pool.title]] as const) {
    test(`#${hash} opens the book at “${title}”`, async ({ visit }) => {
      const page = await visit('games/books/', { hash });
      await expect(heading(page)).toHaveText(title);
    });
  }
  test('of a book that nobody has written opens nothing', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'poker/2' });
    await expect(page.locator('[data-games=books] .four a')).toHaveCount(games.length);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });
  test('can change while a book is open', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'pool/4' });
    await expect(heading(page)).toHaveText('Where the white one goes');
    await page.evaluate(() => void (location.hash = 'pinball/3'));
    await expect(book(page, 'pinball')).toBeVisible();
    await expect(heading(page)).toHaveText('The flippers');
  });
});

test('with nothing but the keyboard', async ({ visit }) => {
  const page = await visit('games/books/');
  const link = page.getByRole('link', { name: TITLES.pinball.title });
  await link.focus();
  await page.keyboard.press('Enter');
  const it = book(page, 'pinball');
  await expect(it.getByRole('heading')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(heading(page)).toHaveText('What it is about');
  await expect(heading(page)).toBeFocused();
  await page.keyboard.press('End');
  await expect(heading(page)).toHaveText('At this machine');
  await page.keyboard.press('ArrowRight');
  await expect(heading(page)).toHaveText('At this machine');
  await page.keyboard.press('Home');
  await expect(heading(page)).toHaveText(TITLES.pinball.title);
  await page.keyboard.press('ArrowRight');
  // On the slider the same keys go through the picture, and the page stays where it is.
  const slider = it.getByRole('slider', { name: 'How far the picture is' });
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Step 4 of 4. And this is what it is all about: not going there.');
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Step 3 of 4. These two are yours.');
  await expect(heading(page)).toHaveText('What it is about');
  // Escape closes the book, and only the next one leaves the shelf.
  await page.keyboard.press('Escape');
  await expect(it).toBeHidden();
  await expect(link).toBeFocused();
  await expect(page.locator('.casa')).toHaveAttribute('data-here', 'games/books');
  await page.keyboard.press('Escape');
  await land(page, 'games');
});

test.describe('a picture', () => {
  test('begins by itself, plays once, and can be played again', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'pinball/2' });
    const it = picture(page);
    await expect(it.getByRole('button', { name: 'Stop' })).toBeVisible();
    await expect(it.locator('.says')).toHaveText('A short pull. It gets around, and that is all.');
    const before = await drawn(page);
    await expect.poll(() => drawn(page)).not.toBe(before);
    await expect(it.getByRole('button', { name: 'Once more' })).toBeVisible({ timeout: 25_000 });
    await expect(it.locator('.says')).toHaveText('All the way. Past the sign, and over the star.');
    const after = await drawn(page);
    await page.waitForTimeout(400);
    expect(await drawn(page)).toBe(after);
    await it.getByRole('button', { name: 'Once more' }).click();
    await expect(it.locator('.says')).toHaveText('A short pull. It gets around, and that is all.');
  });

  test('stops when somebody wants it to, and when they turn the page', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'chess/19' });
    const it = picture(page);
    await it.getByRole('button', { name: 'Stop' }).click();
    const still = await drawn(page);
    await page.waitForTimeout(400);
    expect(await drawn(page)).toBe(still);
    await it.getByRole('button', { name: 'Play' }).click();
    await expect.poll(() => drawn(page)).not.toBe(still);
    await page.getByRole('button', { name: 'Put it back' }).click();
    const left = await drawn(page);
    await page.waitForTimeout(400);
    expect(await drawn(page)).toBe(left);
  });

  test('goes step by step, forwards and backwards', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'chess/15' });
    const it = picture(page);
    const steps = books.chess[14]!.film as readonly { say: string }[];
    await it.getByRole('button', { name: 'Stop' }).click();
    for (const { say } of steps.slice(1)) {
      await it.getByRole('button', { name: 'The next step' }).click();
      await expect(it.locator('.says')).toHaveText(say);
    }
    await expect(it.getByRole('button', { name: 'The next step' })).toBeDisabled();
    await it.getByRole('button', { name: 'The step before' }).click();
    await expect(it.locator('.says')).toHaveText(steps.at(-2)!.say);
  });
});

test.describe('for whoever asked for less movement', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing moves, and every step shows how it ends', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'pool/3' });
    const it = picture(page);
    await expect(it.getByRole('button', { name: 'Play' })).toBeVisible();
    const first = await drawn(page);
    await page.waitForTimeout(400);
    expect(await drawn(page)).toBe(first);
    await it.getByRole('button', { name: 'The next step' }).click();
    await expect(it.locator('.says')).toHaveText('Half. Thirty degrees.');
    const second = await drawn(page);
    expect(second).not.toBe(first);
    await page.waitForTimeout(400);
    expect(await drawn(page)).toBe(second);
    await page.getByRole('button', { name: 'The next page' }).click();
    await expect(page.locator('.reading .flap')).toHaveCount(0);
  });

  for (const { id, name } of games) {
    test(`every page about ${name.toLowerCase()} can be drawn, and its words fit onto the paper`, async ({ visit }) => {
      const page = await visit('games/books/', { hash: id });
      await expect(heading(page)).toHaveText(TITLES[id].title);
      for (const [i, { title, about }] of books[id].entries()) {
        await page.keyboard.press('ArrowRight');
        await expect(heading(page)).toHaveText(title);
        await expect(picture(page).getByRole('img', { name: about, exact: true })).toBeVisible();
        const { over, shown } = await page.evaluate(() => ({
          over: [...document.querySelectorAll('.reading .leaf')].map((l) => l.scrollHeight - l.clientHeight),
          shown: document.querySelector('.reading .print svg')!.getBoundingClientRect().height,
        }));
        expect(over, `page ${i + 1}`).toEqual([0, 0]);
        expect(shown, `page ${i + 1}`).toBeGreaterThan(300);
      }
      await expect(page.getByRole('button', { name: 'The next page' })).toBeDisabled();
    });
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });

  test('it is one page at a time: the title, the picture, and then the words', async ({ visit }) => {
    const page = await visit('games/books/', { hash: 'patience/3' });
    const it = book(page, 'patience');
    const tops = await Promise.all([heading(page), picture(page).locator('.print'), it.locator('.text')].map(async (l) => (await l.boundingBox())!.y));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    // Every key is in the window, and none of them lies on another one.
    for (const name of ['Contents', 'The page before', 'The next page', 'Put it back']) await expect(it.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    await expect(it.getByRole('link', { name: 'Play it' })).toBeInViewport({ ratio: 1 });
  });

  test('a finger turns the page', async ({ visit, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome lends its fingers to a test.');
    const page = await visit('games/books/', { hash: 'patience/3' });
    await expect(heading(page)).toHaveText('Several at once');
    await swipe(page, { x: 300, y: 200 }, { x: 90, y: 206 });
    await expect(heading(page)).toHaveText('What lies underneath');
    await swipe(page, { x: 90, y: 200 }, { x: 300, y: 206 });
    await expect(heading(page)).toHaveText('Several at once');
    // Up is for reading on, and does not turn anything.
    await swipe(page, { x: 200, y: 420 }, { x: 190, y: 150 });
    await expect(heading(page)).toHaveText('Several at once');
    expect(await page.locator('.reading .paper').evaluate((it) => it.scrollTop)).toBeGreaterThan(50);
  });
});

test('says so when a book does not arrive, and tries again', async ({ visit }) => {
  // Every browser has its own words for that.
  const page = await visit('games/books/', { fine: /ERR_FAILED|Failed to fetch|dynamically imported|Importing a module|Loading failed for the|JSHandle@object/ });
  let lost = true;
  await page.route(/\/_astro\/.*\.js$/, (route) => (lost ? route.abort() : route.continue()));
  await page.getByRole('link', { name: TITLES.pool.title }).click();
  const it = book(page, 'pool');
  await expect(it).toContainText('This book did not arrive. Are you online?');
  lost = false;
  await it.getByRole('button', { name: 'Try again' }).click();
  await expect(it.getByRole('heading', { name: TITLES.pool.title })).toBeFocused();
  await expect(it.getByRole('navigation', { name: 'Contents' }).getByRole('link')).toHaveCount(books.pool.length);
});

test('a slow book that is closed and opened again meanwhile still opens where it should', async ({ visit }) => {
  const page = await visit('games/books/');
  let arrive = () => {};
  const waits = new Promise<void>((go) => (arrive = go));
  await page.route(/\/_astro\/pool\..*\.js$/, async (route) => {
    await waits;
    await route.continue();
  });
  await page.getByRole('link', { name: TITLES.pool.title }).click();
  const it = book(page, 'pool');
  await it.getByRole('button', { name: 'Put it back' }).click();
  await expect(it).toBeHidden();
  // The address follows a moment later, and would take the new one with it.
  await expect.poll(() => address(page)).toBe('/games/books/');
  await page.evaluate(() => void (location.hash = 'pool/4'));
  await expect(it).toBeVisible();
  // There is nothing to read yet, so nothing says that there is.
  await expect(it.getByRole('heading')).toHaveCount(0);
  arrive();
  await expect(heading(page)).toHaveText('Where the white one goes');
  expect(address(page)).toBe('/games/books/#pool/4');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every page of all four can be read', async ({ page }) => {
    await page.goto('/games/books/');
    const it = page.locator('[data-games=books]');
    await expect(it.locator('h4')).toHaveText(games.flatMap(({ id }) => books[id].map((p) => p.title)));
    const words = await it.innerText();
    expect(words).toContain('It ends one move earlier.');
    expect(words).not.toContain('*');
    // And a link from a game leads right to its book.
    await page.goto('/games/pool/');
    await page.getByRole('link', { name: 'How to play' }).first().click();
    await expect(page.locator('#pool')).toBeInViewport();
  });
});
