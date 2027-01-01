import type { Locator, Page } from '@playwright/test';
import { hear, level, listen, note } from './ear';
import { text, tone } from './files';
import { address, drag, expect, land, settled, PATIENT, swipe, test } from './kit';
import { HEARD, player, plays, puts, RECORDS, records, says, sings, state } from './turntable';

/** Where something is, by what it says when a mouse is above it: somewhere in the middle of it. And how much of it lies below something else. */
const find = (layer: Locator, says: string) =>
  layer.evaluate((layer: HTMLElement, says) => {
    const all: { x: number; y: number }[] = [];
    let hidden = 0;
    for (let y = 5; y < innerHeight; y += 5)
      for (let x = 5; x < innerWidth; x += 5) {
        layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse' }));
        if (layer.title !== says) continue;
        all.push({ x, y });
        if (document.elementFromPoint(x, y) !== layer) hidden++;
      }
    if (!all.length) throw new Error(`Nothing here says "${says}"`);
    const [mx, my] = [all.reduce((n, p) => n + p.x, 0) / all.length, all.reduce((n, p) => n + p.y, 0) / all.length];
    return { ...all.reduce((a, b) => (Math.hypot(a.x - mx, a.y - my) <= Math.hypot(b.x - mx, b.y - my) ? a : b)), hidden };
  }, says);
/** Takes hold of something, and moves it so many pixels. */
const pull = (page: Page, from: { x: number; y: number }, dx: number, dy: number, act?: () => Promise<unknown>) => drag(page, from, { x: from.x + dx, y: from.y + dy }, act);

