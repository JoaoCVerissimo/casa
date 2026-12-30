import type { Page } from '@playwright/test';
import { address, expect, land, rested, test, touch } from './kit';
import { ways } from './world';

const field = (page: Page) => page.getByRole('combobox', { name: 'Find something in the house' });
const fits = (page: Page) => page.getByRole('dialog', { name: 'Find something in the house' }).getByRole('option');
/** The key for it that works everywhere, and which one that is depends on the computer. */
const both = (page: Page) => page.evaluate(() => (/Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+k' : 'Control+k'));

test.describe('finding something in the house', () => {
  test('takes one key, a few letters, and Enter', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    // The button says which key that is.
    await expect(page.getByRole('button', { name: 'Find' }).locator('kbd')).toBeVisible();
    await page.keyboard.press('/');
    // Nobody waits for a window before they write.
    await page.keyboard.type('crop');
    await expect(fits(page).first()).toContainText('Crop');
    await expect(fits(page).first()).toContainText('the workshop');
    await page.keyboard.press('Enter');
    await land(page, 'workshop/crop');
    expect(address(page)).toBe('/workshop/crop/');
    await expect(page.getByRole('heading', { name: 'Crop', exact: true })).toBeFocused();
    // It was a walk like any other, so there is a way back.
    await page.goBack();
    await land(page, '');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    test('takes a button, and a finger', { tag: '@core' }, async ({ visit }) => {
      const page = await visit('gym/');
      await expect(page.getByRole('button', { name: 'Find' }).locator('kbd')).toBeHidden();
      await page.getByRole('button', { name: 'Find' }).tap();
      await expect(field(page)).toBeFocused();
      await page.keyboard.type('chess');
      // The upper half of the window is all there is when the keyboard is up.
      const box = (await field(page).boundingBox())!;
      expect(box.y + box.height).toBeLessThan(664 / 3);
      await fits(page).first().tap();
      await land(page, 'games/chess');
    });
  });

  test('works with the arrows as well, and says where they are', async ({ visit }) => {
    const page = await visit('music/', ways('finance/gold'));
    await page.keyboard.press(await both(page));
    await field(page).fill('gol');
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(field(page)).toHaveAttribute('aria-activedescendant', /-1$/);
    // With another letter there is another list, and nobody has picked anything from that.
    await page.keyboard.type('d');
    await expect(field(page)).not.toHaveAttribute('aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    const [id] = await fits(page).evaluateAll((all) => all.filter((it) => it.getAttribute('aria-selected') === 'true').map((it) => it.id));
    await expect(field(page)).toHaveAttribute('aria-activedescendant', id!);
    await page.keyboard.press('Enter');
    await land(page, 'finance/gold');
  });

  test('does not mind if somebody is quicker than the list', async ({ visit, page }) => {
    let send = () => {};
    const later = new Promise<void>((done) => (send = done));
    await page.route(/everything[^/]*\.js/, async (route) => {
      await later;
      await route.fallback();
    });
    await visit('workshop/');
    await page.getByRole('button', { name: 'Find' }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.type('crop');
    await page.keyboard.press('Enter');
    send();
    await land(page, 'workshop/crop');
    await expect(field(page)).toBeHidden();
    // And it does not remember where somebody went the last time.
    await page.goBack();
    await land(page, 'workshop');
    await page.keyboard.press('/');
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await expect(field(page)).toBeVisible();
    expect(address(page)).toBe('/workshop/');
  });

  test('goes away without a trace', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const key = page.getByRole('button', { name: 'Find' });
    for (const away of [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Never mind' }).click(), () => page.mouse.click(1200, 780)]) {
      await key.focus();
      await page.keyboard.press('Enter');
      await expect(field(page)).toBeFocused();
      await expect(field(page)).toHaveValue('');
      await away();
      await expect(field(page)).toBeHidden();
      await expect(key).toBeFocused();
      // Escape was for the window, and not for the room.
      expect(address(page)).toBe('/workshop/crop/');
      await page.keyboard.press('Enter');
      await field(page).fill('ches');
      await expect(fits(page).first()).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(field(page)).toBeHidden();
    }
  });

  test('leaves the letters to whoever is writing something', async ({ visit }) => {
    const page = await visit('games/chess/');
    const move = page.locator('.here').getByRole('textbox').first();
    await move.focus();
    await page.keyboard.type('a/b');
    await expect(move).toHaveValue('a/b');
    await expect(field(page)).toHaveCount(0);
    // The other key does not write anything.
    await page.keyboard.press(await both(page));
    await expect(field(page)).toBeFocused();
    await expect(move).toHaveValue('a/b');
  });

  test('does not get in the way of a book that is open', async ({ visit }) => {
    const page = await visit('study/shelf/', { hash: 'shop' });
    await expect(page.locator('.reader')).toBeVisible();
    await page.keyboard.press('/');
    await expect(field(page)).toHaveCount(0);
  });

  test('knows what is on a page, and opens it there', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('study/');
    const find = async (text: string, name: string) => {
      await page.keyboard.press('/');
      await page.keyboard.type(text);
      await expect(fits(page).first()).toContainText(name);
      await page.keyboard.press('Enter');
    };
    await find('undertone', 'Undertone');
    await land(page, 'study/shelf');
    await expect(page.locator('.reader')).toContainText('Undertone');
    await page.keyboard.press('Escape');
    await expect(page.locator('.reader')).toBeHidden();
    // Another one, for somebody who stands in front of it already.
    await find('chainlab', 'ChainLab');
    await expect(page.locator('.reader')).toContainText('ChainLab');
    await page.keyboard.press('Escape');
    await expect(page.locator('.reader')).toBeHidden();
    await find('pool, or', 'Pool, or Where');
    await land(page, 'games/books');
    await expect(page.locator('dialog.reading')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.reading')).toBeHidden();
    await find('bulgarian', 'Bulgarian split squat');
    await land(page, 'gym/exercises');
    await expect(page.locator('[data-gym=exercises] .move.open')).toContainText('Bulgarian split squat');
    // The same one again, after it has been closed.
    await page.locator('[data-gym=exercises] .move.open h4 button').click();
    await expect(page.locator('[data-gym=exercises] .move.open')).toHaveCount(0);
    await find('bulgarian', 'Bulgarian split squat');
    await expect(page.locator('[data-gym=exercises] .move.open')).toBeInViewport();
    await find('every exercise', 'Every exercise');
    // Already there, so nothing happens, and the page does not begin again.
    expect(await page.evaluate(() => window.casa.here)).toBe('gym/exercises');
    await expect(field(page)).toBeHidden();
  });

  test('knows somebody who lives elsewhere', async ({ visit, context }) => {
    const page = await visit('', { answers: { 'github.com': () => ({}) } });
    await page.keyboard.press('/');
    await page.keyboard.type('github');
    await expect(fits(page).first()).toContainText('GitHub');
    const other = context.waitForEvent('page');
    await page.keyboard.press('Enter');
    await (await other).waitForURL(/github\.com/);
    expect(address(page)).toBe('/');
  });

  test('says so when there is nothing', async ({ visit }) => {
    const page = await visit();
    await page.keyboard.press('/');
    await page.keyboard.type('zebra');
    await expect(page.getByText('There is nothing like that in here yet.')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(field(page)).toBeVisible();
  });

  test('says so when the list does not get here, and tries again', async ({ visit, page }) => {
    let gone = true;
    await page.route(/everything[^/]*\.js/, (route) => (gone ? route.abort() : route.fallback()));
    await visit('', { fine: /./ });
    await page.keyboard.press('/');
    await page.keyboard.type('crop');
    await expect(page.getByText('The list did not get here. Is there a connection?')).toBeVisible();
    gone = false;
    // On a busy computer, the next key may still wait for the try that is just failing. The one after that does not.
    await expect(async () => {
      await page.keyboard.press('Backspace');
      await page.keyboard.type('p');
      await expect(fits(page).first()).toContainText('Crop', { timeout: 2000 });
    }).toPass();
  });

  test('costs nothing until somebody looks for something', async ({ visit, page }) => {
    const sent: string[] = [];
    page.on('request', (r) => /everything/.test(r.url()) && sent.push(r.url()));
    await visit('workshop/');
    await rested(page);
    expect(sent).toEqual([]);
    await page.keyboard.press('/');
    await expect.poll(() => sent.length).toBeGreaterThan(0);
  });

  test('is on no page that has no scripts', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`${baseURL}/workshop/`);
    // A key that does nothing would be worse than none.
    await expect(page.locator('.lookup')).toBeHidden();
    await context.close();
  });

  test.describe('next to an open book', () => {
    test.use({ viewport: { width: 390, height: 664 } });
    test('leaves the page to the book on a phone', async ({ visit }) => {
      const page = await visit('reading/book/', ways('reading/book'));
      await expect(page.locator('.lookup')).toBeHidden();
      await page.getByRole('link', { name: 'Back to the reading room' }).click();
      await land(page, 'reading');
      await expect(page.locator('.lookup')).toBeVisible();
    });
  });

  test('leaves the entrance to the room', async ({ visit }) => {
    const page = await visit();
    // Nothing that can be touched is behind the button.
    const button = (await page.getByRole('button', { name: 'Find' }).boundingBox())!;
    expect(button.width).toBeLessThan(110);
    await touch(page, 'study');
    await land(page, 'study');
  });
});
