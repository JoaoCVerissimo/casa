import type { Page } from '@playwright/test';
import { FILM } from '../../src/finance/film';
import { hear, level, listen } from './ear';
import { tone } from './files';
import { address, expect, land, PATIENT, tab, test, touch } from './kit';
import { puts, sings } from './turntable';
import { world } from './world';
import { youtube } from './youtube';

/** The one film in the vault, on a YouTube that is made up for this, and the door in front of it. */

const OTHER = 'another-one';
const tubes = () => youtube({ [FILM.id]: { title: FILM.title, by: FILM.by, seconds: FILM.seconds }, [OTHER]: { title: 'Ten coins to buy now', by: 'Somebody else', seconds: 600 } });
const vault = (page: Page) => page.locator('[data-finance=vault]');
const now = (page: Page) => page.evaluate(() => window.tube?.now ?? null);
const plays = (page: Page, id: string = FILM.id) =>
  expect.poll(async () => {
    const it = await now(page);
    return it?.state === 1 ? it.id : 'nothing plays';
  }, { timeout: 15_000 * PATIENT }).toBe(id);
const film = (page: Page) => vault(page).locator('iframe');
/** How far the door is open, in degrees. */
const door = (page: Page) => page.evaluate(() => {
  const it = window.casa['rooms'].get('finance')!.stage.scene.getObjectByName('door of the vault')!;
  return Math.round((-it.rotation.y * 180) / Math.PI);
});

test('the vault plays one film, once somebody wants it to', { tag: '@core' }, async ({ visit }) => {
  const { answers, sent } = tubes();
  const page = await visit('finance/vault/', { answers: { ...world, ...answers } });
  await expect(vault(page).getByRole('heading', { name: FILM.title })).toBeVisible();
  await expect(vault(page)).toContainText('By Andrei Jikh, 26 minutes');
  // YouTube hears nothing before that.
  await expect(film(page)).toHaveCount(0);
  expect(sent).toEqual([]);
  await vault(page).getByRole('button', { name: 'Play it' }).click();
  await plays(page);
  expect(sent.find((url) => url.pathname.startsWith('/embed/'))!.pathname).toBe(`/embed/${FILM.id}`);
  await expect(vault(page).getByRole('link', { name: 'Watch it on YouTube instead' })).toHaveAttribute('href', `https://www.youtube.com/watch?v=${FILM.id}`);
  // Nothing in here asks for another one.
  await expect(vault(page).getByRole('textbox')).toHaveCount(0);
  await expect(vault(page).getByRole('radio')).toHaveCount(0);

  await vault(page).getByRole('button', { name: 'Take it away' }).click();
  await expect(film(page)).toHaveCount(0);
  await expect(vault(page).getByRole('button', { name: 'Play it' })).toBeVisible();
});

test('whoever picks another film in the player gets this one back, right where it was', { tag: '@core' }, async ({ visit }) => {
  const { answers } = tubes();
  const page = await visit('finance/vault/', { answers: { ...world, ...answers } });
  await vault(page).getByRole('button', { name: 'Play it' }).click();
  await plays(page);
  await page.evaluate(() => window.tube.to(700));
  await expect.poll(async () => (await now(page))!.state).toBe(1);
  // They watch it for a moment.
  await page.waitForTimeout(1500);
  await page.evaluate((id) => window.tube.pick(id), OTHER);
  await expect(vault(page).getByRole('status')).toHaveText('In here there is only this one, so I have put it back on.', { timeout: 10_000 * PATIENT });
  await plays(page);
  const { at } = (await now(page))!;
  expect(at).toBeGreaterThan(690);
  expect(at).toBeLessThan(760);
  // Not only the first time.
  await page.evaluate((id) => window.tube.pick(id), OTHER);
  await expect.poll(async () => (await now(page))!.id).toBe(OTHER);
  await plays(page);
});

test('at the end the player is gone, before it can show others', async ({ visit }) => {
  const { answers } = tubes();
  const page = await visit('finance/vault/', { answers: { ...world, ...answers } });
  await vault(page).getByRole('button', { name: 'Play it' }).click();
  await plays(page);
  await page.evaluate((to) => window.tube.to(to), FILM.seconds - 1);
  await expect(film(page)).toHaveCount(0, { timeout: 10_000 * PATIENT });
  await expect(vault(page).getByRole('status')).toHaveText('That was all of it.');
  // And whoever comes back starts at the beginning.
  await vault(page).getByRole('button', { name: 'Watch it again' }).click();
  await plays(page);
  expect((await now(page))!.at).toBeLessThan(30);
});

test('it goes on where somebody has stopped, even on another day', async ({ visit }) => {
  const { answers } = tubes();
  const page = await visit('finance/vault/', { answers: { ...world, ...answers } });
  await vault(page).getByRole('button', { name: 'Play it' }).click();
  await plays(page);
  await page.evaluate(() => window.tube.to(754));
  await expect.poll(async () => (await now(page))!.state).toBe(1);
  // It stops when somebody leaves, and nothing of YouTube's stays.
  await page.keyboard.press('Escape');
  await land(page, 'finance');
  await expect(film(page)).toHaveCount(0);

  await page.goto(page.url().replace(/finance\/.*$/, 'finance/vault/'));
  await land(page, 'finance/vault');
  await vault(page).getByRole('button', { name: /^Go on at 12:3\d$/ }).click();
  await plays(page);
  const { at } = (await now(page))!;
  expect(at).toBeGreaterThan(750);
  expect(at).toBeLessThan(800);
  await vault(page).getByRole('button', { name: 'Take it away' }).click();
  await vault(page).getByRole('button', { name: 'From the beginning' }).click();
  await plays(page);
  expect((await now(page))!.at).toBeLessThan(30);
});

