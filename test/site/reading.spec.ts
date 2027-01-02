import { chromium, type Page } from '@playwright/test';
import { onRadio, FRONT, SHOWN } from '../../src/reading/plan';
import { hear, level, listen } from './ear';
import { apart, kept, text, tone, type Given } from './files';
import { address, drag, expect, land, PATIENT, photo, SILENCE, swipe, test } from './kit';
import { BOOKS, lips, tapes } from './voices';

/** The attic: a bookcase, a book that opens, and a radio that reads it aloud. */

const books = (page: Page) => page.locator('[data-reading=books]');
const volume = (page: Page) => page.locator('.volume');
const radio = (page: Page) => page.locator('[data-reading=radio]');
const CAROL = 'a-christmas-carol';

/** Waits until a book lies open, and no page is on the move. */
const opened = (page: Page, id: string) =>
  expect.poll(() => page.evaluate(() => {
    const { reader, open } = (window.pages as typeof window.pages | undefined) ?? {};
    return open?.there && open.leaf === null && reader?.volume && reader.pages ? reader.volume.id : 'not yet';
  }), { message: 'the book should lie open', timeout: 15_000 * PATIENT }).toBe(id);
const at = (page: Page) => page.evaluate(() => {
  const { reader } = window.pages;
  return { ...reader.at, from: reader.from, to: reader.to, pages: reader.pages };
});
/** Which page is open, once it lies flat. */
const shows = (page: Page, c: number, p: number) =>
  expect.poll(() => page.evaluate(() => {
    const { reader, open } = window.pages;
    return open.leaf === null ? `chapter ${reader.at.c}, page ${reader.at.p}` : 'on its way';
  })).toBe(`chapter ${c}, page ${p}`);
/** Opens it at a chapter. */
const chapter = async (page: Page, c: number) => {
  await page.evaluate((c) => window.pages.reader.jump(window.pages.reader.volume!.at[c]!), c);
  await shows(page, c, 0);
};
const go = async (page: Page, id: string) => {
  await page.evaluate((id) => void window.casa.go(id), id);
  await land(page, id);
};
/** Where something in the room is in the window. */
const spot = (page: Page, at: readonly number[]) => page.evaluate(([x, y, z]) => {
  const { camera } = window.casa as unknown as { camera: import('three').PerspectiveCamera };
  const p = camera.position.clone().set(x!, y!, z!).project(camera);
  return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
}, at);
/** Links in columns are not where Chrome tells other programs they are. */
const press = async (page: Page, link: string) => {
  const { x, y } = await page.evaluate((link) => {
    const all = [...document.querySelectorAll(`.volume .pane.on ${link}`)].map((a) => a.getClientRects()[0]!);
    const { left, top, width, height } = all.find((r) => r.left > 0 && r.right < innerWidth)!;
    return { x: left + width / 2, y: top + height / 2 };
  }, link);
  await page.mouse.click(x, y);
};

/* The bookcase ------------------------------------------------------------------------------------ */

test.describe('the bookcase', () => {
  test('has every book in it, and one can take them out with a hand', async ({ visit, page }) => {
    await visit('reading/books/');
    const sheet = books(page);
    await expect(sheet.locator('.covers b')).toHaveCount(BOOKS.length);
    expect((await sheet.locator('.covers b').allTextContents()).sort()).toEqual(BOOKS.map((b) => b.title).sort());
    // The books in the room stand in the same order as those on the sheet.
    const ids = await sheet.locator('.covers a').evaluateAll((all: HTMLElement[]) => all.map((a) => a.dataset.id!));
    const [x, y, z] = SHOWN[ids.indexOf('the-time-machine')]!.at;
    const there = await spot(page, [x, y + 0.12, z]);
    await page.mouse.click(there.x, there.y);
    await expect(sheet.locator('.chosen h3')).toHaveText('The Time Machine');
    expect(address(page)).toBe('/reading/books/#the-time-machine');

    await sheet.locator('.covers a', { hasText: 'Meditations' }).click();
    await expect(sheet.locator('.chosen h3')).toHaveText('Meditations');
    await sheet.locator('.chosen').getByRole('link', { name: 'Read it' }).click();
    await land(page, 'reading/book');
    await opened(page, 'meditations');
    expect(address(page)).toBe('/reading/book/#meditations');
  });

  test('knows how far somebody has read', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'money-getting' });
    await opened(page, 'money-getting');
    await page.evaluate(() => window.pages.reader.jump(window.pages.reader.volume!.at.at(-1)! / 2));
    await expect.poll(async () => (await at(page)).from).toBeGreaterThan(30_000);
    const { from } = await at(page);
    const share = await page.evaluate((from) => Math.round((from / window.pages.reader.volume!.at.at(-1)!) * 100), from);
    await go(page, 'reading/books');
    const chosen = books(page).locator('.chosen');
    await expect(chosen.getByRole('link', { name: 'Read on' })).toBeVisible();
    await expect(chosen).toContainText(`You are ${share} percent in.`);
    // It is still there tomorrow.
    await visit('reading/book/');
    await opened(page, 'money-getting');
    const { from: a, to: b } = await at(page);
    expect(from).toBeGreaterThanOrEqual(a);
    expect(from).toBeLessThan(b);
  });
});

