import { neighbours } from '../../src/data/neighbours';
import { RULES } from '../../src/library/rules/list';
import { expect, land, test, touch } from './kit';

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