test.describe('what comes out of the loudspeakers', { tag: '@heard' }, () => {
  test.beforeEach(({ page }) => listen(page));

  test('is what is on the record, at the speed somebody has chosen', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, tone('a.wav', { seconds: 90, loud: 0.3 }));
    const it = player(page);
    const slide = it.getByLabel('A little faster or slower');
    /** Listens once it goes as fast as it should. */
    const sounds = async (rpm: 33 | 45, pitch: number) => {
      await expect.poll(async () => { const s = await state(page); return [s.rpm, s.pitch]; }).toEqual([rpm, pitch]);
      await sings(page);
      return hear(page, 1);
    };
    const at33 = await sounds(33, 0);
    expect(Math.abs(note(at33) / 440 - 1)).toBeLessThan(0.004);
    // A record for 33 that goes at 45 is higher by exactly that much.
    await it.getByRole('radio', { name: '45' }).check();
    expect(Math.abs(note(await sounds(45, 0)) / (440 * 1.35) - 1)).toBeLessThan(0.004);
    await expect(says(it)).toHaveText('This one is made for 33⅓.');
    await it.getByRole('radio', { name: '33⅓' }).check();
    for (const by of [8, -8]) {
      await slide.fill(String(by));
      expect(Math.abs(note(await sounds(33, by)) / (440 * (1 + by / 100)) - 1)).toBeLessThan(0.004);
    }
    await slide.fill('0');
    // Half as far on the knob is a quarter of the way: 12 decibels.
    await it.getByLabel('Volume').fill('3.5');
    await page.waitForTimeout(300);
    expect(level(at33) - level(await sounds(33, 0))).toBeCloseTo(12, 0);
    await it.getByLabel('Volume').fill('0');
    await page.waitForTimeout(300);
    expect(level(await sounds(33, 0))).toBeLessThan(-80);
  });

  test('stops with the needle, with the hand, and with the motor', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, tone('a.wav', { seconds: 90, loud: 0.3 }));
    const it = player(page);
    await sings(page);
    const loud = level(await hear(page, 0.6));
    await it.getByRole('button', { name: 'Lift the needle' }).click();
    await page.waitForTimeout(500);
    expect((await state(page)).on).toBe(true);
    expect(level(await hear(page, 0.6))).toBeLessThan(loud - 50);
    await it.getByRole('button', { name: 'Lower the needle' }).click();
    await sings(page);
    expect(Math.abs(level(await hear(page, 0.6)) - loud)).toBeLessThan(1);
    // Under a hand the record stands still, whatever the motor thinks of it.
    const hand = await find(it.locator('.touch'), 'Hold the record, or turn it by hand');
    await page.mouse.move(hand.x, hand.y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    expect(level(await hear(page, 0.6))).toBeLessThan(loud - 45);
    await page.mouse.up();
    await sings(page);
    expect(Math.abs(note(await hear(page, 0.6)) / 440 - 1)).toBeLessThan(0.006);
    // Without the motor the music goes down, in both ways.
    const sinks = await hear(page, 1.2, () => it.getByRole('button', { name: 'Stop', exact: true }).click());
    const end = { ...sinks, data: sinks.data.subarray(-Math.round(sinks.rate * 0.25)) };
    expect(note(end, 60, 1000)).toBeLessThan(400);
    await page.waitForTimeout(1500);
    expect(level(await hear(page, 0.6))).toBeLessThan(loud - 50);
  });

  test('has dust in it, unless somebody has wiped it off', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, tone('nothing.wav', { seconds: 60, loud: 0 }));
    await sings(page);
    expect(level(await hear(page, 2.5))).toBeGreaterThan(-75);
    await player(page).getByLabel('Dust in the groove').uncheck();
    await page.waitForTimeout(300);
    expect(level(await hear(page, 1.5))).toBeLessThan(-85);
  });

  test('is softer in the other rooms, unless somebody wants it everywhere', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, tone('a.wav', { seconds: 120, loud: 0.3 }));
    await sings(page);
    const here = level(await hear(page, 0.8));
    const there = async (room: string) => {
      await page.evaluate((room) => window.casa.go(room), room);
      await land(page, room);
      await page.waitForTimeout(500);
      const it = await hear(page, 0.8);
      expect(Math.abs(note(it) / 440 - 1)).toBeLessThan(0.004);
      return level(it) - here;
    };
    expect(await there('music')).toBeCloseTo(0, 0);
    expect(await there('')).toBeCloseTo(-4.7, 0);
    expect(await there('workshop')).toBeCloseTo(-7.5, 0);
    await page.evaluate(() => window.casa.go('music/player'));
    await land(page, 'music/player');
    await player(page).getByLabel('Just as loud in every room').check();
    expect(await there('gym')).toBeCloseTo(0, 0);
  });
});

