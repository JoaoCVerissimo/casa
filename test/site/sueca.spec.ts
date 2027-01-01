import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { SMALL } from '../../src/backroom/plan';
import { HIGH, own, sorted, WIDE } from '../../src/backroom/sueca/layout';
import { legal, SEATS, standing } from '../../src/backroom/sueca/round';
import type { Ask, Reply, State } from '../../src/backroom/sueca/wire';
import { suit } from '../../src/games/patience/rules';
import { asker, bare, button, called, link, news, open, sheet, soon } from './evening';
import { expect, PATIENT, photo, SILENCE, tab, test } from './kit';
import { points } from './tables';

/** One's own cards on the sheet, the ones that can be played now, and who sits where. */
const cards = (page: Page) => sheet(page).getByRole('list', { name: 'Your cards' }).getByRole('button');
const able = (page: Page) => sheet(page).locator('.hand li:not([hidden]) button[aria-disabled="false"]');
const seats = (page: Page) => sheet(page).locator('.teams ul li');
const before = (page: Page) => sheet(page).locator('.before');
const ask = asker<Ask, Reply>('sueca');
/** Three cards of the house and a trick to look at take a few seconds, on every computer. */
const later = { timeout: 9000 + 12_000 * PATIENT };
const turn = (page: Page) => expect(news(page)).toHaveText(/^Your turn\. /, later);

/** The key to somebody's chair, for whoever plays on without looking. */
const keyOf = (page: Page) => page.evaluate(() => Object.values((JSON.parse(localStorage.getItem('backroom:sueca')!) as { keys: Record<string, string> }).keys)[0]!);
const look = async (page: Page, code: string, key = 'e'.repeat(32)): Promise<State> => (await ask(page, { do: 'look', table: bare(code), key })) as State;
const mayOf = (s: State) => legal(s.hand, s.plays.length % SEATS ? standing(s).tricks.at(-1)!.cards[0] : undefined);

