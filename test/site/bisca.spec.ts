import type { Page } from '@playwright/test';
import { PAIR } from '../../src/backroom/plan';
import { own } from '../../src/backroom/bisca/layout';
import { slots, standing } from '../../src/backroom/bisca/round';
import type { Ask, Reply, State } from '../../src/backroom/bisca/wire';
import { asker, bare, button, called, link, news, open, sheet, soon } from './evening';
import { expect, PATIENT, SILENCE, tab, test } from './kit';
import { points } from './tables';

/** One's own cards on the sheet, the ones that can be played now, and who sits where. */
const cards = (page: Page) => sheet(page).getByRole('list', { name: 'Your cards' }).getByRole('button');
const able = (page: Page) => sheet(page).locator('.hand li:not([hidden]) button[aria-disabled="false"]');
const seats = (page: Page) => sheet(page).getByRole('list', { name: 'Who plays' }).getByRole('listitem');
const pile = (page: Page) => sheet(page).locator('.pile');
const ask = asker<Ask, Reply>('bisca');
/** A card of the house, a trick to look at and two cards to draw take a few seconds, on every computer. */
const later = { timeout: 9000 + 12_000 * PATIENT };
const turn = (page: Page) => expect(news(page)).toHaveText(/^Your turn\. /, later);

/** The key to somebody's chair, for whoever plays on without looking. */
const keyOf = (page: Page) => page.evaluate(() => Object.values((JSON.parse(localStorage.getItem('backroom:bisca')!) as { keys: Record<string, string> }).keys)[0]!);
const look = async (page: Page, code: string, key = 'e'.repeat(32)): Promise<State> => (await ask(page, { do: 'look', table: bare(code), key })) as State;
const handOf = (s: State) => s.got.filter((c) => !s.plays.includes(c));

