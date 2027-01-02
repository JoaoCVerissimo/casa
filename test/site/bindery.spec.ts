import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import sharp from 'sharp';
import { written } from '../../src/reading/bindery/write';
import { layout, printJpeg, writePdf } from '../../src/workshop/kit/pdf';
import { type Given, kept, painted, said, text } from './files';
import { address, expect, land, PATIENT, test } from './kit';
import { inPieces, page as scanned, STORY, wrong } from './scans';

/** The press in the attic, which makes an e-book into a PDF, and a PDF into an e-book. */

const bindery = (page: Page) => page.locator('[data-reading=bindery]');
const button = (page: Page, name: string) => bindery(page).getByRole('button', { name, exact: true });
const give = (page: Page, file: Given) => bindery(page).locator('input[type=file]').setInputFiles(file);
const LONG = { timeout: 25_000 * PATIENT };

/** Presses the button, and takes what comes out. */
async function make(page: Page, name: 'Make the PDF' | 'Make the e-book'): Promise<Given> {
  await expect(button(page, name)).toBeEnabled(LONG);
  const [it] = await Promise.all([page.waitForEvent('download', LONG), button(page, name).click()]);
  return { name: it.suggestedFilename(), mimeType: name === 'Make the PDF' ? 'application/pdf' : 'application/epub+zip', buffer: readFileSync(await it.path()) };
}
/** What is in an e-book, once a browser has looked at every page of it and found nothing to complain about. */
async function inside(page: Page, { buffer }: Given) {
  const files = unzipSync(new Uint8Array(buffer));
  const pages = Object.entries(files).filter(([name]) => /\.(?:xhtml|opf|ncx|xml)$/.test(name)).map(([name, data]) => ({ name, text: strFromU8(data) }));
  const wrong = await page.evaluate((all) => all.flatMap(({ name, text }) => {
    const it = new DOMParser().parseFromString(text, name.endsWith('.xhtml') ? 'application/xhtml+xml' : 'application/xml');
    return it.querySelector('parsererror') ? [`${name}: ${it.querySelector('parsererror')!.textContent}`] : [];
  }), pages);
  expect(wrong).toEqual([]);
  // Everything in it is on the list, and everything on the list is in it.
  const list = pages.find((p) => p.name.endsWith('.opf'))!;
  const folder = list.name.replace(/[^/]*$/, '');
  const named = [...list.text.matchAll(/<item [^>]*href="([^"]+)"/g)].map(([, href]) => folder + href);
  expect(named.sort()).toEqual(Object.keys(files).filter((name) => !/^(?:mimetype|META-INF\/.*)$/.test(name) && name !== list.name).sort());
  const words = pages.filter((p) => p.name.endsWith('.xhtml')).map((p) => p.text).join('\n');
  const pictures = Object.entries(files).filter(([name]) => /\.(?:png|jpe?g)$/.test(name)).map(([name, data]) => ({ name, data: Buffer.from(data) }));
  return { words, pictures, list: list.text };
}
const plain = (words: string) => words.replace(/[\s\u00ad\u2011\u2060-]+/g, '');

test('makes a PDF of a book on the shelf', { tag: '@core' }, async ({ visit, page }) => {
  await visit('reading/books/', { hash: 'a-christmas-carol' });
  await page.locator('[data-reading=books]').getByRole('link', { name: 'Make a PDF of it' }).click();
  await land(page, 'reading/bindery');
  const sheet = bindery(page);
  await expect(sheet.getByLabel('Title')).toHaveValue('A Christmas Carol', LONG);
  await expect(sheet.getByLabel('Who wrote it')).toHaveValue('Charles Dickens');
  const pdf = await make(page, 'Make the PDF');
  expect(pdf.name).toBe('A Christmas Carol.pdf');
  const pages = await said(pdf.buffer);
  const all = plain(pages.flat().join(''));
  expect(all).toContain(plain('Marley was dead, to begin with.'));
  expect(all).toContain(plain('God Bless Us, Every One!'));
  await expect(sheet.locator('.done-with')).toContainText(`${pages.length} pages`);
  // Nobody has to scroll to find out that it is there.
  await expect(button(page, 'Save again')).toBeInViewport();
});