test.describe('somebody’s own books', () => {
  const bring = (page: Page) => books(page).locator('.bring input');
  const chosen = (page: Page) => books(page).locator('.chosen');
  /** Chrome prints it, so it is a real one. The others do not print for a test. */
  const printed = async (page: Page, html: string): Promise<Buffer> => {
    const here = page.context().browser()!;
    const chrome = here.browserType().name() === 'chromium' ? here : await chromium.launch({ channel: 'chrome' });
    const sheet = await chrome.newPage();
    await sheet.setContent(`<style>@page{margin:0;size:420px 600px}body{margin:0}section{height:600px;box-sizing:border-box;padding:60px 50px;break-after:page;font:17px/1.5 serif}h1{font-size:26px}canvas{display:block;break-after:page;width:420px;height:600px}</style>${html}`);
    await sheet.evaluate(() => document.querySelectorAll('canvas').forEach((it, i) => {
      const g = it.getContext('2d')!;
      g.fillStyle = '#fbfaf4';
      g.fillRect(0, 0, 840, 1200);
      g.fillStyle = ['#c22', '#26c', '#283'][i % 3]!;
      g.fillRect(120, 300, 300, 300);
    }));
    const pdf = await sheet.pdf({ preferCSSPageSize: true, printBackground: true });
    await (chrome === here ? sheet : chrome).close();
    return pdf;
  };

  const letter = text('a-letter.md', '# A letter to nobody\n\nThis is the first line of it. And this is the second.\n\nNothing else.\n');

  test('stay in this browser until somebody throws them away', async ({ visit, page, browserName }) => {
    test.skip(browserName === 'webkit', 'Every window of a test is a private one, and Safari keeps no files in those.');
    test.slow();
    await visit('reading/books/');
    await bring(page).setInputFiles([letter]);
    await expect(chosen(page).locator('h3')).toHaveText('A letter to nobody');
    await expect(chosen(page)).toContainText('It is kept in this browser, and nowhere else.');

    const lines = 'Somebody has printed this line on a page of this book. '.repeat(8);
    await bring(page).setInputFiles([{ name: 'Seven days.pdf', mimeType: 'application/pdf', buffer: await printed(page, Array.from({ length: 7 }, (_, i) => `<section><h1>Day ${i + 1}</h1><p>${lines}</p></section>`).join('')) }]);
    await expect(chosen(page).locator('h3')).toHaveText('Seven days', { timeout: 20_000 * PATIENT });
    await expect(books(page).locator('.covers b')).toHaveCount(BOOKS.length + 2);

    // The next time, both are still there.
    await visit('reading/books/');
    await books(page).locator('.covers a', { hasText: 'Seven days' }).click();
    await chosen(page).getByRole('link', { name: 'Read it' }).click();
    await land(page, 'reading/book');
    await expect.poll(() => page.evaluate(() => (window.pages as typeof window.pages | undefined)?.reader.volume?.chapters.map((c) => c.title).join())).toBe('Day 1,Day 2,Day 3,Day 4,Day 5,Day 6,Day 7');
    await expect(volume(page).locator('.pane.on')).toContainText('Somebody has printed this line on a page of this book.');

    await go(page, 'reading/books');
    await books(page).locator('.covers a', { hasText: 'Seven days' }).click();
    await chosen(page).getByRole('button', { name: 'Throw it away', exact: true }).click();
    // It asks once more.
    await expect(chosen(page).getByRole('button', { name: 'Keep it' })).toBeVisible();
    await chosen(page).getByRole('button', { name: 'Throw it away', exact: true }).click();
    await expect(books(page).locator('.covers b')).toHaveCount(BOOKS.length + 1);
    await visit('reading/books/');
    await expect(books(page).locator('.covers')).toContainText('A letter to nobody');
    await expect(books(page).locator('.covers')).not.toContainText('Seven days');
  });

  test('can be read even where nothing is kept, for as long as the page is open', async ({ visit, page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Not in here', 'InvalidStateError');
      };
    });
    await visit('reading/books/');
    await bring(page).setInputFiles([letter]);
    await expect(chosen(page).locator('h3')).toHaveText('A letter to nobody');
    await expect(chosen(page)).toContainText('This browser does not keep anything, so it is gone when you close this page.');
    await chosen(page).getByRole('link', { name: 'Read it' }).click();
    await land(page, 'reading/book');
    await expect(volume(page).locator('.pane.on')).toContainText('This is the first line of it.');
    await visit('reading/books/');
    await expect(books(page).locator('.covers')).not.toContainText('A letter to nobody');
  });

  test('can be pictures of pages, and then nobody reads them aloud', { tag: '@core' }, async ({ visit, page }) => {
    await visit('reading/books/');
    const scan = await printed(page, '<canvas width="840" height="1200"></canvas>'.repeat(6));
    await bring(page).setInputFiles([{ name: 'Old photographs.pdf', mimeType: 'application/pdf', buffer: scan }]);
    await expect(chosen(page)).toContainText('These are pictures of pages, so nobody can read them aloud.', { timeout: 20_000 * PATIENT });
    await expect(chosen(page).getByRole('link', { name: 'Listen' })).toHaveCount(0);
    await chosen(page).getByRole('link', { name: 'Read it' }).click();
    await land(page, 'reading/book');
    await expect(volume(page).locator('.pane.on img').first()).toBeVisible();
    await expect(volume(page).locator('.status')).toContainText('Pages 1 to 6, page 1 of 6');
  });

  test('that do not open say why', async ({ visit, page }) => {
    await visit('reading/books/');
    const says = books(page).locator('.says');
    const wrong = async (file: Given, why: RegExp) => {
      await bring(page).setInputFiles([file]);
      await expect(says).toHaveText(why);
    };
    await wrong({ name: 'broken.epub', mimeType: 'application/epub+zip', buffer: Buffer.from('PK\x03\x04 and nothing else') }, /^broken\.epub: /);
    await wrong({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 and nothing else') }, /^broken\.pdf: /);
    await wrong({ name: 'nothing.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) }, /^nothing\.txt: /);
    await expect(books(page).locator('.covers b')).toHaveCount(BOOKS.length);
  });

  test('can fill the place that is kept free for one', async ({ visit, page }) => {
    const waiting = BOOKS.find((b) => b.bring)!;
    await visit('reading/books/', { hash: waiting.id });
    await expect(chosen(page).locator('h3')).toHaveText(waiting.title);
    await expect(chosen(page).getByRole('link', { name: 'Listen' })).toHaveCount(0);
    // Its parts come in the wrong order, as they do.
    const parts = [2, 1].map((n) => tone(`part-${n}.wav`, { seconds: 30, rate: 8000, loud: 0, tags: { INAM: `Part ${n}`, IPRD: waiting.title, ITRK: String(n) } }));
    await chosen(page).locator('.drop input').setInputFiles(parts);
    await expect(chosen(page)).toContainText('to hear, in 2 parts');
    await chosen(page).getByRole('link', { name: 'Listen' }).click();
    await land(page, 'reading/radio');
    await expect(radio(page).getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(radio(page).locator('.where')).toContainText('Part 1');
    await expect.poll(() => page.evaluate(() => window.teller.letter), { message: 'it should go on' }).toBeGreaterThan(10);
    await radio(page).getByRole('button', { name: 'The next chapter' }).click();
    await expect(radio(page).locator('.where')).toContainText('Part 2');
  });

  test('has all its chapters, even if it is a single long recording', async ({ visit, page }) => {
    await visit('reading/books/');
    await bring(page).setInputFiles([kept('chapters.m4b')]);
    await expect(chosen(page).locator('h3')).toHaveText('A Book Read Aloud');
    await expect(chosen(page)).toContainText('Somebody');
    await expect(chosen(page)).toContainText('to hear, in 3 parts');
    await chosen(page).getByRole('link', { name: 'Listen' }).click();
    await land(page, 'reading/radio');
    const chapters = radio(page).getByLabel('Chapter', { exact: true });
    await expect(chapters.locator('option')).toHaveText(['Opening', 'Capítulo um – “Início”', 'The End']);
    // It is only six seconds long, so it goes on to the next chapter by itself in no time, and maybe to the last one as well.
    const where = radio(page).locator('.where');
    await expect(where).toContainText(/Capítulo um|The End/);
    await chapters.selectOption('Opening');
    await expect(where).toContainText('Opening');
    await chapters.selectOption('The End');
    await expect(where).toContainText('The End');
    const letter = await page.evaluate(() => window.teller.letter);
    expect(letter).toBeGreaterThanOrEqual(await page.evaluate(() => window.teller.volume!.at[2]!));
  });
});

/* The open book ----------------------------------------------------------------------------------- */

test.describe('the open book', () => {
  test('turns its pages, whatever somebody uses for it', { tag: '@core' }, async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    const f = await page.evaluate(() => window.pages.open.format);
    expect(f.two).toBe(true);
    const [right, left, middle] = [{ x: f.x + f.wide - f.outer / 2, y: f.y + f.high / 2 }, { x: f.x - f.wide + f.outer / 2, y: f.y + f.high / 2 }, { x: f.x - 200, y: f.y + 300 }];

    await page.keyboard.press('ArrowRight');
    await shows(page, 4, 2);
    await page.keyboard.press('ArrowLeft');
    await shows(page, 4, 0);
    await page.keyboard.press('Space');
    await shows(page, 4, 2);
    await volume(page).getByRole('button', { name: 'The page before' }).click();
    await shows(page, 4, 0);
    // The edge of the page comes up below the mouse, and a click turns it.
    await page.mouse.move(right.x, right.y);
    await expect.poll(() => page.evaluate(() => window.pages.open.leaf ?? 0)).toBeGreaterThan(0.02);
    await page.mouse.click(right.x, right.y);
    await page.mouse.move(middle.x, middle.y);
    await shows(page, 4, 2);
    // It can be pulled all the way over, or let go half-way.
    await drag(page, left, { x: left.x + f.wide * 1.4, y: left.y }, () => expect.poll(() => page.evaluate(() => window.pages.open.leaf ?? 9)).toBeLessThan(0.5));
    await page.mouse.move(middle.x, middle.y);
    await shows(page, 4, 0);
    await page.mouse.wheel(0, 120);
    await shows(page, 4, 2);

    const { pages } = await at(page);
    const last = (pages - 1) & ~1;
    await page.keyboard.press('End');
    await shows(page, 4, last);
    await page.keyboard.press('ArrowRight');
    await shows(page, 5, 0);
    await page.keyboard.press('ArrowLeft');
    await shows(page, 4, last);
  });

  test.describe(() => {
    // A smaller window has less to draw. Without a graphics card, every single picture still takes seconds.
    const viewport = { width: 960, height: 600 };
    test.use({ drawn: true, viewport });
    // While a page turns, what is on it is a picture. Nobody should see where one begins and the other ends.
    test('paints its pages just like they are', async ({ visit, page, browserName }) => {
      await visit('reading/book/', { hash: 'stock-operator' });
      await opened(page, 'stock-operator');
      await chapter(page, 6);
      await page.keyboard.press('ArrowRight');
      await shows(page, 6, 2);
      const clip = await page.evaluate(() => {
        const { x, y, wide, high } = window.pages.open.format;
        return { x: x - wide + 30, y: y + 12, width: wide * 2 - 60, height: high - 24 };
      });
      await page.mouse.move(viewport.width / 2, viewport.height - 10);
      const real = await photo(page, { clip });
      for (const way of [1, -1] as const) {
        expect(await page.evaluate((way) => window.pages.reader.take(way), way)).toBe(true);
        await expect.poll(() => page.evaluate(() => window.pages.open.leaf)).not.toBeNull();
        await page.waitForTimeout(400);
        const painted = await photo(page, { clip });
        // If everything were a pixel further along, this would be 10 or more. On Linux, Safari's engine draws letters in a picture a bit thinner than on a page.
        expect((await apart(real, painted)).mean, way > 0 ? 'forwards' : 'backwards').toBeLessThan(browserName === 'webkit' && process.platform === 'linux' ? 4.5 : 2.5);
        await page.evaluate(() => window.pages.reader.release(false, true));
        await shows(page, 6, 2);
      }
      // Two pages that are not the same are a lot further apart.
      await page.keyboard.press('ArrowRight');
      await shows(page, 6, 4);
      expect((await apart(real, await photo(page, { clip }))).mean).toBeGreaterThan(8);
    });
  });

  test('has contents, and a way back from wherever they lead', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'sherlock-holmes' });
    await opened(page, 'sherlock-holmes');
    const { c, p } = await at(page);
    await volume(page).getByRole('button', { name: 'Contents' }).click();
    await volume(page).locator('.contents.card a', { hasText: 'The Redheaded League' }).click();
    await expect.poll(() => page.evaluate(() => window.pages.reader.names[window.pages.reader.at.c]?.name)).toBe('The Redheaded League');
    await volume(page).getByRole('button', { name: 'Back to where you were' }).click();
    await shows(page, c, p);
    // The line at the bottom is the whole book.
    const all = (await volume(page).getByRole('slider', { name: 'Where in the book' }).boundingBox())!;
    await page.mouse.click(all.x + all.width * 0.5, all.y + all.height / 2);
    await expect(volume(page).locator('.status')).toContainText(/page \d+ of \d+/);
    await expect.poll(async () => (await at(page)).c).toBeGreaterThan(c + 2);
    // With a key it is one page at a time, as everywhere else in the book.
    const there = await page.evaluate(() => window.pages.reader.from);
    await volume(page).getByRole('slider', { name: 'Where in the book' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => page.evaluate(() => window.pages.reader.from)).toBeGreaterThan(there);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => page.evaluate(() => window.pages.reader.from)).toBeLessThanOrEqual(there);
  });

  test('finds words in all of its chapters', async ({ visit, page }) => {
    await visit('reading/book/', { hash: CAROL });
    await opened(page, CAROL);
    await volume(page).getByRole('button', { name: 'Search this book' }).click();
    const card = volume(page).locator('.search.card');
    await page.keyboard.type('god bless us');
    await expect(card.getByRole('status')).toHaveText('3 times.');
    await card.locator('.hits a').last().click();
    await expect.poll(() => page.evaluate(() => window.pages.reader.names[window.pages.reader.at.c]?.name)).toContain('Stave V');
    await expect(volume(page).locator('.pane.on')).toContainText('God Bless Us, Every One!');
    await expect(volume(page).locator('.marks i').first()).toBeAttached();
    await card.getByLabel('Words to look for').fill('spaceship');
    await expect(card.getByRole('status')).toHaveText('It is not in this book.');
  });

  test('has its notes at hand, and closes whatever lies on it before it lets somebody go', async ({ visit, page }) => {
    // Through the door, the way most people come. So the house has been listening to the keys for longer than the book.
    await visit('reading/');
    await go(page, 'reading/book');
    await page.evaluate(() => void (location.hash = '#franklin'));
    await opened(page, 'franklin');
    const note = await page.evaluate(() => {
      const { chapters, at } = window.pages.reader.volume!;
      for (const [i, c] of chapters.entries()) {
        let n = at[i]!;
        for (const b of c.blocks) {
          for (const r of b.runs) {
            if (r.to?.startsWith('note:')) return { letter: n, to: r.to };
            n += r.text.length;
          }
          n++;
        }
      }
      return null;
    });
    expect(note).not.toBeNull();
    await page.evaluate((n) => window.pages.reader.jump(n), note!.letter);
    await expect.poll(async () => { const { from, to } = await at(page); return from <= note!.letter && note!.letter < to; }).toBe(true);
    const { c, p } = await at(page);
    await shows(page, c, p);
    await press(page, `a[data-to="${note!.to}"]`);
    const foot = volume(page).locator('.foot');
    await expect(foot).toBeVisible();
    expect((await foot.innerText()).length).toBeGreaterThan(10);
    await page.keyboard.press('Escape');
    await expect(foot).toBeHidden();

    for (const name of ['Contents', 'Search this book', 'The letters', 'The voice']) {
      await volume(page).getByRole('button', { name, exact: true }).click();
      await expect(volume(page).getByRole('dialog', { name, exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(volume(page).getByRole('dialog', { name, exact: true })).toBeHidden();
    }
    await expect(page.locator('.casa')).toHaveAttribute('data-here', 'reading/book');
    await page.keyboard.press('Escape');
    await land(page, 'reading');
  });

  test('has letters as large as somebody needs them, and stays where it is', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'meditations' });
    await opened(page, 'meditations');
    await chapter(page, 5);
    await page.keyboard.press('ArrowRight');
    await shows(page, 5, 2);
    const before = await at(page);
    await volume(page).getByRole('button', { name: 'The letters' }).click();
    const card = volume(page).locator('.letters.card');
    await card.getByRole('radio', { name: 'Huge' }).check();
    await expect.poll(async () => (await at(page)).pages).toBeGreaterThan(before.pages * 1.8);
    const after = await at(page);
    expect(after.from).toBeLessThanOrEqual(before.from);
    expect(after.to).toBeGreaterThan(before.from);
    // And the next time as well.
    await visit('reading/book/');
    await opened(page, 'meditations');
    expect((await at(page)).pages).toBe(after.pages);
  });

  test('says so if a book is not there', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'own-somebody-elses' });
    await expect(volume(page).locator('.wait')).toContainText('This book is not here.');
    await volume(page).getByRole('link', { name: 'Pick a book from the shelf' }).click();
    await land(page, 'reading/books');
  });
});

