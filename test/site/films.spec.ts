import type { Locator, Page } from '@playwright/test';
import { tone } from './files';
import { address, expect, land, PATIENT, SILENCE, test } from './kit';
import { FILMED, player, plays, records, says, state } from './turntable';
import { youtube, type Reel } from './youtube';

/** Films on the record player, and a YouTube that is made up for this. */

const SONG = 'a-Song_0001';
const [ONE, TWO, THREE] = ['the-list-01', 'the-list-02', 'the-list-03'];
const FOREVER = 'forever-001';
const LIST = 'PLmade-up-for-this';
const REELS: Record<string, Reel> = {
  [SONG]: { title: 'Somebody - A Song (Official Video)', by: 'SomebodyVEVO', seconds: 200.4 },
  [ONE]: { title: 'The First', by: 'Somebody', seconds: 60 },
  [TWO]: { title: 'The Second', by: 'Somebody', seconds: 50 },
  [THREE]: { title: 'The Third', by: 'Somebody', seconds: 40 },
  [FOREVER]: { title: 'Rain, all day long', by: 'The Weather', seconds: 0, live: true },
  'not-allowed': { title: '', by: '', seconds: 0, wrong: 150 },
};
const link = (id: string, more = '') => `https://www.youtube.com/watch?v=${id}${more}`;

const film = (page: Page) => player(page).locator('.film');
const line = (page: Page) => player(page).getByLabel('A link from YouTube');
/** Pastes a link at the player, and puts it on. */
async function brings(page: Page, text: string): Promise<void> {
  await player(page).getByRole('button', { name: 'Paste a link from YouTube' }).click();
  await expect(line(page)).toBeFocused();
  await line(page).fill(text);
  await page.keyboard.press('Enter');
}
/** Waits until the film plays, and the needle is right where the film is. */
const together = (page: Page, id?: string) =>
  expect.poll(() => page.evaluate((id) => {
    const { deck, tube } = window;
    const { down, on, at } = deck.state;
    // Before somebody has asked for a film, there is no YouTube at all.
    const now = (tube as typeof tube | undefined)?.now;
    if (!now || now.state !== 1 || !down || !on || (id && now.id !== id)) return 'not both of them play';
    const track = deck.side!.tracks[deck.disc!.album.sides[deck.disc!.side]!.findIndex((t) => t.film === now.id)];
    if (!track) return 'that film is not on the record';
    // A broadcast is as long as it likes.
    const off = deck.disc!.album.sides[0]![0]!.endless ? 0 : Math.abs(at - track.from - now.at);
    return off < 0.3 ? 'together' : `off by ${off.toFixed(2)}`;
  }, id), { message: 'the film and the needle should be together', timeout: 25_000 * PATIENT }).toBe('together');
const now = (page: Page) => page.evaluate(() => window.tube.now);
/**
 * Presses something on the same sheet as the film. Right after scrolling, Chrome still thinks that the film is where it
 * was before, so that would get the click. Nobody is as quick as that but a test.
 */
async function press(it: Locator): Promise<void> {
  await it.scrollIntoViewIfNeeded();
  await it.page().waitForTimeout(200);
  await it.click();
}
const picks = (page: Page, name: string) => press(player(page).getByRole('radio', { name }));