test.describe('the record player', () => {
  test('does what a hand on it does', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('music/player/');
    const it = player(page);
    const at = (says: string) => find(it.locator('.touch'), says);
    const press = async (says: string) => {
      const { x, y } = await at(says);
      await page.mouse.click(x, y);
    };
    await press('Start or stop');
    await plays(page);
    await expect(it.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    await press('45 turns a minute');
    await expect(it.getByRole('radio', { name: '45' })).toBeChecked();
    await press('33⅓ turns a minute');
    await expect(it.getByRole('radio', { name: '33⅓' })).toBeChecked();

    // The needle goes where somebody takes it, and the music goes on from there.
    const before = (await state(page)).at;
    await pull(page, await at('Take the needle somewhere else'), -36, 0);
    await plays(page);
    expect((await state(page)).at).toBeGreaterThan(before + 25);
    await expect(it.locator('.tracks .now .time')).toHaveText(/^[1-9]:\d\d \/ /);

    // Round and round, forwards and backwards.
    await press('Start or stop');
    await expect.poll(async () => (await state(page)).speed).toBe(0);
    const [middle, still] = [await at('Hold the record, or turn it by hand'), await state(page)];
    await pull(page, { x: middle.x, y: middle.y + 60 }, 90, -20);
    expect(Math.abs((await state(page)).record - still.record)).toBeGreaterThan(0.05);

    await pull(page, await at('Volume'), 0, -38);
    await expect.poll(() => page.evaluate(() => window.deck.volume)).toBeCloseTo(0.9, 1);
    await pull(page, await at('A little slower or faster'), 0, 30);
    await expect.poll(async () => Math.abs((await state(page)).pitch)).toBeGreaterThan(1);
    const slide = await at('A little slower or faster');
    await page.mouse.dblclick(slide.x, slide.y);
    await expect.poll(async () => (await state(page)).pitch).toBe(0);

    expect((await state(page)).down).toBe(true);
    await press('Lift or lower the needle');
    await expect.poll(async () => (await state(page)).down).toBe(false);
    await press('Pick another record');
    await land(page, 'music/records');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    test('has everything where a finger can get at it', { tag: '@core' }, async ({ visit }) => {
      const page = await visit('music/player/');
      const it = player(page);
      const layer = it.locator('.touch');
      const reach = async (size: string) => {
        for (const what of ['Volume', 'Take the needle somewhere else', 'Hold the record, or turn it by hand', 'Start or stop', '33⅓ turns a minute', '45 turns a minute', 'Lift or lower the needle', 'A little slower or faster']) {
          // The way back, its shadow or the sheet could lie on top of it.
          expect((await find(layer, what)).hidden, `${what}, ${size}`).toBe(0);
        }
      };
      await reach('390 by 664');
      const { x, y } = await find(layer, 'Start or stop');
      await page.touchscreen.tap(x, y);
      await plays(page);
      for (const [width, height] of [[320, 568], [768, 1024]] as const) {
        await page.setViewportSize({ width, height });
        // Firefox only tells the house about that with the next picture. Until then, everything is still where it was.
        await expect.poll(() => page.evaluate(() => [window.casa.width, window.casa.height])).toEqual([width, height]);
        await settled(page);
        await reach(`${width} by ${height}`);
      }
    });

    // A mouse would not do. Firefox does not pass it on to a page that believes it is on a phone.
    test('a finger on the knob turns it, and does not move the page', async ({ visit, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chrome lends its fingers to a test.');
      const page = await visit('music/player/');
      const volume = () => page.evaluate(() => window.deck.volume);
      /** How far down somebody is. It is the room that moves, and not the window. */
      const down = () => page.locator('.here').evaluate((room) => room.scrollTop);
      const knob = await find(player(page).locator('.touch'), 'Volume');
      const before = await volume();
      await swipe(page, knob, { x: knob.x, y: knob.y - 38 });
      expect(await volume()).toBeCloseTo(before + 0.2, 1);
      await swipe(page, knob, { x: knob.x, y: knob.y + 250 });
      expect(await volume()).toBe(0);
      await swipe(page, knob, { x: knob.x, y: knob.y - 100 });
      expect(await volume()).toBeGreaterThan(0.4);
      expect(await down()).toBe(0);
      // Next to the player, the same finger moves the page.
      await swipe(page, { x: 195, y: 600 }, { x: 195, y: 350 });
      await expect.poll(down).toBeGreaterThan(100);
    });
  });

  test('listens to the space bar', async ({ visit }) => {
    const page = await visit('music/player/');
    await page.keyboard.press('Space');
    await plays(page);
    await page.keyboard.press('Space');
    await expect.poll(async () => (await state(page)).speed).toBe(0);
    // It stops where it is, and goes on from there.
    const { at, down } = await state(page);
    expect(down).toBe(true);
    await page.keyboard.press('Space');
    await plays(page);
    expect((await state(page)).at).toBeGreaterThan(at);
  });

  test('remembers what is on it, and how somebody likes it', async ({ visit }) => {
    const page = await visit('music/player/', { hash: RECORDS[1]!.id });
    const it = player(page);
    await expect(it.locator('.on h3')).toHaveText(RECORDS[1]!.title);
    // It is on, but nobody has asked for music.
    expect((await state(page)).playing).toBe(false);
    await it.getByRole('button', { name: 'Turn it over' }).click();
    await expect(it.locator('.side')).toContainText('Side B');
    await expect(it.locator('.tracks')).toContainText(RECORDS[1]!.sides[1]![0]!.title);
    await it.getByLabel('Volume').fill('4');
    await it.getByLabel('Dust in the groove').uncheck();
    await it.getByRole('radio', { name: 'Go on and on' }).check();
    await page.goto('/music/player/');
    await expect(it.locator('.on h3')).toHaveText(RECORDS[1]!.title);
    await expect(it.locator('.side')).toContainText('Side B');
    await expect(it.getByLabel('Volume')).toHaveValue('4');
    await expect(it.getByLabel('Dust in the groove')).not.toBeChecked();
    await expect(it.getByRole('radio', { name: 'Go on and on' })).toBeChecked();
  });

  test('says so when the music does not arrive, and tries again', async ({ visit, page }) => {
    await page.route(/\.mp3$/, (route) => route.abort());
    // Firefox does not tell a test what the house has written down there, only that there is something.
    await visit('music/player/', { fine: /ERR_FAILED|fetch|Load failed|JSHandle@object/i });
    const it = player(page);
    await it.getByRole('button', { name: 'Play', exact: true }).click();
    // It asks a few times, and the needle waits up there for the first note.
    await expect(says(it)).toHaveText('Waiting for the music…');
    expect((await state(page)).down).toBe(false);
    await expect(says(it)).toContainText('The music did not arrive. Are you online?', { timeout: 20_000 * PATIENT });
    // The motor hears of it right away, but it only says so with the next picture.
    await expect.poll(async () => (await state(page)).on).toBe(false);
    await page.unroute(/\.mp3$/);
    await it.getByRole('button', { name: 'Play', exact: true }).click();
    await plays(page);
    await expect(says(it)).toBeEmpty();
  });

  test('turns without a loudspeaker as well, and can be heard as soon as there is one', async ({ visit, page }) => {
    // Firefox does it like this on a computer that has none: it never begins, and it never says why.
    await page.addInitScript(() => {
      const { AudioContext } = window;
      window.AudioContext = class extends AudioContext {
        constructor(how?: AudioContextOptions) {
          super(how);
          void super.suspend();
          Object.assign(window, { plug: () => super.resume() });
        }
        resume(): Promise<void> {
          return new Promise(() => {});
        }
      };
    });
    await visit('music/player/');
    const it = player(page);
    await it.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(says(it)).toHaveText('Waiting for the music…');
    expect((await state(page)).down).toBe(false);
    await expect(says(it)).toHaveText('I cannot find a loudspeaker here. It turns, but you will not hear it.', { timeout: 15_000 * PATIENT });
    await plays(page);
    const { at } = await state(page);
    expect(await page.evaluate(() => window.deck.loud)).toEqual([0, 0]);
    await page.evaluate(() => (window as unknown as { plug(): void }).plug());
    await expect(says(it)).toBeEmpty();
    await expect.poll(() => page.evaluate(() => Math.max(...window.deck.loud))).toBeGreaterThan(0.001);
    await plays(page);
    expect((await state(page)).at).toBeGreaterThan(at);
  });

  test('does not fall asleep before it has heard everything', async ({ visit }) => {
    const page = await visit('music/player/');
    const it = player(page);
    await it.getByRole('button', { name: 'Play', exact: true }).click();
    await plays(page);
    await it.getByRole('button', { name: 'Stop', exact: true }).click();
    const asleep = () => page.evaluate(() => !(window.deck as unknown as { live: boolean }).live);
    // On a busy computer, the sound thread may take its time to answer. Here it takes longer than the record player stays awake.
    await page.evaluate(() => {
      const deck = window.deck as unknown as { hear(answer: unknown): void };
      const hear = deck.hear.bind(deck);
      deck.hear = (answer) => void setTimeout(() => hear(answer), 3000);
    });
    await expect.poll(async () => (await state(page)).speed).toBe(0);
    await page.evaluate(() => window.deck.do({ do: 'pitch', pitch: 5 }));
    expect(await asleep()).toBe(false);
    await expect.poll(asleep, { timeout: 20_000 * PATIENT }).toBe(true);
    expect((await state(page)).pitch).toBe(5);
    // What it has said before that is still on its way when somebody presses Play again.
    await it.getByRole('button', { name: 'Play', exact: true }).click();
    await plays(page);
    await it.getByRole('button', { name: 'Stop', exact: true }).click();
    // And something may happen in the very last moment.
    await page.evaluate(() => {
      const deck = window.deck as unknown as { sleep(): void };
      const sleep = deck.sleep.bind(deck);
      deck.sleep = () => {
        window.deck.do({ do: 'pitch', pitch: -3 });
        sleep();
      };
    });
    await expect.poll(asleep, { timeout: 20_000 * PATIENT }).toBe(true);
    expect((await state(page)).pitch).toBe(-3);
  });

  test('goes on when somebody leaves the room, and a label says so', async ({ visit }) => {
    const page = await visit('music/player/');
    const label = page.getByRole('group', { name: 'Now playing' });
    await player(page).getByRole('button', { name: 'Play', exact: true }).click();
    await plays(page);
    await expect(label).toBeHidden();
    await page.keyboard.press('Escape');
    await land(page, 'music');
    await page.keyboard.press('Escape');
    await land(page, '');
    const on = RECORDS.find(({ id }) => id === 'quiet-please')!;
    await expect(label.getByRole('link')).toHaveAccessibleName(`${on.sides[0]![0]!.title}, from ${on.title}, ${on.artist}. To the record player`);
    await label.getByRole('button', { name: 'Stop' }).click();
    await expect.poll(async () => (await state(page)).speed).toBe(0);
    await label.getByRole('button', { name: 'Play' }).click();
    await plays(page);
    await label.getByRole('link').click();
    await land(page, 'music/player');
    expect((await state(page)).playing).toBe(true);
  });
});

test.describe('after the last note', () => {
  // Without the flying, a record is turned over at once.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  const both = [tone('1.wav', { seconds: 4, rate: 8000 }), tone('2.wav', { seconds: 4, rate: 8000 })];
  /** Puts the needle into the last groove. */
  const last = async (page: Page) => {
    await plays(page);
    await page.evaluate(() => window.deck.play(window.deck.side!.out - 0.5));
  };
  const begins = async (page: Page, side: number) => {
    await expect.poll(async () => (await state(page)).side, { timeout: 20_000 * PATIENT }).toBe(side);
    await plays(page);
    expect((await state(page)).at).toBeLessThan(4);
  };

  test('the record is turned over, but only once', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, ...both);
    await last(page);
    await begins(page, 1);
    await last(page);
    await expect.poll(async () => (await state(page)).on, { timeout: 20_000 * PATIENT }).toBe(false);
    expect(await state(page)).toMatchObject({ side: 1, playing: false, down: false });
  });

  test('it can stop right there', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, ...both);
    await player(page).getByRole('radio', { name: 'Stop' }).check();
    await last(page);
    await expect.poll(async () => (await state(page)).on, { timeout: 20_000 * PATIENT }).toBe(false);
    expect(await state(page)).toMatchObject({ side: 0, playing: false, down: false });
  });

  test('it can go on and on, even while nobody looks', async ({ visit }) => {
    const page = await visit('music/records/');
    await puts(page, ...both);
    await player(page).getByRole('radio', { name: 'Go on and on' }).check();
    await plays(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await last(page);
    await begins(page, 1);
    await last(page);
    await begins(page, 0);
  });
});

