import type { Page } from '@playwright/test';
import axe from 'axe-core';
import { pages } from './addresses';
import { kept, painted, picture, text } from './files';
import { expect, land, test } from './kit';
import { everybody } from './market';
import { youtube } from './youtube';

/**
 * Whoever cannot see well, has the page read to them, or uses nothing but a keyboard should get along here as well.
 * axe knows the rules that a computer can check: enough contrast, a name for every key, headings in order.
 */
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function fair(page: Page): Promise<void> {
  // What is still fading in has too little contrast for a moment.
  await page.waitForTimeout(700);
  await page.evaluate(axe.source);
  const broken = await page.evaluate(async (values) => {
    const { violations } = await window.axe.run(document, { runOnly: { type: 'tag', values } });
    return violations.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 4).map((n) => `${n.target.join(' ')} (${n.any[0]?.message ?? n.none[0]?.message ?? ''})`).join(', ')}`);
  }, RULES);
  expect(broken).toEqual([]);
  // Nothing sticks out of the window, or a phone would wobble from side to side.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [name, viewport] of Object.entries({ computer: { width: 1280, height: 800 }, phone: { width: 390, height: 664 } })) {
  test.describe(`on a ${name}`, () => {
    test.use({ viewport });

    for (const id of pages) {
      test(`/${id}`, async ({ visit, page }) => {
        await visit(id && `${id}/`, { answers: everybody });
        await fair(page);
      });
    }

    test('a volume from the shelf', async ({ visit, page }) => {
      await visit('shelf/');
      await page.locator('.shelf .spine').first().click();
      await expect(page.locator('.reader')).toBeVisible();
      await fair(page);
    });

    test('a page of the book', async ({ visit, page }) => {
      await visit('book/');
      await page.locator('.place.book').getByRole('link', { name: 'Open the book' }).click();
      await fair(page);
    });

    test('a film on the record player, and a line for the next one', async ({ visit, page }) => {
      const { answers } = youtube({ 'a-Song_0001': { title: 'Somebody - A Song', by: 'Somebody', seconds: 200 } });
      await visit('music/player/', { answers });
      const sheet = page.locator('[data-music=player]');
      await sheet.getByRole('button', { name: 'Paste a link from YouTube' }).click();
      await page.keyboard.type('nothing');
      await page.keyboard.press('Enter');
      await fair(page);
      await sheet.getByLabel('A link from YouTube').fill('https://youtu.be/a-Song_0001');
      await page.keyboard.press('Enter');
      await expect(sheet.locator('.on h3')).toHaveText('A Song', { timeout: 15_000 });
      await fair(page);
    });

    test('a workout, and what comes after it', async ({ visit, page }) => {
      await visit('gym/workout/');
      const sheet = page.locator('[data-gym=workout]');
      await sheet.getByRole('button', { name: 'Start' }).click();
      await fair(page);
      await sheet.getByRole('button', { name: 'Stop', exact: true }).click();
      await fair(page);
    });

    for (const [id, file] of [['pdf', 'a.jpg'], ['crop', 'a.jpg'], ['convert', 'a.png'], ['metadata', 'a.jpg'], ['hide', 'a.png'], ['xray', 'a.png'], ['lock', 'a.txt']] as const) {
      test(`the ${id} tool, once it has got something to do`, async ({ visit, page }) => {
        await visit(`workshop/${id}/`);
        const tool = page.locator(`[data-tool=${id}]`);
        const given = id === 'lock' ? text(file, 'A secret.') : await picture(file, painted(640, 420));
        const before = await tool.innerText();
        await tool.locator('.drop:visible input').first().setInputFiles([given]);
        await expect.poll(() => tool.innerText()).not.toBe(before);
        await page.waitForTimeout(1200);
        await fair(page);
      });
    }

    test('the converter with a film', async ({ visit, page }) => {
      await visit('workshop/convert/');
      const tool = page.locator('[data-tool=convert]');
      await tool.locator('.drop:visible input').first().setInputFiles([kept('film.mp4')]);
      await expect(tool.getByRole('button').nth(2)).toBeVisible();
      await fair(page);
    });
  });
}

test('every place in every room can be reached with the Tab key, and left with Escape', async ({ visit, page }) => {
  test.slow();
  await visit('', { answers: everybody });
  for (const room of ['', 'workshop', 'gym', 'music']) {
    await page.evaluate((to) => window.casa.go(to), room);
    await land(page, room);
    const places = await page.locator('.place.here [data-spot]').evaluateAll((all) => all.map((a) => (a as HTMLElement).dataset.spot!));
    expect(places.length).toBeGreaterThan(1);
    const reached = new Set<string>();
    for (let i = 0; i < places.length + 6; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(250);
      const it = await page.evaluate(() => {
        const it = document.activeElement as HTMLElement | null;
        // Where there are words, those are the links. Where there are none, the things themselves are, and show their name.
        const id = it?.dataset.to ?? it?.dataset.spot;
        if (!id) return null;
        const { outlineStyle, outlineWidth } = getComputedStyle(it!);
        const label = it!.querySelector('.label');
        return { id, seen: label ? Number(getComputedStyle(label).opacity) > 0.9 : outlineStyle !== 'none' && parseFloat(outlineWidth) > 0 };
      });
      if (!it) continue;
      expect(it.seen, `${it.id} shows that it has the focus`).toBe(true);
      reached.add(it.id);
    }
    expect([...reached].sort()).toEqual([...places].sort());
  }
});
