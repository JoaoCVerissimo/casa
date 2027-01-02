import type { Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';
import sharp from 'sharp';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readZip } from '../../src/workshop/kit/zip';
import { kindOf } from '../../src/workshop/kit/kind';
import { pixels as dots, reads, squares } from '../../src/workshop/kit/qr';
import { placed } from '../../src/workshop/kit/tags';
import { form, paper as written } from '../paper';
import { apart, deep, film, kept, looks, painted, picture, pieces, pixels, shades, text, tone, tops, type Given } from './files';
import { drag, expect, land, PATIENT, saves, tab, test, touch } from './kit';
import { HISTORIA, inPieces, page as scanned, STORY, wrong } from './scans';
import { world } from './world';

const tool = (page: Page, id: string) => page.locator(`[data-tool=${id}]`);
/** Gives a tool some files, through whatever asks for them at the moment. */
const give = (page: Page, id: string, ...files: Given[]) => tool(page, id).locator('.drop:visible input').first().setInputFiles(files);
const press = (page: Page, id: string, name: string | RegExp) => () => tool(page, id).getByRole('button', { name, exact: true }).click();
/** What a camera writes about a photo that it took in the middle of the South Atlantic. */
const AT_SEA = { IFD0: { Make: 'Casa', Model: 'Test 1' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '30/1 15/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '15/1 45/1 0/1' } };
const knowsWhere = ({ data }: { data: Buffer }) => placed(new Uint8Array(data));
const HALF = 'The end of this picture is missing. It may not have finished downloading.';
/** What is left of a file when the download stops too soon. */
const half = (it: Given): Given => ({ ...it, name: `half ${it.name}`, buffer: it.buffer.subarray(0, Math.floor(it.buffer.length * 0.6)) });
/** Firefox says so as well, whenever it draws one of those. */
const HALVES = { fine: /Image corrupt or truncated/ };
const unzip = async (data: Buffer) => Promise.all((await readZip(new Blob([new Uint8Array(data)]))).map(async (e) => ({ name: e.name, data: Buffer.from(await (await e.blob()).arrayBuffer()) })));

test.describe('the workshop', () => {
  test('has a thing on the bench for every tool', async ({ visit }) => {
    const page = await visit('workshop/', { answers: world });
    const ids = await page.locator('[data-room=workshop] [data-spot^="workshop/"]').evaluateAll((all) => all.map((a) => (a as HTMLElement).dataset.spot!));
    expect(ids.length).toBeGreaterThanOrEqual(8);
    // Going to each of them takes a while. A few are enough, there is a test for the pages of all of them.
    for (const id of [ids[0]!, ids.at(-1)!]) {
      await touch(page, id);
      await land(page, id);
      await page.keyboard.press('Escape');
      await land(page, 'workshop');
    }
  });
});

test.describe('random numbers', () => {
  test('come out of the drum', async ({ visit }) => {
    const page = await visit('workshop/random/');
    const it = tool(page, 'random');
    await it.getByLabel('From').fill('7');
    await it.getByLabel('To', { exact: true }).fill('9');
    await it.getByRole('button', { name: 'Draw' }).click();
    // The ball has to roll out first.
    await expect(it.locator('.drawn')).toHaveText('…');
    await expect(it.locator('.drawn')).toHaveText(/^\s*[789]\s*$/);
    await it.getByRole('button', { name: 'Dice' }).click();
    await expect(it.locator('.drawn')).toHaveText(/^\s*[1-6]\s*$/);
    await expect(it).toContainText(/Before: [789]/);
  });

  test('lie between the two, both ends included', { tag: '@core' }, async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('workshop/random/');
    const it = tool(page, 'random');
    const drawn = async () => (await it.locator('.drawn span').allTextContents()).map((t) => Number(t.replace('−', '-')));
    const draw = async (from: string, to: string, many: string) => {
      await it.getByLabel('From').fill(from);
      await it.getByLabel('To', { exact: true }).fill(to);
      await it.getByLabel('How many').fill(many);
      await it.getByRole('button', { name: 'Draw' }).click();
    };
    await draw('3', '5', '80');
    // Three numbers cannot be eighty different ones.
    await expect(it.locator('.drawn .problem')).toHaveText('There are only 3 numbers to choose from.');
    await it.getByText('No number twice').click();
    await draw('3', '5', '80');
    await expect(it.locator('.drawn span')).toHaveCount(80);
    expect([...new Set(await drawn())].sort()).toEqual([3, 4, 5]);
    await it.getByText('No number twice').click();
    await it.getByText('In order').click();
    await draw('-5', '5', '11');
    await expect.poll(drawn).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
    await draw('0', '1.00', '30');
    await expect(it.locator('.drawn span')).toHaveCount(30);
    for (const text of await it.locator('.drawn span').allTextContents()) expect(text).toMatch(/^[01]\.\d\d$/);
    await draw('zero', '1', '1');
    await expect(it.locator('.drawn .problem')).toHaveText('One of them is not a number.');
  });
});

test.describe('pictures into a PDF', () => {
  test('puts all of them on one page, exactly as they are', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/pdf/');
    const it = tool(page, 'pdf');
    const photo = await picture('holiday.jpg', painted(320, 200));
    await give(page, 'pdf', photo, await picture('logo.png', painted(120, 90, true)));
    await expect(it.locator('.strip li')).toHaveCount(2);
    await expect(it).toContainText('The pictures go in exactly as they are.');
    const [file] = await saves(page, press(page, 'pdf', 'Press'));
    const words = file!.data.toString('latin1');
    expect(file!.name).toBe('holiday.pdf');
    expect(words.slice(0, 5)).toBe('%PDF-');
    expect(words).toContain('/Count 1');
    expect(file!.data.includes(photo.buffer)).toBe(true);
    await expect(it.locator('.done-with')).toContainText('one page');
  });

  test('does not tell anybody where a photo was taken', async ({ visit }) => {
    const page = await visit('workshop/pdf/');
    const it = tool(page, 'pdf');
    const photo = await picture('boat.jpg', painted(320, 200).withExif(AT_SEA));
    expect(await knowsWhere({ data: photo.buffer })).toBe(true);
    await give(page, 'pdf', photo);
    await expect(it).toContainText('The pictures go in exactly as they are. When and where they were taken stays behind.');
    const [file] = await saves(page, press(page, 'pdf', 'Press'));
    expect(file!.data.includes('Casa')).toBe(false);
    expect(file!.data.includes('Exif')).toBe(false);
  });

  test('makes a page for each, in any order, on any paper', async ({ visit }) => {
    const page = await visit('workshop/pdf/');
    const it = tool(page, 'pdf');
    await give(page, 'pdf', await picture('one.jpg', painted(300, 200)), await picture('two.jpg', painted(200, 300)), await picture('three.webp', painted(100, 100)));
    await expect(it.locator('.strip li')).toHaveCount(3);
    await it.getByRole('button', { name: 'Later: one.jpg' }).click();
    await expect(it.locator('.strip img').first()).toHaveAttribute('alt', 'two.jpg');
    await it.getByRole('button', { name: 'Take it out: three.webp' }).click();
    await expect(it.locator('.strip li')).toHaveCount(2);
    await it.getByRole('radio', { name: 'One page each' }).check();
    await it.getByRole('radio', { name: 'A4' }).check();
    await it.getByLabel('Name').fill('both/of: them');
    const [file] = await saves(page, press(page, 'pdf', 'Press'));
    expect(file!.name).toBe('both of them.pdf');
    const sheets = [...file!.data.toString('latin1').matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Math.round(Number(m[1])), Math.round(Number(m[2]))]);
    // The tall one is first now, and the wide one lies on its side.
    expect(sheets).toEqual([[595, 842], [842, 595]]);
  });

  test('says which of them is only half there', async ({ visit }) => {
    const page = await visit('workshop/pdf/', HALVES);
    const it = tool(page, 'pdf');
    await give(page, 'pdf', await picture('whole.jpg', painted(320, 200)), half(await picture('one.jpg', painted(320, 200))), half(await picture('two.tiff', painted(320, 200))));
    await expect(it).toContainText(`half one.jpg: ${HALF}`);
    await expect(it).toContainText(`half two.tiff: ${HALF}`, { timeout: 20_000 * PATIENT });
    await expect(it).not.toContainText('whole.jpg: ');
  });

  test('can be made smaller', async ({ visit }) => {
    const page = await visit('workshop/pdf/');
    const it = tool(page, 'pdf');
    await give(page, 'pdf', await picture('large.png', painted(2600, 1800)));
    await expect(it).toContainText('The pictures go in exactly as they are.', { timeout: 20_000 * PATIENT });
    const [large] = await saves(page, press(page, 'pdf', 'Press'));
    await it.getByText('Make the file smaller').click();
    await expect(it).toContainText('The pictures get saved again for that', { timeout: 20_000 * PATIENT });
    const [small] = await saves(page, press(page, 'pdf', 'Press'));
    expect(small!.data.length).toBeLessThan(large!.data.length / 2);
  });
});

test.describe('cutting a picture', () => {
  /** What the frame says about itself: how wide, how high, from the left, from the top. */
  const frame = async (page: Page) => (await tool(page, 'crop').locator('.frame').getAttribute('aria-label'))!.match(/\d+/g)!.map(Number) as [number, number, number, number];

  test('cuts out what is in the frame, to the last pixel', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    const whole = painted(400, 260);
    const file = await picture('photo.png', whole);
    await give(page, 'crop', file);
    await expect(it.locator('.frame')).toBeVisible();
    expect(await frame(page)).toEqual([400, 260, 0, 0]);
    // Pull the lower right corner in, and then push the frame somewhere else.
    const board = (await it.locator('.board').boundingBox())!;
    const at = (x: number, y: number) => ({ x: board.x + board.width * x, y: board.y + board.height * y });
    await drag(page, at(1, 1), at(0.6, 0.5));
    await drag(page, at(0.3, 0.3), at(0.5, 0.6));
    const [w, h, x, y] = await frame(page);
    expect(Math.abs(w - 240)).toBeLessThan(4);
    expect(Math.abs(x - 80)).toBeLessThan(4);
    expect(Math.abs(y - 78)).toBeLessThan(4);
    const [piece] = await saves(page, press(page, 'crop', 'Cut'));
    expect(piece!.name).toBe('photo cut.png');
    expect(await looks(piece!.data)).toMatchObject({ width: w, height: h, format: 'png' });
    expect(await pixels(piece!.data)).toEqual(await whole.clone().extract({ left: x, top: y, width: w, height: h }).raw().toBuffer());
  });

  test('turns it and holds it up to a mirror, without losing anything', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    const file = await picture('photo.webp', painted(300, 180));
    await give(page, 'crop', file);
    await it.getByRole('button', { name: 'Turn right' }).click();
    await expect.poll(() => frame(page)).toEqual([180, 300, 0, 0]);
    await it.getByRole('button', { name: 'Mirror' }).click();
    // Numbers can be typed as well.
    await it.getByRole('textbox', { name: 'Width', exact: true }).fill('120');
    await it.getByRole('textbox', { name: 'Height' }).fill('90');
    await it.getByRole('textbox', { name: 'Height' }).press('Tab');
    const [w, h, x, y] = await frame(page);
    expect([w, h]).toEqual([120, 90]);
    const [piece] = await saves(page, press(page, 'crop', 'Cut'));
    const turned = await painted(300, 180).rotate(90).png().toBuffer();
    const { default: sharp } = await import('sharp');
    const wanted = await sharp(await sharp(turned).flop().png().toBuffer()).extract({ left: x, top: y, width: w, height: h }).png().toBuffer();
    expect(await looks(piece!.data)).toMatchObject({ width: 120, height: 90, format: 'webp' });
    expect(await apart(piece!.data, wanted)).toEqual({ worst: 0, mean: 0 });
  });

  test('cuts circles and squares, straightens, and makes it smaller', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    await give(page, 'crop', await picture('photo.jpg', painted(400, 260)));
    await it.getByRole('radio', { name: '1 : 1' }).check();
    expect((await frame(page)).slice(0, 2)).toEqual([260, 260]);
    await it.getByText('Round', { exact: true }).click();
    // Nothing is around a circle, and a JPEG cannot say that.
    await expect(it.getByRole('radio', { name: 'PNG' })).toBeChecked();
    await it.locator('.level').fill('5');
    await expect(it.locator('.ends output')).toHaveText('+5°');
    const [w] = await frame(page);
    expect(w).toBeLessThan(260);
    await it.getByText('Resize it afterwards').click();
    await it.getByLabel('Final width').fill('64');
    const [piece] = await saves(page, press(page, 'crop', 'Cut'));
    expect(await looks(piece!.data)).toMatchObject({ width: 64, height: 64, format: 'png', hasAlpha: true });
    const { default: sharp } = await import('sharp');
    const all = await sharp(piece!.data).raw().toBuffer();
    const clear = (x: number, y: number) => all[(y * 64 + x) * 4 + 3];
    expect([clear(1, 1), clear(62, 62), clear(32, 32)]).toEqual([0, 0, 255]);
  });

  test('says when only half of it is there', async ({ visit }) => {
    const page = await visit('workshop/crop/', HALVES);
    const it = tool(page, 'crop');
    await give(page, 'crop', await picture('photo.jpg', painted(300, 200)));
    await expect(it.locator('.frame')).toBeVisible();
    await expect(it).not.toContainText(HALF);
    await give(page, 'crop', half(await picture('photo.jpg', painted(300, 200))));
    await expect(it).toContainText(HALF);
  });

  test('leaves out where a photo was taken, unless somebody wants it to stay', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    const tick = it.getByRole('checkbox', { name: 'Leave out where it was taken' });
    await give(page, 'crop', await picture('plain.jpg', painted(60, 40)));
    await expect(it.locator('.frame')).toBeVisible();
    await expect(tick).toBeHidden();
    await give(page, 'crop', await picture('boat.jpg', painted(60, 40).withExif(AT_SEA)));
    await expect(tick).toBeChecked();
    await expect(it).toContainText('Where it was taken stays behind.');
    const [without] = await saves(page, press(page, 'crop', 'Cut'));
    await expect(it.locator('.done-with')).toContainText('without the place');
    expect(await knowsWhere(without!)).toBe(false);
    expect(without!.data.includes('Casa')).toBe(true);
    await tick.uncheck();
    await expect(it).not.toContainText('stays behind');
    const [along] = await saves(page, press(page, 'crop', 'Cut'));
    await expect(it.locator('.done-with')).not.toContainText('without the place');
    expect(await knowsWhere(along!)).toBe(true);
  });

  test('says what a scan or a moving picture loses in there', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    await give(page, 'crop', await picture('photo.png', painted(60, 40)));
    await expect(it).toContainText('Nothing gets lost.');
    await give(page, 'crop', await picture('scan.png', deep(60, 40)));
    await expect(it).toContainText('16 bits for every colour become 8.');
    await expect(it).not.toContainText('Nothing gets lost');
    const { default: sharp } = await import('sharp');
    const moving = await sharp(Buffer.concat([0, 90, 180].map((v) => Buffer.alloc(60 * 40 * 3, v))), { raw: { width: 60, height: 120, channels: 3, pageHeight: 40 } }).gif({ delay: [200, 200, 200] }).toBuffer();
    await give(page, 'crop', { name: 'moving.gif', mimeType: 'image/gif', buffer: moving });
    for (const to of ['WebP', 'PNG', 'JPEG']) {
      await it.getByRole('radio', { name: to }).check();
      await expect(it).toContainText('Only the first of its 3 pictures stays.');
      await expect(it).not.toContainText('Nothing gets lost');
    }
  });

  test('works with the arrow keys', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    await give(page, 'crop', await picture('photo.png', painted(300, 200)));
    await it.getByRole('textbox', { name: 'Width', exact: true }).fill('100');
    await it.getByRole('textbox', { name: 'Width', exact: true }).press('Tab');
    const [, , x, y] = await frame(page);
    await it.locator('.frame').focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await frame(page)).toEqual([100, 200, x + 11, y]);
    // Tab goes on to the corners, and those can be moved as well.
    await tab(page);
    await expect(it.getByRole('button', { name: 'Upper left corner' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    expect(await frame(page)).toEqual([99, 199, x + 12, y + 1]);
  });
});