test('makes an e-book of a PDF, with its pictures, and puts it on the shelf', { tag: '@core' }, async ({ visit, page }) => {
  await visit('reading/bindery/');
  const sheet = bindery(page);
  await give(page, kept('tulips.pdf'));
  await expect(sheet.locator('.chosen')).toContainText('one page, 2 pictures', LONG);
  await expect(sheet.getByLabel('Title')).toHaveValue('Report on tulips');
  await sheet.getByLabel('Title').fill('Tulips & money');
  await sheet.getByLabel('Who wrote it').fill('Somebody <else>');
  const book = await make(page, 'Make the e-book');
  expect(book.name).toBe('Tulips & money.epub');
  const { words, pictures, list } = await inside(page, book);
  expect(list).toContain('Tulips &amp; money');
  expect(list).toContain('Somebody &lt;else&gt;');
  for (const some of ['It goes on for a while', 'Figure 1. A photograph.', '5,200', 'nothing else']) expect(words).toContain(some);
  expect(words.match(/<img /g)!.length).toBeGreaterThanOrEqual(2);
  // The cover, the photograph and the chart. None of them is empty.
  expect(pictures.length).toBe(3);
  for (const { data } of pictures) expect(Math.max(...(await sharp(data).stats()).channels.map((c) => c.stdev))).toBeGreaterThan(8);

  await button(page, 'Put it on my shelf').click();
  await sheet.getByRole('link', { name: 'Read it' }).click(LONG);
  await land(page, 'reading/book');
  await expect(page.locator('.volume .pane.on')).toContainText('tulips', LONG);
  expect(address(page)).toMatch(/^\/reading\/book\/#own-/);
});

test('makes the same book again, there and back', async ({ visit, page }) => {
  await visit('reading/bindery/', { hash: 'the-time-machine' });
  const pdf = await make(page, 'Make the PDF');
  await give(page, pdf);
  const book = await make(page, 'Make the e-book');
  const { words, list } = await inside(page, book);
  expect(list).toContain('H. G. Wells');
  const before = (await said(pdf.buffer)).flat().join('');
  // A sentence from the beginning, the middle and the end.
  for (const some of ['The Time Traveller (for so it will be convenient to speak of him)', 'And I have by me, for my comfort, two strange white flowers']) {
    expect(plain(before)).toContain(plain(some));
    expect(plain(words.replace(/<[^>]+>/g, ''))).toContain(plain(some));
  }
});

test('has larger letters and larger paper for whoever wants them, and remembers that', async ({ visit, page }) => {
  await visit('reading/bindery/', { hash: 'the-time-machine' });
  const sheet = bindery(page);
  const few = (await said((await make(page, 'Make the PDF')).buffer)).length;
  await sheet.getByRole('radio', { name: 'Large' }).check();
  const many = (await said((await make(page, 'Make the PDF')).buffer)).length;
  expect(many).toBeGreaterThan(few * 1.3);
  await sheet.getByRole('radio', { name: 'A4' }).check();
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({ data: new Uint8Array((await make(page, 'Make the PDF')).buffer), verbosity: 0 }).promise;
  // Two hundred and ten by two hundred and ninety-seven millimetres.
  expect((await doc.getPage(1)).view.map(Math.round)).toEqual([0, 0, 595, 842]);
  await doc.loadingTask.destroy();
  await visit('reading/bindery/', { hash: 'the-time-machine' });
  await expect(sheet.getByRole('radio', { name: 'A4' })).toBeChecked(LONG);
  await expect(sheet.getByRole('radio', { name: 'Large' })).toBeChecked();
});

test('draws the letters no font in the house has, and all kinds of pictures', async ({ visit, page }) => {
  const picture = async (format: 'png' | 'webp' | 'jpeg') => new Uint8Array(await painted(300, 200)[format]().toBuffer());
  const blocks = [
    { kind: 'h' as const, level: 1, runs: [{ text: 'One' }] },
    { kind: 'p' as const, runs: [{ text: 'A cat is 猫, or γάτα, or кот, or قطة, or 🐈.' }] },
    ...['a', 'b', 'c', 'd'].map((src) => ({ kind: 'picture' as const, runs: [], src })),
    { kind: 'p' as const, runs: [{ text: 'The end.' }] },
  ];
  const book = written({ start: 0, places: new Map(), chapters: [{ title: 'One', blocks, marks: [] }] }, { id: 'urn:x:1', title: 'Cats', author: 'Nobody', lang: 'en' }, {
    pictures: new Map([
      ['a', { type: 'image/png', data: await picture('png') }],
      ['b', { type: 'image/webp', data: await picture('webp') }],
      ['c', { type: 'image/jpeg', data: await picture('jpeg') }],
      ['d', { type: 'image/svg+xml', data: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#a33"/><circle cx="150" cy="100" r="60" fill="#fff"/></svg>') }],
    ]),
    cover: { type: 'image/jpeg', data: await picture('jpeg') },
  });
  await visit('reading/bindery/');
  await give(page, { name: 'cats.epub', mimeType: 'application/epub+zip', buffer: Buffer.from(book) });
  await expect(bindery(page).locator('.chosen')).toContainText('4 pictures', LONG);
  const { buffer } = await make(page, 'Make the PDF');
  await expect(bindery(page).locator('.out')).not.toContainText('missing');
  const all = (await said(buffer)).flat().join(' ');
  for (const word of ['猫', 'γάτα', 'кот', '🐈', 'The end.']) expect(all).toContain(word);
  const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({ data: new Uint8Array(buffer), verbosity: 0 }).promise;
  const shown: number[] = [];
  for (let n = 1; n <= doc.numPages; n++) shown.push((await (await doc.getPage(n)).getOperatorList()).fnArray.filter((f) => f === OPS.paintImageXObject).length);
  await doc.loadingTask.destroy();
  // The cover has the first page for itself.
  expect(shown[0]).toBe(1);
  expect(shown.reduce((a, b) => a + b)).toBe(5);
});

test('takes a text, and makes of it whatever somebody wants', async ({ visit, page }) => {
  await visit('reading/bindery/');
  const sheet = bindery(page);
  await give(page, text('a letter.txt', 'Dear neighbour,\n\nthe cat is well. It sends its regards.\n\nYours'));
  await expect(sheet.getByRole('group', { name: 'What it becomes' })).toBeVisible(LONG);
  const pdf = await make(page, 'Make the PDF');
  expect(pdf.name).toBe('a letter.pdf');
  expect(plain((await said(pdf.buffer)).flat().join(''))).toContain('thecatiswell');
  await sheet.getByRole('radio', { name: 'An e-book' }).check();
  await expect(sheet.getByRole('group', { name: 'Paper' })).toHaveCount(0);
  const { words } = await inside(page, await make(page, 'Make the e-book'));
  expect(words).toContain('It sends its regards.');
});

test('takes the words of a web page, and says what stays behind', async ({ visit, page }) => {
  await visit('reading/bindery/');
  // The language is nonsense on purpose. Nothing may break because of that.
  const html = '<!doctype html><html lang=\'e"n\'><head><title>On cats</title></head><body><h1>On cats</h1><p>They sleep a lot.</p><img src="cat.jpg" alt="A cat"><p>And they write to <a href="mailto:cat@example.org">each other</a>.</p></body></html>';
  await give(page, { name: 'cats.html', mimeType: 'text/html', buffer: Buffer.from(html) });
  const chosen = bindery(page).locator('.chosen');
  await expect(chosen).toContainText('Its pictures stay where they are.', LONG);
  await expect(chosen.locator('.names')).not.toContainText('picture');
  await expect(bindery(page).getByLabel('Title')).toHaveValue('On cats');
  await bindery(page).getByRole('radio', { name: 'An e-book' }).check();
  const { words } = await inside(page, await make(page, 'Make the e-book'));
  expect(words).toContain('They sleep a lot.');
  await bindery(page).getByRole('radio', { name: 'A PDF' }).check();
  expect((await said((await make(page, 'Make the PDF')).buffer)).flat().join(' ')).toContain('They sleep a lot.');
});

test('makes a book of pictures if there is nothing else in a PDF, and says so', async ({ visit, page }) => {
  const prints = await Promise.all([1, 2, 3].map(async () => {
    const jpeg = new Uint8Array(await painted(600, 850).jpeg().toBuffer());
    return printJpeg(jpeg, new Blob([jpeg]))!;
  }));
  const scanned = writePdf(layout(prints.map(() => ({ w: 600, h: 850 })), { size: 'a4', margin: 0, together: false }), prints);
  await visit('reading/bindery/');
  await give(page, { name: 'old book.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await scanned.arrayBuffer()) });
  await expect(bindery(page).locator('.chosen')).toContainText('Its pages are pictures', LONG);
  await bindery(page).getByRole('radio', { name: 'Pictures' }).check();
  const { pictures } = await inside(page, await make(page, 'Make the e-book'));
  expect(pictures.length).toBeGreaterThanOrEqual(3);
  for (const { data } of pictures) expect((await sharp(data).metadata()).width).toBeGreaterThan(900);
});

test('reads a scanned PDF, and makes a book with real words of it', { tag: '@core' }, async ({ visit, page }) => {
  await visit('reading/bindery/');
  const sheet = bindery(page);
  const pages = [await scanned(page, STORY[0]!, { title: 'The Clock', turn: 2.5, shade: 0.5, dark: 0.7 }), await scanned(page, STORY[1]!, { turn: -2 }), await painted(900, 1200).jpeg().toBuffer()];
  await give(page, { name: 'old book.pdf', mimeType: 'application/pdf', buffer: await inPieces(pages) });
  await expect(sheet.locator('.chosen')).toContainText('I can read them', LONG);
  const made = await make(page, 'Make the e-book');
  const { words: written, pictures } = await inside(page, made);
  const words = written.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const from = words.indexOf('The house stood');
  expect(wrong(words.slice(from, from + STORY.join(' ').length), STORY.join(' '))).toBeLessThan(1);
  expect(words).toContain('The Clock');
  // It says what it is, here and in the book. And the page with nothing to read on it is still there.
  expect(words).toContain('A computer has read this book from pictures of its pages, and nobody has corrected it.');
  await expect(sheet.locator('.out')).toContainText(/I have read \d+ words[\s\S]*Page 3 is in there as a picture/);
  await expect(sheet.locator('.out')).not.toContainText('sure of none');
  // The cover, and that page.
  expect(pictures.length).toBeGreaterThanOrEqual(2);
});

test('says what is wrong with a file, and takes the next one', async ({ visit, page }) => {
  await visit('reading/bindery/');
  const says = bindery(page).locator('.says');
  await give(page, kept('locked.pdf'));
  await expect(says).toContainText(/password|locked/i, LONG);
  await give(page, { name: 'photo.png', mimeType: 'image/png', buffer: await painted(20, 20).png().toBuffer() });
  await expect(says).toContainText('does not look like a book', LONG);
  await expect(bindery(page).locator('.chosen')).toBeHidden();
  await give(page, text('fine.txt', 'This one is fine.'));
  await expect(button(page, 'Make the PDF')).toBeVisible(LONG);
  await expect(says).toHaveText('');
});

test('goes by the last one if somebody cannot make up their mind, and stops when they say so', async ({ visit, page }) => {
  await visit('reading/bindery/');
  const sheet = bindery(page);
  await give(page, kept('alpha.pdf'));
  await give(page, text('second thoughts.txt', 'No, rather this one.'));
  await expect(sheet.getByLabel('Title')).toHaveValue('second thoughts', LONG);
  await page.waitForTimeout(600);
  await expect(sheet.getByLabel('Title')).toHaveValue('second thoughts');

  await sheet.getByLabel('Or one from the shelf').selectOption({ label: 'Extraordinary Popular Delusions and the Madness of Crowds, Charles Mackay' });
  await expect(sheet.getByLabel('Title')).toHaveValue(/^Extraordinary/, LONG);
  let came = false;
  page.on('download', () => (came = true));
  await page.evaluate(() => {
    const all = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('[data-reading=bindery] button')].find((b) => b.textContent === name)!;
    all('Make the PDF').click();
    setTimeout(() => all('Stop').click(), 30);
  });
  await expect(sheet.locator('.busy')).toBeHidden(LONG);
  await page.waitForTimeout(1200);
  expect(came).toBe(false);
  await expect(sheet.locator('.says')).toHaveText('');
  // And it can begin once more.
  expect((await make(page, 'Make the PDF')).name).toMatch(/^Extraordinary/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });
  test('works with a thumb, and nothing sticks out', async ({ visit, page }) => {
    await visit('reading/bindery/', { hash: 'a-christmas-carol' });
    await expect(button(page, 'Make the PDF')).toBeVisible(LONG);
    const sheet = bindery(page).locator('.sheet');
    expect(await sheet.evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
    await make(page, 'Make the PDF');
    await expect(button(page, 'Save again')).toBeInViewport();
    expect(await sheet.evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('saving', () => {
  for (const [who, vendor, touch, type] of [['an iPhone', 'Apple Computer, Inc.', 5, 'application/octet-stream'], ['a Mac', 'Apple Computer, Inc.', 0, 'application/pdf'], ['another phone', 'Google Inc.', 5, 'application/pdf']] as const)
    // Its Safari would show a PDF in place of the page, and the book would be gone from the bench.
    test(`${who} gets a PDF as ${type}`, async ({ visit, page }) => {
      await page.addInitScript(({ vendor, touch }) => {
        Object.defineProperties(Navigator.prototype, { vendor: { get: () => vendor }, maxTouchPoints: { get: () => touch } });
        const made = URL.createObjectURL.bind(URL);
        const all: string[] = ((window as unknown as { types: string[] }).types = []);
        URL.createObjectURL = (it: Blob | MediaSource) => (it instanceof Blob && all.push(it.type), made(it));
      }, { vendor, touch });
      await visit('reading/bindery/');
      await give(page, text('short.txt', 'A short one.'));
      const { name, buffer } = await make(page, 'Make the PDF');
      expect(name).toBe('short.pdf');
      expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
      expect(await page.evaluate(() => (window as unknown as { types: string[] }).types.at(-1))).toBe(type);
    });
});

test.describe('the press', () => {
  test.use({ drawn: true });
  test('shuts while it works, and opens again', async ({ visit, page }) => {
    await visit('reading/bindery/', { hash: 'the-time-machine' });
    await expect(button(page, 'Make the PDF')).toBeVisible(LONG);
    /** How high the plate is that comes down on the book, in millimetres. */
    const plate = () => page.evaluate(() => {
      const { rooms } = window.casa as unknown as { rooms: Map<string, import('../../src/casa/room').Room> };
      return rooms.get('reading')!.stage.scene.getObjectByName('plate')!.position.y * 1000;
    });
    const open = await plate();
    await make(page, 'Make the PDF');
    // Even if the book is done long before the press is.
    await expect.poll(plate, { ...LONG, intervals: [40] }).toBeLessThan(open - 30);
    await expect.poll(plate, LONG).toBeGreaterThan(open - 1);
  });
});
