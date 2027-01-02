import { certificates, chapters, links, person, projects, stack, writing } from '../../src/data/profile';
import { spreads } from '../../src/study/book/scenes';
import { newest, work } from '../../src/study/cv/facts';
import { volumes } from '../../src/study/shelf/volumes';
import { said } from './files';
import { address, expect, land, swipe, test, touch } from './kit';

test.describe('the CV', () => {
  const sheet = '[data-study="cv"]';

  test('lies on the desk, and says what the shelf and the book say', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('study/');
    await touch(page, 'study/cv');
    await land(page, 'study/cv');
    expect(address(page)).toBe('/study/cv/');
    const cv = page.locator(sheet);
    await expect(cv.getByRole('heading', { level: 2 })).toHaveText(person.name);
    for (const c of chapters.filter((c) => work.some((at) => at.roles.includes(c)))) {
      const it = cv.locator('article').filter({ has: page.getByRole('heading', { name: c.role, exact: true }) });
      await expect(it).toContainText(c.story);
      for (const fact of c.facts) await expect(it).toContainText(fact);
    }
    for (const it of [...certificates.map((c) => c.name), ...writing.map((w) => w.title), ...newest.map((p) => p.name), ...stack]) await expect(cv).toContainText(it);
    for (const to of [links.linkedin, links.github, links.paper, ...newest.map((p) => p.url)]) await expect(cv.locator(`a[href="${to}"]`).first()).toBeAttached();
  });

  test('gets printed when somebody presses the key', async ({ visit, page }) => {
    // The window of the printer would stop everything.
    await page.addInitScript(() => void Object.assign(window, { printed: 0, print: () => (window as unknown as { printed: number }).printed++ }));
    await visit('study/cv/');
    await page.getByRole('button', { name: 'Print it, or save it as a PDF' }).click();
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  });

  for (const [paper, size] of [['A4', { format: 'A4' }], ['American paper', { format: 'Letter' }]] as const)
    test(`takes two pages of ${paper}, with nothing of the house on them`, { tag: '@core' }, async ({ visit, page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chrome prints for a test');
      await visit('study/cv/');
      const pages = await said(await page.pdf(size));
      expect(pages).toHaveLength(2);
      const all = pages.flat().join(' ').replace(/\s+/g, ' ');
      expect(all.startsWith(person.name)).toBe(true);
      for (const { roles, org } of work) for (const it of [org, ...roles.map((r) => r.role)]) expect(all).toContain(it);
      // Whoever holds it in their hands cannot click on anything.
      expect(all).toContain('linkedin.com/in/');
      expect(all).toContain('github.com/');
      // Nor look up a paper that does not say what it is called. A line may end in the middle of either.
      for (const it of [chapters.find((c) => c.id === 'paper')!.printed!, links.paper.replace('https://', '')]) expect(all.replaceAll(' ', '')).toContain(it.replaceAll(' ', ''));
      for (const it of ['Back to', 'Print it', 'The shelf', 'House rules']) expect(all).not.toContain(it);
    });

  test('can be printed without JavaScript as well', async ({ browser, browserName, baseURL }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome prints for a test');
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`${baseURL}/study/cv/`);
    // A key that does nothing would be worse than none.
    await expect(page.locator(`${sheet} [data-print]`)).toBeHidden();
    const pages = await said(await page.pdf({ format: 'A4' }));
    expect(pages).toHaveLength(2);
    expect(pages.flat().join(' ')).not.toContain('Back to');
    await context.close();
  });

  test('fits onto a phone', async ({ visit, page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await visit('study/cv/');
    expect(await page.locator(sheet).evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('the shelf', () => {
  test('gives out a book, and takes it back', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('study/');
    await touch(page, 'study/shelf');
    await land(page, 'study/shelf');
    const reader = page.locator('.reader');
    const first = volumes[0]!;
    await page.locator('.spine').first().click();
    await expect(reader).toBeVisible();
    await expect(reader.getByRole('heading', { level: 3 })).toHaveText(first.title);
    await expect.poll(() => address(page)).toBe(`/study/shelf/#${first.id}`);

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
    expect(address(page)).toBe('/study/shelf/');
    await expect(page.locator(`[id="${volumes[1]!.id}"] .spine`)).toBeFocused();
    // Escape puts a book back first, and only then leaves the shelf.
    await page.keyboard.press('Escape');
    await land(page, 'study');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('has the next book for whoever swipes across this one', async ({ visit, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chrome lends its fingers to a test');
      const page = await visit('study/shelf/', { hash: volumes[1]!.id });
      await land(page, 'study/shelf');
      const title = page.locator('.reader h3');
      await expect(title).toHaveText(volumes[1]!.title);
      await swipe(page, { x: 320, y: 420 }, { x: 80, y: 428 });
      await expect(title).toHaveText(volumes[2]!.title);
      await swipe(page, { x: 80, y: 420 }, { x: 320, y: 412 });
      await expect(title).toHaveText(volumes[1]!.title);
    });
  });

  test('does not keep anybody who is in a hurry', async ({ visit }) => {
    const page = await visit('study/shelf/');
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
    await visit('study/shelf/');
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
    const page = await visit('study/shelf/', { hash: v.id });
    await expect(page.locator('.reader h3')).toHaveText(v.title);
  });

  test('leaves the address alone when somebody goes back to where they were', async ({ visit }) => {
    // The book has a chapter of the same name as a volume on the shelf.
    const chapter = chapters[2]!.id;
    const page = await visit('study/book/', { hash: chapter });
    await expect.poll(() => address(page)).toBe(`/study/book/#${chapter}`);
    await page.keyboard.press('/');
    await page.keyboard.type(projects[0]!.name);
    await expect(page.getByRole('option').first()).toBeVisible();
    await page.keyboard.press('Enter');
    await land(page, 'study/shelf');
    await expect(page.locator('.reader')).toBeVisible();
    await page.goBack();
    await land(page, 'study/book');
    await expect(page.locator('.reader')).toBeHidden();
    await expect.poll(() => address(page)).toBe(`/study/book/#${chapter}`);
  });

  test('can be arranged in four ways, without losing a book', async ({ visit }) => {
    const page = await visit('study/shelf/');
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
  test('opens at the cover, and its pages can be turned', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('study/');
    await touch(page, 'study/book');
    await land(page, 'study/book');
    const book = page.locator('.place.book');
    await expect(book).toHaveAttribute('data-page', '0');
    await book.getByRole('link', { name: 'Open the book' }).click();
    await expect(book).toHaveAttribute('data-page', '1');
    await expect.poll(() => address(page)).toBe(`/study/book/#${spreads[0]!.id}`);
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
    await visit('study/book/');
    const marks = page.getByRole('navigation', { name: 'Chapters' }).getByRole('link');
    await page.locator('.place.book').getByRole('link', { name: 'Open the book' }).click();
    await expect(marks).toHaveCount(spreads.length);
    for (const [i, s] of spreads.entries()) {
      await marks.nth(i).click();
      await expect(page.locator('.place.book')).toHaveAttribute('data-page', String(i + 1));
      await expect(marks.nth(i)).toHaveAttribute('aria-current', 'step');
      expect(address(page)).toBe(`/study/book/#${s.id}`);
      const chapter = chapters.find((c) => c.id === s.id);
      if (chapter) await expect(page.getByRole('heading', { name: chapter.title, exact: true })).toBeInViewport();
    }
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('has its pages turned by a finger, whichever way it swipes', { tag: '@core' }, async ({ visit, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chrome lends its fingers to a test');
      const page = await visit('study/book/');
      await land(page, 'study/book');
      const book = page.locator('.place.book');
      const on = (n: number) => expect(book).toHaveAttribute('data-page', String(n));
      await on(0);
      // Across the cover, across the picture, and across the words below it.
      await swipe(page, { x: 330, y: 300 }, { x: 90, y: 310 });
      await on(1);
      await swipe(page, { x: 330, y: 300 }, { x: 90, y: 290 });
      await on(2);
      await swipe(page, { x: 90, y: 700 }, { x: 330, y: 705 });
      await on(1);
      // Up and down is the way it has always been.
      await swipe(page, { x: 200, y: 640 }, { x: 205, y: 140 });
      await on(2);
    });
  });

  test('opens at a chapter, for whoever got a link to it', async ({ visit }) => {
    const page = await visit('study/book/', { hash: 'paper' });
    await expect(page.locator('.place.book')).toHaveAttribute('data-page', String(spreads.findIndex((s) => s.id === 'paper') + 1));
  });
});

test.describe('the television', () => {
  test('is off until somebody walks up to it, and stays on if they leave it on', async ({ visit }) => {
    const page = await visit('study/');
    const power = page.locator('.switch');
    const heard = page.locator('.heard');
    await expect(power).toHaveAttribute('aria-pressed', 'false');
    await touch(page, 'study/tv');
    await land(page, 'study/tv');
    await expect(power).toHaveAttribute('aria-pressed', 'true');
    await expect(heard).not.toBeEmpty();
    await page.keyboard.press('Escape');
    await land(page, 'study');
    await expect(power).toHaveAttribute('aria-pressed', 'true');
    // Switched off, it stays off.
    await touch(page, 'study/tv');
    await land(page, 'study/tv');
    await page.waitForTimeout(700);
    await power.click();
    await expect(power).toHaveAttribute('aria-pressed', 'false');
    await expect(heard).toBeEmpty();
  });

  test('finds a page by its number, from the keyboard and from the remote', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('study/tv/');
    const heard = page.locator('.heard');
    await expect(heard).not.toBeEmpty();
    await page.keyboard.type('301', { delay: 60 });
    await expect(heard).toContainText(chapters[0]!.title);
    await expect.poll(() => address(page)).toBe('/study/tv/#301');
    const remote = page.getByRole('group', { name: 'Remote control' });
    for (const digit of ['4', '0', '1']) await remote.getByRole('button', { name: digit, exact: true }).click();
    await expect(heard).toContainText(projects[0]!.name);
    await remote.getByRole('button', { name: 'Page after' }).click();
    await expect(heard).toContainText(projects[1]!.name);
    await remote.getByRole('button', { name: 'Index', exact: true }).click();
    await expect.poll(() => address(page)).toBe('/study/tv/#100');
    // A number that nobody uses says so.
    await page.keyboard.type('799', { delay: 60 });
    await expect(heard).toContainText(/799|nothing|not/i);
  });

  test('has something behind every coloured key it names', async ({ visit }) => {
    const page = await visit('study/tv/');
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

  test('knows where the CV is', async ({ visit }) => {
    const page = await visit('study/tv/', { hash: '600' });
    await expect(page.locator('.heard').getByRole('link', { name: /^The CV/ })).toHaveAttribute('href', '/study/cv/');
    // On the glass there are 40 letters in a line, and 25 lines.
    const glass = page.locator('.place.tv canvas');
    const { x, y, width, height } = (await glass.boundingBox())!;
    // It takes a moment to find a page.
    await expect(async () => {
      await page.mouse.move(x + width * 0.13 + Math.random() * 4, y + height * 0.63);
      expect(await glass.evaluate((it) => it.style.cursor)).toBe('pointer');
    }).toPass();
    await page.mouse.click(x + width * 0.13, y + height * 0.63);
    // That was a walk, and not a new visit.
    await land(page, 'study/cv');
    expect(await page.evaluate(() => performance.getEntriesByType('navigation')[0]!.name)).toContain('/study/tv/');
  });

  test('opens at a page, for whoever got a link to it', async ({ visit }) => {
    const page = await visit('study/tv/', { hash: '400' });
    await expect(page.locator('.heard')).toContainText(projects[0]!.name);
  });
});
