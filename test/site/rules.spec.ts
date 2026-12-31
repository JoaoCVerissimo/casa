import { neighbours } from '../../src/data/neighbours';
import { RULES } from '../../src/library/rules/list';
import { expect, land, settled, swipe, test, touch } from './kit';

test.describe('the house rules', () => {
  test('are on a stand in the library, and name everybody the house asks', async ({ visit }) => {
    const page = await visit();
    await touch(page, 'rules');
    await land(page, 'rules');
    const sheet = page.locator('[data-rules] .sheet');
    await expect(sheet.getByRole('heading', { level: 3 })).toHaveText([...RULES]);
    for (const { name, link, what } of neighbours) {
      const row = sheet.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
      await expect(row).toContainText(what);
      await expect(row.getByRole('link', { name })).toHaveAttribute('href', link);
    }
    // What YouTube wants everybody to know who plays its films.
    await expect(sheet).toContainText('YouTube API Services');
    for (const to of ['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy']) await expect(sheet.locator(`p a[href="${to}"]`)).toBeVisible();
    await sheet.getByRole('link', { name: 'on a list of its own' }).click();
    await expect(page).toHaveURL(/\/licences\.txt$/);
  });

  test('can be scrolled with a finger @core', async ({ visit, page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chrome lends its fingers to a test');
    await page.setViewportSize({ width: 390, height: 664 });
    await visit('rules/');
    const sheet = page.locator('[data-rules]');
    const far = () => sheet.evaluate((it) => it.scrollTop);
    // On the paper, and on the picture above it.
    for (const y of [560, 180]) {
      await sheet.evaluate((it) => it.scrollTo(0, 0));
      await swipe(page, { x: 200, y }, { x: 200, y: y - 160 });
      expect(await far(), `from ${y}`).toBeGreaterThan(100);
    }
  });

  test('let somebody close their eyes on the way, and remember that', async ({ visit, page }) => {
    /** Where somebody has seen themselves on the way, how much of the picture there was, and how it ended. */
    const walk = (to: string) =>
      page.evaluate(async (to) => {
        const { casa } = window;
        const scene = document.querySelector<HTMLElement>('.scene')!;
        const [places, shown] = [new Set<string>(), [] as number[]];
        const look = () => {
          const { x, y, z } = casa['pose'].at;
          const much = Number(getComputedStyle(scene).opacity);
          shown.push(much);
          if (much > 0.4) places.add([x, y, z].map((v) => v.toFixed(2)).join());
        };
        look();
        const goes = casa.go(to);
        let gone = false;
        void goes.then(() => (gone = true));
        while (!gone || casa.flying || casa.here !== to) {
          await new Promise(requestAnimationFrame);
          look();
        }
        await Promise.all(scene.getAnimations().map((it) => it.finished.catch(() => undefined)));
        look();
        return { places: places.size, least: Math.min(...shown), last: shown.at(-1) };
      }, to);
    await visit('rules/');
    const box = page.getByRole('checkbox', { name: 'Close my eyes on the way' });
    await expect(box).not.toBeChecked();
    // The house itself has to come out first.
    await settled(page);
    const before = await walk('');
    expect(before.places).toBeGreaterThan(3);
    expect(before.least).toBe(1);
    await page.evaluate(() => window.casa.go('rules'));
    await land(page, 'rules');
    await box.check();
    for (const to of ['', 'gym', 'gym/workout', 'music']) {
      const { places, least, last } = await walk(to);
      expect(places, `to /${to}`).toBeLessThanOrEqual(2);
      expect(least, `to /${to}`).toBeLessThan(0.2);
      expect(last, `to /${to}`).toBe(1);
      await land(page, to);
    }
    await visit('rules/');
    await expect(box).toBeChecked();
    await box.uncheck();
    expect((await walk('')).places).toBeGreaterThan(3);
  });

  test('do not ask somebody who has told their computer already', async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('rules/');
    const box = page.getByRole('checkbox', { name: 'Close my eyes on the way' });
    await expect(box).toBeChecked();
    await expect(box).toBeDisabled();
  });

  test('are what somebody finds who gets dizzy', async ({ visit, page }) => {
    await visit();
    await touch(page, 'find');
    await page.getByRole('combobox', { name: 'Find something in the house' }).fill('dizzy');
    await page.getByRole('option').first().click();
    await land(page, 'rules');
  });

  // "It has been told not to talk to anybody who is not on this list." The kit would notice if anything got through.
  for (const [where, id] of [['record player', 'player'], ['crate', 'records']] as const) test(`are only a walk away for whoever finds a film at the ${where}`, async ({ visit }) => {
    const page = await visit(`music/${id}`);
    const sheet = page.locator(`[data-music=${id}]`);
    if (id === 'player') await sheet.getByRole('button', { name: 'Paste a link from YouTube' }).click();
    await sheet.locator(id === 'player' ? '.paste' : '.chosen').getByRole('link', { name: 'house rules' }).click();
    await land(page, 'rules');
    await expect(page).toHaveURL(/\/rules\/$/);
  });

  test('hold for whatever has found its way into a page', async ({ visit }) => {
    const page = await visit('workshop/', { fine: /Content.Security.Policy|Refused to|violates|Loading failed for the/ });
    const got = await page.evaluate(async () => {
      const stranger = 'https://stranger.example';
      const refused: string[] = [];
      document.addEventListener('securitypolicyviolation', (e) => refused.push(e.effectiveDirective));
      const calls = await Promise.all([
        fetch(`${stranger}/?secret`).then(() => 'through', () => 'stopped'),
        fetch(`${stranger}/`, { method: 'POST', body: 'secret', mode: 'no-cors' }).then(() => 'through', () => 'stopped'),
      ]);
      const add = (tag: string, props: object) => document.body.append(Object.assign(document.createElement(tag), props));
      add('img', { src: `${stranger}/secret.png` });
      add('iframe', { src: `${stranger}/secret` });
      add('script', { src: `${stranger}/secret.js` });
      add('script', { textContent: 'document.title = "inside"' });
      add('a', { id: 'way-in', href: 'javascript:document.title = "inside"' });
      document.getElementById('way-in')!.click();
      const form = Object.assign(document.createElement('form'), { action: `${stranger}/`, method: 'post' });
      document.body.append(form);
      try {
        form.submit();
      } catch {
        // Firefox does not only refuse, it says so.
      }
      await new Promise((go) => setTimeout(go, 600));
      return { calls, refused, title: document.title, at: location.pathname };
    });
    expect(got.calls).toEqual(['stopped', 'stopped']);
    expect(got).toMatchObject({ title: 'The workshop, João Veríssimo', at: '/workshop/' });
    expect(new Set(got.refused)).toEqual(new Set(['connect-src', 'img-src', 'frame-src', 'script-src-elem', 'form-action']));
  });
});
