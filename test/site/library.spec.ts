import { links } from '../../src/data/profile';
import { address, expect, land, PATIENT, test, touch } from './kit';

test('the library has a name, and nothing to read', async ({ visit }) => {
  const page = await visit();
  await expect(page).toHaveTitle('Tardis');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tardis');
  // Whatever there is to find out, people find out by themselves.
  await expect(page.locator('.here p, .here .lead')).toHaveCount(0);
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