test.describe('the open book on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('one page at a time, with a thumb', async ({ visit, page, browserName }) => {
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    await page.touchscreen.tap(350, 400);
    await shows(page, 4, 1);
    await page.touchscreen.tap(30, 400);
    await shows(page, 4, 0);
    if (browserName === 'chromium') {
      await swipe(page, { x: 330, y: 400 }, { x: 60, y: 408 });
      await shows(page, 4, 1);
      await swipe(page, { x: 60, y: 400 }, { x: 330, y: 408 });
      await shows(page, 4, 0);
    }
    // Nothing lies on anything else, whatever the bar has to say.
    await volume(page).getByRole('button', { name: 'Contents' }).tap();
    await volume(page).locator('.contents.card a').last().tap();
    await expect(volume(page).getByRole('button', { name: 'Back to where you were' })).toBeVisible();
    const boxes = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.corner a, .volume .tools button, .volume .bar button, .volume .bar .go')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, ...(e.getBoundingClientRect().toJSON() as DOMRect) })));
    for (const [i, a] of boxes.entries()) {
      expect(a.left >= 0 && a.right <= 390 && a.top >= 0 && a.bottom <= 844, `${a.name} is inside the window`).toBe(true);
      for (const b of boxes.slice(i + 1)) expect(Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1, `${a.name} on ${b.name}`).toBe(false);
    }
  });
});

