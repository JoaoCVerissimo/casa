import sharp from 'sharp';
import { rooms } from './addresses';
import { expect, land, test } from './kit';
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

/** How far two pictures are apart, on average, if the second one is moved by a few pixels. */
function apart(a: Buffer, b: Buffer, wide: number, high: number, dx = 0, dy = 0): number {
  const edge = 12;
  let sum = 0;
  for (let y = edge; y < high - edge; y++) for (let x = edge; x < wide - edge; x++) sum += Math.abs(a[y * wide + x]! - b[(y + dy) * wide + x + dx]!);
  return sum / ((wide - 2 * edge) * (high - 2 * edge));
}

for (const { name, width, height } of windows) {
  test.describe(`a ${name} window`, () => {
    test.use({ viewport: { width, height } });
    for (const room of rooms) {
      test(`gets a picture of the ${room || 'library'} that looks like it`, async ({ page, visit }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        // At first the house does not even begin, so there is nothing but the picture.
        let begins = false;
        await page.route(/_astro\/Casa\.astro[^/]*\.js$/, (route) => (begins ? route.continue() : route.fulfill({ contentType: 'text/javascript', headers: { 'cache-control': 'no-store' }, body: '' })));
        // Pictures leave out the sun, which shines on something else every few minutes. At night there is none.
        const at = '2026-12-23T02:00';
        await page.goto(`/${room && `${room}/`}?at=${at}`);
        const card = page.locator('.postcard img');
        await expect.poll(() => card.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0).catch(() => false)).toBe(true);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        // The picture is packed tightly, so that it is there at once. Small things are softer on it, hence the squint.
        const grey = async () => sharp(await page.screenshot()).greyscale().blur(3).raw().toBuffer();
        const before = await grey();
        begins = true;
        await visit(room && `${room}/`, { at, answers: world });
        await expect(card).toHaveCount(0);
        const after = await grey();

        const still = apart(before, after, width, height);
        const moved = [[6, 0], [-6, 0], [0, 6], [0, -6]].map(([dx, dy]) => apart(before, after, width, height, dx, dy));
        expect(still).toBeLessThan(4.5);
        // It would look less like it anywhere else.
        for (const m of moved) expect(m).toBeGreaterThan(still * 1.7);
      });
    }
  });
}

for (const [room, thing] of [['', 'shelf'], ['', 'gym'], ['workshop', 'workshop/lock']] as const) {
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
