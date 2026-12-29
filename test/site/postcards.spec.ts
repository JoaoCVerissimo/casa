import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { rooms } from './addresses';
import { expect, land, photo, test } from './kit';
import { world } from './world';

/**
 * While a room is being built, there is a picture of it. Nobody should notice when the real one takes its place,
 * so both have to look the same and stand in the same spot. If this fails after something in a room was moved, or
 * a record was added, `pnpm postcards` takes new ones.
 */
const windows = [
  { name: 'wide', width: 1440, height: 900 },
  { name: 'tall', width: 390, height: 844 },
];

/**
 * How far two pictures are apart, on average, if the second one is moved by a few pixels. The coach comes in, and there
 * are prices on the board. None of that is on the picture, so the squares that differ the most do not count.
 */
function apart(a: Buffer, b: Buffer, wide: number, high: number, dx = 0, dy = 0): number {
  const [edge, side] = [12, 24];
  const squares: number[] = [];
  for (let top = edge; top + side <= high - edge; top += side)
    for (let left = edge; left + side <= wide - edge; left += side) {
      let sum = 0;
      for (let y = top; y < top + side; y++) for (let x = left; x < left + side; x++) sum += Math.abs(a[y * wide + x]! - b[(y + dy) * wide + x + dx]!);
      squares.push(sum / side ** 2);
    }
  const most = squares.sort((p, q) => p - q).slice(0, Math.floor(squares.length * 0.8));
  return most.reduce((sum, v) => sum + v, 0) / most.length;
}

for (const { name, width, height } of windows) {
  test.describe(`a ${name} window`, () => {
    test.use({ viewport: { width, height }, drawn: true });
    for (const room of rooms) {
      test(`gets a picture of the ${room || 'library'} that looks like it`, async ({ browser, page, visit }) => {
        // The picture is packed tightly, so that it is there at once. Small things are softer on it, hence the squint.
        const grey = async (page: Page) => sharp(await photo(page)).greyscale().blur(3).raw().toBuffer();
        // Pictures leave out the sun, which shines on something else every few minutes. At night there is none. And they
        // leave out Christmas, which only begins on the 8th.
        const at = '2026-12-03T02:00';
        // In this window the house does not even begin, so there is nothing but the picture.
        const early = await browser.newPage({ reducedMotion: 'reduce' });
        await early.route(/_astro\/Casa\.astro[^/]*\.js$/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
        await early.goto(`/${room && `${room}/`}?at=${at}`);
        await early.locator('.postcard img').evaluate((img: HTMLImageElement) => img.decode());
        await early.evaluate(() => document.fonts.ready);
        await early.waitForTimeout(600);
        // Firefox sometimes takes its first photograph before it has unpacked the picture. Then everything looks the same a bit further to the side.
        let before: Buffer = Buffer.alloc(0);
        await expect.poll(async () => apart((before = await grey(early)), before, width, height, 6), { message: 'there should be a picture' }).toBeGreaterThan(0.5);
        await early.close();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await visit(room && `${room}/`, { at, answers: world });
        await expect(page.locator('.postcard img')).toHaveCount(0);
        const after = await grey(page);

        const still = apart(before, after, width, height);
        const moved = [[6, 0], [-6, 0], [0, 6], [0, -6]].map(([dx, dy]) => apart(before, after, width, height, dx, dy));
        test.info().annotations.push({ type: 'apart', description: `${still.toFixed(2)}, and moved ${moved.map((m) => m.toFixed(2)).join(' ')}` });
        expect(still).toBeLessThan(3);
        // It would look less like it anywhere else.
        for (const m of moved) expect(m).toBeGreaterThan(still * 1.7);
      });
    }
  });
}

for (const [room, thing] of [['study', 'study/shelf'], ['', 'gym'], ['workshop', 'workshop/lock']] as const) {
  test(`a click on the picture, right where the ${thing} is, counts as soon as the ${room || 'library'} is there`, async ({ page, visit }) => {
    await visit(room && `${room}/`);
    const { x, y } = await page.locator(`.here [data-spot="${thing}"]`).evaluate((a) => a.getBoundingClientRect().toJSON() as DOMRect);
    let open = () => {};
    const gate = new Promise<void>((go) => (open = go));
    await page.route('**/_astro/*.js', async (route) => {
      await gate;
      await route.continue();
    });
    const there = visit(room && `${room}/`);
    await expect(page.locator('.casa:not(.ready) .postcard img')).toBeVisible();
    await page.mouse.click(x, y);
    open();
    await there;
    await land(page, thing);
  });
}

test('the picture stays until the room has come out in front of it, however late that is', async ({ page, visit }) => {
  await page.addInitScript(() => {
    let busy = false;
    new MutationObserver((_, me) => {
      if (!document.querySelector('.casa.ready')) return;
      if (!busy) {
        busy = true;
        // Right then the computer has something else to do. Without a graphics card, that goes on for seconds.
        for (const until = performance.now() + 1000; performance.now() < until; );
      }
      if (document.querySelector('.postcard')) return;
      me.disconnect();
      document.documentElement.dataset.shows = getComputedStyle(document.querySelector('.scene')!).opacity;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  await visit('');
  await expect(page.locator('html')).toHaveAttribute('data-shows', '1');
});