/* What a word means ------------------------------------------------------------------------------- */

const paper = (page: Page) => page.getByRole('group', { name: 'What this word means' });
/** Where a word is on the open pages, line by line. */
const wordOn = (page: Page, word: string) => page.evaluate((word) => {
  const { reader } = window.pages;
  const text = reader.volume!.chapters.flatMap((c) => c.blocks.map((b) => `${b.runs.map((r) => r.text).join('')}\n`)).join('');
  const from = text.indexOf(word, reader.from);
  if (from < 0 || from >= reader.to) throw new Error(`“${word}” is not on this page.`);
  return reader.rects(from, from + word.length).map(({ x, y, w, h }) => ({ x: x + w / 2, y: y + h / 2 }));
}, word);
/** The first place where a word is, opened. */
const turnTo = async (page: Page, words: string) => {
  await page.evaluate((words) => {
    const { reader } = window.pages;
    const text = reader.volume!.chapters.flatMap((c) => c.blocks.map((b) => `${b.runs.map((r) => r.text).join('')}\n`)).join('');
    reader.jump(text.indexOf(words));
  }, words);
  await expect.poll(() => page.evaluate(() => window.pages.open.leaf)).toBeNull();
};

test.describe('a word in the book', () => {
  test('says what it means when somebody clicks on it, and turns no page', { tag: '@core' }, async ({ visit, page }) => {
    const asked: string[] = [];
    page.on('request', (r) => /words-|dictionary/.test(r.url()) && asked.push(r.url()));
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    const before = await at(page);
    expect(asked, 'nobody needs a dictionary before the first word').toEqual([]);
    const [spot] = await wordOn(page, 'showed you');
    await page.mouse.click(spot!.x - 12, spot!.y);
    // “Showed” is in no dictionary, and “show” is.
    await expect(paper(page).getByRole('heading', { name: 'show', exact: true })).toBeVisible();
    await expect(paper(page)).toContainText('verb');
    await expect(paper(page).getByRole('link', { name: 'Open English WordNet' })).toHaveAttribute('href', /^https:\/\/en-word\.net\//);
    await expect(volume(page).locator('.marks .found')).toHaveCount(1);
    expect(await at(page)).toEqual(before);
    // One page of the dictionary, or two if the word and its ending are on different ones.
    expect(asked.filter((url) => /words-en/.test(url)).length).toBeLessThan(4);
    await page.keyboard.press('Escape');
    await expect(paper(page)).toBeHidden();
    await expect(volume(page).locator('.marks .found')).toHaveCount(0);
  });

  test('says so if nobody knows it', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await turnTo(page, 'Filby');
    const [spot] = await wordOn(page, 'Filby');
    await page.mouse.click(spot!.x, spot!.y);
    await expect(paper(page)).toContainText('None of my dictionaries has this word.');
  });

  test('is one word, even if it goes on in the next line', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    // The browser has broken one somewhere on these pages. Which one depends on the browser.
    const broken = await page.evaluate(() => {
      const { reader } = window.pages;
      const text = reader.volume!.chapters.flatMap((c) => c.blocks.map((b) => `${b.runs.map((r) => r.text).join('')}\n`)).join('');
      for (const { index, 0: word } of text.slice(reader.from, reader.to).matchAll(/\p{Ll}{6,}/gu)) {
        const from = reader.from + index;
        const rects = reader.rects(from, from + word.length);
        if (rects.length === 2) return { word, spot: { x: rects[1]!.x + rects[1]!.w / 2, y: rects[1]!.y + rects[1]!.h / 2 } };
      }
      return null;
    });
    test.skip(!broken, 'no word is broken on these two pages');
    await page.mouse.click(broken!.spot.x, broken!.spot.y);
    await expect(paper(page)).toBeVisible();
    await expect(volume(page).locator('.marks .found')).toHaveCount(2);
  });

  test('can be reached with the keyboard, one after the other', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'banqueiro-anarquista' });
    await opened(page, 'banqueiro-anarquista');
    await turnTo(page, 'Tínhamos acabado de jantar');
    const before = await at(page);
    await volume(page).getByRole('button', { name: 'Words, and what they mean' }).focus();
    await page.keyboard.press('Enter');
    await expect(paper(page)).toBeFocused();
    // So many words come before that one on this page, and the slip begins with the first.
    const many = await page.evaluate(() => {
      const { reader } = window.pages;
      const text = reader.volume!.chapters.flatMap((c) => c.blocks.map((b) => `${b.runs.map((r) => r.text).join('')}\n`)).join('');
      return text.slice(reader.from, text.indexOf('acabado de jantar')).match(/\p{L}[\p{L}-]*/gu)!.length;
    });
    for (let i = 0; i < many; i++) await page.keyboard.press('ArrowRight');
    await expect(paper(page).getByRole('heading', { name: 'acabar' })).toBeVisible();
    await expect(paper(page)).toContainText('verbo');
    await page.keyboard.press('ArrowLeft');
    await expect(paper(page).getByRole('heading', { name: 'ter', exact: true })).toBeVisible();
    expect(await at(page)).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(volume(page).getByRole('button', { name: 'Words, and what they mean' })).toBeFocused();
    // From here on, the arrows turn pages again.
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await at(page)).from).not.toBe(before.from);
  });

  test('says so when its page of the dictionary does not arrive, and looks again the next time', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'the-time-machine', fine: /Failed to load|ERR_FAILED|TypeError|NetworkError|access control|JSHandle@object/i });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    await page.route(/words-en/, (route) => route.abort());
    const [spot] = await wordOn(page, 'principles');
    await page.mouse.click(spot!.x, spot!.y);
    await expect(paper(page)).toContainText('did not arrive');
    await page.unroute(/words-en/);
    await page.keyboard.press('Escape');
    await page.mouse.click(spot!.x, spot!.y);
    await expect(paper(page).getByRole('heading', { name: 'principle', exact: true })).toBeVisible();
  });
});

