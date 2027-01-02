import type { Page, Request } from '@playwright/test';
import sharp from 'sharp';
import type { List } from '../../src/pocket/list';
import vercel from '../../vercel.json' with { type: 'json' };
import { pages, rooms } from './addresses';
import { film, kept } from './files';
import { expect, land, PATIENT, saves } from './kit';
import { nobody, QUIET, sheet, takes, test } from './pocket';
import { HEARD, player, plays, state } from './turntable';
import { ways } from './world';

/** The house without the internet, for whoever has taken the key. */

const OFF = { fine: QUIET, answers: nobody };
/** What this browser keeps of the house: the names of the boxes, and how much is in them. */
const boxes = (page: Page) => page.evaluate(async () => Object.fromEntries(await Promise.all((await caches.keys()).map(async (name) => [name, (await (await caches.open(name)).keys()).length] as const))));
const keeper = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
const button = (page: Page, name: string) => sheet(page).getByRole('button', { name });

test.describe('without the internet', () => {
  for (const room of rooms) {
    test(`everything in ${room ? `the ${room}` : 'the library'} opens`, { tag: room === 'gym' ? '@core' : [] }, async ({ visit, copy, page }) => {
      const here = pages.filter((id) => (room ? id.split('/')[0] === room : ['', 'rules', 'key', 'paper'].includes(id)));
      test.setTimeout(test.info().timeout + here.length * 15_000 * PATIENT);
      await visit('key/', OFF);
      await takes(page);
      await copy.cut();
      const lost = new Set<string>();
      page.on('requestfailed', (r) => r.url().startsWith(copy.address) && lost.add(new URL(r.url()).pathname));
      // Firefox calls it lost as well if somebody leaves while it is still on its way. A few things never end, like a record.
      const coming = new Set<Request>();
      page.on('request', (r) => coming.add(r));
      page.on('requestfinished', (r) => coming.delete(r));
      page.on('requestfailed', (r) => coming.delete(r));
      const arrived = () => expect.poll(() => coming.size, { timeout: 4000 }).toBe(0).catch(() => undefined);
      for (const id of here) {
        await test.step(`/${id}`, async () => {
          await visit(id && `${id}/`, { ...ways(id), ...OFF });
          await expect(page.locator('.casa')).toHaveAttribute('data-here', id);
          // What was sent for when somebody went there has arrived as well.
          await expect(page.locator('.casa')).not.toContainText(/(page|paper|tool|book|This) did not arrive/);
          await arrived();
          coming.clear();
        });
      }
      // What needs a server can't be here, and the sheet asks how large everything is by now. The browser also wants to know whether there is a new keeper.
      // The records only come along when somebody has ticked that, and the player sends for one as soon as somebody stands in front of it.
      const some = [...lost].filter((at) => !/^\/(api\/|sw\.js|pocket\.json|_astro\/.*\.mp3$)/.test(at));
      // Some of that was only still on its way when this test went on. What is really lost does not come now either.
      const gone = await page.evaluate((all) => Promise.all(all.map((at) => fetch(at).then((r) => (r.ok ? '' : at), () => at))), some);
      expect(gone.filter(Boolean)).toEqual([]);
    });
  }

  test('an address that is not there says so, and an old one leads to where things are now', async ({ visit, copy, page }) => {
    await visit('key/', OFF);
    await takes(page);
    await copy.cut();
    await page.goto('/attic/');
    await expect(page.locator('body')).toContainText('There is no such room');
    const { source, destination } = vercel.redirects[0]!;
    await page.goto(source);
    await expect(page.locator('.casa')).toHaveAttribute('data-here', destination.slice(1, -1));
  });

  test('a page that never comes is taken from the pocket after a while', async ({ visit, copy, page }) => {
    await visit('key/', OFF);
    await takes(page);
    copy.hold();
    const before = Date.now();
    await page.goto('/rules/');
    await expect(page.getByRole('heading', { name: 'House rules' })).toBeVisible();
    expect(Date.now() - before).toBeLessThan(6000 * PATIENT);
  });

  test('the records play, from the middle as well', async ({ visit, copy, page }) => {
    await visit('key/', OFF);
    await sheet(page).getByText('The records that are kept in here').click();
    await takes(page);
    await copy.cut();
    const { id, title } = HEARD[0]!;
    await visit('music/player/', { ...OFF, hash: id });
    const it = player(page);
    await expect(it.locator('.on h3')).toHaveText(title);
    await it.locator('.tracks button').first().click();
    await plays(page);
    await expect.poll(() => page.evaluate(() => Math.max(...window.deck.loud)), { message: 'it should make a sound', timeout: 15_000 * PATIENT, intervals: [50] }).toBeGreaterThan(0.004);
    // Browsers send for the rest of a sound a piece at a time.
    const there = await page.evaluate(async (at) => {
      const answer = await fetch(at, { headers: { range: 'bytes=1000-1999' } });
      return [answer.status, answer.headers.get('content-range'), (await answer.arrayBuffer()).byteLength];
    }, await page.evaluate(async () => (await (await caches.open('casa parts')).keys()).map((r) => r.url).find((u) => u.endsWith('.mp3'))!));
    expect(there).toEqual([206, expect.stringMatching(/^bytes 1000-1999\/\d{6,}$/), 1000]);
    expect((await state(page)).playing).toBe(true);
  });

  test('the converter still knows old films, if its engines have come along', async ({ visit, copy, page }) => {
    await visit('key/', OFF);
    await sheet(page).getByText('The large engines of the workshop').click();
    await takes(page);
    await copy.cut();
    await visit('workshop/convert/', OFF);
    const it = page.locator('[data-tool=convert]');
    await it.locator('.drop:visible input').first().setInputFiles(kept('old.avi'));
    await it.locator('section:visible').getByRole('radio', { name: 'MP4', exact: true }).first().check({ timeout: 60_000 * PATIENT });
    await expect(it).not.toContainText(/Having a look|only once/, { timeout: 60_000 * PATIENT });
    const [made] = await saves(page, () => it.getByRole('button', { name: 'Convert', exact: true }).click());
    expect(await film(made!.data)).toMatchObject({ format: 'MP4', video: { width: 96, height: 64 } });
  });
});