test.describe('from one format into another', () => {
  const said = (page: Page) => tool(page, 'convert').locator('.things').innerText();
  /** Until it knows what everything is, and what is going to happen to it. An empty list does not count, because then it grows in the middle of the next click. */
  const known = (page: Page) => expect.poll(() => said(page), { timeout: 60_000 * PATIENT }).toMatch(/^(?!.*(Having a look|only once)).*\S/s);
  const become = async (page: Page, to: string) => {
    await tool(page, 'convert').locator('section:visible').getByRole('radio', { name: to, exact: true }).first().check();
    await known(page);
  };
  const convert = async (page: Page) => {
    const [file] = await saves(page, press(page, 'convert', 'Convert'));
    return file!;
  };

  test('keeps every pixel of a picture, where the format can', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const it = tool(page, 'convert');
    const file = await picture('photo.png', painted(240, 160));
    await give(page, 'convert', file);
    await known(page);
    for (const [to, end, id] of [['WebP', 'webp', 'webp'], ['AVIF', 'avif', 'avif'], ['JPEG XL', 'jxl', 'jxl'], ['TIFF', 'tif', 'tiff'], ['BMP', 'bmp', 'bmp']] as const) {
      await become(page, to);
      await expect(it.locator('.things')).toContainText('Nothing gets lost.');
      const made = await convert(page);
      expect(made.name, to).toBe(`photo.${end}`);
      expect(kindOf(new Uint8Array(made.data), made.name).id, to).toBe(id);
      await expect(it.locator('.done-with')).toContainText('I compared every pixel: all the same');
      // Whoever does not trust that can compare them once more. Two of them only the site can read here.
      if (id !== 'jxl' && id !== 'bmp') expect(await apart(made.data, file.buffer), to).toEqual({ worst: 0, mean: 0 });
    }
  });

  test('leaves out where a photo was taken, even if it is already what it should be', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const it = tool(page, 'convert');
    const file = await picture('boat.jpg', painted(240, 160).withExif(AT_SEA));
    await give(page, 'convert', file);
    await known(page);
    const tick = it.getByRole('checkbox', { name: 'Leave out where it was taken' });
    await expect(tick).toBeChecked();
    for (const to of ['PNG', 'JPEG']) {
      await become(page, to);
      await expect(it.locator('.things')).toContainText('Where it was taken stays behind.');
      const made = await convert(page);
      expect(await knowsWhere(made), to).toBe(false);
      expect(made.data.includes('Casa'), to).toBe(true);
      // What stays a JPEG is not saved again. Two programs may read one a little differently, though.
      if (to === 'JPEG') expect(await apart(made.data, file.buffer)).toEqual({ worst: 0, mean: 0 });
      else expect((await apart(made.data, file.buffer)).mean).toBeLessThan(1);
    }
    await tick.uncheck();
    await expect(it.locator('.things')).toContainText('It is one already. Where it was taken goes along.');
    const same = await convert(page);
    expect(same.data.equals(file.buffer)).toBe(true);
  });

  test('says when only half of a picture has arrived, in words that somebody understands', async ({ visit }) => {
    const page = await visit('workshop/convert/', HALVES);
    const it = tool(page, 'convert');
    const all = await Promise.all(['photo.jpg', 'photo.png', 'photo.webp', 'photo.gif', 'photo.tiff'].map((name) => picture(name, painted(300, 200))));
    await give(page, 'convert', ...all.map(half));
    await known(page);
    await expect(it.locator('.things li')).toHaveCount(all.length);
    for (const row of await it.locator('.things li').all()) await expect(row).toContainText(HALF);
    await expect(it).not.toContainText('The computer says');
    await it.getByRole('button', { name: 'Convert', exact: true }).click();
    await expect(it.locator('.done-with, .files:not(.things) li').first()).toBeVisible({ timeout: 30_000 * PATIENT });
    await expect(it).not.toContainText('The computer says');
    await expect(it).not.toContainText('I compared every pixel');
  });

  test('says what a small file costs', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const it = tool(page, 'convert');
    const file = await picture('photo.png', painted(240, 160));
    await give(page, 'convert', file);
    await known(page);
    await become(page, 'JPEG');
    await expect(it.locator('.things')).not.toContainText('Nothing gets lost.');
    const good = await convert(page);
    expect(await looks(good.data)).toMatchObject({ width: 240, height: 160, format: 'jpeg' });
    expect((await apart(good.data, file.buffer)).mean).toBeLessThan(2);
    await it.getByRole('radio', { name: 'Smaller', exact: true }).first().check();
    await it.getByLabel('Quality').fill('40');
    await it.getByLabel('Longest side, in pixels').first().fill('120');
    await known(page);
    const small = await convert(page);
    expect(await looks(small.data)).toMatchObject({ width: 120, height: 80, format: 'jpeg' });
    expect(small.data.length).toBeLessThan(good.data.length / 2);
  });

  test('opens photos from an iPhone, and makes icons', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/convert/');
    await give(page, 'convert', kept('phone.heic'));
    await known(page);
    await become(page, 'PNG');
    const made = await convert(page);
    expect(await looks(made.data)).toMatchObject({ width: 120, height: 90, format: 'png' });
    const { default: sharp } = await import('sharp');
    const all = await sharp(made.data).removeAlpha().raw().toBuffer();
    // The sun is where I have painted it.
    const sun = [...all.subarray((30 * 120 + 84) * 3, (30 * 120 + 84) * 3 + 3)];
    [250, 190, 60].forEach((v, i) => expect(Math.abs(sun[i]! - v)).toBeLessThan(12));
    await become(page, 'Icon');
    const icon = await convert(page);
    expect(icon.name).toBe('phone.ico');
    expect([...icon.data.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
  });

  test('turns a picture that moves into a film', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const { default: sharp } = await import('sharp');
    const frames = Array.from({ length: 6 }, (_, i) => Buffer.alloc(64 * 48 * 3, i * 45));
    const moving = await sharp(Buffer.concat(frames), { raw: { width: 64, height: 48 * 6, channels: 3, pageHeight: 48 } }).gif({ delay: Array(6).fill(200), loop: 0 }).toBuffer();
    await give(page, 'convert', { name: 'moving.gif', mimeType: 'image/gif', buffer: moving });
    await known(page);
    await become(page, 'MP4');
    const made = await convert(page);
    const it = await film(made.data);
    expect(it).toMatchObject({ format: 'MP4', video: { codec: 'avc', width: 64, height: 48 }, audio: null });
    expect(Math.abs(it.seconds - 1.2)).toBeLessThan(0.1);
  });

  test('moves a film into another box without touching it', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const it = tool(page, 'convert');
    await give(page, 'convert', kept('film.mp4'));
    await known(page);
    await expect(it.locator('.things')).toContainText('160 × 120');
    await become(page, 'MKV');
    await expect(it.locator('.things')).toContainText('Nothing gets lost.');
    const made = await convert(page);
    expect(made.name).toBe('film.mkv');
    expect(await film(made.data)).toMatchObject({ format: 'Matroska', video: { codec: 'avc', width: 160, height: 120 }, audio: { codec: 'aac', rate: 44_100 } });
  });

  test('takes the sound out of a film, and makes a GIF of it', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/convert/');
    await give(page, 'convert', kept('film.mp4'));
    await known(page);
    await become(page, 'MP3');
    const sound = await film((await convert(page)).data);
    expect(sound).toMatchObject({ format: 'MP3', video: null, audio: { codec: 'mp3' } });
    expect(Math.abs(sound.seconds - 2)).toBeLessThan(0.15);
    await become(page, 'GIF');
    const gif = await looks((await convert(page)).data);
    expect(gif.format).toBe('gif');
    // Two seconds at twelve pictures a second.
    expect(Math.abs(gif.pages - 24)).toBeLessThanOrEqual(2);
  });

  test('sends for help with old formats', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/convert/');
    await give(page, 'convert', kept('old.avi'));
    await known(page);
    await become(page, 'MP4');
    const made = await film((await convert(page)).data);
    expect(made).toMatchObject({ format: 'MP4', video: { width: 96, height: 64 } });
    expect(Math.abs(made.seconds - 1)).toBeLessThan(0.2);
  });

  test('and does not wait forever for the first picture of a Windows film', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    await give(page, 'convert', kept('old.wmv'));
    await known(page);
    await become(page, 'MP4');
    expect(await film((await convert(page)).data)).toMatchObject({ format: 'MP4', video: { width: 320, height: 180 } });
  });

  test('brings a sound there and back again, as it was', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const it = tool(page, 'convert');
    const before = tone('note.wav', { hz: [440, 660], seconds: 1.5 });
    await give(page, 'convert', before);
    await known(page);
    await become(page, 'FLAC');
    const packed = await convert(page);
    expect(packed.data.length).toBeLessThan(before.buffer.length);
    await it.getByRole('button', { name: 'Leave note.wav out' }).click();
    await give(page, 'convert', { name: 'note.flac', mimeType: 'audio/flac', buffer: packed.data });
    await known(page);
    await become(page, 'WAV');
    const after = await convert(page);
    expect(after.data.includes(before.buffer.subarray(44))).toBe(true);
  });

  // Safari says it can read a FLAC, and then it cannot. Here nobody can read any sound.
  test('finds somebody else when the browser has promised too much', async ({ visit, page }) => {
    await page.route(/films\.worker-[^/]+\.js$/, async (route) => {
      const answer = await route.fetch();
      await route.fulfill({ response: answer, body: `AudioDecoder.prototype.decode = () => { throw new DOMException('Decoding failed', 'EncodingError'); };\n${await answer.text()}` });
    });
    await visit('workshop/convert/');
    await give(page, 'convert', kept('film.mp4'));
    await known(page);
    await become(page, 'MP3');
    expect(await film((await convert(page)).data)).toMatchObject({ format: 'MP3', video: null, audio: { codec: 'mp3' } });
  });

  test('does several at once, and packs them together', async ({ visit }) => {
    const page = await visit('workshop/convert/');
    const it = tool(page, 'convert');
    await give(page, 'convert', await picture('one.png', painted(60, 40)), await picture('two.png', painted(40, 60)), text('notes.txt', 'Neither a picture nor a film.'));
    await expect(it).toContainText('notes.txt is neither a picture nor a film nor a sound, so I left it out.');
    await known(page);
    await become(page, 'WebP');
    await press(page, 'convert', 'Convert')();
    await expect(it.getByRole('button', { name: 'Save all 2 files as one ZIP' })).toBeVisible();
    const [zip] = await saves(page, press(page, 'convert', 'Save all 2 files as one ZIP'));
    const files = await unzip(zip!.data);
    expect(files.map((f) => f.name)).toEqual(['one.webp', 'two.webp']);
    expect(await looks(files[1]!.data)).toMatchObject({ width: 40, height: 60, format: 'webp' });
  });
});