test('a film becomes a record, but YouTube only hears of it once somebody wants it to', { tag: '@daily' }, async ({ visit }) => {
  const { answers, sent } = youtube(REELS);
  const page = await visit('music/player/', { answers });
  await expect(film(page)).toBeHidden();
  await brings(page, 'a song about a cat');
  await expect(player(page).locator('.paste .says')).toHaveText('That does not lead to a film on YouTube.');
  expect(sent).toEqual([]);
  await line(page).fill(link(SONG));
  await expect(player(page).locator('.paste .says')).toBeEmpty();
  expect(sent).toEqual([]);
  await player(page).getByRole('button', { name: 'Put it on' }).click();
  await together(page, SONG);
  // Nobody knows whose it is before it plays. The name comes from the film, without what is only there to be found.
  await expect(player(page).locator('.on h3')).toHaveText('A Song');
  await expect(player(page).locator('.on p').first()).toHaveText('Somebody');
  await expect(player(page).locator('.tracks')).toContainText('/ 3:21');
  await expect(player(page).locator('.paste')).toBeHidden();
  await expect(player(page).getByRole('link', { name: 'Watch it on YouTube' })).toHaveAttribute('href', link(SONG));
  expect(address(page)).toBe(`/music/player/#youtube=${SONG}`);
  // YouTube wants to know which page it is on, and wants no cookies for it.
  expect(sent).toHaveLength(2);
  expect(sent.map((it) => it.href)).toContain('https://www.youtube.com/iframe_api');
  const embed = sent.find((it) => it.host === 'www.youtube-nocookie.com');
  expect(embed!.searchParams.get('origin')).toBe(new URL(page.url()).origin);
  await expect(film(page).locator('iframe')).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  // Of all the players it may have, it wants to be a large one, with nothing on top of it.
  const { width, height } = (await film(page).locator('iframe').boundingBox())!;
  expect(width).toBeGreaterThanOrEqual(480);
  expect(height).toBeGreaterThanOrEqual(270);
  const covered = await film(page).locator('iframe').evaluate((it) => {
    const { left, right, top, bottom } = it.getBoundingClientRect();
    const all: string[] = [];
    for (const x of [left + 2, (left + right) / 2, right - 2])
      for (const y of [top + 2, (top + bottom) / 2, bottom - 2]) {
        const above = document.elementFromPoint(x, y);
        if (above !== it) all.push(above?.className ?? 'nothing');
      }
    return all;
  });
  expect(covered).toEqual([]);
});

test('whatever somebody does to one of them, the other does as well', async ({ visit }) => {
  const page = await visit('music/player/', { answers: youtube(REELS).answers });
  const it = player(page);
  await brings(page, link(SONG, '&t=1m'));
  await together(page);
  expect((await now(page))!.at).toBeGreaterThan(59.9);
  expect((await now(page))!.at).toBeLessThan(66);

  // The needle goes somewhere else, and the film goes along.
  await page.evaluate(() => window.deck.play(120));
  await expect.poll(async () => (await now(page))!.at).toBeGreaterThan(119);
  await together(page);
  // The film goes somewhere else, and the needle goes along, without a break in the music.
  await page.evaluate(() => {
    window.tube.asked.length = 0;
    window.tube.to(20);
  });
  await expect.poll(async () => (await state(page)).at, { timeout: 15_000 * PATIENT }).toBeLessThan(40);
  await together(page);
  expect(await page.evaluate(() => window.tube.asked)).toEqual([]);

  await press(it.getByRole('button', { name: 'Stop', exact: true }));
  await expect.poll(async () => (await now(page))!.state).toBe(2);
  await press(it.getByRole('button', { name: 'Play', exact: true }));
  await together(page);
  await page.evaluate(() => window.tube.stop());
  await expect(it.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect.poll(async () => (await state(page)).speed).toBe(0);
  await page.evaluate(() => window.tube.press());
  await together(page);
  await press(it.getByRole('button', { name: 'Lift the needle' }));
  await expect.poll(async () => (await now(page))!.state).toBe(2);
  await press(it.getByRole('button', { name: 'Lower the needle' }));
  await together(page);

  await picks(page, '45');
  await expect.poll(async () => (await now(page))!.rate).toBe(1.35);
  await together(page);
  await it.getByLabel('Volume').fill('5');
  await expect.poll(async () => (await now(page))!.volume).toBe(25);
  // There is nothing in the groove that could make a noise.
  expect(await page.evaluate(() => window.deck.loud)).toEqual([0, 0]);
  for (const name of ['Dust in the groove', 'Just as loud in every room', 'A little faster or slower']) await expect(it.getByLabel(name)).toBeHidden();
});

test.describe('after the last note', () => {
  /** The needle goes around a few more times, and then the arm takes its time as well. That is about sixteen seconds. */
  const HOME = { timeout: 40_000 * PATIENT };
  test.describe.configure({ timeout: 90_000 * PATIENT });
  /** Has a short one on, right before its end. */
  const last = async (page: Page, then: string) => {
    await brings(page, link(THREE));
    await together(page);
    // It has no other side.
    await expect(player(page).getByRole('radio', { name: 'Turn it over once' })).toBeHidden();
    await picks(page, then);
    await page.evaluate(() => window.deck.play(38));
    await expect.poll(async () => (await now(page))!.state, { timeout: 15_000 * PATIENT }).toBe(0);
  };

  test('it is quiet, and the arm goes home', async ({ visit }) => {
    const page = await visit('music/player/', { answers: youtube(REELS).answers });
    await last(page, 'Stop');
    await expect.poll(async () => (await state(page)).on, HOME).toBe(false);
    expect(await state(page)).toMatchObject({ playing: false, down: false });
    expect((await now(page))!.state).toBe(0);
  });

  test('or it begins again', async ({ visit }) => {
    const page = await visit('music/player/', { answers: youtube(REELS).answers });
    await last(page, 'Go on and on');
    await expect.poll(async () => { const it = (await now(page))!; return it.state === 1 && it.at < 10; }, HOME).toBe(true);
    await together(page);
  });
});

test('a list goes on by itself, one record after the other', async ({ visit }) => {
  const { answers, sent } = youtube(REELS, { [LIST]: [ONE, TWO, THREE] });
  const page = await visit('music/player/', { answers });
  const it = player(page);
  const number = it.locator('.side span');
  await brings(page, `https://www.youtube.com/playlist?list=${LIST}`);
  await together(page, ONE);
  await expect(number).toHaveText('Number 1 of 3 on the list');
  await press(it.getByRole('button', { name: 'The next one' }));
  await together(page, TWO);
  await expect(it.locator('.on h3')).toHaveText('The Second');
  await expect(number).toHaveText('Number 2 of 3 on the list');
  // Nobody has to do anything for the next one.
  await page.evaluate(() => window.deck.play(47));
  await together(page, THREE);
  await expect(number).toHaveText('Number 3 of 3 on the list');
  // It has been the same player all the time, so nothing had to be asked for again.
  expect(sent).toHaveLength(2);
});

test('the next one comes, even if the cover of the one before is still being printed', async ({ visit, page }) => {
  // On a slow computer that takes a while. And whoever is quicker than that does not have to wait for it.
  await page.addInitScript(() => {
    const print = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...how) { setTimeout(() => print.apply(this, how), 1500); };
  });
  await visit('music/player/', { answers: youtube(REELS, { [LIST]: [ONE, TWO, THREE] }).answers });
  await brings(page, link(ONE, `&list=${LIST}`));
  await together(page, ONE);
  await press(player(page).getByRole('button', { name: 'The next one' }));
  await expect.poll(async () => (await now(page))?.id).toBe(TWO);
  await press(player(page).getByRole('button', { name: 'The next one' }));
  await together(page, THREE);
  await expect(player(page).locator('.on h3')).toHaveText('The Third');
});

