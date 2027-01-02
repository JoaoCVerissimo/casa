import { links, person } from '../../src/data/profile';
import type { Page } from '@playwright/test';
import { doors } from './addresses';
import { address, expect, land, PATIENT, test, touch } from './kit';
import { world } from './world';

test('the library has a name, and nothing to read', async ({ visit }) => {
  const page = await visit();
  await expect(page).toHaveTitle(`The library, ${person.name}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tardis');
  // Whatever there is to find out, people find out by themselves.
  await expect(page.locator('.here p').filter({ visible: true })).toHaveCount(0);
  await expect(page.locator('.here .lead')).toBeHidden();
});

test.describe('on a small screen', () => {
  /** The doors once more in words, below the picture. */
  const names = (page: Page) => page.locator('.here .lead a');
  /** The rooms whose door is not in the window, or not all of it. */
  const outside = (page: Page) => page.evaluate((doors) => doors.filter((id) => {
    const door = document.querySelector<HTMLElement>(`.here [data-spot="${id}"]`)!;
    const { x } = door.getBoundingClientRect();
    const half = parseFloat(door.style.getPropertyValue('--w')) / 2;
    return x - half < 0 || x + half > innerWidth;
  }), doors as string[]);

  test('the doors are written down wherever not all of them are in the picture, and nowhere else', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    for (const [width, height, written] of [[1440, 900, false], [1024, 768, false], [1280, 1280, false], [900, 1000, false], [860, 1000, true], [768, 1024, true], [402, 714, true], [390, 664, true], [320, 568, true], [844, 390, true], [667, 375, true], [568, 320, true]] as const) {
      const size = `${width} by ${height}`;
      await page.setViewportSize({ width, height });
      await expect(names(page), size).toHaveCount(doors.length);
      if (written) for (const id of doors) await expect(page.locator(`.here .lead [data-to="${id}"]`), `${id}, ${size}`).toBeInViewport({ ratio: 1 });
      else {
        await expect(page.locator('.here .lead'), size).toBeHidden();
        await expect.poll(() => outside(page), size).toEqual([]);
      }
    }
    // Or nobody would have to write them down.
    await page.setViewportSize({ width: 390, height: 664 });
    await expect.poll(() => outside(page)).toEqual(expect.arrayContaining(['planetarium', 'reading', 'games']));
  });

  test('no sign on a door gets in the way of their names', async ({ visit }) => {
    const page = await visit();
    for (const [width, height] of [[390, 664], [320, 568], [768, 1024], [844, 390], [667, 375], [568, 320]] as const) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.evaluate(() => [window.casa.width, window.casa.height])).toEqual([width, height]);
      // Without a mouse, one after the other shows up by itself.
      await expect.poll(() => page.evaluate(() => {
        const names = [...document.querySelectorAll('.here .lead a')].map((it) => it.getBoundingClientRect());
        return [...document.querySelectorAll<HTMLElement>('.here [data-spot]')].filter((spot) => {
          const [at, sign] = [spot.getBoundingClientRect(), spot.querySelector('.label')!.getBoundingClientRect()];
          if (at.x < 0 || at.x > innerWidth) return false;
          return sign.top < 0 || sign.bottom > innerHeight || names.some((it) => sign.left < it.right && sign.right > it.left && sign.top < it.bottom && sign.bottom > it.top);
        }).map((spot) => spot.dataset.spot);
      }), { message: `${width} by ${height}` }).toEqual([]);
    }
  });

  test.describe('a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });

    test('gets through a door that is outside of the picture, and finds it in the picture on the way back', { tag: '@core' }, async ({ visit }) => {
      const page = await visit('', { answers: world });
      for (const id of ['planetarium', 'reading']) {
        expect(await outside(page)).toContain(id);
        await page.locator(`.here .lead [data-to="${id}"]`).tap();
        await land(page, id);
        await page.getByRole('link', { name: 'Back to the library' }).tap();
        await land(page, '');
        await expect.poll(() => outside(page)).not.toContain(id);
      }
    });

    test('can be turned around, and nobody ends up somewhere else', async ({ visit }) => {
      const page = await visit();
      const pan = page.locator('.here .pan');
      /** How far to the side somebody stands, from 0 to 1, or nothing if there is nowhere to go. */
      const where = () => pan.evaluate((it) => (it.scrollWidth > it.clientWidth ? Math.round((it.scrollLeft / (it.scrollWidth - it.clientWidth)) * 100) / 100 : null));
      const turn = async (width: number, height: number) => page.setViewportSize({ width, height });
      expect(await where()).toBe(0.5);
      await turn(844, 390);
      await expect.poll(where).toBeNull();
      await turn(390, 664);
      await expect.poll(where).toBe(0.5);
      // The same for a window that somebody makes smaller, one step after the other, and for whoever has gone to the side.
      for (const width of [420, 470, 520, 440, 390]) {
        await turn(width, 700);
        await expect.poll(where, `${width}`).toBe(0.5);
      }
      // A browser says that somebody has scrolled with the next picture, and nobody turns their phone that fast.
      await pan.evaluate(async (it) => {
        const scrolled = new Promise((go) => it.addEventListener('scroll', go, { once: true }));
        it.scrollTo(it.scrollWidth, 0);
        await scrolled;
      });
      await expect.poll(where).toBe(1);
      await turn(500, 800);
      await expect.poll(where).toBe(1);
    });

    test('has room for a thumb on every name, down to the smallest one', async ({ visit }) => {
      const page = await visit();
      for (const [width, height] of [[390, 664], [320, 568], [844, 390], [568, 320]] as const) {
        await page.setViewportSize({ width, height });
        await expect(names(page).first()).toBeInViewport();
        const all = await names(page).evaluateAll((all) => all.map((a) => {
          const { x, y, width, height } = a.getBoundingClientRect();
          // A short word reaches further than what is written.
          const more = -parseFloat(getComputedStyle(a, '::after').left);
          // Whatever is there really is what gets touched, also at its edges.
          const mine = [[x + 1, y + 2], [x + width - 1, y + height - 2], [x - more + 1, y + height / 2], [x + width + more - 1, y + height / 2]].every(([px, py]) => document.elementFromPoint(px!, py!) === a);
          return { name: a.textContent, mine, wide: width + 2 * more, high: height };
        }));
        expect(all.filter((it) => !it.mine || it.wide < 44 || it.high < 44), `${width} by ${height}`).toEqual([]);
      }
    });

    test('says everything only once to whoever cannot see it', async ({ visit }) => {
      const page = await visit();
      await expect(page.locator('.here').getByRole('link', { name: /music/i })).toHaveCount(1);
      await expect(page.locator('.here').getByRole('link')).toHaveCount(doors.length + 5);
    });
  });
});

test.describe('the animals', () => {
  for (const [animal, name, to] of [['cat', 'GitHub', links.github], ['owl', 'LinkedIn', links.linkedin]] as const) {
    test(`the ${animal} knows the way to ${name}`, { tag: '@core' }, async ({ visit, context }) => {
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