test.describe('what a picture knows', () => {
  const note = { IFD0: { Make: 'Casa', Model: 'Test 1', Artist: 'Nobody' }, IFD2: { ISO: '200', DateTimeOriginal: '2026:03:21 15:00:00' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 42/1 36/1', GPSLongitudeRef: 'W', GPSLongitude: '9/1 8/1 0/1' } };

  test('says everything about it, and where it was taken', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    const it = tool(page, 'metadata');
    await give(page, 'metadata', await picture('photo.jpg', painted(300, 200).withExif(note)));
    await expect(it.locator('.story')).toContainText('Casa Test 1');
    await expect(it.locator('.story')).toContainText('21 March 2026');
    // The map only opens when somebody wants it to, and then it knows where.
    await expect(it.getByRole('link', { name: 'Look at the map' })).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\/\?mlat=38\.710000&mlon=-9\.133333#/);
    await expect(it.getByRole('row', { name: 'Shape' })).toContainText('3 : 2');
    await expect(it.getByRole('row', { name: 'Fingerprint' })).toContainText(/([0-9a-f]{8} ){7}[0-9a-f]{8}/);
    await it.locator('summary', { hasText: 'All of it, as it is written' }).click();
    await it.getByLabel('Search all of it').fill('artist');
    await expect(it.locator('.all-of-it tr:visible')).toHaveCount(1);
    await expect(it.locator('.all-of-it tr:visible')).toContainText('Nobody');
  });

  test('saves a copy that knows nothing, and looks the same', async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    const it = tool(page, 'metadata');
    for (const name of ['photo.jpg', 'photo.png', 'photo.webp']) {
      const file = await picture(name, painted(300, 200).withExif(note));
      expect((await looks(file.buffer)).exif).toBe(true);
      await give(page, 'metadata', file);
      await expect(it.locator('.story')).toContainText('Casa');
      await expect(it.getByRole('row', { name: 'Name' }).first()).toContainText(name);
      const [clean] = await saves(page, press(page, 'metadata', 'Save a clean copy'));
      await expect(it.locator('.done-with')).toContainText('nothing is left');
      expect(clean!.name).toBe(name.replace('.', ' clean.'));
      expect((await looks(clean!.data)).exif).toBe(false);
      expect(clean!.data.includes('Casa')).toBe(false);
      expect(await apart(clean!.data, file.buffer)).toEqual({ worst: 0, mean: 0 });
    }
  });

  test('cleans a scan without losing a single shade', async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    const it = tool(page, 'metadata');
    const file: Given = { name: 'scan.tif', mimeType: 'image/tiff', buffer: await deep(200, 150).withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:source="Casa"/></rdf:RDF></x:xmpmeta>').tiff({ compression: 'lzw' }).toBuffer() };
    await give(page, 'metadata', file);
    await expect(it).toContainText('The picture itself stays the same, to the last pixel.', { timeout: 20_000 * PATIENT });
    const [clean] = await saves(page, press(page, 'metadata', 'Save a clean copy'));
    await expect(it.locator('.done-with')).toContainText('nothing is left');
    expect(clean!.data.includes('Casa')).toBe(false);
    expect(await shades(clean!.data)).toBe(await shades(file.buffer));
    expect(await shades(clean!.data)).toBeGreaterThan(40_000);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test('says that the original may know more about the place', async ({ visit }) => {
      const page = await visit('workshop/metadata/');
      const it = tool(page, 'metadata');
      await give(page, 'metadata', await picture('photo.jpg', painted(300, 200)));
      await expect(it.locator('.story')).toContainText('so the original may still know where that was.');
      await expect(it).toContainText('There is hardly anything to clean in the file that got here.');
      await give(page, 'metadata', await picture('other.jpg', painted(300, 200).withExif(note)));
      await expect(it.locator('.story')).toContainText('It knows exactly where that was.');
      await expect(it.locator('.story')).not.toContainText('the original may still know');
    });
  });

  test('notices when it is not what it says it is', async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    const it = tool(page, 'metadata');
    const png = await picture('photo.png', painted(80, 60));
    await give(page, 'metadata', { ...png, name: 'photo.jpg', buffer: Buffer.concat([png.buffer, Buffer.from('and something else')]) });
    await expect(it).toContainText('It is called .jpg, but really it is a PNG');
    await expect(it).toContainText('The picture is over, and then 18 bytes follow.');
  });

  test('knows as much about a film', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    const it = tool(page, 'metadata');
    await give(page, 'metadata', kept('phone.mov'));
    await expect(it.locator('.story')).toContainText('Filmed with an iPhone 15 Pro on Saturday, 21 March 2026 at 15:00.');
    await expect(it.getByRole('link', { name: 'Look at the map' })).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\/\?mlat=38\.710000&mlon=-9\.133300#/);
    await expect(it.getByRole('row', { name: 'Pictures a second' })).toContainText('30');
    await expect(it.getByRole('row', { name: 'Fingerprint' })).toContainText(/([0-9a-f]{8} ){7}[0-9a-f]{8}/);
    // One of its pictures is there to look at, and it is not black.
    const [r, g, b] = await it.locator('.mounted canvas').evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data]);
    expect(Math.max(r!, g!, b!)).toBeGreaterThan(60);
    const [clean] = await saves(page, press(page, 'metadata', 'Save a clean copy'));
    await expect(it.locator('.done-with')).toContainText('nothing is left');
    expect(clean!.name).toBe('phone clean.mov');
    expect(clean!.data.includes('iPhone')).toBe(false);
    expect(await film(clean!.data)).toMatchObject({ video: { width: 192, height: 108 } });
  });

  test('about one in an old format, and about a sound', async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    const it = tool(page, 'metadata');
    await give(page, 'metadata', kept('old.wmv'));
    await expect(it.locator('.story')).toContainText('It is called “A day out”.', { timeout: 20_000 * PATIENT });
    await expect(it.locator('.mounted canvas')).toBeVisible();
    const [clean] = await saves(page, press(page, 'metadata', 'Save a clean copy'));
    await expect(it.locator('.done-with')).toContainText('nothing is left');
    expect(clean!.name).toBe('old clean.wmv');
    await give(page, 'metadata', kept('chapters.m4b'));
    await expect(it.getByRole('heading', { name: 'Chapters' })).toBeVisible();
    await expect(it.getByRole('heading', { name: 'The sound' })).toBeVisible();
    // Whatever was there about the film before is gone.
    await expect(it).not.toContainText('A day out');
  });

  test('is polite about what it cannot read', async ({ visit }) => {
    const page = await visit('workshop/metadata/');
    await give(page, 'metadata', text('notes.txt', 'No picture at all.'));
    await expect(tool(page, 'metadata').locator('.problem')).toBeVisible();
  });
});

test.describe('hiding files in a picture', () => {
  const secret = text('secret.txt', 'The key is under the mat.\n');
  const inside = async (page: Page, name: string) => {
    const it = tool(page, 'hide');
    await expect(it.locator('.story')).toContainText(name);
    await expect(it.locator('.story')).not.toContainText('Having a look');
  };

  test('puts them into the pixels, where nobody sees them', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/hide/');
    const it = tool(page, 'hide');
    const photo = await picture('photo.jpg', painted(300, 200));
    await give(page, 'hide', photo);
    await inside(page, 'photo.jpg');
    await expect(it.locator('.story')).toContainText('Nothing is hidden in it.');
    await it.locator('form .drop input').setInputFiles([secret, tone('note.wav', { seconds: 0.05 })]);
    await expect(it.locator('.gauge')).toContainText('Nobody is going to see a difference.');
    const [made] = await saves(page, press(page, 'hide', 'Hide'));
    expect(made!.name).toBe('photo.png');
    await expect(it.locator('.done-with')).toContainText('I looked again: it is all there');
    expect(await looks(made!.data)).toMatchObject({ width: 300, height: 200, format: 'png' });
    expect((await apart(made!.data, photo.buffer)).worst).toBeLessThanOrEqual(3);
    // And out again.
    await it.locator('.drop input').last().setInputFiles({ name: 'back.png', mimeType: 'image/png', buffer: made!.data });
    await expect(it.locator('.story')).toContainText('There are 2 files in this picture.');
    await it.getByRole('button', { name: 'Take them out' }).click();
    await expect(it.locator('.found li')).toHaveCount(2);
    await expect(it.locator('.found')).toContainText('The key is under the mat.');
    const [back] = await saves(page, () => it.locator('.found li', { hasText: 'secret.txt' }).getByRole('button', { name: 'Save' }).click());
    expect(back!.data).toEqual(secret.buffer);
  });

  test('puts them behind the picture, with a password', async ({ visit }) => {
    const page = await visit('workshop/hide/');
    const it = tool(page, 'hide');
    const photo = await picture('photo.jpg', painted(200, 120));
    await give(page, 'hide', photo);
    await inside(page, 'photo.jpg');
    await it.locator('form .drop input').setInputFiles([secret]);
    await it.getByRole('radio', { name: 'Behind the picture' }).check();
    await it.getByRole('button', { name: 'Think of one' }).click();
    const word = await it.getByRole('textbox', { name: /^Password/ }).inputValue();
    expect(word.length).toBeGreaterThan(15);
    const [made] = await saves(page, press(page, 'hide', 'Hide'));
    // The picture itself is still the same, to the last byte.
    expect(made!.data.subarray(0, photo.buffer.length)).toEqual(photo.buffer);
    expect(made!.data.includes('under the mat')).toBe(false);
    await it.locator('.drop input').last().setInputFiles({ name: 'back.jpg', mimeType: 'image/jpeg', buffer: made!.data });
    await expect(it.locator('.story')).toContainText('it has a password');
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill('open sesame');
    await page.keyboard.press('Enter');
    await expect(it.locator('.problem', { hasText: 'not the password' })).toBeVisible({ timeout: 20_000 * PATIENT });
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill(word);
    await page.keyboard.press('Enter');
    await expect(it.locator('.found')).toContainText('The key is under the mat.', { timeout: 20_000 * PATIENT });
  });

  /** It takes a moment to find out how much fits into a large photo. */
  test('does not mind if somebody is quicker than that', async ({ visit }) => {
    const page = await visit('workshop/hide/');
    const it = tool(page, 'hide');
    await give(page, 'hide', await picture('large.jpg', painted(3600, 2400)));
    await inside(page, 'large.jpg');
    const [made] = await saves(page, async () => {
      await it.locator('form .drop input').setInputFiles([secret]);
      const go = it.getByRole('button', { name: 'Hide', exact: true });
      await go.click();
      // By then it knows how much fits. That is no reason to start again.
      await expect(it.locator('.gauge')).toContainText('less than 1% full');
      if (await it.getByRole('status').filter({ hasText: 'Hiding it' }).isVisible()) await expect(go).toBeDisabled({ timeout: 1 });
    });
    expect(made!.name).toBe('large.png');
    await expect(it.locator('.problem:visible')).toHaveCount(0);
  });

  test('says when it is too much', async ({ visit }) => {
    const page = await visit('workshop/hide/');
    const it = tool(page, 'hide');
    await give(page, 'hide', await picture('small.png', painted(60, 40)));
    await inside(page, 'small.png');
    await it.locator('form .drop input').setInputFiles([tone('long.wav', { seconds: 2 })]);
    await expect(it.locator('.gauge')).toContainText('That is too much.');
    await expect(it.getByRole('button', { name: 'Hide', exact: true })).toBeDisabled();
  });
});