test('a list stops after the last note, for whoever likes it quiet', async ({ visit }) => {
  const page = await visit('music/player/', { answers: youtube(REELS, { [LIST]: [ONE, TWO, THREE] }).answers });
  await brings(page, link(ONE, `&list=${LIST}`));
  await together(page, ONE);
  await picks(page, 'Stop');
  await page.evaluate(() => window.deck.play(57));
  await expect(player(page).locator('.on h3')).toHaveText('The Second', { timeout: 15_000 * PATIENT });
  await expect.poll(async () => (await now(page))!.state).toBe(2);
  await expect.poll(async () => { const s = await state(page); return s.on || s.down; }, { timeout: 15_000 * PATIENT }).toBe(false);
  // The next one is there, for whoever wants it after all.
  await press(player(page).getByRole('button', { name: 'Play', exact: true }));
  await together(page, TWO);
});

test('a broadcast never ends, so nobody says how long it is', async ({ visit }) => {
  const page = await visit('music/player/', { answers: youtube(REELS).answers });
  await brings(page, `https://youtu.be/${FOREVER}`);
  await together(page);
  await expect(player(page).locator('.tracks .time')).toHaveText('live');
  await expect(player(page).locator('.on p').first()).toHaveText('The Weather');
  await expect.poll(async () => (await state(page)).at).toBeGreaterThan(0.5);
  expect((await state(page)).at).toBeLessThan(20);
});

test('nobody hears a film without seeing it', async ({ visit }) => {
  const page = await visit('music/player/', { answers: youtube(REELS).answers });
  await brings(page, link(SONG));
  await together(page);
  await page.keyboard.press('Escape');
  await land(page, 'music');
  await expect.poll(async () => (await now(page))!.state).toBe(2);
  // The label leads back to it, but it cannot start it.
  const label = page.locator('.corner .playing');
  await expect(label).toBeVisible();
  await expect(label.getByRole('button')).toHaveCount(0);
  const { at } = (await now(page))!;
  await label.getByRole('link').click();
  await land(page, 'music/player');
  await press(player(page).getByRole('button', { name: 'Play', exact: true }));
  await together(page);
  expect((await now(page))!.at - at).toBeLessThan(8);
});