test.describe('a word in the book, on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a touch in the middle says what it means, and one at the edge still turns the page', { tag: '@core' }, async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    // Any word in the middle third will do. Which one it is depends on how the browser breaks the lines.
    const spot = await page.evaluate(() => {
      const { reader } = window.pages;
      const text = reader.volume!.chapters.flatMap((c) => c.blocks.map((b) => `${b.runs.map((r) => r.text).join('')}\n`)).join('');
      for (const { index, 0: word } of text.slice(reader.from + 200, reader.to).matchAll(/\p{Ll}{5,}/gu)) {
        const all = reader.rects(reader.from + 200 + index, reader.from + 200 + index + word.length);
        const x = all[0]!.x + all[0]!.w / 2;
        if (all.length === 1 && x > 150 && x < 240) return { x, y: all[0]!.y + all[0]!.h / 2 };
      }
      throw new Error('There is no word in the middle.');
    });
    await page.touchscreen.tap(spot.x, spot.y);
    await expect(paper(page).locator('ol').first()).toBeVisible();
    await shows(page, 4, 0);
    const box = (await paper(page).boundingBox())!;
    expect(box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844, 'it lies in the window').toBe(true);
    expect(spot.y < box.y || spot.y > box.y + box.height, 'and not on the word').toBe(true);
    await page.touchscreen.tap(360, 300);
    await shows(page, 4, 1);
    await expect(paper(page)).toBeHidden();
  });

  test('whoever holds a word gets to know it, wherever it stands', async ({ visit, page }) => {
    await visit('reading/book/', { hash: 'the-time-machine' });
    await opened(page, 'the-time-machine');
    await chapter(page, 4);
    // A finger that stays on a word selects it. No test can hold anything for that long, so this one selects it itself.
    await page.evaluate(() => {
      const { reader } = window.pages;
      const text = document.querySelector('.volume .pane.on .text p')!.firstChild as globalThis.Text;
      const from = text.data.indexOf('principles');
      getSelection()!.setBaseAndExtent(text, from, text, from + 'principles'.length);
      return reader.from;
    });
    await expect(paper(page).getByRole('heading', { name: 'principle', exact: true })).toBeVisible();
    expect(await page.evaluate(() => String(getSelection())), 'and it stays selected').toBe('principles');
  });
});

