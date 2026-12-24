import { chapters, links, projects } from '../../src/data/profile';
import { spreads } from '../../src/library/book/scenes';
import { volumes } from '../../src/library/shelf/volumes';
import { address, expect, land, PATIENT, test, touch } from './kit';

test('the library has a name, and nothing to read', async ({ visit }) => {
  const page = await visit();
  await expect(page).toHaveTitle('Tardis');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tardis');
  // Whatever there is to find out, people find out by themselves.
  await expect(page.locator('.here p, .here .lead')).toHaveCount(0);
});

test.describe('the shelf', () => {
  test('gives out a book, and takes it back', { tag: '@daily' }, async ({ visit }) => {
    const page = await visit();
    await touch(page, 'shelf');
    await land(page, 'shelf');
    const reader = page.locator('.reader');
    const first = volumes[0]!;
    await page.locator('.spine').first().click();
    await expect(reader).toBeVisible();
    await expect(reader.getByRole('heading', { level: 3 })).toHaveText(first.title);
    await expect.poll(() => address(page)).toBe(`/shelf/#${first.id}`);

    // It is still on its way out of the shelf. Whoever wants the next one does not have to ask twice.
    await page.keyboard.press('ArrowRight');
    await expect(reader.locator('h3')).toHaveText(volumes[1]!.title);
    await reader.getByRole('button', { name: 'Previous' }).click();
    await expect(reader.locator('h3')).toHaveText(first.title);
    await reader.getByRole('button', { name: 'Next' }).click();
    await expect(reader.locator('h3')).toHaveText(volumes[1]!.title);
    await page.waitForTimeout(1800);
    await reader.getByRole('button', { name: 'Previous' }).click();
    await expect(reader.locator('h3')).toHaveText(first.title);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await expect(reader.locator('h3')).toHaveText(volumes[3]!.title);
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft');
    await expect(reader.locator('h3')).toHaveText(volumes[1]!.title);
    // Whoever wants to put it back does not have to wait until it lies still.
    await reader.getByRole('button', { name: 'Put it back' }).click();
    await expect(reader).toBeHidden();
    expect(address(page)).toBe('/shelf/');
    await expect(page.locator(`[id="${volumes[1]!.id}"] .spine`)).toBeFocused();
    // Escape puts a book back first, and only then leaves the shelf.
    await page.keyboard.press('Escape');
    await land(page, '');
  });

  test('does not keep anybody who is in a hurry', async ({ visit }) => {
    const page = await visit('shelf/');
    const reader = page.locator('.reader');
    await page.locator('.spine').first().click();
    await expect(reader).toBeVisible();
    // Once closes it properly, twice closes it at once.
    await page.keyboard.press('Escape');
    await expect(reader).toBeHidden();
    await expect(page.locator('.spine').first()).toBeFocused();
    await page.locator('.spine').nth(2).click();
    await expect(reader).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(reader).toBeHidden();
    await page.locator('.spine').nth(3).click();
    await expect(reader.locator('h3')).toHaveText(volumes[3]!.title);
    await page.waitForTimeout(2200);
    await expect(reader).toBeVisible();
  });

  test('has something to say in every volume', async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('shelf/');
    const leaf = page.locator('.reader .leaf');
    for (const v of volumes) {
      await page.locator(`[id="${v.id}"] .spine`).evaluate((b: HTMLElement) => b.click());
      await expect(leaf.locator('h3')).toHaveText(v.title);
      await expect(leaf.locator('.text')).toHaveText(v.text);
      if (v.link) await expect(leaf.locator('.go a')).toHaveAttribute('href', v.link.href);
      await page.keyboard.press('Escape');
      await expect(page.locator('.reader')).toBeHidden();
    }
  });

  test('opens at a book, for whoever got a link to it', async ({ visit }) => {
    const v = volumes.at(-1)!;
    const page = await visit('shelf/', { hash: v.id });
    await expect(page.locator('.reader h3')).toHaveText(v.title);
  });

  test('can be arranged in four ways, without losing a book', async ({ visit }) => {
    const page = await visit('shelf/');
    const order = () => page.locator('.library .slot').evaluateAll((all) => all.map((li) => li.id));
    const seen = new Set<string>();
    for (const by of ['subject', 'title', 'size', 'date']) {
      const button = page.getByRole('button', { name: by, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      const now = await order();
      expect([...now].sort()).toEqual(volumes.map((v) => v.id).sort());
      // On the page they come in the order in which they stand on the boards.
      const places = await page.locator('.library .slot').evaluateAll((all) => all.map((li) => li.getBoundingClientRect()).map(({ left, bottom }) => [Math.round(bottom), Math.round(left)] as const));
      places.slice(1).forEach(([foot, along], i) => expect(foot > places[i]![0] + 4 || along > places[i]![1], `${by}: ${now[i + 1]}`).toBe(true));
      seen.add(now.join());
    }
    expect(seen.size).toBe(4);
  });
});

test.describe('the pop-up book', () => {
  test('opens at the cover, and its pages can be turned', { tag: '@daily' }, async ({ visit }) => {
    const page = await visit();
    await touch(page, 'book');
    await land(page, 'book');
    const book = page.locator('.place.book');
    await expect(book).toHaveAttribute('data-page', '0');
    await book.getByRole('link', { name: 'Open the book' }).click();
    await expect(book).toHaveAttribute('data-page', '1');
    await expect.poll(() => address(page)).toBe(`/book/#${spreads[0]!.id}`);
    await page.keyboard.press('ArrowRight');
    await expect(book).toHaveAttribute('data-page', '2');
    await page.keyboard.press('ArrowLeft');
    await expect(book).toHaveAttribute('data-page', '1');
    // A click on the right half of the picture turns the page as well.
    await page.mouse.click(1000, 60);
    await expect(book).toHaveAttribute('data-page', '2');
  });

  test('has a page for every chapter, with a mark that leads to it', async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('book/');
    const marks = page.getByRole('navigation', { name: 'Chapters' }).getByRole('link');
    await page.locator('.place.book').getByRole('link', { name: 'Open the book' }).click();
    await expect(marks).toHaveCount(spreads.length);
    for (const [i, s] of spreads.entries()) {
      await marks.nth(i).click();
      await expect(page.locator('.place.book')).toHaveAttribute('data-page', String(i + 1));
      await expect(marks.nth(i)).toHaveAttribute('aria-current', 'step');
      expect(address(page)).toBe(`/book/#${s.id}`);
      const chapter = chapters.find((c) => c.id === s.id);
      if (chapter) await expect(page.getByRole('heading', { name: chapter.title, exact: true })).toBeInViewport();
    }
  });

  test('opens at a chapter, for whoever got a link to it', async ({ visit }) => {
    const page = await visit('book/', { hash: 'paper' });
    await expect(page.locator('.place.book')).toHaveAttribute('data-page', String(spreads.findIndex((s) => s.id === 'paper') + 1));
  });
});