test.describe('Bisca', () => {
  test('from a link to the end of a trick, and nobody gets sent the cards of the other one', { tag: '@core' }, async ({ visit, friend }) => {
    test.slow();
    const ana = await visit('backroom/bisca/');
    /** Everything the server has told each of them. */
    const heard: State[][] = [[], []];
    const listen = (page: Page, who: number) => page.on('response', (r) => void (r.url().includes('/api/bisca') && r.json().then((it: Reply) => 'chairs' in it && heard[who]!.push(it), () => {})));
    listen(ana, 0);
    const code = await open(ana);
    await expect(news(ana)).toHaveText('Nobody else is here yet. The house plays until somebody comes, so you can deal whenever you like.');

    const rui = await friend('backroom/bisca/', { hash: code });
    listen(rui, 1);
    await expect(news(rui)).toHaveText('Ana is at this table. There is room for you.');
    await called(rui, 'Rui');
    await button(rui, 'Sit down').click();
    await expect(news(ana)).toHaveText('Whoever wants to can deal.', soon);
    await expect(seats(rui)).toHaveText([/^Ruiyou$/, /^Ana$/]);
    await button(rui, 'Deal').click();
    for (const page of [ana, rui]) {
      await expect(cards(page)).toHaveCount(3, soon);
      await expect(pile(page)).toHaveText(/^34 cards are left to draw\. The last one is the \w+ of (spades|hearts|diamonds|clubs)\.$/);
    }
    for (const _ of [ana, rui]) {
      await expect.poll(async () => (await Promise.all([ana, rui].map((it) => news(it).textContent()))).filter((it) => it?.startsWith('Your turn.')).length, later).toBe(1);
      const next = (await news(ana).textContent())!.startsWith('Your turn.') ? ana : rui;
      await able(next).first().click();
      await expect(cards(next)).toHaveCount(2);
    }
    // Both of them draw once the trick is gone, so they have three again.
    for (const page of [ana, rui]) {
      await expect(sheet(page).locator('.before:not(.pile)')).toHaveText(/^The last trick: .+, to (you|Ana|Rui)\.$/, later);
      await expect(cards(page)).toHaveCount(3, later);
      await expect(pile(page)).toHaveText(/^32 cards are left to draw\./);
    }
    // Neither of them has been sent a card the other one still had.
    const [a, r] = heard.map((all) => all.findLast((it) => it.got.length > 0)!);
    expect([a!, r!].map((it) => it.got.length)).toEqual([4, 4]);
    for (const [all, others] of [[heard[0]!, handOf(r!)], [heard[1]!, handOf(a!)]] as const) {
      expect(all.length).toBeGreaterThan(3);
      for (const { got, plays } of all) expect([...got, ...plays].filter((c) => others.includes(c) && c !== a!.trump)).toEqual([]);
    }
    // Whoever only watches sees none of them.
    const watching = await look(ana, code);
    expect([watching.me, watching.got]).toEqual([-1, []]);
    for (const page of [ana, rui]) expect(JSON.stringify(heard)).not.toContain(await keyOf(page));
  });

  test('alone with the house, with nothing but a keyboard, and without ever losing the place', async ({ visit, context }) => {
    test.slow();
    const page = await visit('backroom/bisca/');
    await open(page);
    await page.locator('body').press('d');
    await expect(news(page)).toHaveText(/^You deal\. Trumps are (spades|hearts|diamonds|clubs), by the /);
    await turn(page);
    // The numbers are for the three places. What is drawn goes where the last card has been, and the others stay.
    const names = () => cards(page).evaluateAll((all) => all.map((it) => it.getAttribute('aria-label')));
    const had = await names();
    await page.keyboard.press('2');
    await expect(cards(page)).toHaveCount(2);
    await expect(cards(page)).toHaveCount(3, later);
    await turn(page);
    const has = await names();
    expect([has[0], has[2]]).toEqual([had[0], had[2]]);
    expect(has[1]).not.toBe(had[1]);

    for (let i = 0; i < 40 && !(await able(page).first().evaluate((it) => it === document.activeElement)); i++) await tab(page);
    await expect(able(page).first()).toBeFocused();
    let goOn = () => {};
    const held = new Promise<void>((go) => (goOn = go));
    await context.route('**/api/bisca/', (route) => held.then(() => route.continue()));
    await page.keyboard.press('Enter');
    await expect(cards(page)).toHaveCount(2);
    // Theirs is gone, and they are still among the cards.
    expect(await page.evaluate(() => !!document.activeElement?.closest('.hand li:not([hidden])'))).toBe(true);
    await page.keyboard.press('Enter');
    await expect(sheet(page).getByRole('alert')).toHaveText('It is not your turn yet.');
    goOn();
    await turn(page);
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
  });

  test('a round ends with the points, and the next one comes by itself', { tag: '@core' }, async ({ visit }) => {
    test.slow();
    const page = await visit('backroom/bisca/');
    const code = await open(page);
    await button(page, 'Deal').click();
    await expect(cards(page)).toHaveCount(3);
    // Nineteen tricks without looking, and the last one the way everybody does it.
    const key = await keyOf(page);
    for (let s = await look(page, code, key); handOf(s).length > 1 || s.got.length < 20; ) s = (await ask(page, { do: 'play', table: bare(code), key, round: 1, step: s.plays.length, card: handOf(s)[0]! })) as State;
    await page.reload();
    await expect(cards(page)).toHaveCount(1, soon);
    await expect(pile(page)).toHaveText('The stock is gone, so nobody draws any more.');
    await turn(page);
    await able(page).click();
    await expect(news(page)).toHaveText(/^((You have|The butler has) \d+ of the 120 points, and that is worth a game|Sixty points each, so nobody wins)\. The next round begins in a moment\.$/, later);
    const over = await look(page, code);
    expect(new Set(over.plays).size).toBe(40);
    const { points } = standing(over);
    expect(points[0] + points[1]).toBe(120);
    if (over.score[0] + over.score[1]) await expect(sheet(page).locator('.score')).toHaveText(/^You: (no games|one game)\. The butler: (no games|one game)\. Four games win the match\.$/);
    await expect(cards(page)).toHaveCount(3, { timeout: 20_000 + soon.timeout });
    await expect(seats(page).nth(1)).toHaveText(/^The butlerdealer/);
  });

  test('somebody can come in the middle of it and take over from the house, and the house does when they go', async ({ visit, friend }) => {
    test.slow();
    const ana = await visit('backroom/bisca/');
    const code = await open(ana);
    await button(ana, 'Deal').click();
    await turn(ana);
    const rui = await friend('backroom/bisca/', { hash: code });
    await expect(cards(rui)).toHaveCount(0);
    await called(rui, 'Rui');
    await button(rui, 'Sit here instead of the butler').click();
    // The butler has led already, so there are two left.
    await expect(cards(rui)).toHaveCount(2);
    await expect(seats(ana).nth(1)).toHaveText('Rui', soon);
    // Nobody who comes third can sit down, but everybody can watch.
    const leaves = button(rui, /^Leave the table$|^Really\?/);
    await leaves.click();
    await expect(leaves).toHaveText('Really? The house gets your cards');
    await leaves.click();
    await expect(button(rui, 'Open a table')).toBeVisible();
    await expect(seats(ana).nth(1)).toHaveText(/^The butler/, soon);
    await able(ana).first().click();
    await turn(ana);
    // And whoever has to go for a moment lets the house play.
    await button(ana, 'Let the house play for me').click();
    await expect(button(ana, 'I’m back')).toBeVisible();
    await button(ana, 'I’m back').click();
    await turn(ana);
  });

  test('says so when nobody can play, and goes on where it was once the line is back', async ({ visit, context }) => {
    const page = await visit('backroom/bisca/', { hash: 'aaa-aaa', fine: SILENCE });
    await expect(sheet(page).getByRole('alert')).toHaveText('There is no such table. Is the code right? They get cleared away a day after the last card.');
    const code = await open(page);
    await button(page, 'Deal').click();
    await turn(page);
    await context.route('**/api/bisca/', (route) => route.abort());
    await able(page).first().click();
    await expect(cards(page)).toHaveCount(2);
    await expect(sheet(page).getByRole('alert')).toHaveText('Nobody answers at the moment. I keep trying.');
    await context.unroute('**/api/bisca/');
    await turn(page);
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
    expect((await look(page, code, await keyOf(page))).got).toHaveLength(4);
  });

  test('tells whoever has never played how it goes, and everybody else which rules there are at this table', async ({ visit }) => {
    const page = await visit('backroom/bisca/');
    const worth = sheet(page).locator('.worth');
    await worth.locator('summary').click();
    await expect(worth.locator('li')).toHaveText([/^A.+11 points$/, /^7.+ten points$/, /^K.+four points$/, /^J.+three points$/, /^Q.+two points$/, /^6.+5.+4.+3.+2.+ nothing$/]);
    await sheet(page).getByText('How a round goes').click();
    await expect(sheet(page).getByText('Whoever has not dealt leads.')).toBeVisible();
    await sheet(page).getByText('If you know it a little differently').click();
    await expect(sheet(page).getByText('Nobody ever has to follow suit')).toBeVisible();
    await expect(sheet(page).getByText('Nobody can swap the card that was turned over')).toBeVisible();
  });

  /** Where somebody's cards are in the window. */
  const table = async (page: Page, code: string, tall: boolean) => {
    const s = await look(page, code, await keyOf(page));
    const at = await points(page, 'bisca', 'backroom');
    const slot = slots(s.got, s.plays.filter((c) => s.got.includes(c))).findIndex((c) => c !== undefined);
    const [x, z] = own(slot, tall).at;
    return { card: at(PAIR.x + x, PAIR.top, PAIR.z + z), middle: at(PAIR.x, PAIR.top, PAIR.z - 0.18), at };
  };

  test('a mouse plays the card it points at', async ({ visit }) => {
    const page = await visit('backroom/bisca/');
    const code = await open(page);
    await button(page, 'Deal').click();
    await turn(page);
    const { card, middle } = await table(page, code, false);
    const cursor = () => sheet(page).locator('.touch').evaluate((it) => (it as HTMLElement).style.cursor);
    await page.mouse.move(middle.x, middle.y);
    expect(await cursor()).toBe('');
    await page.mouse.move(card.x, card.y);
    expect(await cursor()).toBe('pointer');
    await page.mouse.click(card.x, card.y);
    await expect(cards(page)).toHaveCount(2);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('a finger picks a card, and plays it when it touches that again', async ({ visit }) => {
      const page = await visit('backroom/bisca/');
      const code = await open(page);
      await button(page, 'Deal').click();
      await turn(page);
      const { card, middle, at } = await table(page, code, true);
      const me = sheet(page).locator('.who.near');
      // The next card is further away than any finger is wide.
      expect(at(PAIR.x + own(1, true).at[0], PAIR.top, PAIR.z).x - at(PAIR.x + own(0, true).at[0], PAIR.top, PAIR.z).x).toBeGreaterThan(64);
      await page.touchscreen.tap(card.x, card.y);
      await expect(me).toHaveText(/tap it once more$/);
      await expect(cards(page)).toHaveCount(3);
      // Somewhere else means that they have changed their mind.
      await page.touchscreen.tap(middle.x, middle.y);
      await expect(me).not.toHaveText(/tap it once more$/);
      await page.touchscreen.tap(card.x, card.y);
      await page.touchscreen.tap(card.x, card.y);
      await expect(cards(page)).toHaveCount(2);
      // Nothing about this keeps a finger from scrolling.
      expect(await sheet(page).locator('.touch').evaluate((it) => getComputedStyle(it).touchAction)).toBe('manipulation');
      // And the ones on the sheet are large enough as well.
      const { width, height } = (await cards(page).first().boundingBox())!;
      expect(Math.min(width, height)).toBeGreaterThan(64);
    });

    test('whoever opens a table, or comes with a code, gets to see it', async ({ visit }) => {
      const page = await visit('backroom/bisca/');
      const all = sheet(page);
      const down = () => all.evaluate((it) => it.scrollTop);
      await called(page, 'Ana');
      await all.evaluate((it) => it.scrollTo(0, 400));
      expect(await down()).toBeGreaterThan(200);
      await button(page, 'Open a table').evaluate((it) => (it as HTMLElement).click());
      await expect(link(page)).toBeVisible();
      await expect.poll(down).toBe(0);
    });

    test('everything that is written on the table can be read, and nothing lies on top of it', async ({ visit }) => {
      test.slow();
      const page = await visit('backroom/bisca/');
      const code = await open(page, 'Wwwwwwwwwwwwww');
      const other = 'c'.repeat(32);
      await ask(page, { do: 'sit', table: bare(code), key: other, name: 'Mmmmmmmmmmmmmm' });
      const signs = sheet(page).locator('.who').filter({ visible: true });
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
      const check = async (many: number) => {
        await expect(signs).toHaveCount(many, later);
        // Safari has its bars above and below, and leaves less of the window. The last one is what it leaves on a small iPhone.
        for (const [width, height] of [[390, 700], [375, 560], [390, 844]] as const) {
          await page.setViewportSize({ width, height });
          await expect(apart).toPass(soon);
        }
      };
      // Whoever is away has a second line that says so.
      await ask(page, { do: 'rest', table: bare(code), key: other });
      await expect(seats(page)).toContainText(['you', 'away, so the house plays'], soon);
      await check(2);
      await button(page, 'Deal').click();
      await check(3);
      const key = await keyOf(page);
      for (let s = await look(page, code, key); s.plays.length < 24; ) s = (await ask(page, { do: 'play', table: bare(code), key, round: 1, step: s.plays.length, card: handOf(s)[0]! })) as State;
      const { taken } = standing(await look(page, code));
      await page.reload();
      await expect(cards(page)).toHaveCount(3, soon);
      await check(3 + Number(taken[0] > 0) + Number(taken[1] > 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });
  });
});