/* Reading aloud ----------------------------------------------------------------------------------- */

/** The computer reads, although somebody has recorded this one. */
const byVoice = (page: Page) => page.addInitScript((id) => localStorage.setItem('reading:teller', JSON.stringify({ by: { [id]: 'voice' } })), CAROL);

test.describe('the voice of the computer', () => {
  test('reads line by line, shows where it is, and turns the pages', { tag: '@core' }, async ({ visit, page }) => {
    await lips(page, { word: 8 });
    await byVoice(page);
    await visit('reading/book/', { hash: CAROL });
    await opened(page, CAROL);
    const { c, p } = await at(page);
    await volume(page).getByRole('button', { name: 'Listen' }).click();
    await expect.poll(() => page.evaluate(() => window.lips.said.slice(0, 4))).toEqual(['Stave 1', "Marley's Ghost", 'Marley was dead, to begin with.', 'There is no doubt whatever about that.']);
    await expect(volume(page).locator('.marks .word')).toHaveCount(1);
    expect(await page.evaluate(() => window.lips.who)).toBe('Ann');
    // By itself it goes on to the next page. Nobody has to do anything.
    await shows(page, c, p + 2);
    // Whoever leafs on goes on alone, until they want to come along again.
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    const go = volume(page).getByRole('button', { name: 'Go to where it reads' });
    await expect(go).toBeVisible();
    await go.click();
    await expect.poll(() => page.evaluate(() => window.pages.reader.sees(window.teller.letter))).toBe(true);
    await volume(page).getByRole('button', { name: 'Pause' }).click();
    const said = await page.evaluate(() => window.lips.said.length);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.lips.said.length)).toBe(said);
  });

  test('goes on at a line somebody points at, as fast as they like, and as somebody else', async ({ visit, page }) => {
    await lips(page, { word: 60 });
    await byVoice(page);
    await visit('reading/book/', { hash: CAROL });
    await opened(page, CAROL);
    await volume(page).getByRole('button', { name: 'Listen' }).click();
    await expect.poll(() => page.evaluate(() => window.lips.said.length)).toBeGreaterThan(1);
    const line = await page.evaluate(() => {
      const text = document.querySelector('.volume .pane.on .text')!;
      const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
        const i = n.data.indexOf('Scrooge and he were partners');
        if (i < 0) continue;
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 7);
        const { left, top, width, height } = range.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      }
      throw new Error('That line is not there');
    });
    await page.mouse.click(line.x, line.y);
    await expect.poll(() => page.evaluate(() => window.lips.said.join(' '))).toContain('Scrooge and he were partners for');
    // Nobody has read what lies in between.
    expect(await page.evaluate(() => window.lips.said.join(' '))).not.toContain('How could it be otherwise?');
    await volume(page).getByRole('button', { name: 'The voice' }).click();
    const card = volume(page).locator('.listening.card');
    await card.getByLabel('Who reads').selectOption({ label: 'Ben, this computer' });
    await expect.poll(() => page.evaluate(() => window.lips.who)).toBe('Ben');
    await card.getByRole('radio', { name: '1.5', exact: true }).check();
    await expect.poll(() => page.evaluate(() => window.lips.rate)).toBe(1.5);
  });

  test('begins on the page somebody looks at, in the middle of a line if it has to', async ({ visit, page }) => {
    await lips(page, { word: 40 });
    await byVoice(page);
    await visit('reading/book/', { hash: CAROL });
    await opened(page, CAROL);
    const { c } = await at(page);
    // Until a line goes over from the page before.
    for (let p = 2; ; p += 2) {
      await page.keyboard.press('ArrowRight');
      await shows(page, c, p);
      if (await page.evaluate(() => window.teller.ahead![0] < window.pages.reader.from - 5)) break;
    }
    const before = await at(page);
    // Writes down every page that is open from now on, with a star while one is in the air.
    const went = await page.evaluateHandle(() => {
      const went: string[] = [];
      const look = () => {
        const { reader, open } = window.pages;
        const now = `${reader.at.c}.${reader.at.p}${open.leaf === null ? '' : '*'}`;
        if (went.at(-1) !== now) went.push(now);
        requestAnimationFrame(look);
      };
      look();
      return went;
    });
    const pages = async () => (await went.jsonValue()).map((it) => it.replace('*', '')).filter((it, i, all) => it !== all[i - 1]);
    await volume(page).getByRole('button', { name: 'Listen' }).click();
    await expect.poll(() => page.evaluate(() => window.lips.said.length)).toBeGreaterThan(1);
    expect(await went.jsonValue(), 'no page has turned back and forth').toEqual([`${c}.${before.p}`]);
    // The first thing it says is a whole word.
    const words = await volume(page).locator('.pane.on .text').innerText();
    const first = await page.evaluate(() => window.lips.said[0]!.split(' ').slice(0, 2).join(' '));
    expect(words.replace(/[’‘]/g, "'").replace(/[\u00ad\u2060]/g, '').replace(/\s+/g, ' ')).toMatch(new RegExp(`(?:^|[^\\p{L}])${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u'));

    // The same for somebody who moves the slider while it reads. Whatever line that is, the book opens where it begins.
    for (const share of [0.31, 0.52, 0.77]) {
      const slider = (await volume(page).getByRole('slider', { name: 'Where in the book' }).boundingBox())!;
      await page.mouse.click(slider.x + slider.width * share, slider.y + slider.height / 2);
      await expect.poll(() => page.evaluate((share) => {
        const { reader, open } = window.pages;
        return open.leaf === null && reader.from > reader.volume!.at.at(-1)! * (share - 0.05);
      }, share)).toBe(true);
      const said = await page.evaluate(() => window.lips.said.length);
      await expect.poll(() => page.evaluate(() => window.lips.said.length)).toBeGreaterThan(said + 1);
      // It has only ever gone on.
      const all = (await pages()).map((it) => it.split('.').map(Number) as [number, number]);
      expect(all).toEqual([...all].sort(([a, p], [b, q]) => a - b || p - q));
    }
    // Right behind a line that comes from the page before, that page is the one to open.
    await went.evaluate((went) => void went.splice(0));
    await volume(page).getByRole('slider', { name: 'Where in the book' }).fill(String(before.from + 3));
    await expect.poll(async () => (await pages()).filter((it) => it.startsWith(`${c}.`)).slice(0, 2)).toEqual([`${c}.${before.p - 2}`, `${c}.${before.p}`]);
  });

  test('stops at the end of a chapter for whoever wants to sleep', async ({ visit, page }) => {
    await lips(page, { word: 5 });
    await byVoice(page);
    await visit('reading/radio/');
    const sheet = radio(page);
    await expect(sheet.locator('h3')).toHaveText('A Christmas Carol');
    await sheet.getByLabel('Chapter', { exact: true }).selectOption({ index: 3 });
    await expect(sheet.locator('.where')).toContainText('Stave I');
    // Almost at its end.
    await page.evaluate(() => window.teller.go(window.teller.volume!.at[4]! - 400));
    await sheet.getByRole('radio', { name: 'The chapter' }).check();
    await sheet.getByRole('button', { name: 'Listen' }).click();
    await expect(sheet.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Listen' })).toBeVisible();
    // The next time it begins with the next chapter.
    expect(await page.evaluate(() => window.teller.letter === window.teller.volume!.at[4])).toBe(true);
    await expect(sheet.locator('.where')).toContainText('Stave II');
  });

  test('says so if there is none for this language', async ({ visit, page }) => {
    const book = BOOKS.find((b) => b.lang.startsWith('pt'))!;
    await lips(page, { voices: [{ name: 'Ann', lang: 'en-GB' }] });
    await visit('reading/book/', { hash: book.id });
    await opened(page, book.id);
    await volume(page).getByRole('button', { name: 'Listen' }).click();
    await expect(volume(page).locator('.status')).toHaveText('This computer has no voice for European Portuguese. Its settings have some to choose from.');
  });

  test('only reads over the internet once somebody has agreed to it', async ({ visit, page }) => {
    const book = BOOKS.find((b) => b.lang.startsWith('pt'))!;
    const ASKS = 'Only a voice from the internet can read European Portuguese here, and whoever made it gets the text.';
    const said = () => page.evaluate(() => window.lips.said.length);
    await lips(page, { voices: [{ name: 'Ann', lang: 'en-GB' }, { name: 'Dora', lang: 'pt-PT', far: true }], word: 60 });
    await visit('reading/book/', { hash: book.id });
    await opened(page, book.id);
    const yes = { name: 'Let it read over the internet' };
    await volume(page).getByRole('button', { name: 'Listen' }).click();
    await expect(volume(page).locator('.status')).toHaveText(ASKS, { timeout: 10_000 * PATIENT });
    await volume(page).getByRole('button', { name: 'Listen' }).click();
    await expect(volume(page).getByRole('dialog', { name: 'The voice' }).getByRole('button', yes)).toBeVisible();
    await go(page, 'reading/radio');
    await expect(radio(page).locator('.says')).toHaveText(ASKS);
    await expect(radio(page).getByRole('button', { name: 'Listen' })).toBeDisabled();
    expect(await said()).toBe(0);
    await radio(page).getByRole('button', yes).press('Enter');
    await expect.poll(said).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.lips.who)).toBe('Dora');
    await expect(radio(page).getByRole('button', { name: 'Pause' })).toBeFocused();
    await expect(radio(page).getByRole('button', yes)).toBeHidden();
    await expect(radio(page).locator('.says')).toBeEmpty();
    // The next time it is enough to press Listen.
    await page.reload();
    await radio(page).getByRole('button', { name: 'Listen' }).click();
    await expect.poll(said).toBeGreaterThan(0);
  });

  test('goes on in the other rooms, and a label stops it', async ({ visit, page }) => {
    await lips(page, { word: 60 });
    await byVoice(page);
    await visit('reading/radio/');
    await radio(page).getByRole('button', { name: 'Listen' }).click();
    await expect(radio(page).locator('.said mark')).toHaveCount(1);
    // The book is open at the same line, and it has its text.
    await radio(page).getByRole('link', { name: 'Read along' }).click();
    await land(page, 'reading/book');
    await opened(page, CAROL);
    await expect(volume(page).locator('.marks .word')).toHaveCount(1);
    const label = page.locator('.corner .aloud');
    await expect(label).toBeHidden();
    await go(page, '');
    await expect(label).toBeVisible();
    await expect(label).toContainText('Marley’s Ghost');
    await label.getByRole('button', { name: 'Stop' }).click();
    const said = await page.evaluate(() => window.lips.said.length);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.lips.said.length)).toBe(said);
    await label.getByRole('button', { name: 'Go on' }).click();
    await expect.poll(() => page.evaluate(() => window.lips.said.length)).toBeGreaterThan(said);
    await label.getByRole('link').click();
    await land(page, 'reading/radio');
    await expect(label).toBeHidden();
  });
});

test.describe('the radio', () => {
  test('has a scale that leads through the whole book', { tag: '@core' }, async ({ visit, page }) => {
    await lips(page, { word: 60 });
    await byVoice(page);
    await visit('reading/radio/');
    await expect(radio(page).locator('h3')).toHaveText('A Christmas Carol');
    const scale = radio(page).getByRole('slider', { name: 'Where in the book' });
    const letter = () => page.evaluate(() => window.teller.letter);
    const { x, y, width, height } = (await scale.boundingBox())!;
    const all = Number(await scale.getAttribute('max'));
    // Whatever it says while somebody holds it is where it stays when they let go.
    const at = async (share: number) => ({ x: x + 13 + (width - 26) * share, y: y + height / 2 });
    const now = await at((await letter()) / all);
    await drag(page, now, await at(0.8), () => expect(radio(page).locator('.where')).toContainText('Stave IV'));
    await expect.poll(letter).toBeGreaterThan(all * 0.78);
    expect(await letter()).toBeLessThan(all * 0.81);
    await expect(radio(page).locator('.where')).toContainText('Stave IV');
    await expect(scale).toHaveValue(String(await letter()));
    // One line for every key, and back again. A large step for a large key.
    const was = await letter();
    await scale.focus();
    await page.keyboard.press('ArrowRight');
    expect(await letter()).toBeGreaterThan(was);
    expect(await letter()).toBeLessThan(was + 1500);
    await page.keyboard.press('ArrowLeft');
    expect(await letter()).toBe(was);
    await page.keyboard.press('PageDown');
    expect(Math.abs(await letter() - was)).toBeGreaterThan(all * 0.05);
  });

  test('can be used with a hand', async ({ visit, page }) => {
    await lips(page, { word: 60 });
    await byVoice(page);
    await visit('reading/radio/');
    await expect(radio(page).locator('h3')).toHaveText('A Christmas Carol');
    const on = (across: number, up: number) => spot(page, onRadio(across, up, 0.0125));
    const cloth = await on(0, 0.33);
    await page.mouse.click(cloth.x, cloth.y);
    await expect(radio(page).getByRole('button', { name: 'Pause' })).toBeVisible();
    // Along the dial, through the book.
    const [from, to] = [await on(-0.05, FRONT.dial.y), await on(0.06, FRONT.dial.y)];
    await drag(page, from, to, () => expect(radio(page).locator('.where')).toContainText('Stave IV'));
    await expect.poll(() => page.evaluate(() => window.teller.chapter)).toBe(6);
    // The left knob is how loud it is.
    const knob = await on(-FRONT.knobs.apart, FRONT.knobs.y);
    const before = await page.evaluate(() => window.teller.loud);
    await drag(page, knob, { x: knob.x - 80, y: knob.y + 40 });
    expect(await page.evaluate(() => window.teller.loud)).toBeLessThan(before - 0.3);
    await expect(radio(page).getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.mouse.click(cloth.x, cloth.y);
    await expect(radio(page).getByRole('button', { name: 'Listen' })).toBeVisible();
  });

  test('plays what somebody has recorded, from the right place', async ({ visit, page }) => {
    const asked = await tapes(page);
    await lips(page);
    // Whoever goes on to the next chapter does not need the rest of this one. To Firefox, that is something that did not work.
    await visit('reading/radio/', { fine: SILENCE });
    const sheet = radio(page);
    const { by, parts } = BOOKS.find((b) => b.id === CAROL)!.heard!;
    await expect(sheet.getByLabel('Who reads').locator('option').first()).toHaveText(`A person: ${by}`);
    expect(asked, 'nothing gets asked for before somebody wants to hear it').toEqual([]);
    await sheet.getByRole('button', { name: 'Listen' }).click();
    await expect(sheet.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 15_000 * PATIENT });
    expect(asked).toEqual([`/download/${parts[0]!.file}`]);
    // Whoever reads says first what it is. The book begins after that.
    await expect.poll(() => page.evaluate(() => window.teller.line?.[0])).toBe(parts[0]!.says![0]);
    await sheet.getByRole('button', { name: 'The next chapter' }).click();
    await expect.poll(() => asked).toEqual(parts.slice(0, 2).map((p) => `/download/${p.file}`));
    await expect.poll(() => page.evaluate(() => [window.teller.on, window.teller.waiting, window.teller.line?.[0]])).toEqual([true, false, parts[1]!.says![0]]);
    // It is said when it is said: the line that is marked goes with the time.
    const line = await page.evaluate(() => window.teller.line![0]);
    await expect.poll(() => page.evaluate(() => window.teller.line![0]), { timeout: 15_000 * PATIENT }).toBeGreaterThan(line);
    // The computer can do it as well, from there.
    await sheet.getByLabel('Who reads').selectOption({ label: 'Ann, this computer' });
    await expect.poll(() => page.evaluate(() => window.lips.said.length)).toBeGreaterThan(0);
    await expect(sheet.locator('.where')).toContainText('Stave II');
  });

  test('says so when a recording does not arrive', async ({ visit, page }) => {
    test.slow();
    await page.route('https://archive.org/**', (route) => route.abort());
    await visit('reading/radio/', { fine: SILENCE });
    await radio(page).getByRole('button', { name: 'Listen' }).click();
    await expect(radio(page).locator('.says')).toHaveText(/^The recording did not arrive/, { timeout: 30_000 * PATIENT });
    await expect(radio(page).getByRole('button', { name: 'Listen' })).toBeVisible();
  });
});

/* The weather ------------------------------------------------------------------------------------- */

test('the fire and the rain can be heard in this room, and only here', { tag: '@heard' }, async ({ visit, page }) => {
  test.slow();
  await listen(page);
  await lips(page, { word: 60 });
  await byVoice(page);
  await visit('reading/radio/');
  const loud = async (seconds = 2) => level(await hear(page, seconds));
  const tick = (name: string) => radio(page).getByRole('checkbox', { name });
  await expect(tick('Hear the fire')).not.toBeChecked();
  await tick('Hear the rain').check();
  await page.waitForTimeout(2500);
  const rain = await loud();
  expect(rain).toBeGreaterThan(-48);
  await tick('Hear the fire').check();
  await page.waitForTimeout(2500);
  expect(await loud()).toBeGreaterThan(rain + 1);
  // It makes room for whoever reads.
  const alone = await loud(4);
  await radio(page).getByRole('button', { name: 'Listen' }).click();
  await page.waitForTimeout(2500);
  expect(await loud(4)).toBeLessThan(alone - 4);
  await radio(page).getByRole('button', { name: 'Pause' }).click();
  // And nobody hears it from the library.
  await page.evaluate(() => void window.casa.go(''));
  await land(page, '');
  await page.waitForTimeout(4000);
  expect(await page.evaluate(() => window.ear.air?.state)).toBe('suspended');
});