test.describe('the X-ray', () => {
  const plan = 'Turn left at the oak, and then count to forty.\n';
  /** Gives it a picture, and waits until it has looked everywhere. */
  const meets = async (page: Page, given: Given) => {
    const it = tool(page, 'xray');
    await give(page, 'xray', given);
    await expect(it.locator('.story')).toContainText(given.name);
    await expect(it.locator('.facts')).toBeVisible();
    return it;
  };
  const row = (page: Page, name: string) => tool(page, 'xray').getByRole('row', { name }).getByRole('cell');

  test('finds nothing where there is nothing', async ({ visit }) => {
    const page = await visit('workshop/xray/');
    for (const name of ['photo.jpg', 'photo.png', 'photo.webp', 'photo.gif']) {
      const it = await meets(page, await picture(name, painted(300, 200)));
      await expect(it.locator('.story p').first(), name).toHaveText('Nothing is hidden in it, as far as I can tell.');
      await expect(it.locator('.find')).toHaveCount(0);
      await expect(row(page, 'Behind the picture')).toHaveText('Nothing. It ends where the file ends');
    }
    // A photo from an iPhone has been through a lot before anybody gets to see it.
    const it = await meets(page, kept('phone.heic'));
    await expect(it.locator('.story p').first()).toHaveText('Nothing is hidden in it, as far as I can tell.');
  });

  test('finds files behind a picture, and gives them back', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/xray/');
    const photo = await picture('photo.jpg', painted(300, 200));
    const zip = Buffer.from(zipSync({ 'plan.txt': strToU8(plan), 'deep/map.png': new Uint8Array((await picture('map.png', painted(40, 30))).buffer) }));
    const it = await meets(page, { ...photo, buffer: Buffer.concat([photo.buffer, zip]) });
    await expect(it.locator('.story')).toContainText('Something is hidden in it: a ZIP with 2 files.');
    await expect(it.locator('.find')).toContainText(`from byte ${photo.buffer.length.toLocaleString('en')} on`);
    await expect(it.locator('.find')).toContainText('Turn left at the oak');
    await expect(row(page, 'Behind the picture')).toHaveText('A ZIP');
    const [back] = await saves(page, () => it.locator('.find li', { hasText: 'plan.txt' }).getByRole('button', { name: 'Save' }).click());
    expect(back!.data.toString()).toBe(plan);
  });

  test('knows what the tool next to it does, and takes a picture there', async ({ visit }) => {
    const page = await visit('workshop/hide/');
    const it = tool(page, 'hide');
    const hide = async () => {
      await give(page, 'hide', await picture('photo.png', painted(300, 200)));
      await it.locator('form .drop input').setInputFiles([text('plan.txt', plan)]);
      return it;
    };
    await hide();
    const [open] = await saves(page, press(page, 'hide', 'Hide'));
    await it.getByRole('button', { name: 'Think of one' }).click();
    const word = await it.getByRole('textbox', { name: /^Password/ }).inputValue();
    const [locked] = await saves(page, press(page, 'hide', 'Hide'));
    // Whatever that tool does not find, this one may. The picture comes along.
    await it.locator('.drop input').last().setInputFiles(await picture('clean.png', painted(200, 160)));
    await it.getByRole('link', { name: 'The X-ray looks deeper' }).click();
    await land(page, 'workshop/xray');
    const eye = tool(page, 'xray');
    await expect(eye.locator('.story')).toContainText('clean.png');
    await expect(eye.locator('.story p').first()).toHaveText('Nothing is hidden in it, as far as I can tell.');
    await meets(page, { name: 'open.png', mimeType: 'image/png', buffer: open!.data });
    await expect(eye.locator('.story')).toContainText('Something is hidden in it: a ZIP with one file.');
    await expect(eye.locator('.find')).toContainText('the way “Files in a picture” does it');
    await expect(eye.locator('.find')).toContainText('Turn left at the oak');
    // With a password, that is all it can say. The other tool can open it.
    await meets(page, { name: 'locked.png', mimeType: 'image/png', buffer: locked!.data });
    await expect(eye.locator('.story')).toContainText('something with a password on it');
    await eye.getByRole('link', { name: 'Open it in “Files in a picture”' }).click();
    await land(page, 'workshop/hide');
    await expect(it.locator('.story')).toContainText('it has a password');
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill(word);
    await page.keyboard.press('Enter');
    await expect(it.locator('.found')).toContainText('Turn left at the oak', { timeout: 20_000 * PATIENT });
  });

  test('finds a picture in a picture, and puts it on the light box', async ({ visit }) => {
    const page = await visit('workshop/xray/');
    const [width, height] = [360, 240];
    const [cover, secret] = await Promise.all([painted(width, height), painted(width, height).flop().negate()].map((p) => p.raw().toBuffer()));
    const both = Buffer.from(cover!.map((v, i) => (v & 252) | (secret![i]! >> 6)));
    const it = await meets(page, await picture('both.png', sharp(both, { raw: { width, height, channels: 3 } })));
    await expect(it.locator('.story')).toContainText('Something is hidden in it: another picture.');
    await expect(it.locator('.find')).toContainText('In the two lowest bits of its colours');
    // What was found is on the light box right away.
    await expect(it.getByRole('radio', { name: 'Lowest bits' })).toBeChecked();
    await expect(it.getByRole('slider', { name: 'How many of them' })).toHaveValue('2');
    await expect(it.getByRole('img', { name: 'The picture on the light box: its lowest 2 bits' })).toBeVisible();
    const [shown] = await saves(page, press(page, 'xray', 'Save what you see'));
    expect(shown!.name).toBe('both (lowest 2).png');
    expect(await pixels(shown!.data)).toEqual(Buffer.from(secret!.map((v) => (v >> 6) * 85)));
    // One colour of it, and as it is.
    await it.getByRole('radio', { name: 'Green' }).check();
    await expect(it.getByRole('img', { name: 'its lowest 2 bits, green only' })).toBeVisible();
    await it.getByRole('radio', { name: 'As it is' }).check();
    await it.getByRole('radio', { name: 'All', exact: true }).check();
    const [plain] = await saves(page, press(page, 'xray', 'Save what you see'));
    expect(await pixels(plain!.data)).toEqual(both);
  });

  test('finds the rest of a photo below its edge', async ({ visit }) => {
    const page = await visit('workshop/xray/');
    const photo = await picture('photo.jpg', painted(320, 240));
    const low = Buffer.from(photo.buffer);
    // Where a JPEG says how high it is.
    for (let i = 2; i < low.length; i += 2 + low.readUInt16BE(i + 2)) if (low[i + 1]! >= 0xc0 && low[i + 1]! <= 0xc2) {
      low.writeUInt16BE(130, i + 5);
      break;
    }
    const it = await meets(page, { ...photo, name: 'low.jpg', buffer: low });
    await expect(it.locator('.story')).toContainText('Something is hidden in it: the rest of the picture.');
    const [whole] = await saves(page, press(page, 'xray', 'Save'));
    const { width, height } = await looks(whole!.data);
    expect(width).toBe(320);
    expect(Math.abs(height - 240)).toBeLessThan(9);
    // A photo that lies on its side only looks as if it had another height.
    const turned = await painted(320, 240).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    await meets(page, { ...photo, name: 'turned.jpg', buffer: turned });
    await expect(it.locator('.story p').first()).toHaveText('Nothing is hidden in it, as far as I can tell.');
    await expect(row(page, 'Below its edge')).toHaveText(/^Nothing/);
  });

  test('reads what is written in nearly the same colour, and shows every pixel under the loupe', async ({ visit }) => {
    const page = await visit('workshop/xray/');
    const strokes = Array.from({ length: 12 }, (_, i) => `<path d="M${60 + i * 24} 150v-26l12 26v-26"/>`).join('');
    const made = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><path fill="#fff" d="M0 0h400v260H0z"/><g fill="none" stroke="#fdfdfd" stroke-width="2">${strokes}</g></svg>`));
    const it = await meets(page, await picture('blank.png', made));
    await expect(it.locator('.story')).toContainText('Something is hidden in it: a very faint drawing.');
    const glass = it.locator('.glass');
    const loupe = it.locator('.loupe');
    await expect(loupe).toBeHidden();
    await glass.getByRole('img').hover();
    await expect(loupe).toBeVisible();
    await it.getByRole('heading', { name: 'Look for yourself' }).hover();
    await expect(loupe).toBeHidden();
  });

  test('is polite about what it cannot open', async ({ visit }) => {
    const page = await visit('workshop/xray/');
    const it = tool(page, 'xray');
    await give(page, 'xray', { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture at all') });
    await expect(it.locator('.problem')).toBeVisible();
    await expect(it).not.toContainText('Having a look');
    // And the next one is welcome.
    await meets(page, await picture('photo.png', painted(120, 90)));
    await expect(it.locator('.problem')).toHaveCount(0);
  });
});

test.describe('locking files', () => {
  test('nobody opens it without the password', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/lock/');
    const it = tool(page, 'lock');
    const file = text('diary.txt', 'Dear diary, today I have tested a lock.');
    const word = 'four small words here';
    await give(page, 'lock', file);
    await it.getByRole('button', { name: 'Lock', exact: true }).click();
    await expect(it.locator('.problem').first()).toHaveText('It needs a password.');
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill(word);
    await it.getByLabel(/^Once more/).fill('four small words hare');
    await it.getByRole('button', { name: 'Lock', exact: true }).click();
    await expect(it.locator('.problem').first()).toHaveText('The two passwords are not the same.');
    await it.getByLabel(/^Once more/).fill(word);
    const [locked] = await saves(page, press(page, 'lock', 'Lock'));
    expect(locked!.name).toBe('diary.txt.age');
    expect(locked!.data.subarray(0, 21).toString()).toBe('age-encryption.org/v1');
    expect(locked!.data.includes('diary')).toBe(false);

    await it.getByRole('button', { name: 'Something else' }).click();
    await give(page, 'lock', { name: locked!.name, mimeType: '', buffer: locked!.data });
    await expect(it).toContainText('diary.txt.age is locked.');
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill('guess');
    await it.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(it.locator('.problem', { hasText: 'not the password' })).toBeVisible({ timeout: 20_000 * PATIENT });
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill(word);
    await page.keyboard.press('Enter');
    await expect(it.locator('.found')).toContainText('Dear diary', { timeout: 20_000 * PATIENT });
    const [back] = await saves(page, press(page, 'lock', 'Save'));
    expect(back!.name).toBe('diary.txt');
    expect(back!.data).toEqual(file.buffer);
    // Another program that reads this format agrees with all of it.
    const { Decrypter } = await import('age-encryption');
    const other = new Decrypter();
    other.addPassphrase(word);
    expect(Buffer.from(await other.decrypt(new Uint8Array(locked!.data)))).toEqual(file.buffer);
  });

  /** Making a key out of a password takes a second or two on purpose. */
  test('says how far it is, right where somebody is looking', async ({ visit }) => {
    const page = await visit('workshop/lock/');
    const it = tool(page, 'lock');
    await give(page, 'lock', text('note.txt', 'Nothing much.'));
    await it.getByRole('button', { name: 'Think of one' }).click();
    const done = saves(page, press(page, 'lock', 'Lock'));
    const says = it.getByRole('status').filter({ hasText: 'Making a key' });
    await expect(says).toBeVisible();
    const [sheet, bar, go] = await Promise.all([it.locator('.sheet'), says, it.getByRole('button', { name: 'Lock', exact: true })].map(async (el) => (await el.boundingBox())!));
    expect(bar!.x).toBeGreaterThan(sheet!.x);
    expect(bar!.x + bar!.width).toBeLessThan(sheet!.x + sheet!.width);
    expect(bar!.y, 'it should be below the button').toBeGreaterThan(go!.y);
    await done;
    await expect(says).toBeHidden();
  });

  test('can keep the names to itself', async ({ visit }) => {
    const page = await visit('workshop/lock/');
    const it = tool(page, 'lock');
    const photo = await picture('photo.jpg', painted(120, 80));
    await give(page, 'lock', photo, tone('note.wav', { seconds: 0.2 }));
    await it.getByRole('button', { name: 'Think of one' }).click();
    const word = await it.getByRole('textbox', { name: 'Password', exact: true }).inputValue();
    await it.getByText('Do not show what it is called either').click();
    const [locked] = await saves(page, press(page, 'lock', 'Lock'));
    expect(locked!.name).toBe('locked.age');
    await it.getByRole('button', { name: 'Something else' }).click();
    await give(page, 'lock', { name: locked!.name, mimeType: '', buffer: locked!.data });
    await it.getByRole('textbox', { name: 'Password', exact: true }).fill(word);
    await page.keyboard.press('Enter');
    await expect(it.locator('.found li')).toHaveCount(2, { timeout: 20_000 * PATIENT });
    const [back] = await saves(page, () => it.locator('.found li', { hasText: 'photo.jpg' }).getByRole('button', { name: 'Save' }).click());
    expect(back!.data).toEqual(photo.buffer);
  });
});

test.describe('cutting a film', () => {
  /** Says where it should begin and end. */
  const part = async (page: Page, from: string, to: string) => {
    await tool(page, 'cut').getByLabel('From', { exact: true }).fill(from);
    await tool(page, 'cut').getByLabel('To', { exact: true }).fill(to);
  };

  test('keeps the part somebody wants, bit by bit', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/cut/');
    const it = tool(page, 'cut');
    const whole = kept('six.mp4');
    await give(page, 'cut', whole);
    await expect(it).toContainText('Nothing gets saved again, so nothing gets worse.', { timeout: 20_000 * PATIENT });
    await part(page, '2.5', '0:04');
    // There is a whole picture every two seconds, and it says so before anything happens.
    await expect(it).toContainText('Nothing gets saved again, so it begins 0.5 seconds sooner, at 0:02.0.');
    await expect(it).toContainText('0:01.5 of 0:06.0');
    const [file] = await saves(page, press(page, 'cut', 'Cut'));
    expect(file!.name).toBe('six cut.mp4');
    await expect(it.locator('.done-with')).toContainText('bit by bit what it was');
    const made = await film(file!.data);
    expect(made.format).toBe('MP4');
    expect(made.seconds).toBeGreaterThan(1.95);
    expect(made.seconds).toBeLessThan(2.35);
    for (const sort of ['video', 'audio'] as const) {
      const [before, after] = [await pieces(whole.buffer, sort), await pieces(file!.data, sort)];
      // The same pieces in the same order, and not a bit is different.
      const first = before.findIndex((p) => p.data.equals(after[0]!.data));
      expect(after.length).toBeGreaterThan(15);
      expect(after.every((p, i) => p.data.equals(before[first + i]!.data)), sort).toBe(true);
      expect(Math.abs(before[first]!.at - after[0]!.at - 2)).toBeLessThan(0.04);
    }
  });

  test('cuts a sound to the moment', async ({ visit }) => {
    const page = await visit('workshop/cut/');
    const it = tool(page, 'cut');
    const whole = tone('three notes.wav', { hz: [300, 600, 900], seconds: 3 });
    await give(page, 'cut', whole);
    await expect(it).toContainText('Nothing gets saved again, so nothing gets worse.', { timeout: 20_000 * PATIENT });
    // There is nothing to see, and nothing to choose.
    await expect(it.locator('.projected')).toBeHidden();
    await expect(it.getByRole('radio', { name: 'To the moment' })).toBeHidden();
    await part(page, '1', '2');
    const [file] = await saves(page, press(page, 'cut', 'Cut'));
    expect(file!.name).toBe('three notes cut.wav');
    const { seconds } = await film(file!.data);
    expect(Math.abs(seconds - 1)).toBeLessThan(0.1);
    const [all, some] = [whole.buffer.subarray(44), file!.data.subarray(file!.data.indexOf('data') + 8)];
    const at = all.indexOf(some.subarray(0, 4000));
    expect(all.subarray(at, at + some.length).equals(some)).toBe(true);
    expect(Math.abs(at / 88_200 - 1)).toBeLessThan(0.05);
  });

  test('knows its way around films in an old format as well', async ({ visit }) => {
    const page = await visit('workshop/cut/');
    const it = tool(page, 'cut');
    await give(page, 'cut', kept('old.avi'));
    await expect(it).toContainText('Nothing gets saved again, so nothing gets worse.', { timeout: 40_000 * PATIENT });
    // The browser can't play it. So there is nothing to press for that, only a picture.
    await expect(it.getByRole('button', { name: 'Play', exact: true })).toBeHidden();
    await part(page, '0.6', '0.9');
    // There is only one whole picture in there, the first one.
    await expect(it).toContainText('so it begins 0.6 seconds sooner, at 0:00.0.', { timeout: 20_000 * PATIENT });
    await expect(it.getByRole('link', { name: 'As an MP4' })).toBeVisible();
    const [file] = await saves(page, press(page, 'cut', 'Cut'));
    expect(file!.name).toBe('old cut.avi');
    expect(kindOf(new Uint8Array(file!.data)).id).toBe('avi');
    await expect(it.locator('.done-with')).toContainText(/0:00\.(8|9)\d* long/);
  });

  test('begins where it says, even in a Windows film that does not know its way around', async ({ visit }) => {
    const page = await visit('workshop/cut/');
    const it = tool(page, 'cut');
    await give(page, 'cut', kept('six.wmv'));
    await expect(it).toContainText('Nothing gets saved again', { timeout: 40_000 * PATIENT });
    await part(page, '4.5', '5.5');
    await expect(it).toContainText('so it begins 0.4 seconds sooner, at 0:04.06.', { timeout: 20_000 * PATIENT });
    await saves(page, press(page, 'cut', 'Cut'));
    // If it jumps to where the film says that is, it begins two seconds sooner than that.
    await expect(it.locator('.done-with')).toContainText(/0:01\.[45]\d* long/);
  });

  test('does not forget where and when it was filmed', async ({ visit }) => {
    const page = await visit('workshop/cut/');
    await give(page, 'cut', kept('phone.mov'));
    await expect(tool(page, 'cut')).toContainText('nothing gets worse.', { timeout: 20_000 * PATIENT });
    await expect(tool(page, 'cut')).not.toContainText('stays behind');
    await part(page, '0', '0.5');
    const [file] = await saves(page, press(page, 'cut', 'Cut'));
    for (const it of ['com.apple.quicktime.location.ISO6709', '+38.7100-009.1333+012.345/', 'iPhone 15 Pro']) expect(file!.data.includes(it), it).toBe(true);
  });

  test('has two handles that never pass each other', async ({ visit }) => {
    const page = await visit('workshop/cut/');
    const it = tool(page, 'cut');
    await give(page, 'cut', kept('six.mp4'));
    const [from, to] = [it.getByRole('slider', { name: 'Where it begins' }), it.getByRole('slider', { name: 'Where it ends' })];
    await expect(to).toHaveAttribute('aria-valuetext', '0:06.0', { timeout: 20_000 * PATIENT });
    await part(page, '3', '4');
    await from.focus();
    await page.keyboard.press('ArrowRight');
    await expect(it.getByLabel('From', { exact: true })).toHaveValue('0:03.01');
    await page.keyboard.press('End');
    await expect(from).toHaveAttribute('aria-valuetext', '0:05.9');
    await expect(to).toHaveAttribute('aria-valuetext', '0:06.0');
    // Longer than it is does not work, and neither does something that is no time at all.
    await it.getByLabel('To', { exact: true }).fill('0:07');
    await expect(it.getByLabel('To', { exact: true })).toHaveClass(/wrong/);
    await it.getByLabel('To', { exact: true }).fill('later');
    await expect(it.getByLabel('To', { exact: true })).toHaveClass(/wrong/);
    await it.getByLabel('To', { exact: true }).blur();
    await expect(it.getByLabel('To', { exact: true })).toHaveValue('0:06.0');
  });

  test('sends whoever has a picture to the tool for pictures', async ({ visit }) => {
    const page = await visit('workshop/cut/');
    await give(page, 'cut', await picture('holiday.png', painted(60, 40)));
    await expect(tool(page, 'cut')).toContainText('holiday.png is a picture.');
    await tool(page, 'cut').getByRole('link', { name: 'There is another tool for those.' }).click();
    await land(page, 'workshop/crop');
    await expect(tool(page, 'crop').locator('.frame')).toBeVisible({ timeout: 20_000 * PATIENT });
  });
});

test.describe('the pages of a PDF', () => {
  /** The pages on the bench, from the first to the last. */
  const order = (page: Page) => tool(page, 'pages').locator('.leaves img').evaluateAll((all) => all.map((img) => (img as HTMLImageElement).alt.replace(/^Page (\d+) of (\w).*/, '$2$1')).join(' '));

  test('puts two of them together, in any order', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/pages/');
    const it = tool(page, 'pages');
    await give(page, 'pages', kept('alpha.pdf'), kept('beta.pdf'));
    await expect(it).toContainText('7 pages in one file.', { timeout: 20_000 * PATIENT });
    expect(await order(page)).toBe('a1 a2 a3 a4 b1 b2 b3');
    // One can see what is on them.
    await expect.poll(() => it.locator('.leaves img').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(200);
    await it.getByRole('button', { name: 'Later: page 1 of alpha.pdf' }).click();
    await it.getByLabel('Place of page 3 of beta.pdf').fill('1');
    await page.keyboard.press('Enter');
    await it.getByRole('button', { name: 'Take it out: page 3 of alpha.pdf' }).click();
    expect(await order(page)).toBe('b3 a2 a1 a4 b1 b2');
    const [file] = await saves(page, press(page, 'pages', 'Staple'));
    expect(file!.name).toBe('beta pages.pdf');
    expect(await tops(file!.data)).toEqual(['beta page 3', 'alpha page 2', 'alpha page 1', 'alpha page 4', 'beta page 1', 'beta page 2']);
  });

  test('takes one apart', async ({ visit }) => {
    const page = await visit('workshop/pages/');
    const it = tool(page, 'pages');
    await give(page, 'pages', kept('alpha.pdf'));
    await it.getByRole('radio', { name: 'Several files' }).check({ timeout: 20_000 * PATIENT });
    await it.getByLabel('A new file after page').fill('9');
    await expect(it).toContainText('There are only 4 pages.');
    await expect(it.getByRole('button', { name: 'Staple' })).toBeDisabled();
    await it.getByLabel('A new file after page').fill('1, 3');
    await expect(it).toContainText('4 pages in 3 files, packed together.');
    await it.getByLabel('Name', { exact: true }).fill('My part');
    const [zip] = await saves(page, press(page, 'pages', 'Staple'));
    expect(zip!.name).toBe('My part.zip');
    const files = await unzip(zip!.data);
    expect(files.map((f) => f.name)).toEqual(['My part 1.pdf', 'My part 2.pdf', 'My part 3.pdf']);
    expect(await Promise.all(files.map((f) => tops(f.data)))).toEqual([['alpha page 1'], ['alpha page 2', 'alpha page 3'], ['alpha page 4']]);
    await it.getByRole('radio', { name: 'A file for every page' }).check();
    await expect(it).toContainText('4 pages in 4 files');
  });

  test('keeps only some pages, and changes its mind', async ({ visit }) => {
    const page = await visit('workshop/pages/');
    const it = tool(page, 'pages');
    await give(page, 'pages', kept('alpha.pdf'));
    await it.getByLabel('Only these pages').fill('2-9', { timeout: 20_000 * PATIENT });
    await press(page, 'pages', 'Keep them')();
    await expect(it.getByLabel('Only these pages')).toHaveClass(/wrong/);
    await it.getByLabel('Only these pages').fill('3-, 1');
    await press(page, 'pages', 'Keep them')();
    expect(await order(page)).toBe('a3 a4 a1');
    await press(page, 'pages', 'Undo')();
    expect(await order(page)).toBe('a1 a2 a3 a4');
    // With the mouse it is easier to just take one and put it somewhere else.
    await it.locator('.leaves li').nth(3).dragTo(it.locator('.leaves li').nth(1), { targetPosition: { x: 8, y: 60 } });
    expect(await order(page)).toBe('a1 a4 a2 a3');
    await press(page, 'pages', 'Start over')();
    await expect(it.locator('.drop').first()).toBeVisible();
  });

  test('asks for the password, and says what happens to it', async ({ visit }) => {
    const page = await visit('workshop/pages/');
    const it = tool(page, 'pages');
    await give(page, 'pages', kept('locked.pdf'));
    await expect(it).toContainText('locked.pdf is locked.', { timeout: 20_000 * PATIENT });
    await page.keyboard.type('guess');
    await page.keyboard.press('Enter');
    await expect(it).toContainText('That is not the password.');
    await it.getByLabel('Password', { exact: true }).fill('secret');
    await page.keyboard.press('Enter');
    await expect(it).toContainText('It still needs the same password.');
    await it.getByRole('button', { name: 'Take it out: page 1 of locked.pdf' }).click();
    const [file] = await saves(page, press(page, 'pages', 'Staple'));
    await expect(tops(file!.data)).rejects.toMatchObject({ name: 'PasswordException' });
    expect(await tops(file!.data, 'secret')).toEqual(['alpha page 2', 'alpha page 3', 'alpha page 4']);
    // Together with another one, that does not work.
    await it.locator('.drop:visible input').setInputFiles([kept('beta.pdf')]);
    await expect(it).toContainText('Where pages of several files come together, the password gets lost.');
    const [both] = await saves(page, press(page, 'pages', 'Staple'));
    expect(await tops(both!.data)).toHaveLength(6);
  });

  test('is polite about what is not a PDF', async ({ visit }) => {
    const page = await visit('workshop/pages/');
    const it = tool(page, 'pages');
    await give(page, 'pages', text('notes.txt', 'Not a PDF.'), { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 and nothing else') }, await picture('holiday.png', painted(60, 40)), kept('beta.pdf'));
    await expect(it).toContainText('3 pages in one file.', { timeout: 20_000 * PATIENT });
    await expect(it).toContainText('notes.txt is not a PDF.');
    await expect(it).toContainText('broken.pdf is damaged, or it is something else.');
    await it.getByRole('link', { name: 'Another tool turns it into a PDF.' }).click();
    await land(page, 'workshop/pdf');
    await expect(tool(page, 'pdf').locator('.page')).toBeVisible({ timeout: 20_000 * PATIENT });
  });
});

test.describe('bringing a file along', () => {
  /** Lets go of a file somewhere on the page, or pastes it. */
  const bring = async (page: Page, how: 'drop' | 'paste', { name, mimeType, buffer }: Given) =>
    page.evaluate(async ({ how, name, type, data }) => {
      const carried = new DataTransfer();
      carried.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }));
      const at = document.querySelector('canvas')!;
      if (how === 'paste') {
        // Firefox makes such an event, but forgets what is on the clipboard.
        const paste = Object.defineProperty(new ClipboardEvent('paste', { bubbles: true, cancelable: true }), 'clipboardData', { value: carried });
        return void document.body.dispatchEvent(paste);
      }
      const say = (what: string) => at.dispatchEvent(new DragEvent(what, { dataTransfer: carried, bubbles: true, cancelable: true }));
      say('dragenter');
      if (!document.documentElement.classList.contains('dropping')) throw new Error('Nobody holds their hands out');
      say('dragover');
      say('drop');
    }, { how, name, type: mimeType, data: buffer.toString('base64') });

  test('works anywhere on the page, and by pasting it', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const it = tool(page, 'crop');
    await expect(it.locator('.drop').first()).toBeVisible();
    await bring(page, 'drop', await picture('dropped.png', painted(90, 60)));
    await expect(it.locator('.frame')).toHaveAttribute('aria-label', /^The piece to keep: 90 by 60/);
    await bring(page, 'paste', await picture('pasted.png', painted(70, 50)));
    await expect(it.locator('.frame')).toHaveAttribute('aria-label', /^The piece to keep: 70 by 50/);
    await expect(page.locator('html')).not.toHaveClass(/dropping/);
  });
});

test.describe('QR codes', () => {
  /** What a file says, read the way the tool itself does it. */
  const says = async (data: Buffer) => {
    const { data: px, info } = await sharp(data, { density: 150 }).flatten({ background: '#fff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return reads({ width: info.width, height: info.height, data: new Uint8ClampedArray(px) });
  };
  const line = (page: Page) => tool(page, 'qr').getByRole('textbox', { name: 'A link or some words' });

  test('say what somebody has written, as a picture and as a drawing', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/qr/');
    const it = tool(page, 'qr');
    await expect(it.getByRole('img', { name: 'The code' })).toBeHidden();
    await line(page).fill('https://example.org/menu?table=7');
    await expect(it.getByRole('img', { name: 'The code' })).toBeVisible();
    await expect(it).toContainText('29 by 29 squares.');
    const [png] = await saves(page, press(page, 'qr', 'Save the picture'));
    expect(png!.name).toBe('QR code example.org.png');
    expect(await says(png!.data)).toBe('https://example.org/menu?table=7');
    expect((await sharp(png!.data).metadata()).width).toBeGreaterThanOrEqual(1200);
    const [svg] = await saves(page, press(page, 'qr', 'As a drawing (SVG)'));
    expect(svg!.name).toBe('QR code example.org.svg');
    expect(await says(svg!.data)).toBe('https://example.org/menu?table=7');
    // More that may get lost needs more of them.
    await it.getByRole('radio', { name: '30 %' }).check();
    await expect(it).toContainText('33 by 33 squares.');
  });

  test('know when it is too much', async ({ visit }) => {
    const page = await visit('workshop/qr/');
    const it = tool(page, 'qr');
    await line(page).fill('a word '.repeat(600));
    await expect(it.locator('.problem')).toHaveText('That is too much for one code. A shorter text fits, or one that may lose less.');
    await expect(it.getByRole('button', { name: 'Save the picture' })).toBeHidden();
    await line(page).fill('a word');
    await expect(it.getByRole('button', { name: 'Save the picture' })).toBeVisible();
  });

  test('let somebody into a Wi-Fi, and nobody keeps its password', async ({ visit }) => {
    const page = await visit('workshop/qr/');
    const it = tool(page, 'qr');
    await it.getByRole('radio', { name: 'A Wi-Fi' }).check();
    await it.getByLabel('Its name').fill('Casa; em cima');
    await expect(it).not.toContainText('can read the password');
    await it.getByLabel('Its password').fill('só:para"amigos"');
    // It says so before anybody hangs it up.
    await expect(it).toContainText('Whoever can see the code can read the password.');
    const [file] = await saves(page, press(page, 'qr', 'Save the picture'));
    expect(file!.name).toBe('Wi-Fi Casa; em cima.png');
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('amigos');

    // And back out again.
    await it.getByRole('radio', { name: 'Read one' }).check();
    await give(page, 'qr', { name: file!.name, mimeType: 'image/png', buffer: file!.data });
    await expect(it.locator('.read strong')).toHaveText(['Casa; em cima', 'só:para"amigos"']);
  });

  test('are found in a photo, wherever somebody drops it', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/qr/');
    const it = tool(page, 'qr');
    const code = squares('https://user@bank.example/pay', 'medium')!;
    const { width, data } = dots(code, 8);
    const small = await sharp(Buffer.from(data), { raw: { width, height: width, channels: 4 } }).rotate(11, { background: '#7a6a55' }).blur(1.2).png().toBuffer();
    const file = await picture('poster.jpg', sharp(await painted(3000, 2000).composite([{ input: small, left: 1900, top: 1100 }]).png().toBuffer()));
    // Dropped on the page, while it is about making one.
    const all = await page.evaluateHandle(({ name, bytes }) => {
      const carried = new DataTransfer();
      carried.items.add(new File([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))], name, { type: 'image/jpeg' }));
      return carried;
    }, { name: file.name, bytes: file.buffer.toString('base64') });
    await page.dispatchEvent('body', 'drop', { dataTransfer: all });
    await expect(it.getByRole('radio', { name: 'Read one' })).toBeChecked();
    // Where it really leads, and nothing has opened by itself.
    await expect(it.locator('.read strong')).toHaveText('bank.example', { timeout: 20_000 * PATIENT });
    await expect(it.locator('.read pre')).toHaveText('https://user@bank.example/pay');
    await expect(it.getByRole('link', { name: 'Go there' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(page.context().pages()).toHaveLength(1);
  });

  test('are not made up when there is none, and nothing that is no page can be pressed', async ({ visit }) => {
    const page = await visit('workshop/qr/');
    const it = tool(page, 'qr');
    await it.getByRole('radio', { name: 'Read one' }).check();
    await give(page, 'qr', await picture('hills.png', painted(300, 200)));
    await expect(it.locator('.problem')).toContainText('There is no QR code in hills.png', { timeout: 20_000 * PATIENT });
    const { width, data } = dots(squares('javascript:alert(1)', 'low')!, 6);
    await give(page, 'qr', { name: 'odd.png', mimeType: 'image/png', buffer: await sharp(Buffer.from(data), { raw: { width, height: width, channels: 4 } }).png().toBuffer() });
    await expect(it.locator('.read pre')).toHaveText('javascript:alert(1)');
    await expect(it.getByRole('link', { name: 'Go there' })).toHaveCount(0);
  });
});

const read = (data: Uint8Array, password?: string) => getDocument({ data: new Uint8Array(data), password, verbosity: 0 }).promise;
type Doc = Awaited<ReturnType<typeof read>>;
/** The words on a page, and where they stand when somebody looks at it. */
const words = async (doc: Doc, n: number) => {
  const page = await doc.getPage(n);
  const view = page.getViewport({ scale: 1 });
  return (await page.getTextContent()).items.flatMap((t) => ('str' in t && t.str.trim() ? [{ text: t.str, at: view.convertToViewportPoint(t.transform[4], t.transform[5]) as [number, number] }] : []));
};
/** What is drawn on a page besides words: boxes with something in them, and pictures. */
const drawn = async (doc: Doc, n: number) => {
  const { fnArray } = await (await doc.getPage(n)).getOperatorList({ annotationMode: 0 });
  return { boxes: fnArray.filter((f) => f === OPS.paintFormXObjectBegin).length, pictures: fnArray.filter((f) => f === OPS.paintImageXObject).length };
};

test.describe('signing a PDF', () => {
  const paper = (name: string, data = form()): Given => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(data) });
  /** Writes a name with the mouse, more or less. */
  const scribble = async (page: Page) => {
    const pad = tool(page, 'sign').locator('.pad');
    await pad.scrollIntoViewIfNeeded();
    const { x, y } = (await pad.boundingBox())!;
    await page.mouse.move(x + 40, y + 90);
    await page.mouse.down();
    for (let i = 1; i <= 40; i++) await page.mouse.move(x + 40 + i * 4, y + 90 + Math.sin(i / 2) * 40);
    await page.mouse.up();
  };
  const mark = (page: Page, name: string) => tool(page, 'sign').getByRole('group', { name, exact: true });

  test('fills in a form so that every other program can read it', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', paper('form.pdf'));
    const blank = (name: string) => it.locator('.blanks').getByLabel(name, { exact: true });
    // What was in there already is still in there.
    await expect(blank('street')).toHaveValue('Rua do Ouro 1');
    await expect(it.getByRole('button', { name: 'Save it' })).toBeDisabled();
    await blank('Your name').fill('João Exemplo');
    await blank('else').fill('Two lines,\nand 20 €');
    await blank('agree').check();
    await blank('way').nth(1).check();
    await blank('country').selectOption('Portugal');
    // The same field is on the second page as well.
    await it.getByRole('button', { name: 'The next page' }).click();
    await expect(it.getByLabel('Page', { exact: true })).toHaveValue('2');
    await expect(blank('Your name')).toHaveValue('João Exemplo');
    await it.getByRole('button', { name: 'The page before' }).click();
    await expect(blank('else')).toHaveValue('Two lines,\nand 20 €');
    await expect(blank('way').nth(1)).toBeChecked();
    await expect(it).toContainText('What you have filled in can still be changed afterwards.');

    const [made] = await saves(page, press(page, 'sign', 'Save it'));
    expect(made!.name).toBe('form filled in.pdf');
    const doc = await read(made!.data);
    const fields = [...(await (await doc.getPage(1)).getAnnotations()), ...(await (await doc.getPage(2)).getAnnotations())] as { fieldName: string; fieldValue: unknown; buttonValue?: string }[];
    const says = (name: string) => fields.filter((f) => f.fieldName === name).map((f) => (Array.isArray(f.fieldValue) ? f.fieldValue[0] : f.fieldValue));
    expect(says('name')).toEqual(['João Exemplo', 'João Exemplo']);
    expect(says('street')).toEqual(['Rua do Ouro 1']);
    expect((says('else')[0] as string).replace(/\r\n?/g, '\n')).toBe('Two lines,\nand 20 €');
    expect(says('agree')).toEqual(['Yes']);
    expect(says('way')).toEqual(['hand', 'hand']);
    expect(says('country')).toEqual(['pt']);
    // Everything that was in the file is still there, and what is new comes after it.
    expect(made!.data.subarray(0, form().length).equals(Buffer.from(form()))).toBe(true);
  });

  test('puts a signature and a date where somebody wants them', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', kept('alpha.pdf'));
    await press(page, 'sign', 'Sign')();
    await expect(it.getByRole('button', { name: 'Put it on the page' })).toBeDisabled();
    await scribble(page);
    await press(page, 'sign', 'Put it on the page')();
    await expect(mark(page, 'Signature').locator('svg path').first()).toBeAttached();
    await expect(it).toContainText('It is not a digital one');

    await press(page, 'sign', 'Date')();
    const date = mark(page, 'Text');
    const today = await page.evaluate(() => new Date().toLocaleDateString());
    await expect(date.getByRole('textbox')).toHaveValue(today);
    // By hand, and then exactly with the keys.
    await date.scrollIntoViewIfNeeded();
    const place = async () => (await date.boundingBox())!;
    const from = await place();
    const grip = (await date.getByRole('button', { name: 'Move it: text' }).boundingBox())!;
    await drag(page, { x: grip.x + 8, y: grip.y + 8 }, { x: grip.x - 72, y: grip.y - 52 });
    await expect.poll(async () => Math.round((await place()).x - from.x)).toBe(-80);
    expect(Math.round((await place()).y - from.y)).toBe(-60);
    const one = await it.locator('.leaf').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--one')));
    await date.getByRole('button', { name: 'Move it: text' }).focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => Math.round(((await place()).x - from.x + 80) / one)).toBe(10);

    const sheet = (await it.locator('.leaf').boundingBox())!;
    const at = await place();
    const [made] = await saves(page, press(page, 'sign', 'Save it'));
    expect(made!.name).toBe('alpha signed.pdf');
    const was = await read((kept('alpha.pdf')).buffer);
    const doc = await read(made!.data);
    expect(doc.numPages).toBe(4);
    const now = await words(doc, 1);
    const there = now.find((w) => w.text === today)!;
    // As exactly as somebody can see it on the page.
    expect(there.at[0]).toBeCloseTo((at.x - sheet.x) / one, 0);
    expect(there.at[1] - (at.y - sheet.y) / one).toBeGreaterThan(8);
    expect(there.at[1] - (at.y - sheet.y) / one).toBeLessThan(13);
    expect(now.filter((w) => w !== there)).toEqual(await words(was, 1));
    expect((await drawn(doc, 1)).boxes).toBe((await drawn(was, 1)).boxes + 2);
    expect(await drawn(doc, 2)).toEqual(await drawn(was, 2));
  });

  test('signs on the dotted line, and with initials on every page', async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', paper('form.pdf'));
    const line = it.getByRole('button', { name: 'Sign here: Sign here' });
    await expect(line.locator('span')).toBeVisible();
    await line.click();
    await scribble(page);
    await press(page, 'sign', 'Put it on the page')();
    const inside = async () => {
      const [a, b] = [(await mark(page, 'Signature').first().boundingBox())!, (await line.boundingBox())!];
      return a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.width <= b.x + b.width + 1 && a.y + a.height <= b.y + b.height + 1;
    };
    await expect.poll(inside).toBe(true);
    await expect(line.locator('span')).toBeHidden();
    // Now it knows the signature, and does not ask again.
    await press(page, 'sign', 'Sign')();
    await expect(mark(page, 'Signature')).toHaveCount(2);
    await it.getByLabel('On every page').check();
    await it.getByRole('button', { name: 'The next page' }).click();
    await expect(mark(page, 'Signature')).toHaveCount(1);
    const [made] = await saves(page, press(page, 'sign', 'Save it'));
    const doc = await read(made!.data);
    expect([(await drawn(doc, 1)).boxes, (await drawn(doc, 2)).boxes]).toEqual([2, 1]);
  });

  test('takes a signature off a photo, and only remembers it when somebody wants that', async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('workshop:signature') ?? '{"it":null}').it?.sort ?? null);
    const photo: Given = { name: 'me.jpg', mimeType: 'image/jpeg', buffer: await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#d8d2c4"/><path d="M200 300 C260 150 300 400 380 250 S520 330 600 220" fill="none" stroke="#20242c" stroke-width="9"/></svg>')).jpeg().toBuffer() };
    await give(page, 'sign', paper('form.pdf'));
    await press(page, 'sign', 'Sign')();
    await it.getByLabel('From a picture').check();
    await give(page, 'sign', { ...photo, buffer: await sharp({ create: { width: 300, height: 200, channels: 3, background: '#e8e2d6' } }).jpeg().toBuffer() });
    await expect(it.locator('.got')).toContainText('I do not see any ink on this.');
    await expect(it.getByRole('button', { name: 'Put it on the page' })).toBeDisabled();
    await give(page, 'sign', photo);
    await expect(it.locator('.got canvas')).toBeVisible();
    // The paper is gone: only the line is left, and a little room around it.
    const [wide, high] = await it.locator('.got canvas').evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
    expect(wide).toBeLessThan(440);
    expect(high).toBeLessThan(200);
    await press(page, 'sign', 'Put it on the page')();
    expect(await stored()).toBeNull();
    const [made] = await saves(page, press(page, 'sign', 'Save it'));
    expect((await drawn(await read(made!.data), 1)).pictures).toBe(1);

    await press(page, 'sign', 'Another signature')();
    await it.getByLabel('Remember it in this browser').check();
    await press(page, 'sign', 'Put it on the page')();
    expect(await stored()).toBe('ink');
    await visit('workshop/sign/');
    await give(page, 'sign', paper('form.pdf'));
    await press(page, 'sign', 'Sign')();
    await expect(mark(page, 'Signature').locator('canvas')).toBeVisible();
    // And whoever changes their mind makes it forget.
    await press(page, 'sign', 'Another signature')();
    await it.getByLabel('Type it').check();
    await it.getByLabel('Your name', { exact: true }).and(it.locator('.by-hand')).fill('J. Exemplo');
    await it.getByLabel('Remember it in this browser').uncheck();
    await press(page, 'sign', 'Put it on the page')();
    expect(await stored()).toBeNull();
  });

  test('can do all of it with the keyboard, in letters from anywhere', async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', kept('beta.pdf'));
    await it.getByRole('button', { name: 'Text', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.type('Łódź, 東京');
    await it.getByRole('button', { name: 'Tick', exact: true }).focus();
    await page.keyboard.press('Enter');
    const size = async () => (await mark(page, 'Tick').boundingBox())!.width;
    const before = await size();
    await mark(page, 'Tick').getByRole('button', { name: /larger or smaller/ }).focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(size).toBeGreaterThan(before * 1.8);
    await it.getByRole('button', { name: 'Cross', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Delete');
    await expect(mark(page, 'Cross')).toHaveCount(0);
    const was = await read((kept('beta.pdf')).buffer);
    const [made] = await saves(page, press(page, 'sign', 'Save it'));
    expect(made!.name).toBe('beta filled in.pdf');
    const doc = await read(made!.data);
    // Not every program has these letters, so they go in as a picture.
    expect((await drawn(doc, 1)).pictures).toBe((await drawn(was, 1)).pictures + 1);
    expect(await words(doc, 1)).toEqual(await words(was, 1));
  });

  test('keeps what somebody writes while the page is still on its way', async ({ visit, page }) => {
    // What has to be filled in arrives late, as on a slow computer.
    await page.addInitScript(() => {
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, it: { action?: string }, ...more: never[]) {
        setTimeout(() => post.call(this, it, ...more), it?.action === 'GetAnnotations' ? 1500 : 0);
      };
    });
    await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', paper('form.pdf'));
    await press(page, 'sign', 'Text')();
    await page.keyboard.type('Quick');
    await expect(it.locator('.blanks').getByLabel('street')).toHaveCount(0);
    await expect(it.locator('.blanks').getByLabel('street')).toBeVisible();
    await expect(mark(page, 'Text').getByRole('textbox')).toBeFocused();
    await page.keyboard.type(' brown');
    await expect(mark(page, 'Text').getByRole('textbox')).toHaveValue('Quick brown');
  });

  test('says beforehand that a password gets lost', async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', kept('locked.pdf'));
    const password = it.getByRole('textbox', { name: 'Password' });
    await password.fill('wrong');
    await page.keyboard.press('Enter');
    await expect(it).toContainText('That is not the password.');
    await password.fill('secret');
    await page.keyboard.press('Enter');
    await expect(it.locator('.leaf')).toBeVisible();
    await expect(it).not.toContainText('gets lost');
    await press(page, 'sign', 'Date')();
    await expect(it).toContainText('The password, or whatever protects the file, gets lost');
    const [made] = await saves(page, press(page, 'sign', 'Save it'));
    const doc = await read(made!.data);
    expect(doc.numPages).toBe(4);
    expect((await words(doc, 1)).map((w) => w.text)).toContain(await page.evaluate(() => new Date().toLocaleDateString()));
  });

  test('is polite about what it cannot sign', async ({ visit }) => {
    const page = await visit('workshop/sign/');
    const it = tool(page, 'sign');
    await give(page, 'sign', await picture('cat.png', painted(40, 30)));
    await expect(it).toContainText('cat.png is a picture.');
    await expect(it.getByRole('link', { name: 'Another tool turns it into a PDF.' })).toBeVisible();
    await give(page, 'sign', { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hello') });
    await expect(it.locator('.problem')).toHaveText('notes.pdf is not a PDF.');
    await give(page, 'sign', { name: 'half.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nnothing') });
    await expect(it.locator('.problem')).toHaveText('half.pdf is damaged, or it is something else.');
  });
});

test.describe('making a PDF smaller', () => {
  /** A page with a photo that has many more dots than anybody can see on it, and a word. */
  const album = async (width = 1800): Promise<Given> => {
    const photo = await painted(width, (width * 2) / 3).jpeg({ quality: 95 }).toBuffer();
    const page = 'q 432 0 0 288 40 400 cm /P Do Q BT /F 30 Tf 40 340 Td (The letter) Tj ET';
    return {
      name: 'holiday.pdf', mimeType: 'application/pdf',
      buffer: Buffer.from(written([
        '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /XObject << /P 6 0 R >> /Font << /F 5 0 R >> >> >>',
        { dict: '', data: page }, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        { dict: `/Type /XObject /Subtype /Image /Width ${width} /Height ${(width * 2) / 3} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, data: new Uint8Array(photo) },
      ])),
    };
  };
  /** How many dots its picture has. */
  const dots = async (doc: Doc) => {
    const { fnArray, argsArray } = await (await doc.getPage(1)).getOperatorList();
    return argsArray[fnArray.indexOf(OPS.paintImageXObject)]!.slice(1, 3) as number[];
  };

  test('leaves as many dots as somebody can see, and every word', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/slim/');
    const it = tool(page, 'slim');
    const file = await album();
    await give(page, 'slim', file);
    await expect(it).toContainText('holiday.pdf weighs');
    await expect(it).toContainText('with one page.');
    await expect(it).toContainText('Pictures keep up to 150 dots for every inch of the page.');
    const [made] = await saves(page, press(page, 'slim', 'Make it smaller'));
    expect(made!.name).toBe('holiday small.pdf');
    expect(made!.data.length).toBeLessThan(file.buffer.length * 0.5);
    await expect(it).toContainText(/\d+ % less\. Its picture is smaller now\./);
    const doc = await read(made!.data);
    expect(await dots(doc)).toEqual([900, 600]);
    expect(await words(doc, 1)).toEqual(await words(await read(file.buffer), 1));
    // Whoever wants to know what that looks like can see both of them.
    const now = it.getByRole('img', { name: 'Page 1 after' });
    await expect(now).toBeVisible();
    // It begins where the picture is, and not in the empty corner of the page.
    expect(await it.getByRole('group', { name: 'The page' }).evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
    await it.getByRole('radio', { name: 'Before' }).check();
    await expect(it.getByRole('img', { name: 'Page 1 before' })).toBeVisible();
    await expect(now).toBeHidden();
  });

  test('loses as much as somebody has asked for, and no more', async ({ visit }) => {
    const page = await visit('workshop/slim/');
    const it = tool(page, 'slim');
    const file = await album(1200);
    await give(page, 'slim', file);
    const made = async (how: string) => {
      await it.getByLabel(how, { exact: true }).check();
      const [one] = await saves(page, press(page, 'slim', 'Make it smaller'));
      return one!.data;
    };
    const [little, lot] = [await made('A little'), await made('A lot')];
    // 200 dots for an inch are not too many for paper, but this one was saved much better than anybody needs.
    expect(await dots(await read(little))).toEqual([1200, 800]);
    expect(await dots(await read(lot))).toEqual([576, 384]);
    expect(lot.length).toBeLessThan(little.length / 2);
    // It was as small as possible already, and there is nothing to save.
    await it.getByLabel('Nothing', { exact: true }).check();
    await expect(it).toContainText('Not a single dot changes.');
    await press(page, 'slim', 'Make it smaller')();
    await expect(it).toContainText('It is as small as I can make it that way already. If its pictures may lose more, it could still get smaller.');
    await expect(it.getByRole('button', { name: 'Save again' })).toHaveCount(0);
  });

  test('rather gives nothing back than something that looks different', async ({ visit, page }) => {
    // A browser that paints everything black.
    await page.addInitScript(() => {
      const { toBlob } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.toBlob = function (...how) {
        this.getContext('2d')!.fillRect(0, 0, this.width, this.height);
        toBlob.apply(this, how);
      };
    });
    await visit('workshop/slim/');
    const it = tool(page, 'slim');
    let saved = 0;
    page.on('download', () => saved++);
    await give(page, 'slim', await album());
    await press(page, 'slim', 'Make it smaller')();
    await expect(it.locator('.problem')).toContainText('What came out does not look like what went in');
    expect(saved).toBe(0);
    // Without touching the pictures, there is nothing that could go wrong like that.
    await it.getByLabel('Nothing', { exact: true }).check();
    await press(page, 'slim', 'Make it smaller')();
    await expect(it).toContainText('It is as small as I can make it that way already.');
  });

  test('says beforehand what gets lost besides', async ({ visit }) => {
    const page = await visit('workshop/slim/');
    const it = tool(page, 'slim');
    await give(page, 'slim', kept('locked.pdf'));
    await it.getByRole('textbox', { name: 'Password' }).fill('secret');
    await page.keyboard.press('Enter');
    await expect(it).toContainText('The password, or whatever protects the file, gets lost');
    await give(page, 'slim', await picture('cat.png', painted(40, 30)));
    await expect(it).toContainText('cat.png is a picture.');
    await expect(it.getByRole('link', { name: 'Another tool makes those smaller.' })).toBeVisible();
    await give(page, 'slim', { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hello') });
    await expect(it.locator('.problem')).toHaveText('notes.pdf is not a PDF.');
  });
});