test.describe('Sueca', () => {
  test('from a link to the end of a trick, and nobody gets sent the cards of anybody else', { tag: '@core' }, async ({ visit, friend }) => {
    test.slow();
    const ana = await visit('backroom/sueca/');
    /** Everything the server has told each of them. */
    const heard: State[][] = [[], []];
    const listen = (page: Page, who: number) => page.on('response', (r) => void (r.url().includes('/api/sueca') && r.json().then((it: Reply) => 'chairs' in it && heard[who]!.push(it), () => {})));
    listen(ana, 0);
    const code = await open(ana);
    await expect(news(ana)).toHaveText('Nobody else is here yet. The house plays wherever nobody sits, so you can deal whenever you like.');

    const rui = await friend('backroom/sueca/', { hash: code });
    listen(rui, 1);
    await expect(news(rui)).toHaveText('Ana is at this table. There is room for you.');
    await called(rui, 'Rui');
    await button(rui, 'Sit down').click();
    await expect(news(ana)).toHaveText('Whoever wants to can deal.', soon);
    // They sit across from each other, so they play together.
    await expect(seats(rui)).toHaveText([/^Ana/, /^Ruiyou/, /^The gardener/, /^The driver/]);
    await button(rui, 'Deal').click();
    for (const page of [ana, rui]) await expect(cards(page)).toHaveCount(10, soon);

    for (const _ of [ana, rui]) {
      await expect.poll(async () => (await Promise.all([ana, rui].map((it) => news(it).textContent()))).filter((it) => it?.startsWith('Your turn.')).length, later).toBe(1);
      const next = (await news(ana).textContent())!.startsWith('Your turn.') ? ana : rui;
      await able(next).first().click();
      await expect(cards(next)).toHaveCount(9);
    }
    for (const page of [ana, rui]) await expect(before(page)).toHaveText(/^The last trick: .+, to (you|Ana|Rui|the gardener|the driver)\.$/, later);
    const trick = (page: Page) => before(page).getByRole('img').evaluateAll((all) => all.map((it) => it.getAttribute('aria-label')));
    expect(await trick(ana)).toHaveLength(4);
    expect(await trick(rui)).toEqual(await trick(ana));

    // Neither of them has been sent a card that the other one still had, wherever they may have looked.
    const [a, r] = heard.map((all) => all.findLast((it) => it.hand.length > 0)!);
    expect([a!.hand, r!.hand].map((it) => it.length)).toEqual([9, 9]);
    for (const [all, others] of [[heard[0]!, r!.hand], [heard[1]!, a!.hand]] as const) {
      expect(all.length).toBeGreaterThan(3);
      for (const { hand, plays } of all) expect([...hand, ...plays].filter((c) => others.includes(c))).toEqual([]);
    }
    const watching = await look(ana, code);
    expect([watching.me, watching.hand]).toEqual([-1, []]);
    for (const page of [ana, rui]) expect(JSON.stringify(heard)).not.toContain(await keyOf(page));
  });

  test('alone with the house, with nothing but a keyboard, and without ever losing the place', async ({ visit, context }) => {
    test.slow();
    const page = await visit('backroom/sueca/');
    await open(page);
    await page.locator('body').press('d');
    await expect(news(page)).toHaveText(/^You deal\. Trumps are (spades|hearts|diamonds|clubs), by the /);
    await turn(page);
    // The numbers are for the cards from left to right, no matter how many of them are left.
    const first = await able(page).first().getAttribute('aria-label');
    const at = await cards(page).evaluateAll((all, first) => all.findIndex((it) => it.getAttribute('aria-label') === first), first);
    await page.keyboard.press(String((at + 1) % 10));
    await expect(cards(page)).toHaveCount(9);
    await expect(sheet(page).getByRole('button', { name: first!, exact: true })).toBeHidden();
    await turn(page);

    for (let i = 0; i < 40 && !(await able(page).first().evaluate((it) => it === document.activeElement)); i++) await tab(page);
    await expect(able(page).first()).toBeFocused();
    // Whoever wins a trick is next at once. So for a moment, the server keeps to itself how it goes on.
    let goOn = () => {};
    const held = new Promise<void>((go) => (goOn = go));
    await context.route('**/api/sueca/', (route) => held.then(() => route.continue()));
    await page.keyboard.press('Enter');
    await expect(cards(page)).toHaveCount(8);
    // Theirs is gone, and they are still among the cards.
    expect(await page.evaluate(() => !!document.activeElement?.closest('.hand li:not([hidden])'))).toBe(true);
    // Now it is up to the others, and it says so instead of doing nothing.
    await page.keyboard.press('Enter');
    await expect(sheet(page).getByRole('alert')).toHaveText('It is not your turn yet.');
    await expect(cards(page)).toHaveCount(8);
    goOn();
    await turn(page);
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
  });

  test('only takes a card that follows, and says why', async ({ visit }) => {
    test.slow();
    const page = await visit('backroom/sueca/');
    await open(page);
    await button(page, 'Deal').click();
    for (let i = 0; i < 9; i++) {
      await turn(page);
      const wrong = sheet(page).locator('.hand li:not([hidden]) button[aria-disabled="true"]').first();
      const left = 10 - i;
      await expect(cards(page)).toHaveCount(left);
      if (await wrong.count()) {
        await wrong.click({ force: true });
        await expect(sheet(page).getByRole('alert')).toHaveText(/^You have to follow suit: (spades|hearts|diamonds|clubs)\.$/);
        await expect(cards(page)).toHaveCount(left);
        return;
      }
      await able(page).first().click();
    }
  });

  test('a round ends with the points, and the next one comes by itself', { tag: '@core' }, async ({ visit }) => {
    test.slow();
    const page = await visit('backroom/sueca/');
    const code = await open(page);
    await button(page, 'Deal').click();
    await expect(cards(page)).toHaveCount(10);
    // Nine tricks without looking, and the last one the way everybody does it.
    const key = await keyOf(page);
    for (let s = await look(page, code, key); s.hand.length > 1; ) s = (await ask(page, { do: 'play', table: bare(code), key, round: 1, step: s.plays.length, card: mayOf(s)[0]! })) as State;
    await page.reload();
    await expect(cards(page)).toHaveCount(1, soon);
    await turn(page);
    await able(page).click();
    await expect(news(page)).toHaveText(/^((The butler and you|The gardener and the driver) have (\d+ of the 120 points|all ten tricks), and that (is worth (one game|two games)|is the match)|Sixty points each, so nobody wins)\. /, later);
    const { score, plays } = await look(page, code);
    expect(plays).toHaveLength(40);
    const { points } = standing(await look(page, code));
    expect(points[0] + points[1]).toBe(120);
    if (score[0] + score[1]) await expect(sheet(page).locator('.score')).toHaveText(/^The butler and you: \w+ games?\. The gardener and the driver: \w+ games?\. Four win the match\.$/);
    await expect(cards(page)).toHaveCount(10, { timeout: 20_000 + soon.timeout });
    await expect(news(page)).toHaveText(/^(The gardener deals\.|Your turn\.|The \w+ (plays|deals) )/);
  });

  test('somebody can come in the middle of it and take over from the house, but nobody gets to see two hands', async ({ visit, friend }) => {
    test.slow();
    const ana = await visit('backroom/sueca/');
    const code = await open(ana);
    await button(ana, 'Deal').click();
    await turn(ana);
    const rui = await friend('backroom/sueca/', { hash: code });
    await expect(cards(rui)).toHaveCount(0);
    // Without a name, nobody gets anywhere.
    await button(rui, 'Sit here instead of the gardener').click();
    await expect(sheet(rui).getByRole('alert')).toHaveText('The others have to call you something.');
    await called(rui, 'Rui');
    await button(rui, 'Sit here instead of the gardener').click();
    await expect(cards(rui)).toHaveCount(9);
    await expect(seats(rui)).toHaveText([/^Ruiyou$/, /^The driver$/, /^Anadealer$/, /^The butler$/]);
    await expect(seats(ana).nth(2)).toHaveText('Rui', soon);
    // Whoever gets up can only come back to the same chair.
    const leaves = button(rui, /^Leave the table$|^Really\?/);
    await leaves.click();
    await expect(leaves).toHaveText('Really? The house gets your cards');
    await leaves.click();
    await expect(button(rui, 'Open a table')).toBeVisible();
    await friend('backroom/sueca/', { hash: code });
    await expect(sheet(rui).getByRole('button', { name: /^Sit here/ })).toHaveCount(1);
    await expect(button(rui, 'Sit here instead of the gardener')).toBeVisible();
    await button(rui, 'Sit down').click();
    await expect(seats(rui).first()).toHaveText(/^Ruiyou/);
    // And whoever has to go for a moment lets the house play.
    await button(rui, 'Let the house play for me').click();
    await expect(button(rui, 'I’m back')).toBeVisible();
    await expect(seats(ana).nth(2)).toHaveText('Ruiaway, so the house plays', soon);
    await button(rui, 'I’m back').click();
    await expect(seats(ana).nth(2)).toHaveText('Rui', soon);
  });

  test('says so when nobody can play, and goes on where it was once the line is back', async ({ visit, context }) => {
    const page = await visit('backroom/sueca/', { hash: 'aaa-aaa', fine: SILENCE });
    await expect(sheet(page).getByRole('alert')).toHaveText('There is no such table. Is the code right? They get cleared away a day after the last card.');
    await context.route('**/api/sueca/', (route) => route.fulfill({ json: { why: 'closed' } }));
    await called(page, 'Ana');
    await button(page, 'Open a table').click();
    await expect(sheet(page).getByRole('alert')).toHaveText('Nobody can play in here at the moment.');
    await context.unroute('**/api/sueca/');
    const code = await open(page);
    await button(page, 'Deal').click();
    await turn(page);
    // Whatever somebody plays lies on the table, and gets there as soon as anybody answers.
    await context.route('**/api/sueca/', (route) => route.abort());
    await able(page).first().click();
    await expect(cards(page)).toHaveCount(9);
    await expect(sheet(page).getByRole('alert')).toHaveText('Nobody answers at the moment. I keep trying.');
    await context.unroute('**/api/sueca/');
    await turn(page);
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
    expect((await look(page, code, await keyOf(page))).hand).toHaveLength(9);
  });

  test('tells whoever has never played what the cards are worth, and how it goes', async ({ visit }) => {
    const page = await visit('backroom/sueca/');
    const worth = sheet(page).locator('.worth');
    await worth.locator('summary').click();
    await expect(worth.locator('li')).toHaveText([/^A.+11 points$/, /^7.+ten points$/, /^K.+four points$/, /^J.+three points$/, /^Q.+two points$/, /^6.+5.+4.+3.+2.+ nothing$/]);
    await sheet(page).getByText('How a round goes').click();
    await expect(sheet(page).getByText('whoever sits across from you is your partner')).toBeVisible();
  });

  /** Where the cards of somebody are in the window, from left to right, and which of them they can play. */
  const table = async (page: Page, code: string, tall: boolean) => {
    const s = await look(page, code, await keyOf(page));
    const at = await points(page, 'sueca', 'backroom');
    const order = sorted(s.hand, suit(s.trump));
    const [i, may] = [order.indexOf(mayOf(s)[0]!), mayOf(s)];
    const spot = (k: number) => {
      const [x, z] = own(order.length, tall)[k]!.at;
      // The left half of each is never under another one.
      return at(SMALL.x + x - 0.025, SMALL.top, SMALL.z + z - 0.03);
    };
    return { can: spot(i), not: order.findIndex((c) => !may.includes(c)), spot };
  };

  /** The end of every card that is closest to whoever holds it: the wood of the table begins right there, and cards are much brighter. */
  const held = async (page: Page, tall: boolean) => {
    await open(page);
    await button(page, 'Deal').click();
    await turn(page);
    // Usually, a picture of the room will do, and only the cards get drawn. Once they have come to rest, all of it does.
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      window.casa['backdrop'].good = false;
      window.casa.next();
    });
    await expect.poll(() => page.evaluate(() => window.casa['backdrop'].good)).toBe(true);
    const at = await points(page, 'sueca', 'backroom');
    const { data, info } = await sharp(await photo(page, { scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const lies = own(10, tall);
    // On a phone there are two rows, and all of the second one lies across the wood. Nothing is printed on the edge of a card.
    // Elsewhere there is one row, and only its ends reach that far. Whatever can be played lies a little further away.
    const ends = tall
      ? lies.slice(5).map(({ at: [x] }) => [x - WIDE.tall / 2 + 0.006, (SMALL.cloth + SMALL.half) / 2] as const)
      : lies.map(({ at: [x, z] }) => [x - 0.02, z + (WIDE.own * HIGH) / 2 - 0.02] as const);
    for (const [x, z] of ends) {
      const p = at(SMALL.x + x, SMALL.top, SMALL.z + z);
      expect(data[(Math.round(p.y) * info.width + Math.round(p.x)) * 3 + 1], `the card at ${x.toFixed(2)}`).toBeGreaterThan(125);
    }
  };

  test.describe('at the table itself', () => {
    test.use({ drawn: true });
    test('nothing of a hand is under the wood around the cloth', async ({ visit }) => held(await visit('backroom/sueca/'), false));
    test('a mouse plays the card it points at', async ({ visit }) => {
      const page = await visit('backroom/sueca/');
      const code = await open(page);
      await button(page, 'Deal').click();
      await turn(page);
      const { can, not, spot } = await table(page, code, false);
      const cursor = () => sheet(page).locator('.touch').evaluate((it) => (it as HTMLElement).style.cursor);
      if (not >= 0) {
        const { x, y } = spot(not);
        await page.mouse.move(x, y);
        expect(await cursor()).toBe('');
        await page.mouse.click(x, y);
        await expect(cards(page)).toHaveCount(10);
      }
      await page.mouse.move(can.x, can.y);
      expect(await cursor()).toBe('pointer');
      await page.mouse.click(can.x, can.y);
      await expect(cards(page)).toHaveCount(9);
    });
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, drawn: true });
    test('nothing of a hand is under the wood around the cloth, although it reaches far across it', async ({ visit }) => held(await visit('backroom/sueca/'), true));
    test('a finger picks a card, and plays it when it touches that again', async ({ visit }) => {
      const page = await visit('backroom/sueca/');
      const code = await open(page);
      await button(page, 'Deal').click();
      await turn(page);
      const { can } = await table(page, code, true);
      const me = sheet(page).locator('.who.near');
      await page.touchscreen.tap(can.x, can.y);
      await expect(me).toHaveText(/tap it once more$/);
      await expect(cards(page)).toHaveCount(10);
      // Somewhere else means that they have changed their mind.
      const at = await points(page, 'sueca', 'backroom');
      const { x, y } = at(SMALL.x, SMALL.top, SMALL.z);
      await page.touchscreen.tap(x, y);
      await expect(me).not.toHaveText(/tap it once more$/);
      await page.touchscreen.tap(can.x, can.y);
      await page.touchscreen.tap(can.x, can.y);
      await expect(cards(page)).toHaveCount(9);
      // Nothing about this keeps a finger from scrolling.
      expect(await sheet(page).locator('.touch').evaluate((it) => getComputedStyle(it).touchAction)).toBe('manipulation');
    });

    for (const game of ['poker', 'sueca'])
      test(`whoever opens a table for ${game}, or comes with a code, gets to see it`, async ({ visit }) => {
        const page = await visit(`backroom/${game}/`);
        const all = sheet(page);
        const down = () => all.evaluate((it) => it.scrollTop);
        const scroll = async () => {
          await all.evaluate((it) => it.scrollTo(0, 400));
          expect(await down()).toBeGreaterThan(200);
        };
        await called(page, 'Ana');
        await scroll();
        await button(page, 'Open a table').evaluate((it) => (it as HTMLElement).click());
        await expect(link(page)).toBeVisible();
        await expect.poll(down).toBe(0);
        // The same for whoever has left the page, and wants to go on.
        await visit(`backroom/${game}/`);
        await scroll();
        await button(page, 'Back to your table').evaluate((it) => (it as HTMLElement).click());
        await expect(link(page)).toBeVisible();
        await expect.poll(down).toBe(0);
      });

    test('everything that is written on the table can be read, and nothing lies on top of it', async ({ visit }) => {
      const page = await visit('backroom/sueca/');
      const code = await open(page, 'Wwwwwwwwwwwwww');
      for (const [i, name] of ['Mmmmmmmmmmmmmm', 'Wwwwwwwwwwwww', 'Mmmmmmmmmmmmm'].entries()) await ask(page, { do: 'sit', table: bare(code), key: String(i).repeat(32), name });
      const signs = sheet(page).locator('.who').filter({ visible: true });
      const check = async (many: number) => {
        await expect(signs).toHaveCount(many, later);
        // Safari has its bars above and below, and leaves less of the window. The last one is what it leaves on a small iPhone.
        for (const [width, height] of [[390, 700], [375, 560], [390, 844]] as const) {
          await page.setViewportSize({ width, height });
          await expect(apart).toPass(soon);
        }
      };
      const apart = async () => {
        const { width, height } = page.viewportSize()!;
        const boxes = await signs.evaluateAll((all) => all.map((it) => {
          const { x, y, right, bottom } = it.getBoundingClientRect();
          return { what: `${it.textContent}, ${[x, right, y, bottom].map(Math.round).join(' ')}`, x, y, right, bottom };
        }));
        const edge = (await sheet(page).locator('.sheet').boundingBox())!.y;
        const way = (await page.locator('.home').boundingBox())!;
        const bad = boxes.flatMap((a, i) => [
          ...(a.x < 0 || a.right > width ? [`${a.what} is not in the window`] : []),
          ...(a.y < way.y + way.height || a.bottom > edge ? [`${a.what} is under something`] : []),
          ...boxes.slice(i + 1).filter((b) => a.right > b.x && b.right > a.x && a.bottom > b.y && b.bottom > a.y).map((b) => `${a.what} and ${b.what}`),
        ]);
        expect(bad, `${width} by ${height}`).toEqual([]);
      };
      // Whoever is away has a second line that says so.
      for (const key of ['1', '2']) await ask(page, { do: 'rest', table: bare(code), key: key.repeat(32) });
      await expect(sheet(page).locator('.teams')).toContainText('away, so the house plays', soon);
      await check(4);
      await button(page, 'Deal').click();
      await check(5);
      // Eight tricks later, both sides have some, as good as always.
      const keys = [await keyOf(page), ...['0', '1', '2'].map((it) => it.repeat(32))];
      const { me } = await look(page, code, keys[0]);
      for (let s = await look(page, code); s.plays.length < 32; s = await look(page, code)) {
        const next = standing(s).turn;
        for (const key of keys) {
          const it = await look(page, code, key);
          if (it.me === next) await ask(page, { do: 'play', table: bare(code), key, round: 1, step: it.plays.length, card: mayOf(it)[0]! });
        }
      }
      expect(me).toBe(0);
      const { taken } = standing(await look(page, code));
      await page.reload();
      await expect(cards(page)).toHaveCount(2, soon);
      await check(5 + Number(taken[0] > 0) + Number(taken[1] > 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });
  });
});