test('somebody who goes away before it is there does not hear it either', async ({ visit }) => {
  const { answers } = youtube(REELS);
  let let_: () => void = () => {};
  const page = await visit('music/player/', { answers });
  // YouTube takes its time.
  await page.route('https://www.youtube.com/iframe_api', async (route) => {
    await new Promise<void>((done) => (let_ = done));
    await route.fallback();
  });
  await brings(page, link(SONG));
  await expect(says(player(page))).toHaveText('Asking YouTube for it…');
  await page.keyboard.press('Escape');
  await land(page, 'music');
  let_();
  await page.waitForTimeout(1200);
  expect(await state(page)).toMatchObject({ playing: false, on: false });
  expect((await state(page)).album).not.toBe('youtube');
  await expect(film(page).locator('iframe')).toHaveCount(0);
});

test('an address with a film in it waits until somebody says yes', async ({ visit }) => {
  const { answers, sent } = youtube(REELS);
  const page = await visit('music/player/', { answers, hash: `youtube=${SONG}&t=90` });
  await expect(line(page)).toHaveValue(link(SONG, '&t=90s'));
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);
  await player(page).getByRole('button', { name: 'Put it on' }).click();
  await together(page);
  expect((await now(page))!.at).toBeGreaterThan(89.9);
});

test('a link can be pasted anywhere, and dropped as well', async ({ visit }) => {
  const { answers, sent } = youtube(REELS);
  const page = await visit('music/player/', { answers });
  const gets = (kind: 'paste' | 'drop', text: string) =>
    page.evaluate(([kind, text]) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      if (kind === 'drop') data.setData('text/uri-list', text);
      const how = { bubbles: true, cancelable: true };
      // Firefox can make both of them, but forgets what was on the clipboard.
      document.body.dispatchEvent(kind === 'paste' ? Object.defineProperty(new ClipboardEvent('paste', how), 'clipboardData', { value: data }) : new DragEvent('drop', { dataTransfer: data, ...how }));
    }, [kind, text] as const);
  await gets('paste', 'Nothing in here');
  await expect(player(page).locator('.paste')).toBeHidden();
  await gets('paste', `Listen to this: https://youtu.be/${SONG}?si=abc`);
  await expect(line(page)).toHaveValue(link(SONG));
  await gets('drop', link(ONE));
  await expect(line(page)).toHaveValue(link(ONE));

  // At the crate it goes into the white sleeve, and from there to the player.
  await press(player(page).getByRole('link', { name: 'Pick another record' }));
  await land(page, 'music/records');
  await expect(records(page).getByLabel('A link from YouTube')).toBeHidden();
  await gets('paste', link(SONG));
  await expect(records(page).locator('.chosen h3')).toHaveText('White Label');
  await expect(records(page).getByLabel('A link from YouTube')).toHaveValue(link(SONG));
  expect(sent).toEqual([]);
  await records(page).getByRole('button', { name: 'Put it on' }).click();
  await land(page, 'music/player');
  await together(page, SONG);
  // Now it is a record like any other.
  await press(player(page).getByRole('link', { name: 'Pick another record' }));
  await land(page, 'music/records');
  await expect(records(page).locator('.covers li').last().locator('b')).toHaveText('A Song');
});

test('it says so when YouTube does not play it, and the last record stays', async ({ visit }) => {
  const page = await visit('music/player/', { answers: youtube(REELS).answers });
  const before = (await state(page)).album;
  const sorry = player(page).locator('.paste .says');
  await brings(page, link('not-allowed'));
  await expect(sorry).toContainText('That film is gone, or whoever made it only wants it to be played on YouTube itself.');
  await expect(sorry.getByRole('link')).toHaveAttribute('href', link('not-allowed'));
  await expect(film(page)).toBeHidden();
  await line(page).fill(link('nobody-here'));
  await page.keyboard.press('Enter');
  await expect(sorry).toContainText('There is no film behind that link.');
  expect((await state(page)).album).toBe(before);
  // The next one is fine.
  await line(page).fill(link(SONG));
  await page.keyboard.press('Enter');
  await together(page);
  await expect(says(player(page))).toBeEmpty();
});

test('it says so when there is no way to YouTube, and tries again', async ({ visit }) => {
  const { answers } = youtube(REELS);
  let open = false;
  const page = await visit('music/player/', { answers: { ...answers, 'www.youtube.com': (url) => (open ? answers['www.youtube.com']!(url) : null) }, fine: SILENCE });
  await brings(page, link(SONG));
  await expect(player(page).locator('.paste .says')).toContainText('YouTube does not answer.');
  open = true;
  await player(page).getByRole('button', { name: 'Put it on' }).click();
  await together(page);
});

