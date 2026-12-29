import type { Page } from '@playwright/test';
import { DAYS, type DayId } from '../../src/library/days/calendar';
import { rooms } from './addresses';
import { expect, land, rested, test, touch } from './kit';
import { world } from './world';

/** What is different in the library on special days. How each of them looks is in `src/library/days/days.test.ts`, without a browser. */

/** A day on which each of them can be seen. Easter Sunday was looked up. */
const SEEN: Record<DayId, string> = {
  christmas: '2026-12-24T19:00',
  'new-year': '2026-12-31T23:00',
  easter: '2027-03-28T11:00',
  carnations: '2027-04-25T11:00',
  cake: '2027-05-20T19:00',
  saints: '2027-06-12T22:30',
  pumpkins: '2027-10-31T20:00',
  chestnuts: '2027-11-11T17:00',
};
/** The files that were sent for because it is a special day, and how large they are. */
const extra = (page: Page) => page.evaluate(() => (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(({ name }) => /\/(party|christmas|new-year|easter|carnations|cake|saints|pumpkins|chestnuts)\.[^/]*js$/.test(name)).map((it) => ({ name: it.name, size: it.decodedBodySize })));

for (const { id, says } of DAYS) {
  for (const [name, width, height] of [['wide window', 1280, 720], ['phone', 390, 844]] as const) {
    test(`${id} in a ${name}: it is there, and so is everything else`, { tag: id === 'christmas' && width > 1000 ? '@core' : [] }, async ({ page, visit }) => {
      test.slow();
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const shaders = await page.addInitScript(() => {
        const gl = WebGL2RenderingContext.prototype;
        const { linkProgram } = gl;
        window.asked = { draws: 0, shaders: 0, area: 0, pictures: 0 };
        gl.linkProgram = function (it) {
          window.asked.shaders++;
          linkProgram.call(this, it);
        };
      }).then(() => () => page.evaluate(() => window.asked.shaders));
      await visit('', { at: SEEN[id], answers: world });
      // Whoever has the page read to them is told.
      await expect(page.locator('.today')).toContainText(says);
      const sent = await extra(page);
      expect(sent.length).toBeGreaterThan(1);
      // Less than a small picture, before anybody packs it.
      expect(sent.reduce((sum, it) => sum + it.size, 0)).toBeLessThan(20_000);
      await rested(page);
      // It is made of what the library is made of. A new shader would make everybody wait.
      expect(await shaders()).toBeLessThanOrEqual(14);
      // A phone only sees the middle of the room, as long as nobody looks to the side.
      const near = width > height ? 'rules' : 'study';
      await touch(page, near);
      await land(page, near);
      await page.keyboard.press('Escape');
      await land(page, '');
      const [door] = rooms.slice(1);
      await page.evaluate((to) => window.casa.go(to), door!);
      await land(page, door!);
    });
  }
}

test('on all the other days, nobody waits for any of it', { tag: '@core' }, async ({ page, visit }) => {
  for (const at of ['2026-03-21T15:00', '2026-12-07T23:00', '2027-01-07T00:30']) {
    await visit('', { at });
    expect(await extra(page), at).toEqual([]);
    await expect(page.locator('.today')).toHaveCount(0);
  }
});

test('a wreath that gets lost on the way does not keep anybody out', async ({ page, visit, wrong }) => {
  await page.route(/\/christmas\.[^/]*js$/, (route) => route.abort());
  await visit('', { at: SEEN.christmas, fine: /ERR_FAILED/ });
  await touch(page, 'rules');
  await land(page, 'rules');
  await expect(page.locator('.today')).toHaveCount(0);
  expect(wrong).toEqual([]);
});
