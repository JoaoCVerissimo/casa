import type { Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { from, ONLY_HERE, overheard, REAL, unlock } from './house';
import { address, expect, PATIENT, saves, SILENCE, test } from './kit';

/** Notes and files, from whoever lives here to somebody with a code. */
const it = (page: Page) => page.locator('[data-tool=post]');
const press = (page: Page, name: string) => it(page).getByRole('button', { name, exact: true }).click();
const code = (page: Page) => it(page).getByLabel('The code');
const look = async (page: Page, text: string) => {
  await it(page).getByLabel('Somebody has given you a code').fill(text);
  await press(page, 'Look');
};
const soon = { timeout: 15_000 * PATIENT };
const GONE = 'There is nothing under this code. Perhaps somebody has read it already, or it has been waiting for too long.';

test('the tube post looks for whatever somebody has a code for', { tag: '@core' }, async ({ visit, page }) => {
  await visit('workshop/post/');
  await look(page, 'abcd efgh');
  await expect(it(page).getByRole('alert').first()).toHaveText('A code has twelve letters and digits, and none of them is an i, an l, an o, a nought or a one.');
  await look(page, 'ABCD efgh jkmn');
  await expect(it(page).getByRole('alert').first()).toHaveText(GONE, soon);
  // That was the way it was meant.
  await expect(it(page).getByLabel('Somebody has given you a code')).toHaveValue('abcd-efgh-jkmn');
});

test('the tube post says so when it is closed, or when nobody answers', async ({ visit, page }) => {
  let silent = false;
  await page.route('**/api/post/', (route) => (silent ? route.abort() : route.fulfill({ json: { why: 'closed' } })));
  await visit('workshop/post/', { fine: SILENCE });
  await look(page, 'abcd-efgh-jkmn');
  await expect(it(page).getByRole('alert').first()).toHaveText('The post is closed at the moment.', soon);
  silent = true;
  await look(page, 'abcd-efgh-jkmn');
  await expect(it(page).getByRole('alert').first()).toHaveText('Nobody answers. Are you online?', soon);
});

test.describe('a note', () => {
  test.skip(REAL, ONLY_HERE);
  test.beforeEach(({ page }) => from(page));
  const TEXT = 'The key is under the third pot.\n\n  Olá, não digas a ninguém.';
  const write = async (page: Page, wait = 'A day') => {
    await unlock(page, 'post');
    await it(page).getByLabel('What it says').fill(TEXT);
    await it(page).getByRole('radio', { name: wait }).check();
    await press(page, 'Get a code for it');
    await expect(code(page)).toHaveValue(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/, soon);
    return code(page).inputValue();
  };

  test('can be read once by whoever has the code, and never again', { tag: '@core' }, async ({ visit, friend, page }) => {
    const spoken = overheard(page, 'post');
    await visit('workshop/post/');
    const secret = await write(page);
    await expect(it(page).getByText('It is in the post, for a day.')).toBeFocused();

    const other = await friend('workshop/post/');
    await look(other, secret);
    // Nobody opens it by accident.
    await expect(it(other).getByText('There is a note for you. It can be read once, and then it is gone.')).toBeFocused(soon);
    await press(other, 'Read it');
    await expect(it(other).locator('blockquote')).toHaveText(TEXT, { useInnerText: true, ...soon });
    await press(other, 'Something else');
    await look(other, secret);
    await expect(it(other).getByRole('alert').first()).toHaveText(GONE, soon);

    expect(spoken.length).toBeGreaterThan(0);
    for (const text of spoken) {
      expect(text).not.toContain('third pot');
      expect(text).not.toContain(secret);
    }
  });

  test('is still there for whoever has opened it, if the answer got lost', async ({ visit, friend, page }) => {
    await visit('workshop/post/');
    const secret = await write(page);
    const other = await friend('workshop/post/', { fine: SILENCE });
    await look(other, secret);
    await expect(it(other).getByText('There is a note for you.')).toBeVisible(soon);
    // The house has answered, but nobody has heard it.
    let lost = 0;
    await other.route('**/api/post/', async (route) => {
      if (lost || !route.request().postData()!.includes('"open"')) return route.continue();
      lost++;
      await route.fetch();
      await route.abort();
    });
    await press(other, 'Read it');
    await expect(it(other).getByRole('alert')).toHaveText('Nobody answers. Are you online? Try it again within two minutes. After that, the note may be gone.', soon);
    expect(lost).toBe(1);
    // To everybody else, it is gone already.
    await press(page, 'Something else');
    await look(page, secret);
    await expect(it(page).getByRole('alert').first()).toHaveText(GONE, soon);
    await press(other, 'Read it');
    await expect(it(other).locator('blockquote')).toHaveText(TEXT, { useInnerText: true, ...soon });
  });

  test('comes with a link, which does not stay in the address, and can be taken back', async ({ visit, friend, page }) => {
    await visit('workshop/post/');
    const secret = await write(page, 'An hour');
    const other = await friend('workshop/post/', { hash: secret });
    await expect(it(other).getByText('There is a note for you.')).toBeVisible(soon);
    expect(address(other)).toBe('/workshop/post/');
    await press(page, 'Take it back');
    await expect(it(page).getByLabel('What it says')).toBeVisible(soon);
    await press(other, 'Read it');
    await expect(it(other).getByRole('alert')).toHaveText(GONE, soon);
    await expect(it(other).getByRole('button', { name: 'Read it' })).toBeDisabled();
  });

  test('can only come from whoever lives here', async ({ visit, page }) => {
    await visit('workshop/post/');
    await expect(it(page).getByLabel('What it says')).toHaveCount(0);
    await unlock(page, 'post', 'open sesame');
    await expect(it(page).getByRole('alert').last()).toHaveText('This is not the password.', soon);
    await expect(it(page).getByLabel('What it says')).toHaveCount(0);
    // On somebody else's computer nothing stays behind.
    await unlock(page, 'post');
    await expect(it(page).getByLabel('What it says')).toBeVisible(soon);
    await page.reload();
    await expect(it(page).getByLabel('Password', { exact: true })).toBeVisible(soon);
  });
});

test.describe('files', () => {
  test.skip(REAL, ONLY_HERE);
  /** Both devices are this computer, so they find each other without asking anybody. */
  const alone = (page: Page) => page.addInitScript(() => {
    const Real = window.RTCPeerConnection;
    if (Real) window.RTCPeerConnection = class extends Real {
      constructor() {
        super({ iceServers: [] });
      }
    };
  });
  const give = (page: Page, ...files: { name: string; mimeType: string; buffer: Buffer }[]) => it(page).locator('.drop input').setInputFiles(files);
  const row = (page: Page, name: string) => it(page).getByRole('listitem').filter({ hasText: name });

  test('go straight from one device to the other, and back', async ({ visit, friend, page, browserName }) => {
    test.skip(browserName === 'webkit', 'The Safari of the tests never finds another device, not even with nothing but the browser itself.');
    await from(page);
    await alone(page);
    await visit('workshop/post/');
    test.skip(!(await page.evaluate(() => 'RTCPeerConnection' in window)), 'This browser has no way from one device to another.');
    await unlock(page, 'post');
    await it(page).getByRole('radio', { name: 'Files' }).check();
    await press(page, 'Get a code');
    await expect(code(page)).toHaveValue(/-/, soon);
    const secret = await code(page).inputValue();
    await expect(it(page).getByText('Waiting for somebody with the code.')).toBeVisible();

    const other = await friend('workshop/post/');
    await alone(other);
    await other.reload();
    const spoken = overheard(other, 'post');
    await look(other, secret);
    // Before anything happens, they get to know what it means.
    await expect(it(other).getByText('so each of you can see the other one’s address on the internet.')).toBeVisible(soon);
    await press(other, 'Open the tube');
    for (const one of [page, other]) await expect(it(one).getByText('The tube is open. Both of you can put files in.')).toBeVisible({ timeout: 30_000 * PATIENT });
    await expect(code(page)).toBeHidden();

    const large = { name: 'holiday.bin', mimeType: 'application/octet-stream', buffer: randomBytes(9_000_001) };
    const none = { name: 'nothing.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) };
    await give(page, large, none);
    await expect(row(other, 'nothing.txt').getByRole('button', { name: 'Save' })).toBeVisible({ timeout: 30_000 * PATIENT });
    await expect(row(page, 'holiday.bin')).toContainText('it is there');
    const [got] = await saves(other, () => row(other, 'holiday.bin').getByRole('button', { name: 'Save' }).click());
    expect(got!.name).toBe('holiday.bin');
    expect(got!.data.equals(large.buffer)).toBe(true);

    const back = { name: '../../thank you.txt', mimeType: 'text/plain', buffer: Buffer.from('obrigado') };
    await give(other, back);
    const [thanks] = await saves(page, () => it(page).getByRole('button', { name: 'Save' }).click());
    expect(thanks!.name).not.toMatch(/[/\\]/);
    expect(thanks!.data.toString()).toBe('obrigado');

    // None of it has come by the house.
    expect(Math.max(...spoken.map((text) => text.length))).toBeLessThan(20_000);
    // The code is of no use any more, and whoever is left hears that the other one has gone.
    await press(page, 'Close the tube');
    await expect(it(other).getByText('The tube is closed. What has arrived is still here, until you leave this page.')).toBeVisible(soon);
    await expect(row(other, 'holiday.bin').getByRole('button', { name: 'Save' })).toBeVisible();
    await press(other, 'Something else');
    await look(other, secret);
    await expect(it(other).getByRole('alert').first()).toHaveText(GONE, soon);
  });

  test('never have more on their way than the other one can keep up with', async ({ visit, friend, page, browserName }) => {
    test.skip(browserName === 'webkit', 'The Safari of the tests never finds another device, not even with nothing but the browser itself.');
    await from(page);
    await alone(page);
    await page.addInitScript(() => {
      const channel = RTCDataChannel.prototype as unknown as { send(data: string | ArrayBuffer): void };
      const { send } = channel;
      Object.assign(window, { out: 0 });
      channel.send = function (data) {
        if (typeof data !== 'string') (window as unknown as { out: number }).out += data.byteLength;
        send.call(this, data);
      };
    });
    await visit('workshop/post/');
    test.skip(!(await page.evaluate(() => 'RTCPeerConnection' in window)), 'This browser has no way from one device to another.');
    await unlock(page, 'post');
    await it(page).getByRole('radio', { name: 'Files' }).check();
    await press(page, 'Get a code');
    await expect(code(page)).toHaveValue(/-/, soon);
    const secret = await code(page).inputValue();

    const other = await friend('workshop/post/');
    await alone(other);
    // Says nothing about what has arrived, until it is told to.
    await other.addInitScript(() => {
      const channel = RTCDataChannel.prototype as unknown as { send(data: string | ArrayBuffer): void };
      const { send } = channel;
      const held: (() => void)[] = [];
      let quiet = true;
      Object.assign(window, { speak: () => { quiet = false; for (const say of held) say(); } });
      channel.send = function (data) {
        if (quiet) held.push(() => send.call(this, data));
        else send.call(this, data);
      };
    });
    await other.reload();
    await look(other, secret);
    await press(other, 'Open the tube');
    await expect(it(page).getByText('The tube is open. Both of you can put files in.')).toBeVisible({ timeout: 30_000 * PATIENT });

    const large = { name: 'holiday.bin', mimeType: 'application/octet-stream', buffer: randomBytes(9_000_001) };
    await give(page, large);
    const out = () => page.evaluate(() => (window as unknown as { out: number }).out);
    await expect.poll(out, soon).toBeGreaterThan(0);
    await page.waitForTimeout(1000);
    expect(await out()).toBeLessThanOrEqual(1 << 20);
    await other.evaluate(() => (window as unknown as { speak: () => void }).speak());
    const [got] = await saves(other, () => row(other, 'holiday.bin').getByRole('button', { name: 'Save' }).click({ timeout: 30_000 * PATIENT }));
    expect(got!.data.equals(large.buffer)).toBe(true);
    await expect(row(page, 'holiday.bin')).toContainText('it is there', soon);
  });
});