test.describe('the television', () => {
  test('is off until somebody walks up to it, and stays on if they leave it on', async ({ visit }) => {
    const page = await visit();
    const power = page.locator('.switch');
    const heard = page.locator('.heard');
    await expect(power).toHaveAttribute('aria-pressed', 'false');
    await touch(page, 'tv');
    await land(page, 'tv');
    await expect(power).toHaveAttribute('aria-pressed', 'true');
    await expect(heard).not.toBeEmpty();
    await page.keyboard.press('Escape');
    await land(page, '');
    await expect(power).toHaveAttribute('aria-pressed', 'true');
    // Switched off, it stays off.
    await touch(page, 'tv');
    await land(page, 'tv');
    await page.waitForTimeout(700);
    await power.click();
    await expect(power).toHaveAttribute('aria-pressed', 'false');
    await expect(heard).toBeEmpty();
  });

  test('finds a page by its number, from the keyboard and from the remote', { tag: '@daily' }, async ({ visit }) => {
    const page = await visit('tv/');
    const heard = page.locator('.heard');
    await expect(heard).not.toBeEmpty();
    await page.keyboard.type('301', { delay: 60 });
    await expect(heard).toContainText(chapters[0]!.title);
    await expect.poll(() => address(page)).toBe('/tv/#301');
    const remote = page.getByRole('group', { name: 'Remote control' });
    for (const digit of ['4', '0', '1']) await remote.getByRole('button', { name: digit, exact: true }).click();
    await expect(heard).toContainText(projects[0]!.name);
    await remote.getByRole('button', { name: 'Page after' }).click();
    await expect(heard).toContainText(projects[1]!.name);
    await remote.getByRole('button', { name: 'Index', exact: true }).click();
    await expect.poll(() => address(page)).toBe('/tv/#100');
    // A number that nobody uses says so.
    await page.keyboard.type('799', { delay: 60 });
    await expect(heard).toContainText(/799|nothing|not/i);
  });

  test('has something behind every coloured key it names', async ({ visit }) => {
    const page = await visit('tv/');
    await expect(page.locator('.heard')).not.toBeEmpty();
    for (const colour of ['red', 'green', 'yellow', 'blue']) {
      await page.keyboard.type('100', { delay: 40 });
      const key = page.locator(`.remote .${colour}`);
      await expect(key).toHaveAttribute('aria-label', new RegExp(`^${colour}: (?!nothing)`));
      const before = await page.locator('.heard').innerText();
      await key.click();
      await expect.poll(() => page.locator('.heard').innerText()).not.toBe(before);
    }
  });

  test('opens at a page, for whoever got a link to it', async ({ visit }) => {
    const page = await visit('tv/', { hash: '400' });
    await expect(page.locator('.heard')).toContainText(projects[0]!.name);
  });
});

test.describe('the animals', () => {
  for (const [animal, name, to] of [['cat', 'GitHub', links.github], ['owl', 'LinkedIn', links.linkedin]] as const) {
    test(`the ${animal} knows the way to ${name}`, { tag: '@daily' }, async ({ visit, context }) => {
      const page = await visit('', { answers: { [new URL(to).host]: () => ({}) } });
      const spot = page.locator(`.here [data-spot="${animal}"]`);
      await expect(spot).toHaveAttribute('href', to);
      await expect(spot).toHaveText(name);
      // Somewhere in the room, wherever it is walking or sitting right now.
      const { x, y } = await spot.evaluate((a) => a.getBoundingClientRect().toJSON() as DOMRect);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1280);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(800);
      const other = context.waitForEvent('page');
      await touch(page, animal);
      const tab = await other;
      await tab.waitForURL(/linkedin|github/);
      expect(tab.url().replace(/\/$/, '')).toBe(to.replace(/\/$/, ''));
      // The library is still there, in its own tab.
      expect(address(page)).toBe('/');
    });
  }

  test('have somewhere to go', async ({ visit }) => {
    test.slow();
    const page = await visit();
    const where = () => page.evaluate(() => ['cat', 'owl'].map((id) => document.querySelector(`.here [data-spot="${id}"]`)!.getBoundingClientRect()).map(({ x, y }) => [Math.round(x), Math.round(y)]));
    const from = await where();
    // Within a minute, at least one of them has moved on.
    await expect.poll(async () => (await where()).some(([x, y], i) => Math.hypot(x! - from[i]![0]!, y! - from[i]![1]!) > 40), { timeout: 60_000 * PATIENT, intervals: [1000] }).toBe(true);
  });
});