test.describe('the key', () => {
  test('hangs there until somebody takes it, and nobody else gets anything', { tag: '@core' }, async ({ visit, page }) => {
    const sent: string[] = [];
    page.on('request', (r) => sent.push(new URL(r.url()).pathname));
    await visit('', OFF);
    await visit('rules/', OFF);
    expect(await keeper(page)).toBe(0);
    expect(await boxes(page)).toEqual({});
    expect(sent.filter((at) => /pocket|sw\.js/.test(at))).toEqual([]);
  });

  test('can be put back, and then all of it is gone, but not what somebody has done in here', { tag: '@core' }, async ({ visit, copy, page }) => {
    await visit('key/', OFF);
    await page.evaluate(() => localStorage.setItem('something of mine', 'stays'));
    await takes(page);
    await expect(button(page, 'Put it back')).toBeFocused();
    expect(Object.keys(await boxes(page)).sort()).toEqual(['casa choice', expect.stringMatching(/^casa pages \w+$/), 'casa parts']);
    // Whoever comes back still has it.
    await visit('key/', OFF);
    await expect(sheet(page)).toContainText('You have the key.');
    await button(page, 'Put it back').click();
    await expect(button(page, 'Take it')).toBeFocused();
    expect(await boxes(page)).toEqual({});
    expect(await keeper(page)).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('something of mine'))).toBe('stays');
    await copy.cut();
    await expect(page.goto('/rules/')).rejects.toThrow();
  });

  test('takes the records along later on, and leaves them again', async ({ visit, page }) => {
    await visit('key/', OFF);
    await takes(page);
    const songs = () => page.evaluate(async () => (await (await caches.open('casa parts')).keys()).filter((r) => r.url.endsWith('.mp3')).length);
    expect(await songs()).toBe(0);
    await sheet(page).getByText('The records that are kept in here').click();
    await expect.poll(songs, { timeout: 30_000 * PATIENT }).toBeGreaterThan(3);
    await expect(button(page, 'Put it back')).toBeVisible({ timeout: 30_000 * PATIENT });
    await visit('key/', OFF);
    await expect(sheet(page).getByRole('checkbox', { name: /The records/ })).toBeChecked();
    await sheet(page).getByText('The records that are kept in here').click();
    await expect.poll(songs).toBe(0);
  });

  test('stops when it is told to, and goes on from there', async ({ visit, page, copy }) => {
    await visit('key/', OFF);
    // One of them takes forever.
    let free = () => {};
    const wait = new Promise<void>((go) => (free = go));
    await page.route('**/*.mp3', async (route) => {
      await wait;
      await route.continue().catch(() => undefined);
    });
    await sheet(page).getByText('The records that are kept in here').click();
    await button(page, 'Take it').click();
    const bar = sheet(page).getByRole('progressbar');
    await expect(bar).toBeVisible();
    await expect(button(page, 'Stop')).toBeFocused();
    // The house itself is there by now, and all of it, or the rest would have to travel later on.
    const { parts } = (await (await fetch(`${copy.address}/pocket.json`)).json()) as List;
    await expect.poll(async () => (await boxes(page))['casa parts'], { timeout: 30_000 * PATIENT }).toBe(parts.house.length);
    await button(page, 'Stop').click();
    free();
    await expect(button(page, 'Take it')).toBeFocused();
    await expect(sheet(page).locator('.problem')).toBeEmpty();
    expect(await keeper(page)).toBe(0);

    const again: string[] = [];
    page.on('request', (r) => r.url().startsWith(`${copy.address}/_astro/`) && again.push(r.url()));
    await takes(page);
    expect(again.filter((at) => !at.endsWith('.mp3'))).toEqual([]);
  });

  test('says so when the connection breaks, and when the house has been rebuilt in between', async ({ visit, page, copy }) => {
    // The sheet writes down what went wrong, and a test in Firefox only gets to hear that it was something.
    await visit('key/', { ...OFF, fine: new RegExp(`${QUIET.source}|wants /_astro/from-tomorrow|JSHandle@object|^Error$`) });
    await expect(sheet(page)).toContainText(/It takes \d+ MB/);
    await copy.cut();
    await button(page, 'Take it').click();
    await expect(sheet(page).locator('.problem')).toHaveText(/^Not all of it has arrived\. Are you online\?/, { timeout: 30_000 * PATIENT });
    await expect(button(page, 'Take it')).toBeVisible();
    await copy.connect();
    // Now there is a page that wants something that is not on the list.
    copy.change('gym/index.html', '</body>', '<script src="/_astro/from-tomorrow.js"></script></body>');
    await button(page, 'Take it').click();
    await expect(sheet(page).locator('.problem')).toHaveText(/^The house has been rebuilt while you were packing/, { timeout: 30_000 * PATIENT });
    expect(await keeper(page)).toBe(0);
  });

  test('finds what is new right away, and without the internet what was there before', async ({ visit, page, copy }) => {
    await visit('key/', OFF);
    await takes(page);
    const finds = async (text: string) => {
      await page.keyboard.press('/');
      await page.getByRole('combobox', { name: 'Find something in the house' }).fill(text);
      return page.getByRole('option').first();
    };
    copy.rebuild('everything.json', 'Caldo verde', 'Stone soup');
    // The old keeper is still at work, because somebody is in the house all the time.
    await visit('', OFF);
    await expect(await finds('stone soup')).toContainText('Stone soup');
    expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active)).toBe(true);
    await copy.cut();
    await visit('', OFF);
    await expect(await finds('caldo verde')).toContainText('Caldo verde');
  });

  test('brings along what is new, all of it or nothing', { tag: '@core' }, async ({ visit, page, copy }) => {
    await visit('key/', OFF);
    await takes(page);
    copy.rebuild('rules/index.html', 'House rules', 'New rules');
    // With internet, a page is always the newest one.
    await visit('rules/', OFF);
    await expect(page.locator('h2:visible')).toHaveText('New rules');
    // By now the new keeper has everything. It begins once nobody is in the old house any more.
    await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), { timeout: 30_000 * PATIENT }).toBe(true);
    await page.goto('about:blank');
    await expect.poll(async () => {
      await page.goto('/rules/');
      const all = Object.keys(await boxes(page)).filter((name) => name.startsWith('casa pages'));
      await page.goto('about:blank');
      return all;
    }, { timeout: 30_000 * PATIENT }).toEqual(['casa pages the-next-one']);
    await copy.cut();
    await visit('rules/', OFF);
    await expect(page.locator('h2:visible')).toHaveText('New rules');
  });
});