test.describe('every record in the house can be heard', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  for (const { id, title, sides, speed } of HEARD)
    test(title, async ({ visit }) => {
      const page = await visit('music/player/', { hash: id });
      const it = player(page);
      await expect(it.locator('.on h3')).toHaveText(title);
      for (const [i, tracks] of sides.entries()) {
        if (i) await it.getByRole('button', { name: 'Turn it over' }).click();
        await expect(it.locator('.tracks li span:first-child')).toHaveText(tracks.map((t) => t.title));
        for (const [k, track] of tracks.entries()) {
          await it.locator('.tracks button').nth(k).click();
          await expect(it.locator('.tracks li').nth(k).locator('button')).toHaveAttribute('aria-current', 'true');
          await plays(page);
          expect((await state(page)).rpm).toBe(speed);
          // The needle hears it, whether the loudspeakers are on or not.
          await expect.poll(() => page.evaluate(() => Math.max(...window.deck.loud)), { message: `${track.title} should make a sound`, timeout: 15_000 * PATIENT, intervals: [50] }).toBeGreaterThan(0.004);
        }
      }
      await expect(says(it)).toBeEmpty();
    });
});

test.describe('the crate', () => {
  const chosen = (page: Page) => records(page).locator('.chosen h3');
  /** Three that stand behind each other. The first and the last of them have their music here. */
  const at = RECORDS.findIndex((it, i) => HEARD.includes(it) && HEARD.includes(RECORDS[i + 2]!));
  const [first, second, third] = RECORDS.slice(at) as [(typeof RECORDS)[0], (typeof RECORDS)[0], (typeof RECORDS)[0]];

  test('has every record in it, and one white sleeve', async ({ visit }) => {
    const page = await visit('music/records/');
    const it = records(page);
    await expect(it.locator('.covers b')).toHaveText([...RECORDS.map((r) => r.title), 'White Label']);
    // There and back again, with the buttons.
    await it.locator('.covers a').first().click();
    await expect(chosen(page)).toHaveText(RECORDS[0]!.title);
    await expect(it.getByRole('button', { name: 'The one before' })).toBeDisabled();
    for (const { title } of [...RECORDS.slice(1), { title: 'White Label' }]) {
      await it.getByRole('button', { name: 'The next one' }).click();
      await expect(chosen(page)).toHaveText(title);
    }
    await expect(it.getByRole('button', { name: 'The next one' })).toBeDisabled();
    await expect(it.getByText('Choose some music')).toBeVisible();
  });

  test('can be searched with the keys, and Enter puts a record on', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('music/records/');
    await records(page).locator('.covers a').nth(at).click();
    await page.locator('.here h2').focus();
    await page.keyboard.press('ArrowRight');
    await expect(chosen(page)).toHaveText(second.title);
    await page.keyboard.press('ArrowLeft');
    await expect(chosen(page)).toHaveText(first.title);
    await page.keyboard.press('Enter');
    await land(page, 'music/player');
    await plays(page);
    expect(await state(page)).toMatchObject({ album: first.id, side: 0 });
    // Back at the crate, there is a gap where it was.
    await player(page).getByRole('link', { name: 'Pick another record' }).click();
    await land(page, 'music/records');
    await expect(chosen(page)).not.toHaveText(first.title);
    await records(page).locator('.covers a').nth(at).click();
    await expect(records(page).getByRole('link', { name: 'It is on the player' })).toBeVisible();
  });

  test('can be searched with a mouse', async ({ visit }) => {
    const page = await visit('music/records/');
    const layer = records(page).locator('.touch');
    await records(page).locator('.covers a').nth(at).click();
    await page.waitForTimeout(900);
    const front = await find(layer, 'Put it on');
    await page.mouse.move(front.x, front.y);
    await page.mouse.wheel(0, 60);
    await expect(chosen(page)).toHaveText(second.title);
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, -60);
    await expect(chosen(page)).toHaveText(first.title);
    await page.waitForTimeout(700);
    // Whoever pulls one towards them sees the next one.
    await pull(page, front, 0, 80);
    await expect(chosen(page)).toHaveText(second.title);
    await page.waitForTimeout(900);
    // A corner of another one is enough to touch it.
    const behind = await find(layer, third.title);
    await page.mouse.click(behind.x, behind.y);
    await expect(chosen(page)).toHaveText(third.title);
    await page.waitForTimeout(900);
    const it = await find(layer, 'Put it on');
    await page.mouse.click(it.x, it.y);
    await land(page, 'music/player');
    expect((await state(page)).album).toBe(third.id);
  });

  // Safari says it can read a FLAC, and then it cannot. Here nobody can read any sound a piece at a time.
  test('plays it even if the browser has promised too much', async ({ visit, page }) => {
    await page.addInitScript(() => {
      AudioDecoder.prototype.decode = () => {
        throw new DOMException('Decoding failed', 'EncodingError');
      };
    });
    await visit('music/records/');
    await records(page).getByRole('link', { name: 'Put it on' }).click();
    await land(page, 'music/player');
    await plays(page);
  });

  test('has room for what somebody brings along, and keeps it to itself', async ({ visit, page }) => {
    const sent: string[] = [];
    page.on('request', (r) => r.method() !== 'GET' && sent.push(`${r.method()} ${r.url()}`));
    await visit('music/records/');
    const it = records(page);
    const album = { IART: 'Somebody', IPRD: 'Two Notes', ICRD: '1999' };
    const files = [
      tone('later.wav', { seconds: 3, rate: 8000, tags: { ...album, INAM: 'The second', ITRK: '2' } }),
      tone('first.wav', { seconds: 4, rate: 8000, tags: { ...album, INAM: 'The first', ITRK: '1' } }),
      text('words.txt', 'La la la'),
    ];
    await it.locator('.drop:not(.slim) input').setInputFiles(files);
    await expect(chosen(page)).toHaveText('Two Notes');
    await expect(it.locator('.chosen .by')).toHaveText('Somebody, 1999');
    await expect(it.locator('.chosen .sides li')).toHaveText([/Side A\s*The first\s*0:04/, /Side B\s*The second\s*0:03/]);
    await expect(says(it)).toHaveText('There is no music in words.txt, or it is a kind this browser cannot play.');
    // It gets a sleeve of its own.
    await expect(it.locator('.covers li').last().locator('b')).toHaveText('Two Notes');
    await expect(it.locator('.covers .white')).toHaveAttribute('style', /blob:/);
    await it.getByRole('link', { name: 'Put it on' }).click();
    await land(page, 'music/player');
    await plays(page);
    await expect(player(page).locator('.on')).toContainText('Two Notes');
    expect(sent).toEqual([]);
    // Nobody else can open it, so it has no address either.
    expect(address(page)).toBe('/music/player/');
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('one swipe is one record', async ({ visit, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome lends its fingers to a test.');
    const page = await visit('music/records/');
    const it = records(page);
    const before = await it.locator('.chosen h3').textContent();
    await swipe(page, { x: 265, y: 220 }, { x: 125, y: 220 });
    await expect(it.locator('.chosen h3')).not.toHaveText(before!);
    await page.waitForTimeout(900);
    await swipe(page, { x: 125, y: 220 }, { x: 265, y: 220 });
    await expect(it.locator('.chosen h3')).toHaveText(before!);
    // A finger on the cover puts it on.
    await page.waitForTimeout(900);
    await page.touchscreen.tap(195, 230);
    await land(page, 'music/player');
    await plays(page);
    await expect(player(page).locator('.on h3')).toHaveText(before!);
  });
});

test('without JavaScript, every piece of music can still be heard', async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/music/records/');
  const all = page.locator('.covers audio');
  await expect(all).toHaveCount(HEARD.flatMap((r) => r.sides.flat()).length);
  await expect(page.locator('.covers figcaption')).toHaveText(RECORDS.flatMap((r) => r.sides.flat().map((t) => (t.youtube ? `${t.title}, on YouTube` : t.title))));
  for (const src of await all.evaluateAll((list) => list.map((a) => (a as HTMLAudioElement).src))) {
    const answer = await request.head(src);
    expect(answer.ok()).toBe(true);
    expect(answer.headers()['content-type']).toMatch(/^audio\//);
  }
  await context.close();
});
