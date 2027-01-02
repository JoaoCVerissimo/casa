import type { Page } from '@playwright/test';
import axe from 'axe-core';
import { pages, rooms } from './addresses';
import { kept, painted, picture, text } from './files';
import { expect, land, PATIENT, settled, tab, test, touch } from './kit';
import { lips } from './voices';
import { world, ways } from './world';
import { youtube } from './youtube';

/**
 * Whoever cannot see well, has the page read to them, or uses nothing but a keyboard should get along here as well.
 * axe knows the rules that a computer can check: enough contrast, a name for every key, headings in order.
 */
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function fair(page: Page): Promise<void> {
  // What is still fading in has too little contrast for a moment.
  await page.waitForTimeout(700);
  await settled(page);
  await page.evaluate(axe.source);
  const broken = await page.evaluate(async (values) => {
    // What is inside a frame belongs to somebody else.
    const { violations } = await window.axe.run(document, { runOnly: { type: 'tag', values }, iframes: false });
    return violations.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 4).map((n) => `${n.target.join(' ')} (${n.any[0]?.message ?? n.none[0]?.message ?? ''})`).join(', ')}`);
  }, RULES);
  expect(broken).toEqual([]);
  // On an iPhone, a finger cannot scroll what is not there for fingers, not even when it touches something in it that is. See https://bugs.webkit.org/show_bug.cgi?id=183870.
  const stuck = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => {
        const { overflowX, overflowY, pointerEvents, visibility } = getComputedStyle(el);
        const scrolls = (how: string, more: number) => /auto|scroll/.test(how) && more > 1;
        return pointerEvents === 'none' && visibility === 'visible' && (scrolls(overflowX, el.scrollWidth - el.clientWidth) || scrolls(overflowY, el.scrollHeight - el.clientHeight));
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`),
  );
  expect(stuck, 'cannot be scrolled on an iPhone').toEqual([]);
  // Whoever holds on to something there wants to turn or to pull it. After a moment, an iPhone would begin to select the words around it, unless somebody says no.
  const chosen = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => {
        const { touchAction, userSelect, visibility } = getComputedStyle(el);
        // Pages with words on them can be made larger, and those are there to be selected as well.
        return visibility === 'visible' && /^(none|pan-[xy]( pan-[xy])?)$/.test(touchAction) && userSelect !== 'none' && !el.closest('input, .paper') && !el.querySelector('p, input');
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class')}`),
  );
  expect(chosen, 'gets selected by whoever holds on to it').toEqual([]);
  // Nothing sticks out of the window, or a phone would wobble from side to side.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // And nothing out of its sheet of paper, where the window would cut it off without a word. An open book lies on top of that, and is a sheet of its own.
  const over = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.here .sheet, dialog[open]')].flatMap((sheet) => {
      const paper = sheet.getBoundingClientRect();
      /** What can be scrolled, or gets cut off on purpose, is at home in there. */
      const within = (el: Element): boolean => el !== sheet && (getComputedStyle(el).overflowX !== 'visible' || within(el.parentElement!));
      return [...sheet.querySelectorAll<HTMLElement>('*')]
        .filter((el) => {
          const { left, right, width, height } = el.getBoundingClientRect();
          // On a phone, the cover of a volume from the shelf opens to where nobody sees it. All that is on it is on the page as well.
          if (el.matches('dialog') || el.closest('.sheet, dialog') !== sheet || el.closest('.tome > .cover')) return false;
          return width > 1 && height > 1 && (left < paper.left - 0.5 || right > paper.right + 0.5) && getComputedStyle(el).visibility === 'visible' && !within(el.parentElement!);
        })
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}: ${el.textContent?.slice(0, 40)}`);
    }),
  );
  expect(over, 'runs over the edge of its sheet').toEqual([]);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [name, viewport] of Object.entries({ computer: { width: 1280, height: 800 }, phone: { width: 390, height: 664 } })) {
  test.describe(`on a ${name}`, () => {
    test.use({ viewport });

    for (const id of pages) {
      test(`/${id}`, async ({ visit, page }) => {
        await visit(id && `${id}/`, ways(id));
        await fair(page);
      });
    }

    test('the search for the whole house', async ({ visit, page }) => {
      await visit();
      await touch(page, 'find');
      const workshop = page.getByRole('button', { name: 'Workshop', exact: true });
      await expect(workshop).toBeVisible();
      await fair(page);
      await workshop.click();
      await expect(page.getByRole('link', { name: /^Crop/ })).toBeVisible();
      await fair(page);
      await page.getByRole('combobox', { name: 'Find something in the house' }).fill('che');
      await expect(page.getByRole('option').first()).toBeVisible();
      await page.keyboard.press('ArrowDown');
      await fair(page);
    });

    test('a volume from the shelf', async ({ visit, page }) => {
      await visit('study/shelf/');
      await page.locator('.shelf .spine').first().click();
      await expect(page.locator('.reader')).toBeVisible();
      await fair(page);
    });

    test('a page of the book', async ({ visit, page }) => {
      await visit('study/book/');
      await page.locator('.place.book').getByRole('link', { name: 'Open the book' }).click();
      await fair(page);
    });

    test('a book on how to play, and some of its pages', async ({ visit, page }) => {
      await visit('games/books/', { hash: 'chess' });
      await expect(page.locator('.reading nav a').first()).toBeVisible();
      await fair(page);
      for (const hash of ['chess/3', 'pool/5', 'patience/8', 'pinball/9']) {
        await page.evaluate((to) => void (location.hash = to), hash);
        await expect(page.locator('.reading .where')).toHaveText(new RegExp(`^${hash.split('/')[1]} of`));
        await fair(page);
      }
    });

    test('a table for two, before and after somebody sits down', async ({ visit, friend, page }) => {
      await visit('games/chess/');
      const sheet = page.locator('[data-games=chess]');
      await sheet.getByRole('button', { name: 'Play with somebody' }).click();
      await expect(sheet.getByLabel('Send this link')).toBeVisible();
      await fair(page);
      const other = await friend('games/chess/', { hash: new URL(page.url()).hash.slice(1) });
      await expect(other.getByRole('button', { name: 'Sit down' })).toBeVisible();
      await fair(other);
      await other.getByRole('button', { name: 'Sit down' }).click();
      await expect(other.getByRole('button', { name: 'Give up' })).toBeVisible();
      await fair(other);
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
      await expect(sheet.locator('.on h3')).toHaveText('A Song', { timeout: 15_000 * PATIENT });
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

    test('the metadata tool, once it has got a film', async ({ visit, page }) => {
      await visit('workshop/metadata/');
      const tool = page.locator('[data-tool=metadata]');
      await tool.locator('.drop:visible input').first().setInputFiles([kept('phone.mov')]);
      await expect(tool.locator('.story')).toBeVisible();
      await page.waitForTimeout(1200);
      await fair(page);
    });

    test('the pages of a PDF, once there are some', async ({ visit, page }) => {
      await visit('workshop/pages/');
      const tool = page.locator('[data-tool=pages]');
      await tool.locator('.drop:visible input').first().setInputFiles([kept('alpha.pdf')]);
      await tool.getByRole('radio', { name: 'Several files' }).check();
      await tool.getByLabel('A new file after page').fill('2');
      await page.waitForTimeout(1200);
      await fair(page);
    });

    test('the tool that cuts films, once it has got one', async ({ visit, page }) => {
      await visit('workshop/cut/');
      const tool = page.locator('[data-tool=cut]');
      await tool.locator('.drop:visible input').first().setInputFiles([kept('six.mp4')]);
      await expect(tool.getByRole('button', { name: 'Play the part' })).toBeVisible();
      await tool.getByLabel('From', { exact: true }).fill('2.5');
      await page.waitForTimeout(1200);
      await fair(page);
    });

    test('a book that somebody reads aloud, and every card on it', async ({ visit, page }) => {
      await lips(page, { word: 400 });
      await page.addInitScript(() => localStorage.setItem('reading:teller', JSON.stringify({ by: { 'a-christmas-carol': 'voice' } })));
      await visit('reading/book/');
      const book = page.locator('.volume');
      await book.getByRole('button', { name: 'Listen' }).click();
      await expect(book.locator('.marks .word')).toHaveCount(1);
      await fair(page);
      for (const name of ['Contents', 'Search this book', 'The letters', 'The voice']) {
        await book.getByRole('button', { name, exact: true }).click();
        await expect(book.getByRole('dialog', { name, exact: true })).toBeVisible();
        if (name === 'Search this book') {
          await page.keyboard.type('Scrooge');
          await expect(book.locator('.hits a').first()).toBeVisible();
        }
        await fair(page);
        await page.keyboard.press('Escape');
      }
    });

    test('a book that somebody has brought along, and wants to throw away', async ({ visit, page }) => {
      await visit('reading/books/');
      const sheet = page.locator('[data-reading=books]');
      await sheet.locator('.bring input').setInputFiles([text('a-letter.txt', 'A letter\n\nThere is not much in it. But it is long enough.\n')]);
      await expect(sheet.locator('.chosen')).toContainText('that you brought here on');
      await fair(page);
      await sheet.getByRole('button', { name: 'Throw it away', exact: true }).click();
      await fair(page);
    });

    test('the converter with a film', async ({ visit, page }) => {
      await visit('workshop/convert/');
      const tool = page.locator('[data-tool=convert]');
      await tool.locator('.drop:visible input').first().setInputFiles([kept('film.mp4')]);
      await expect(tool.getByRole('button').nth(2)).toBeVisible();
      await fair(page);
    });
  });
}

/* Fingers, and the corner where a phone has its camera. */
test.describe('on a phone that somebody holds', () => {
  /** Goes to every sheet in the house, and returns what is wrong with any of them. */
  async function everywhere(page: Page, look: (page: Page) => Promise<string[]>): Promise<string[]> {
    const wrong: string[] = [];
    for (const id of pages.filter((it) => it.includes('/') || ['rules', 'key', 'paper'].includes(it))) {
      await page.evaluate((to) => window.casa.go(to), id);
      await land(page, id);
      if (!(await page.locator('.here .sheet').count())) continue;
      await expect(page.locator('.here .sheet')).toBeVisible();
      await settled(page);
      wrong.push(...(await look(page)).map((it) => `${id}: ${it}`));
    }
    return wrong;
  }

  test.describe('upright', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

    /** Everything to press that is less than 44 pixels high. Apple asks for that much. */
    const small = (page: Page) => page.locator('.here .sheet').evaluate((sheet) =>
      [...sheet.querySelectorAll<HTMLElement>('.key, .choice label, .tick, select, .leaves button, .leaves input')]
        // What looks like a key on a place for files is not one. All of that place can be pressed.
        .filter((it) => it.checkVisibility() && !it.closest('.drop') && it.getBoundingClientRect().height < 43.5)
        .map((it) => `${it.textContent || it.getAttribute('aria-label')}, ${Math.round(it.getBoundingClientRect().height)} px`));

    test('every key, every choice and every box to tick is large enough for a finger', async ({ visit, page }) => {
      test.slow();
      await visit('', { answers: world });
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
      expect(await everywhere(page, small)).toEqual([]);
    });

    test('so is the key that leaves out a page of a PDF, and whatever the search has found', async ({ visit, page }) => {
      await visit('workshop/pages/');
      await page.locator('[data-tool=pages] .drop:visible input').first().setInputFiles([kept('alpha.pdf')]);
      const out = page.getByRole('button', { name: 'Take it out: page 2 of alpha.pdf' });
      await expect(out).toBeVisible();
      expect(await small(page)).toEqual([]);
      const { width, height } = (await out.boundingBox())!;
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
      await page.getByRole('button', { name: 'Find something' }).tap();
      await page.keyboard.type('che');
      await expect(page.getByRole('option').first()).toBeVisible();
      expect(Math.min(...(await page.getByRole('option').evaluateAll((all) => all.map((it) => it.getBoundingClientRect().height))))).toBeGreaterThanOrEqual(43.5);
    });
  });

  test.describe('on its side', () => {
    test.use({ viewport: { width: 852, height: 340 }, hasTouch: true, isMobile: true });

    test('no words on a sheet lie next to the camera', async ({ visit, page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chrome can pretend to have a camera there.');
      test.slow();
      const EDGE = 62;
      await visit('', { answers: world });
      const chrome = await page.context().newCDPSession(page);
      await chrome.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: EDGE, leftMax: EDGE, right: EDGE, rightMax: EDGE, bottom: 21, bottomMax: 21 } });
      expect(await everywhere(page, (page) => page.locator('.here .sheet').evaluate((sheet, edge) => {
        const words = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
        const over = new Set<string>();
        while (words.nextNode()) {
          const at = words.currentNode.parentElement!;
          if (!words.currentNode.textContent!.trim() || !at.checkVisibility() || at.closest('.aside, [aria-hidden=true]')) continue;
          const range = document.createRange();
          range.selectNodeContents(words.currentNode);
          if ([...range.getClientRects()].some((it) => it.width > 1 && it.right > innerWidth - edge + 0.5)) over.add(words.currentNode.textContent!.trim().slice(0, 40));
        }
        return [...over];
      }, EDGE))).toEqual([]);
    });
  });
});

/* What does not fit into a field, and what would be right instead. A red line alone says neither, and some people never get to hear of it. */
test.describe('a field that gets something it does not understand says what would be right', () => {
  const odd = async (page: Page, sheet: string, name: string, words: string, says: string, press?: string) => {
    const it = page.locator(sheet);
    const field = it.getByLabel(name, { exact: true });
    await field.fill(words);
    if (press) await it.getByRole('button', { name: press }).click();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(says);
    const line = it.getByRole('status').filter({ hasText: says });
    await expect(line).toBeVisible();
    return { field, line: page.locator(`[id="${await line.getAttribute('id')}"]`) };
  };

  for (const [id, name, words, says] of [
    ['bitcoin', 'Satoshis', 'a few', 'I cannot read that as a number. Write it like 50,000.'],
    ['gold', 'It weighs', '-3', 'The weight should be a number from 0 up, such as 12.5.'],
    ['savings', 'For so many years', '400', '“For so many years” should be a number from 0.1 to 100.'],
  ] as const) {
    test(`in ${id}`, async ({ visit, page }) => {
      await visit(`finance/${id}/`, ways(`finance/${id}`));
      // Nobody has told it the prices before that, and without them there is nothing to work out.
      await expect(page.locator(`[data-finance=${id}]`).locator('.hero, .tiles strong, .total').first()).toContainText(/\d/);
      const { field, line } = await odd(page, `[data-finance=${id}]`, name, words, says);
      await field.fill('12');
      await expect(line).toBeEmpty();
      await expect(field).not.toHaveAttribute('aria-invalid');
      await expect(field).toHaveAccessibleDescription('');
      // As long as everything is fine, the sheet is not a pixel longer because of it.
      expect(await line.evaluate((it) => {
        const sheet = it.closest<HTMLElement>('.sheet')!;
        const high = sheet.offsetHeight;
        it.remove();
        return high - sheet.offsetHeight;
      })).toBe(0);
    });
  }

  test('in the pages of a PDF', async ({ visit, page }) => {
    await visit('workshop/pages/');
    await page.locator('[data-tool=pages] .drop:visible input').first().setInputFiles([kept('alpha.pdf')]);
    const { field, line } = await odd(page, '[data-tool=pages]', 'Only these pages', '12', 'There are only 4 pages. Say it like this: 1-2, 4.', 'Keep them');
    await expect(field).toBeFocused();
    await field.fill('1');
    await expect(line).toBeEmpty();
  });

  test('in the converter', async ({ visit, page }) => {
    await visit('workshop/convert/');
    await page.locator('[data-tool=convert] .drop:visible input').first().setInputFiles([await picture('a.png', painted(64, 42))]);
    const { field, line } = await odd(page, '[data-tool=convert]', 'Longest side, in pixels', '90000', 'That should be a number from 1 to 30,000.');
    await field.fill('900');
    await expect(line).toBeEmpty();
  });

  test('where a film gets cut', async ({ visit, page }) => {
    await visit('workshop/cut/');
    await page.locator('[data-tool=cut] .drop:visible input').first().setInputFiles([kept('six.mp4')]);
    await expect(page.locator('[data-tool=cut]').getByLabel('To', { exact: true })).toHaveValue('0:06.0', { timeout: 20_000 * PATIENT });
    const { field, line } = await odd(page, '[data-tool=cut]', 'To', 'later', 'That should be a moment from 0:00.0 to 0:06.0, or a number of seconds.');
    // It puts itself right as soon as somebody goes away.
    await field.blur();
    await expect(field).toHaveValue('0:06.0');
    await expect(line).toBeEmpty();
  });
});

test('every place in every room can be reached with the Tab key, and left with Escape', async ({ visit, page }) => {
  test.slow();
  await visit('', { answers: world });
  for (const room of rooms) {
    await page.evaluate((to) => window.casa.go(to), room);
    await land(page, room);
    const places = await page.locator('.place.here [data-spot]').evaluateAll((all) => all.map((a) => (a as HTMLElement).dataset.spot!));
    expect(places.length).toBeGreaterThan(0);
    const reached = new Set<string>();
    for (let i = 0; i < places.length + 6; i++) {
      await tab(page);
      // Where there are words, those are the links. Where there are none, the things themselves are, and show their name.
      const id = await page.evaluate(() => {
        const it = document.activeElement as HTMLElement | null;
        return it?.dataset.to ?? it?.dataset.spot;
      });
      if (!id) continue;
      const seen = () =>
        page.evaluate(() => {
          const it = document.activeElement!;
          const { outlineStyle, outlineWidth } = getComputedStyle(it);
          const label = it.querySelector('.label');
          return label ? Number(getComputedStyle(label).opacity) > 0.9 : outlineStyle !== 'none' && parseFloat(outlineWidth) > 0;
        });
      // Whoever gets to a door has the room behind it built, and on a slow computer nothing else happens until that is there.
      await expect.poll(seen, { message: `${id} shows that it has the focus`, timeout: 6000 * PATIENT, intervals: [50] }).toBe(true);
      reached.add(id);
    }
    expect([...reached].sort()).toEqual([...places].sort());
  }
});