test.describe('the app', () => {
  test('has everything that a phone wants to know', { tag: '@core' }, async ({ visit, page, copy }) => {
    await visit('', OFF);
    const at = await page.locator('link[rel=manifest]').getAttribute('href');
    const answer = await fetch(copy.address + at);
    expect(answer.headers.get('content-type')).toContain('application/manifest+json');
    const it = (await answer.json()) as { name: string; short_name: string; start_url: string; display: string; icons: Shown[]; screenshots: Shown[]; shortcuts: { url: string; icons: Shown[] }[] };
    expect(it).toMatchObject({ name: 'Bigger on the inside', short_name: 'Casa', start_url: '/', display: 'standalone' });
    expect(it.icons.filter((i) => i.sizes === '512x512').map((i) => i.purpose).sort()).toEqual(['any', 'maskable']);
    for (const { src, sizes } of [...it.icons, ...it.screenshots, ...it.shortcuts.flatMap((s) => s.icons)]) {
      const { width, height } = await sharp(await (await fetch(copy.address + src)).arrayBuffer()).metadata();
      expect(`${width}x${height}`, src).toBe(sizes);
    }
    for (const { url } of it.shortcuts) expect(pages, url).toContain(url.slice(1, -1));
  });

  test('is one that Chrome would install', async ({ visit, page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chrome says what it thinks');
    await visit('', OFF);
    const chrome = await page.context().newCDPSession(page);
    const { errors } = await chrome.send('Page.getAppManifest');
    expect(errors).toEqual([]);
    const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors');
    // A test has a window of its own that keeps nothing, and those never install anything.
    expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
  });

  test('is only offered next to the key, and there the browser asks', async ({ visit, page }) => {
    await visit('', OFF);
    const stopped = await page.evaluate(() => {
      const it = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => Promise.resolve({ outcome: 'accepted' }) });
      dispatchEvent(it);
      return it.defaultPrevented;
    });
    // Nobody gets a sign held up at the door.
    expect(stopped).toBe(true);
    await page.evaluate(() => window.casa.go('key'));
    await land(page, 'key');
    await button(page, 'Install it').click();
    await expect(sheet(page)).toContainText('There it is. Look for the blue door.');
    await expect(button(page, 'Install it')).toBeHidden();
  });

  test('comes with the house in it, without anybody asking for that', async ({ visit, page }) => {
    await visit('', OFF);
    await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
    await expect.poll(() => keeper(page), { timeout: 30_000 * PATIENT }).toBe(1);
    await visit('key/', OFF);
    await expect(sheet(page)).toContainText('You have the key.');
  });
});

interface Shown {
  src: string;
  sizes: string;
  purpose?: string;
}