test('a record that is on somewhere else gets softer while the film talks', { tag: '@heard' }, async ({ visit, page: ears }) => {
  await listen(ears);
  const { answers } = tubes();
  const page = await visit('music/records/', { answers: { ...world, ...answers } });
  await puts(page, tone('a.wav', { seconds: 120, loud: 0.3 }));
  await sings(page);
  await page.evaluate(() => window.casa.go('finance/vault'));
  await land(page, 'finance/vault');
  await page.waitForTimeout(500);
  const before = level(await hear(page, 0.8));
  await vault(page).getByRole('button', { name: 'Play it' }).click();
  await plays(page);
  await page.waitForTimeout(1500);
  // About a third as loud.
  expect(level(await hear(page, 0.8)) - before).toBeCloseTo(-9, 0);
  await page.evaluate(() => window.tube.stop());
  await expect.poll(async () => level(await hear(page, 0.8)) - before, { timeout: 10_000 * PATIENT }).toBeGreaterThan(-1);
});

test('whoever uses the keyboard stays where they are', async ({ visit }) => {
  const { answers } = tubes();
  const page = await visit('finance/', { answers: { ...world, ...answers } });
  await page.getByRole('navigation', { name: 'In the finance room' }).getByRole('link', { name: 'The vault' }).focus();
  await page.keyboard.press('Enter');
  await land(page, 'finance/vault');
  await expect(vault(page).getByRole('heading', { name: 'The vault' })).toBeFocused();
  await tab(page);
  await expect(vault(page).getByRole('button', { name: 'Play it' })).toBeFocused();
  await page.keyboard.press('Enter');
  await plays(page);
  await expect(vault(page).getByRole('button', { name: 'Take it away' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(vault(page).getByRole('button', { name: 'Play it' })).toBeFocused();
});

test('says so if YouTube does not answer, and the film can be tried again', async ({ visit }) => {
  const { answers } = youtube({ [FILM.id]: { title: '', by: '', seconds: 0, wrong: 100 } });
  const page = await visit('finance/vault/', { answers: { ...world, ...answers } });
  await vault(page).getByRole('button', { name: 'Play it' }).click();
  await expect(vault(page).getByRole('status')).toHaveText('That film is gone, or it is private.');
  await vault(page).getByRole('button', { name: 'Take it away' }).click();
  await expect(vault(page).getByRole('status')).toBeEmpty();
  await expect(vault(page).getByRole('button', { name: 'Play it' })).toBeVisible();
});

test('the search knows the film by its name', async ({ visit }) => {
  const page = await visit('', { answers: world });
  await page.keyboard.press('/');
  await page.keyboard.type('financial advice');
  await expect(page.getByRole('option').first()).toContainText('The vault');
  await page.keyboard.press('Enter');
  await land(page, 'finance/vault');
  expect(address(page)).toBe('/finance/vault/');
});

test.describe('the door', () => {
  test('opens for whoever comes, and closes behind them', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('finance/', { answers: world });
    expect(await door(page)).toBe(0);
    await touch(page, 'finance/vault');
    await land(page, 'finance/vault');
    await expect.poll(() => door(page), { timeout: 15_000 * PATIENT }).toBeGreaterThan(70);
    await page.keyboard.press('Escape');
    await land(page, 'finance');
    await expect.poll(() => door(page), { timeout: 15_000 * PATIENT }).toBe(0);
  });

  test('is already open for whoever comes straight from outside', async ({ visit }) => {
    const page = await visit('finance/vault/', { answers: world });
    await expect.poll(() => door(page), { timeout: 15_000 * PATIENT }).toBeGreaterThan(70);
  });

  test.describe('if somebody wants nothing to move', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    test('is just open, or just closed', async ({ visit }) => {
      const page = await visit('finance/', { answers: world });
      await touch(page, 'finance/vault');
      await land(page, 'finance/vault');
      const seen = await page.evaluate(async () => {
        const it = window.casa['rooms'].get('finance')!.stage.scene.getObjectByName('door of the vault')!;
        const all = new Set<number>();
        for (let i = 0; i < 20; i++) {
          all.add(it.rotation.y);
          await new Promise((done) => setTimeout(done, 25));
        }
        return [...all];
      });
      expect(seen).toHaveLength(1);
      expect(seen[0]).toBeLessThan(-1.2);
    });
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  test('the film is as wide as the page allows, and never smaller than YouTube wants', async ({ visit }) => {
    const { answers } = tubes();
    const page = await visit('finance/vault/', { answers: { ...world, ...answers } });
    await vault(page).getByRole('button', { name: 'Play it' }).tap();
    await plays(page);
    const box = (await film(page).boundingBox())!;
    expect(box.x).toBeGreaterThan(9);
    expect(box.x + box.width).toBeLessThan(381);
    expect(box.width).toBeGreaterThan(340);
    expect(box.height).toBeGreaterThanOrEqual(200);
    // Nothing lies on top of it.
    const free = await film(page).evaluate((it) => {
      const { left, top, width, height } = it.getBoundingClientRect();
      const [a, b] = [Math.max(top, 0), Math.min(top + height, innerHeight)];
      return [0.05, 0.5, 0.95].every((x) => [0.05, 0.5, 0.95].every((y) => document.elementFromPoint(left + width * x, a + (b - a) * y) === it));
    });
    expect(free).toBe(true);
  });
});