test.describe('the developer’s drawers', () => {
  const open = (page: Page, name: string) => tool(page, 'drawer').getByRole('radio', { name, exact: true }).check();
  const shown = (page: Page) => tool(page, 'drawer').locator('pre[role=region]');

  test('lay out JSON, and say where it is wrong', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    const paper = it.getByLabel('JSON', { exact: true }).and(it.locator('textarea'));
    await paper.fill('{"id":12345678901234567890,"rooms":["library","study"]}');
    await expect(shown(page)).toHaveText('{\n  "id": 12345678901234567890,\n  "rooms": [\n    "library",\n    "study"\n  ]\n}', { useInnerText: true });
    await open(page, 'As small as it gets');
    await expect(shown(page)).toHaveText('{"id":12345678901234567890,"rooms":["library","study"]}');
    await paper.fill('{\n  "a": 1\n  "b": 2\n}');
    await expect(it.locator('.problem')).toHaveText('Line 3, letter 3. There has to be a comma in front of this.');
    await expect(shown(page)).toBeHidden();
    await press(page, 'drawer', 'Go there')();
    await expect(paper).toBeFocused();
    expect(await paper.evaluate((t: HTMLTextAreaElement) => [t.selectionStart, t.selectionEnd])).toEqual([13, 14]);
    // What somebody writes in there is nobody's business, not even this browser's on the next day.
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('\\"b\\"');
  });

  test('open a large file, and the page does not stand still', async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    // It is made in the page, because handing over ten megabytes from outside makes the page stand still as well, and that is not what this is about.
    await it.locator('input[type=file]').first().evaluate((input: HTMLInputElement) => {
      const all = new DataTransfer();
      all.items.add(new File([JSON.stringify(Array.from({ length: 220_000 }, (_, id) => ({ id, name: `thing number ${id}`, fine: true })))], 'many.json'));
      input.files = all.files;
      const w = window as unknown as { longest: number };
      let last = performance.now();
      w.longest = 0;
      setInterval(() => ([w.longest, last] = [Math.max(w.longest, performance.now() - last), performance.now()]), 10);
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(it).toContainText('Nothing is wrong with it.', { timeout: 30_000 * PATIENT });
    await expect(it.locator('.lying')).toContainText('many.json');
    await expect(it).toContainText('This is only the beginning.');
    if (PATIENT === 1) expect(await page.evaluate(() => (window as unknown as { longest: number }).longest)).toBeLessThan(300);
    const [file] = await saves(page, press(page, 'drawer', 'Save'));
    expect(file!.name).toBe('many.json');
    const laid = file!.data.toString();
    expect(laid).toBe(JSON.stringify(JSON.parse(laid), null, 2));
    expect((JSON.parse(laid) as unknown[]).length).toBe(220_000);
    await press(page, 'drawer', 'Take it away')();
    await expect(shown(page)).toBeHidden();
  });

  test('compare two texts, and nobody has to tell red from green', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    await open(page, 'Compare');
    await it.getByLabel('Before').fill('one\nthe cat sat on the mat\nthree');
    await expect(it).toContainText('Now the other one.');
    await it.getByLabel('After').fill('one\nthe dog sat on the mat\nthree\nfour');
    await expect(it).toContainText('One line changed and one new line.');
    await expect(it.locator('del')).toHaveText('cat');
    await expect(it.locator('ins')).toHaveText('dog');
    await expect(it.locator('del')).toHaveCSS('text-decoration-line', 'line-through');
    await expect(it.locator('ins')).toHaveCSS('text-decoration-line', 'underline');
    // Every line says which side it is on, for eyes and for ears.
    await expect(it.locator('.gone .sign')).toHaveText('−before: ');
    await expect(it.locator('.new .sign')).toHaveText(['+after: ', '+after: ']);
    await press(page, 'drawer', 'Swap them')();
    await expect(it.locator('del')).toHaveText('dog');
    await it.getByLabel('Before').fill('a  b');
    await it.getByLabel('After').fill('a b');
    await expect(it).toContainText('One line changed.');
    await it.getByRole('checkbox', { name: 'Spaces do not count' }).check();
    await expect(it).toContainText('Only their spaces are different.');
    // Two files at once are before and after.
    await it.getByLabel('Before').fill('');
    await it.getByLabel('After').fill('');
    await expect(it.locator('.compared')).toBeHidden();
  });

  test('bring a text and a picture through Base64 and back', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    await open(page, 'Base64 and addresses');
    const words = 'João, 東京 👩‍🚀';
    await it.getByLabel('From').fill(words);
    await expect(shown(page)).toHaveText(Buffer.from(words).toString('base64'));
    await open(page, 'Out of Base64');
    await it.getByLabel('From').fill(Buffer.from(words).toString('base64'));
    await expect(shown(page)).toHaveText(words);
    await it.getByLabel('From').fill('Zm9v*');
    await expect(it.locator('.problem')).toHaveText('* is not a letter of Base64. It is at letter 5.');
    const photo = await picture('tree.png', painted(40, 30));
    await it.getByLabel('From').fill(photo.buffer.toString('base64'));
    await expect(it).toContainText('This is not a text, but a file: PNG');
    const [file] = await saves(page, press(page, 'drawer', 'Save the file'));
    expect(file!.name).toBe('from base64.png');
    expect(file!.data.equals(photo.buffer)).toBe(true);
    await open(page, 'Into Base64');
    await it.getByLabel('From').fill('');
    await give(page, 'drawer', photo);
    await it.getByRole('checkbox', { name: 'As an address that has the file in it (data:)' }).check();
    await expect(shown(page)).toHaveText(`data:image/png;base64,${photo.buffer.toString('base64')}`);
  });

  test('write addresses, and read them', async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    await open(page, 'Base64 and addresses');
    await open(page, 'Into an address');
    await it.getByLabel('From').fill('https://example.com/a b?q=ção');
    await expect(shown(page)).toHaveText('https%3A%2F%2Fexample.com%2Fa%20b%3Fq%3D%C3%A7%C3%A3o');
    await open(page, 'A whole address');
    await expect(shown(page)).toHaveText('https://example.com/a%20b?q=%C3%A7%C3%A3o');
    await open(page, 'Out of an address');
    await it.getByLabel('From').fill('a+b%20%C3%A7');
    await expect(shown(page)).toHaveText('a+b ç');
    await it.getByRole('checkbox', { name: 'A plus is a space, as in forms' }).check();
    await expect(shown(page)).toHaveText('a b ç');
    await it.getByLabel('From').fill('100%');
    await expect(it.locator('.problem')).toHaveText('There is a % at letter 4, and no two digits after it.');
  });

  test('know the fingerprint of a text and of a file', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    await open(page, 'Fingerprints');
    await it.getByLabel('Text').fill('abc');
    // Out of the standard, see prints.test.ts.
    const print = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    const row = (name: string) => it.getByRole('row', { name: new RegExp(`^${name}`) });
    await expect(row('SHA-256').locator('code')).toHaveText(print);
    await expect(row('MD5')).toContainText('broken');
    await it.getByLabel('What it should be').fill(`SHA256: ${print.toUpperCase()}`);
    await expect(it).toContainText('They match. This is its SHA-256.');
    await give(page, 'drawer', text('abc.txt', 'abd'));
    await expect(it).toContainText('They do not match.');
    await expect(it.locator('.lying')).toContainText('abc.txt');
  });

  test('know what time it is, even when the clocks change', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    await open(page, 'Unix time');
    const row = (name: string) => it.getByRole('row', { name: new RegExp(`^${name}`) });
    await it.getByLabel('Unix time', { exact: true }).and(it.locator('input[autocomplete=off]')).fill('1792888200');
    // The last Sunday of October 2026, half past one in Lisbon, and it is going to be half past one once more.
    await expect(row('Where you are')).toContainText('01:30:00');
    await expect(row('Where you are')).toContainText('2026-10-25T01:30:00+01:00');
    await expect(row('In Greenwich')).toContainText('2026-10-25T00:30:00Z');
    await expect(row('Milliseconds')).toContainText('1792888200000');
    await it.getByLabel('In', { exact: true }).selectOption('Europe/Lisbon');
    await expect(it.getByLabel('Day')).toHaveValue('2026-10-25');
    await it.getByLabel('Time', { exact: true }).fill('01:45:00');
    await expect(it).toContainText('The clocks went back that day, so this comes twice.');
    await expect(row('Seconds')).toContainText('1792889100');
    await open(page, 'The second time');
    await expect(row('Seconds')).toContainText('1792892700');
    await it.getByLabel('Day').fill('2026-03-29');
    await it.getByLabel('Time', { exact: true }).fill('01:30:00');
    await expect(it).toContainText('That hour does not exist in Europe/Lisbon.');
    await expect(row('In Greenwich')).toContainText('2026-03-29T01:30:00Z');
  });

  test('can be opened with the keyboard, and remember what was in them', async ({ visit }) => {
    const page = await visit('workshop/drawer/');
    const it = tool(page, 'drawer');
    await it.locator('textarea').fill('[1]');
    await it.getByRole('radio', { name: 'JSON' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(it.getByRole('radio', { name: 'Compare' })).toBeChecked();
    await expect(it.getByLabel('After')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(it.locator('textarea')).toHaveValue('[1]');
    await page.keyboard.press('ArrowRight');
    await page.reload();
    await expect(it.getByRole('radio', { name: 'Compare' })).toBeChecked({ timeout: 30_000 * PATIENT });
  });
});

test.describe('words from a picture', () => {
  const LONG = { timeout: 30_000 * PATIENT };
  const words = (page: Page) => tool(page, 'scan').getByLabel('What I read');

  test('come out of a photo that is crooked and dark', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/scan/');
    await give(page, 'scan', { name: 'page.jpg', mimeType: 'image/jpeg', buffer: await scanned(page, STORY.join('\n'), { turn: 5, shade: 0.7, dark: 0.5 }) });
    await expect(words(page)).toHaveValue(/clock/, LONG);
    // One letter in a hundred, at most. It is a bad photo, and not a bad page.
    expect(wrong(await words(page).inputValue(), STORY.join(' '))).toBeLessThan(1);
    const [file] = await saves(page, press(page, 'scan', 'Save as a text'));
    expect(file!.name).toBe('page.txt');
    expect(wrong(file!.data.toString('utf8'), STORY.join(' '))).toBeLessThan(1);
  });

  test('have all their accents in Portuguese, and somebody who expected English hears about it', async ({ visit }) => {
    const page = await visit('workshop/scan/');
    const it = tool(page, 'scan');
    // Whoever gets it wrong hears about it.
    await it.getByRole('radio', { name: 'English' }).check();
    await give(page, 'scan', { name: 'página.jpg', mimeType: 'image/jpeg', buffer: await scanned(page, HISTORIA, { turn: -3, dark: 0.6 }) });
    await expect(it).toContainText('This looks like Portuguese to me', LONG);
    await it.getByRole('button', { name: 'Read it as Portuguese' }).click();
    await expect(words(page)).toHaveValue(/maçãs/, LONG);
    await expect(it.getByRole('radio', { name: 'Portuguese' })).toBeChecked();
    await expect(it).not.toContainText('This looks like');
    expect(wrong(await words(page).inputValue(), HISTORIA)).toBeLessThan(1);
  });

  test('come from the house itself, and nobody asks for them before', async ({ visit }) => {
    const asked: string[] = [];
    const page = await visit('workshop/scan/');
    page.on('request', (r) => asked.push(r.url()));
    await page.waitForTimeout(500);
    expect(asked.filter((url) => /tesseract|traineddata/.test(url))).toEqual([]);
    await give(page, 'scan', { name: 'page.jpg', mimeType: 'image/jpeg', buffer: await scanned(page, STORY[0]!) });
    await expect(words(page)).toHaveValue(/lane/, LONG);
    const home = new URL(page.url()).origin;
    for (const url of asked.filter((url) => /^https?:/.test(url))) expect(url.startsWith(home), url).toBe(true);
  });

  test('come from page after page of a PDF, and somebody can turn the pages, correct them and take all of it', async ({ visit }) => {
    const page = await visit('workshop/scan/');
    const it = tool(page, 'scan');
    await give(page, 'scan', { name: 'old book.pdf', mimeType: 'application/pdf', buffer: await inPieces([await scanned(page, STORY[0]!), await scanned(page, STORY[1]!)]) });
    await expect(it.locator('.where')).toHaveText('Page 1, 1 of 2', LONG);
    await expect(it.getByRole('button', { name: 'Save as a text' })).toBeEnabled(LONG);
    await expect(it.locator('.busy')).toBeHidden(LONG);
    await words(page).fill('I have corrected this.');
    await expect(it.getByRole('button', { name: 'Turn it, without my corrections' })).toBeVisible();
    await it.getByRole('button', { name: 'The next page' }).click();
    await expect(words(page)).toHaveValue(/^In the study/);
    await it.getByRole('button', { name: 'The page before' }).click();
    await expect(words(page)).toHaveValue('I have corrected this.');
    // And it stays corrected if the lines are not supposed to flow any more.
    await it.getByRole('radio', { name: 'Stay' }).check();
    await expect(words(page)).toHaveValue('I have corrected this.');
    const [file] = await saves(page, press(page, 'scan', 'Save as a text'));
    expect(file!.data.toString('utf8')).toMatch(/^I have corrected this\.\n\nIn the study[\s\S]*\n/);
  });

  test('say where they are not sure, on the page and in the text', async ({ visit }) => {
    const page = await visit('workshop/scan/');
    const it = tool(page, 'scan');
    // So small and blurred that nobody can be sure of all of it.
    await give(page, 'scan', { name: 'tiny.jpg', mimeType: 'image/jpeg', buffer: await scanned(page, STORY.join('\n'), { wide: 560, blur: 0.7 }) });
    await expect(it.locator('.sure')).toContainText(/I am not sure of (one|\d+) words? here/, LONG);
    const count = await it.locator('.unsure button').count();
    expect(count).toBeGreaterThan(0);
    await it.getByRole('button', { name: 'Show me the first one' }).click();
    await expect(it.locator('.here')).toBeVisible();
    const marked = () => words(page).evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd));
    expect((await marked()).length).toBeGreaterThan(0);
    // Whoever corrects it has taken care of it.
    await page.keyboard.type('certain');
    await expect(it.locator('.unsure button')).toHaveCount(count - 1);
  });

  test('can be read from a page that is upside down, and a page without any says so', async ({ visit }) => {
    const page = await visit('workshop/scan/');
    await give(page, 'scan', { name: 'wrong way up.jpg', mimeType: 'image/jpeg', buffer: await scanned(page, STORY[0]!, { turn: 181 }) });
    await expect(words(page)).toHaveValue(/^The house stood/, LONG);
    await give(page, 'scan', { name: 'nothing.jpg', mimeType: 'image/jpeg', buffer: await scanned(page, '') });
    await expect(tool(page, 'scan').locator('.sure')).toContainText('I found no words on this page', LONG);
    await expect(tool(page, 'scan').getByRole('button', { name: 'Save as a text' })).toBeDisabled();
  });

  test('stop when somebody says so, and what was read stays', async ({ visit }) => {
    const page = await visit('workshop/scan/');
    const it = tool(page, 'scan');
    const one = await scanned(page, STORY[0]!);
    await give(page, 'scan', { name: 'long.pdf', mimeType: 'application/pdf', buffer: await inPieces(Array.from({ length: 12 }, () => one)) });
    await expect(words(page)).toHaveValue(/lane/, LONG);
    await it.getByRole('button', { name: 'Stop' }).click();
    await expect(it.locator('.busy')).toBeHidden();
    await expect(it).toContainText(/Stopped\. \d+ pages are not read/);
    await expect(words(page)).toHaveValue(/lane/);
    await expect(it.getByRole('button', { name: 'Read it again' })).toBeVisible();
  });

  test('say what is wrong with a file', async ({ visit }) => {
    const page = await visit('workshop/scan/');
    await give(page, 'scan', text('notes.txt', 'Hello'));
    await expect(tool(page, 'scan')).toContainText('notes.txt is neither a picture nor a PDF.');
  });
});
