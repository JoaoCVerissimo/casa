import { readdirSync, readFileSync } from 'node:fs';
import { sheets as gym } from '../../src/gym/sheets';
import { sheets as music } from '../../src/music/pages';
import { tools } from '../../src/workshop/tools';
import { expect, test } from './kit';

/** Every address in the house. Whatever gets added to one of these lists is in here by itself. */
const pages = [
  '', 'shelf', 'book', 'tv',
  'workshop', ...tools.map((t) => `workshop/${t.id}`),
  'gym', ...gym.map((s) => `gym/${s.id}`),
  'music', ...music.map((s) => `music/${s.id}`),
];

test.describe('every page', () => {
  // Three of the tools ask other people for prices. They have tests of their own, in `prices.spec.ts`.
  for (const id of pages.filter((id) => !/gold|bitcoin|cycles/.test(id))) {
    test(`/${id}`, async ({ visit, page }) => {
      await visit(id && `${id}/`);
      await expect(page.locator('.casa')).toHaveAttribute('data-here', id);
      await expect(page.locator('.place.here')).toHaveCount(1);
      // The way back leads one step up. From the library there is none.
      const home = page.locator('.home');
      if (id) await expect(home).toHaveAttribute('href', id.includes('/') ? `/${id.split('/')[0]}/` : '/');
      else await expect(home).toBeHidden();
    });
  }
});

test.describe('the finished files', () => {
  const dist = new URL('../../dist/', import.meta.url);
  const files = readdirSync(dist, { recursive: true }).map(String);
  const html = files.filter((f) => f.endsWith('.html'));
  const read = new Map(html.map((f) => [f, readFileSync(new URL(f, dist), 'utf8')]));

  test('has a page for everything, and nothing else', () => {
    expect(html.map((f) => f.replace(/\/?index\.html$/, '')).sort()).toEqual([...pages].sort());
  });

  test('gives each of them a name and a few words of its own', () => {
    const tell = (what: RegExp) => [...read].map(([f, text]) => what.exec(text)?.[1] ?? `nothing in ${f}`);
    for (const all of [tell(/<title>([^<]+)<\/title>/), tell(/<meta name="description" content="([^"]+)"/)]) {
      expect(all.filter((t) => t.startsWith('nothing in'))).toEqual([]);
      expect(new Set(all).size).toBe(pages.length);
    }
  });

  test('has no link that leads nowhere', () => {
    const lost: string[] = [];
    for (const [f, text] of read)
      for (const [, to] of text.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
        const [path] = to!.split('#') as [string];
        if (!files.includes(path.endsWith('/') ? `${path.slice(1)}index.html` : path.slice(1))) lost.push(`${f}: ${to}`);
      }
    expect(lost).toEqual([]);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const id of ['', 'shelf', 'book', 'tv', 'workshop', 'gym', 'music', 'music/records']) {
    test(`/${id} can still be read`, async ({ page }) => {
      await page.goto(`/${id && `${id}/`}`);
      const words = (await page.locator('.place.here').innerText()).trim();
      expect(words.length).toBeGreaterThan(id === '' || id === 'music' || id === 'gym' ? 15 : 80);
      // Somebody can get to the other rooms from here, or back.
      expect(await page.locator('a[href^="/"]:visible').count()).toBeGreaterThan(0);
      // And whatever leads to another part of the page does.
      const within = await page.locator('a[href^="#"]:visible').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
      for (const to of within) await expect(page.locator(`[id="${to.slice(1)}"]`), to).toHaveCount(1);
    });
  }
});

test.describe('without a graphics card', () => {
  for (const id of ['', 'shelf', 'book', 'tv', 'workshop', 'workshop/random', 'gym', 'music', 'music/records']) {
    test(`/${id} turns into something to read`, async ({ page }) => {
      const wrong: string[] = [];
      page.on('pageerror', (e) => wrong.push(e.message));
      await page.addInitScript(() => {
        const ask = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
          return kind.startsWith('webgl') ? null : (ask as (...all: unknown[]) => unknown).call(this, kind, ...more);
        } as typeof ask;
      });
      await page.goto(`/${id && `${id}/`}`);
      await expect(page.locator('html')).not.toHaveClass(/live/);
      expect((await page.locator('.place.here').innerText()).trim().length).toBeGreaterThan(15);
      expect(wrong).toEqual([]);
    });
  }
});