test('some browsers want somebody to press Play in the film itself', async ({ visit }) => {
  const page = await visit('music/player/', { answers: youtube(REELS, {}, true).answers });
  await brings(page, link(SONG));
  await expect(says(player(page))).toHaveText(/^Now press Play in the film itself/, { timeout: 15_000 * PATIENT });
  await page.evaluate(() => window.tube.press());
  await together(page);
  await expect(says(player(page))).toBeEmpty();
  // It has waited for them, so nothing is missing.
  expect((await now(page))!.at).toBeLessThan(5);
});

test('with another record on, nothing of YouTube’s is left', async ({ visit }) => {
  const page = await visit('music/records/', { answers: youtube(REELS).answers });
  await records(page).locator('.covers a').last().click();
  await records(page).getByLabel('A link from YouTube').fill(link(SONG));
  await page.keyboard.press('Enter');
  await land(page, 'music/player');
  await together(page);
  await press(player(page).getByRole('link', { name: 'Pick another record' }));
  await land(page, 'music/records');
  await records(page).locator('.drop.slim input').setInputFiles([tone('a.wav', { seconds: 30 })]);
  await expect(records(page).locator('.chosen h3')).toHaveText('a');
  await records(page).getByRole('link', { name: 'Put it on' }).click();
  await land(page, 'music/player');
  await plays(page);
  await expect(film(page).locator('iframe')).toHaveCount(0);
  await expect(film(page)).toBeHidden();
  expect(address(page)).toBe('/music/player/');
  // And there is a sound again, one of our own.
  await expect.poll(() => page.evaluate(() => Math.max(...window.deck.loud)), { timeout: 15_000 * PATIENT }).toBeGreaterThan(0.004);
  for (const name of ['Dust in the groove', 'Just as loud in every room', 'A little faster or slower']) await expect(player(page).getByLabel(name)).toBeVisible();
});

test.describe('every record that YouTube plays', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  for (const { id, title, sides, speed } of FILMED)
    for (const [i, tracks] of sides.entries())
      test(`${title}, side ${i + 1}`, async ({ visit }) => {
        const reels = Object.fromEntries(sides.flat().map((t) => [t.youtube!, { title: t.title, by: 'Somebody', seconds: t.seconds }]));
        const { answers, sent } = youtube(reels);
        const page = await visit('music/player/', { answers, hash: id });
        const it = player(page);
        await expect(it.locator('.on h3')).toHaveText(title);
        await expect(film(page)).toBeVisible();
        if (i) await press(it.getByRole('button', { name: 'Turn it over' }));
        await expect(it.locator('.tracks li span:first-child')).toHaveText(tracks.map((t) => t.title));
        expect(sent).toEqual([]);
        for (const [k, track] of tracks.entries()) {
          await press(it.locator('.tracks button').nth(k));
          await together(page, track.youtube);
          await expect(it.locator('.tracks li').nth(k).locator('button')).toHaveAttribute('aria-current', 'true');
        }
        expect((await state(page)).rpm).toBe(speed);
        if (tracks.length < 2) return;
        // One comes after the other, without anybody doing anything.
        await page.evaluate(() => window.deck.play(window.deck.side!.tracks[0]!.to - 2));
        await together(page, tracks[0]!.youtube);
        await together(page, tracks[1]!.youtube);
      });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('a film is as wide as the sheet, and can be seen when it starts', async ({ visit }) => {
    const page = await visit('music/player/', { answers: youtube(REELS).answers });
    await brings(page, link(SONG));
    await together(page);
    const { x, width, height } = (await film(page).locator('iframe').boundingBox())!;
    expect(height).toBeGreaterThanOrEqual(200);
    expect(width).toBeGreaterThan(330);
    expect(x).toBeGreaterThan(0);
    // Somebody has read on, and starts it from down there.
    const it = player(page);
    await press(it.getByRole('button', { name: 'Stop', exact: true }));
    await it.evaluate((place) => place.scrollTo(0, 9999));
    await expect(film(page)).not.toBeInViewport({ ratio: 0.5 });
    await page.evaluate(() => window.deck.play());
    await together(page);
    await expect(film(page)).toBeInViewport({ ratio: 0.7 });
  });
});
