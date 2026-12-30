import type { Page } from '@playwright/test';
import sharp from 'sharp';
import type { Ask, Reply, State } from '../../src/backroom/poker/wire';
import { address, expect, land, PATIENT, photo, SILENCE, tab, test, touch } from './kit';

/** Everybody at the table has a browser of their own: the one from `visit` opens it, and the `friend` comes by. */
const sheet = (page: Page) => page.locator('[data-backroom].here');
const news = (page: Page) => sheet(page).locator('.news');
const button = (page: Page, name: string | RegExp) => sheet(page).getByRole('button', { name, exact: true });
const link = (page: Page) => sheet(page).getByLabel('Send this link to whoever you want to play with');
const chairs = (page: Page) => sheet(page).locator('.chairs li');
const mine = (page: Page) => sheet(page).locator('.mine');
const called = (page: Page, name: string) => sheet(page).getByLabel('What the others call you').fill(name);
/** It takes a few seconds until somebody finds out what the others have done. */
const soon = { timeout: 14_000 * PATIENT };

/** Opens a table, and says what its code is. */
async function open(page: Page, name = 'Ana'): Promise<string> {
  await called(page, name);
  await button(page, 'Open a table').click();
  await expect(link(page)).toHaveValue(/\/backroom\/poker\/#[a-z2-9]{3}-[a-z2-9]{3}$/);
  const { hash } = new URL(await link(page).inputValue());
  expect(new URL(page.url()).hash).toBe(hash);
  return hash.slice(1);
}
/** Two people at one table, both of them ready. */
async function two(visit: (path: string) => Promise<Page>, friend: (path: string, how: { hash: string }) => Promise<Page>): Promise<[ana: Page, rui: Page, code: string]> {
  const ana = await visit('backroom/poker/');
  const code = await open(ana);
  const rui = await friend('backroom/poker/', { hash: code });
  await called(rui, 'Rui');
  await button(rui, 'Sit down').click();
  await expect(news(rui)).toHaveText('There are two of you. Whoever wants to can deal.');
  await expect(news(ana)).toHaveText('There are two of you. Whoever wants to can deal.', soon);
  return [ana, rui, code];
}
/** Somebody who has no browser, and asks the server all by themselves. */
const ask = (page: Page, it: Ask): Promise<Reply> => page.evaluate(async (it) => (await fetch('/api/poker/', { method: 'POST', body: JSON.stringify(it) })).json() as Promise<Reply>, it);
const bare = (code: string) => code.replace('-', '');
/** How things are, for whoever only watches. */
const look = async (page: Page, code: string): Promise<State> => (await ask(page, { do: 'look', table: bare(code), key: 'e'.repeat(32) })) as State;
/** Whose turn it is, and who waits. */
async function turn(...both: [Page, Page]): Promise<[next: Page, waits: Page]> {
  await expect.poll(async () => (await Promise.all(both.map((it) => button(it, 'Fold').isVisible()))).filter(Boolean).length, soon).toBe(1);
  return (await button(both[0], 'Fold').isVisible()) ? both : [both[1], both[0]];
}

/** Presses a key about a decision, once there has been time to see what it is about. */
async function press(page: Page, key: string): Promise<void> {
  await expect(button(page, 'Fold')).toBeEnabled();
  await page.keyboard.press(key);
}

test.describe('the bookcase in the games room', () => {
  test('is a door for whoever pulls the right book', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('games/');
    await touch(page, 'backroom');
    await land(page, 'backroom');
    expect(address(page)).toBe('/backroom/');
    await expect(page).toHaveTitle(/^The back room/);
    await expect(page.locator('.place:visible')).toHaveCount(1);
    // Back means the room it lies behind, and not the library.
    await expect(page.locator('.home')).toHaveText('Back to the games room');
    await page.locator('.home').click();
    await land(page, 'games');
    await page.goBack();
    await land(page, 'backroom');
    await page.keyboard.press('Escape');
    await land(page, 'games');
  });

  test('opens with nothing but a keyboard, and says what it is about', async ({ visit }) => {
    const page = await visit('games/');
    const book = page.locator('.here [data-spot="backroom"]');
    await expect(book).toHaveAccessibleName('This one is loose');
    for (let i = 0; i < 14 && !(await book.evaluate((it) => it === document.activeElement)); i++) await tab(page);
    await expect(book).toBeFocused();
    await page.keyboard.press('Enter');
    await land(page, 'backroom');
    await page.keyboard.press('Escape');
    await land(page, 'games');
    await expect(book).toBeFocused();
  });

  test('is on the way from the library, and from any other room', async ({ visit }) => {
    const page = await visit();
    const rooms = () => page.evaluate(() => window.casa['seen'].map((it) => it.id));
    for (const [from, to, through] of [['', 'backroom', ['', 'games', 'backroom']], ['backroom', 'gym', ['backroom', 'games', '', 'gym']], ['gym', 'backroom/poker', ['gym', '', 'games', 'backroom']], ['backroom/poker', '', ['backroom', 'games', '']]] as const) {
      expect(await page.evaluate(() => window.casa.here)).toBe(from);
      const seen = new Set<string>();
      await page.evaluate((to) => void window.casa.go(to), to);
      while (await page.evaluate((to) => window.casa.here !== to || window.casa.flying, to)) {
        const now = await rooms();
        // They take the same space, so there are never more of them than the one somebody is in and the one behind its door.
        expect(now.length).toBeLessThanOrEqual(2);
        for (const id of now) seen.add(id);
      }
      await land(page, to);
      expect([...seen].sort()).toEqual([...through].sort());
    }
  });

  test('stands where whoever comes back can see it, however narrow the window is', async ({ visit, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('games/');
    const book = () => page.locator('.here [data-spot="backroom"]').evaluate((it) => {
      const { x } = it.getBoundingClientRect();
      return x > 0 && x < innerWidth;
    });
    const library = () => page.evaluate(() => document.querySelector<HTMLElement>('[data-room=""] .pan')!.scrollLeft);
    await page.evaluate(() => void window.casa.go('backroom'));
    await land(page, 'backroom');
    const before = await library();
    await page.keyboard.press('Escape');
    await land(page, 'games');
    expect(await book()).toBe(true);
    // The library has nothing to do with it, so there it stays the way it was.
    expect(await library()).toBe(before);
  });

  test.describe('and behind it', () => {
    test.use({ drawn: true, contextOptions: { reducedMotion: 'reduce' } });
    test('everything looks the same to whoever has walked in and to whoever begins there', async ({ visit, page }) => {
      // The city outside of the games room once stood in front of the wallpaper, for whoever had come from there.
      const dots = (a: Buffer, b: Buffer) => page.evaluate(async ([a, b]) => {
        const [one, other] = await Promise.all([a!, b!].map(async (it) => {
          const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${it}`)).blob());
          const pen = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
          pen.drawImage(img, 0, 0);
          return pen.getImageData(0, 0, img.width, img.height).data;
        }));
        let many = 0;
        for (let i = 0; i < one!.length; i += 4) many += Number([0, 1, 2].some((k) => Math.abs(one![i + k]! - other![i + k]!) > 12));
        return many / (one!.length / 4);
      }, [a.toString('base64'), b.toString('base64')] as const);
      const quiet = async () => {
        await expect(page.locator('.postcard img')).toHaveCount(0);
        await page.mouse.move(1, 1);
        await page.waitForTimeout(800);
        return photo(page);
      };
      await visit('backroom/');
      const straight = await quiet();
      await visit('games/');
      await page.evaluate(() => void window.casa.go('backroom'));
      await land(page, 'backroom');
      expect(await dots(straight, await quiet())).toBeLessThan(0.004);
    });
  });

  test.describe('and halfway through it', () => {
    test.use({ drawn: true });
    test('there is wood wherever it has been cut, and nobody can look into it', async ({ visit, page }) => {
      await page.setViewportSize({ width: 1500, height: 680 });
      await visit('games/');
      const { share, spots } = await page.evaluate(async () => {
        const { casa } = window;
        void casa.go('backroom');
        const next = () => new Promise(requestAnimationFrame);
        while (!casa['flight']?.path) await next();
        // Put there instead of stopped there, because a slow computer draws so few pictures that they might all be somewhere else.
        // From then on the way takes so long that somebody more or less stands still.
        const flight = casa['flight'];
        flight.long = 1e9;
        flight.gone = 0.583 * flight.long;
        const door = (casa['things'].get('backroom') as unknown as { case: import('three').Group }).case;
        // It has stopped moving once it is where it was one picture ago.
        for (let before = 0; before < 1.4 || before !== door.rotation.y; ) {
          before = door.rotation.y;
          await next();
          await next();
        }
        /** Where that is in the picture: this far to the right of the hinge, this high, and this far to the front. */
        const at = (x: number, y: number, z: number, turned: boolean) => {
          const p = door.position.clone().set(x, y, z);
          (turned ? door.localToWorld(p) : p.add(door.position).setZ(z + door.position.z + 0.17)).project(casa['camera']);
          return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight] as const;
        };
        const wide = casa['things'].get('backroom')!.handle.getSize(door.position.clone()).x;
        return { share: flight.share, spots: [at(0.001, 0.895, 0, true), at(0.001, 0.9, 0.01, true), at(wide + 0.008, 0.89, -0.03, false), at(wide + 0.008, 0.89, -0.06, false)] };
      });
      // Right in front of it, where both ends can be seen.
      expect(share).toBeCloseTo(0.71, 2);
      const picture = await photo(page);
      for (const [x, y] of spots) {
        const [r = 0] = await sharp(picture).extract({ left: Math.round(x), top: Math.round(y), width: 1, height: 1 }).removeAlpha().raw().toBuffer();
        // Without it, the red in there is between 26 and 39, and wood has 80 or more.
        expect(r, `the red at ${Math.round(x)}, ${Math.round(y)}`).toBeGreaterThan(58);
      }
    });
  });
});

test.describe('poker', () => {
  test('from a link to the last card, and nobody ever gets sent the cards of somebody else', { tag: '@core' }, async ({ visit, friend }) => {
    test.slow();
    const ana = await visit('backroom/poker/');
    /** Everything the server has told each of them. */
    const heard: Record<'Ana' | 'Rui', State[]> = { Ana: [], Rui: [] };
    const listen = (page: Page, who: keyof typeof heard) => page.on('response', (r) => void (r.url().includes('/api/poker') && r.json().then((it: Reply) => 'chairs' in it && heard[who].push(it), () => {})));
    listen(ana, 'Ana');
    const code = await open(ana);
    await expect(news(ana)).toHaveText('Nobody else is here yet.');
    await expect(button(ana, 'Deal')).toBeHidden();

    const rui = await friend('backroom/poker/', { hash: code });
    listen(rui, 'Rui');
    await expect(news(rui)).toHaveText('Ana is at this table. There is room for you.');
    // Nobody sits down by accident, only because they have opened a link.
    await expect(chairs(ana)).toHaveCount(1);
    await called(rui, 'Rui');
    await button(rui, 'Sit down').click();
    await expect(news(ana)).toHaveText('There are two of you. Whoever wants to can deal.', soon);
    await button(ana, 'Deal').click();
    await expect(mine(ana).getByRole('img')).toHaveCount(2);
    await expect(mine(rui).getByRole('img')).toHaveCount(2, soon);

    // Whoever is next calls or checks, until all five cards are there.
    for (let i = 0; i < 12; i++) {
      if (/ wins? /.test((await news(ana).textContent())!)) break;
      const [next, waits] = await turn(ana, rui);
      const { step } = await look(next, code);
      const what = button(next, /^(Check|Call \d+)$/);
      const words = (await what.textContent())!;
      await what.click();
      await expect.poll(async () => (await look(next, code)).step, soon).not.toBe(step);
      // The other one hears about it, unless there is already something newer to tell.
      if ((await look(next, code)).phase === 'play') await expect(news(waits)).toHaveText(new RegExp(`${next === ana ? 'Ana' : 'Rui'} ${words.toLowerCase().replace(/^(check|call)/, '$1s')}\\.`), soon);
      if ((await look(next, code)).phase === 'over') break;
    }
    for (const page of [ana, rui]) await expect(news(page)).toHaveText(/(You|Ana|Rui).* wins? .+ chips with .+\./, soon);
    const [a, r] = await Promise.all([ana, rui].map((it) => news(it).textContent())) as [string, string];
    const from = (text: string, me: string) => text.replaceAll(/\b[Yy]ou win\b/g, `${me} wins`).replaceAll(/\b[Yy]ou\b/g, me);
    if (!a.includes(' and ')) expect(from(a, 'Ana')).toBe(from(r, 'Rui'));
    await expect(mine(ana).getByRole('img')).toHaveCount(7);
    const { chairs: at } = await look(ana, code);
    expect(at.reduce((sum, c) => sum + (c?.chips ?? 0), 0)).toBe(2000);

    // Before that, neither of them has been sent what the other one had, wherever they may have looked.
    for (const [who, all] of Object.entries(heard)) {
      expect(all.length).toBeGreaterThan(5);
      for (const { phase, me, chairs: some } of all) {
        if (phase === 'over') continue;
        some.forEach((c, i) => i !== me && expect(c?.cards ?? [], `${who} knows too much`).toEqual([]));
      }
    }
    expect(heard.Rui.at(-1)!.chairs.every((c) => !c || c.cards.length === 2)).toBe(true);
    // The key to a chair is for whoever sits there, so nobody else hears of it either.
    const keys = await Promise.all([ana, rui].map((it) => it.evaluate(() => Object.values((JSON.parse(localStorage.getItem('backroom:poker')!) as { keys: Record<string, string> }).keys)[0]!)));
    expect(new Set(keys).size).toBe(2);
    for (const key of keys) expect(JSON.stringify(heard)).not.toContain(key);
  });

  test('with a code instead of a link, however somebody writes it down', async ({ visit, friend }) => {
    const ana = await visit('backroom/poker/');
    const code = await open(ana);
    await expect(sheet(ana).locator('.saying')).toHaveText(`Or tell them the code: ${code.toUpperCase()}`);
    const rui = await friend('backroom/poker/');
    const field = sheet(rui).getByLabel('Or somebody has given you a code');
    await field.fill('which code?');
    await field.press('Enter');
    await expect(sheet(rui).getByRole('alert')).toHaveText('A code has six letters and numbers, like k7m-p2x.');
    await field.fill(` ${code.toUpperCase().replace('-', ' ')} `);
    await field.press('Enter');
    await expect(news(rui)).toHaveText('Ana is at this table. There is room for you.');
    await expect(sheet(rui).getByRole('alert')).toHaveCount(0);
    expect(new URL(rui.url()).hash).toBe(`#${code}`);
    // Two people with the same name would be hard to tell apart.
    await called(rui, 'Ana');
    await button(rui, 'Sit down').click();
    await expect(chairs(rui)).toHaveCount(2);
    const names = await chairs(rui).locator('b').allTextContents();
    expect(new Set(names).size).toBe(2);
  });

  test('goes on where it was after the page has been closed', async ({ visit, friend }) => {
    const [ana, rui, code] = await two(visit, friend);
    await button(rui, 'Deal').click();
    await expect(mine(ana).getByRole('img')).toHaveCount(2, soon);
    const held = await mine(ana).textContent();
    await ana.reload();
    await expect(mine(ana)).toHaveText(held!, soon);
    // And without the link, for whoever has lost it.
    await visit('backroom/poker/');
    await expect(news(ana)).toBeHidden();
    await expect(sheet(ana).getByLabel('What the others call you')).toHaveValue('Ana');
    await button(ana, 'Back to your table').click();
    await expect(mine(ana)).toHaveText(held!, soon);
    expect(new URL(ana.url()).hash).toBe(`#${code}`);
  });

  test('ends at once when everybody else folds, and the next hand comes by itself', async ({ visit, friend }) => {
    const [ana, rui] = await two(visit, friend);
    await button(ana, 'Deal').click();
    const [next, waits] = await turn(ana, rui);
    await button(next, 'Fold').click();
    const name = waits === ana ? 'Ana' : 'Rui';
    await expect(news(next)).toHaveText(`${name} wins 10 chips. Everybody else has folded.`);
    await expect(news(waits)).toHaveText('You win 10 chips. Everybody else has folded.', soon);
    // Whoever folds does not have to show anything, and neither does whoever wins like that.
    await expect(mine(next)).toBeHidden();
    await expect(sheet(next).locator('.chairs i', { hasText: /pair|high|flush/ })).toHaveCount(0);
    // Seven seconds later there are new cards, and somebody else begins.
    const [after] = await turn(ana, rui);
    expect(after).toBe(waits);
    await expect(mine(next).getByRole('img')).toHaveCount(2, soon);
  });

  test('raises go as high as somebody has chips, and then the last cards come one by one', async ({ visit, friend }) => {
    test.slow();
    const [ana, rui, code] = await two(visit, friend);
    await button(ana, 'Deal').click();
    const [first, second] = await turn(ana, rui);
    const much = sheet(first).getByLabel('How much');
    await expect(button(first, 'Raise to 20')).toBeVisible();
    await much.press('ArrowRight');
    await expect(button(first, 'Raise to 25')).toBeVisible();
    await expect(much).toHaveAttribute('aria-valuetext', '25');
    await button(first, 'The pot').click();
    await expect(button(first, 'Raise to 30')).toBeVisible();
    await button(first, 'All in').first().click();
    await button(first, 'All in, 1,000').click();
    await expect(news(second)).toHaveText(/ is all in with 1,000\. Your turn\. It takes 990 chips to stay in\./, soon);
    // There is nothing left to raise.
    await expect(sheet(second).getByLabel('How much')).toBeHidden();
    await button(second, 'All in, 990').click();
    await expect(news(second)).toHaveText('Nobody has anything left to decide. Here come the last cards.');
    // Nobody finds out who has won before the cards are there.
    await expect(sheet(second).locator('.who.wins')).toHaveCount(0);
    await expect(sheet(second).locator('.chairs i', { hasText: 'pair' })).toHaveCount(0);
    for (const page of [first, second]) await expect(news(page)).toHaveText(/wins? .* chips with /, soon);
    const { chairs: at, won } = await look(ana, code);
    expect(at.map((c) => c?.chips ?? 0).sort((a, b) => b - a).slice(0, 2)).toEqual(won.length === 1 ? [2000, 0] : [1000, 1000]);
    // Once in a while they share it.
    if (won.length > 1) return;
    const poor = at.findIndex((c) => c?.chips === 0) === (await seat(ana)) ? ana : rui;
    await button(poor, 'More chips').click();
    await expect(chairs(poor).filter({ hasText: 'you' }).locator('span')).toHaveText('1,000');
  });
  const seat = (page: Page) => chairs(page).evaluateAll((all) => all.findIndex((it) => /\byou\b/.test(it.querySelector('i')!.textContent!)));

  test('with nothing but a keyboard, without ever losing the place', async ({ visit, friend }) => {
    const ana = await visit('backroom/poker/');
    const name = sheet(ana).getByLabel('What the others call you');
    await name.fill('');
    await name.press('Enter');
    await expect(sheet(ana).getByRole('alert')).toHaveText('The others have to call you something.');
    await name.fill('<b>');
    await name.press('Enter');
    await expect(sheet(ana).getByRole('alert')).toHaveText(/^A name begins with a letter or a number/);
    await expect(name).toBeFocused();
    await name.fill('Ana');
    await name.press('Enter');
    await expect(link(ana)).toBeVisible();
    // The form is gone, and the link is what comes next.
    await expect(button(ana, 'Copy the link')).toBeFocused();
    const rui = await friend('backroom/poker/', { hash: new URL(ana.url()).hash.slice(1) });
    await called(rui, 'Rui');
    await sheet(rui).getByLabel('What the others call you').press('Enter');
    await expect(news(rui)).toHaveText('There are two of you. Whoever wants to can deal.');
    await expect(button(rui, 'Deal')).toBeFocused();
    await rui.keyboard.press('d');
    const [next, waits] = await turn(ana, rui);
    await next.keyboard.press('ArrowUp');
    await next.keyboard.press('ArrowUp');
    await expect(button(next, 'Raise to 40')).toBeVisible();
    await press(next, 'r');
    await expect(news(waits)).toHaveText(/ raises to 40\. Your turn\. It takes 30 chips to stay in\./, soon);
    await press(waits, 'c');
    await expect(news(waits)).toHaveText(/the table shows|thinking|Your turn/);
    await expect(mine(waits).getByRole('img')).toHaveCount(5);
    const [then] = await turn(ana, rui);
    await press(then, 'f');
    await expect(news(then)).toHaveText(/wins 80 chips\. Everybody else has folded\./);
  });

  test('does not take a second tap for an answer to what nobody has seen yet', async ({ visit, friend }) => {
    const [ana, rui, code] = await two(visit, friend);
    await button(ana, 'Deal').click();
    const [first, second] = await turn(ana, rui);
    await button(first, 'Call 5').click();
    await expect(button(second, 'Check')).toBeEnabled(soon);
    // After the check come three cards, and it is up to the same one again. The key is in the same spot, and says the same.
    const { step } = await look(ana, code);
    await second.evaluate(async () => {
      const check = [...document.querySelectorAll<HTMLElement>('.here .moves button')].find((it) => it.textContent === 'Check')!;
      check.click();
      while (check.offsetParent) await new Promise(requestAnimationFrame);
      while (!check.offsetParent) await new Promise(requestAnimationFrame);
      check.click();
    });
    await expect(mine(second).getByRole('img')).toHaveCount(5);
    await second.waitForTimeout(700);
    expect((await look(ana, code)).step).toBe(step + 1);
    await button(second, 'Check').click();
    await expect.poll(async () => (await look(ana, code)).step, soon).toBe(step + 2);
  });

  test('can be watched, without seeing anybody’s cards', async ({ visit, friend }) => {
    const ana = await visit('backroom/poker/');
    const code = await open(ana);
    // Five others, and then there is no chair left.
    for (const [i, name] of ['Rui', 'Eva', 'Tiago', 'Marta', 'Inês'].entries()) await ask(ana, { do: 'sit', table: bare(code), key: String(i).repeat(32), name });
    const eva = await friend('backroom/poker/', { hash: code });
    await expect(news(eva)).toHaveText('Ana, Rui, Eva, Tiago, Marta and Inês are at this table.');
    await expect(button(eva, 'Sit down')).toBeHidden();
    await expect(sheet(eva).getByLabel('What the others call you')).toBeHidden();
    await expect(sheet(ana).locator('.who:not(.pot):visible')).toHaveCount(6, soon);
    await expect(link(ana)).toBeHidden();
    await button(ana, 'Deal').click();
    await expect(news(eva)).toContainText('is thinking.', soon);
    for (const name of ['Fold', 'Deal', 'Leave the table', 'Sit this out']) await expect(button(eva, name)).toBeHidden();
    await expect(mine(eva)).toBeHidden();
    expect((await look(eva, code)).chairs.flatMap((c) => c?.cards ?? [])).toEqual([]);
    await button(eva, 'Look for another table').click();
    await expect(button(eva, 'Open a table')).toBeVisible();
    expect(new URL(eva.url()).hash).toBe('');
  });

  test('sitting out, coming back, and leaving, but not by accident', async ({ visit, friend }) => {
    const [ana, rui, code] = await two(visit, friend);
    await button(rui, 'Sit this out').click();
    await expect(news(rui)).toHaveText('You are sitting this one out.');
    await expect(news(ana)).toHaveText('Nobody else is playing at the moment.', soon);
    await expect(button(ana, 'Deal')).toBeHidden();
    await button(rui, 'I’m back').click();
    await expect(button(ana, 'Deal')).toBeVisible(soon);
    await button(ana, 'Deal').click();
    await expect(mine(rui).getByRole('img')).toHaveCount(2, soon);
    await button(rui, 'Leave the table').click();
    await expect(mine(rui).getByRole('img')).toHaveCount(2);
    await button(rui, 'Really? Your chips stay here').click();
    // They are back at the door, and the address says so as well.
    await expect(button(rui, 'Open a table')).toBeVisible();
    await expect(button(rui, 'Back to your table')).toBeHidden();
    expect(new URL(rui.url()).hash).toBe('');
    await expect(news(ana)).toHaveText(/^You win \d+ chips\. Everybody else has folded\.$/, soon);
    await expect.poll(async () => (await look(ana, code)).chairs.filter(Boolean).length, soon).toBe(1);
  });

  test('says on the tab that it is your turn, for whoever looks at something else meanwhile', async ({ visit, friend }) => {
    const [ana, rui] = await two(visit, friend);
    await button(ana, 'Deal').click();
    const [next, waits] = await turn(ana, rui);
    const title = await waits.title();
    const away = (away: boolean) => waits.evaluate((away) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => away });
      document.dispatchEvent(new Event('visibilitychange'));
    }, away);
    await away(true);
    await button(next, 'Call 5').click();
    await expect.poll(() => waits.title(), { timeout: 25_000 * PATIENT }).toBe(`Your turn. ${title}`);
    await away(false);
    expect(await waits.title()).toBe(title);
  });

  test('says so when there is no such table, no server, or no line', async ({ visit, context }) => {
    const page = await visit('backroom/poker/', { hash: 'aaa-aaa', fine: SILENCE });
    await expect(sheet(page).getByRole('alert')).toHaveText('There is no such table. Is the code right? They get cleared away a day after the last card.');
    await context.route('**/api/poker/', (route) => route.fulfill({ json: { why: 'closed' } }));
    await called(page, 'Ana');
    await button(page, 'Open a table').click();
    await expect(sheet(page).getByRole('alert')).toHaveText('Nobody can play in here at the moment.');
    await context.unroute('**/api/poker/');
    await context.route('**/api/poker/', (route) => route.abort());
    await button(page, 'Open a table').click();
    await expect(sheet(page).getByRole('alert')).toHaveText('Nobody answers. Are you online?');
    await context.unroute('**/api/poker/');
    await open(page);
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
  });

  test('keeps what somebody has decided until the line is back', async ({ visit, friend, context }) => {
    const ana = await visit('backroom/poker/', { fine: SILENCE });
    const code = await open(ana);
    const rui = await friend('backroom/poker/', { hash: code });
    await called(rui, 'Rui');
    await button(rui, 'Sit down').click();
    await button(rui, 'Deal').click();
    // It has to be the turn of the one whose line gets cut.
    if ((await turn(ana, rui))[0] === rui) await button(rui, 'Call 5').click();
    await expect(button(ana, 'Fold')).toBeVisible(soon);
    await context.route('**/api/poker/', (route) => route.abort());
    await button(ana, 'Fold').click();
    await expect(sheet(ana).getByRole('alert')).toHaveText('Nobody answers at the moment. I keep trying.', soon);
    await expect(button(ana, 'Fold')).toBeHidden();
    await context.unroute('**/api/poker/');
    await expect(news(rui)).toHaveText(/^You win \d+ chips\. Everybody else has folded\.$/, soon);
    await expect(sheet(ana).getByRole('alert')).toHaveCount(0);
  });

  test('goes on asking when the server has stumbled in the middle of a game', async ({ visit, friend }) => {
    const [ana, rui] = await two(visit, friend);
    let times = 0;
    await rui.route('**/api/poker/', (route) => (++times < 3 ? route.fulfill({ json: { why: 'closed' } }) : route.fallback()));
    await expect.poll(() => times, soon).toBeGreaterThan(0);
    await button(ana, 'Deal').click();
    await expect(mine(rui).getByRole('img')).toHaveCount(2, soon);
    await expect(sheet(rui).getByRole('alert')).toHaveCount(0);
  });

  test('lets somebody go whose table has been cleared away meanwhile', async ({ visit }) => {
    const page = await visit('backroom/poker/');
    await open(page);
    await expect(button(page, 'Leave the table')).toBeVisible();
    await page.route('**/api/poker/', (route) => route.fulfill({ json: { why: 'gone' } }));
    await expect(sheet(page).getByRole('alert')).toHaveText(/^There is no such table\./, soon);
    await expect(button(page, 'Leave the table')).toBeHidden();
    await expect(button(page, 'Back to your table')).toBeHidden();
    await page.unroute('**/api/poker/');
    await open(page);
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
  });

  test('lets somebody go even if nobody answers, and back to their chair', async ({ visit, context }) => {
    const page = await visit('backroom/poker/', { fine: SILENCE });
    await open(page);
    await context.route('**/api/poker/', (route) => route.abort());
    await expect(sheet(page).getByRole('alert')).toHaveText('Nobody answers at the moment. I keep trying.', soon);
    await button(page, 'Leave the table').click();
    await expect(button(page, 'Open a table')).toBeVisible();
    await context.unroute('**/api/poker/');
    await button(page, 'Back to your table').click();
    await expect(news(page)).toHaveText('Nobody else is here yet.', soon);
  });

  test('knows somebody again who never heard that they had got a chair', async ({ visit, friend }) => {
    const ana = await visit('backroom/poker/');
    const code = await open(ana);
    const rui = await friend('backroom/poker/', { hash: code, fine: SILENCE });
    await called(rui, 'Rui');
    // The server hears it, but its answer gets lost, and so does everything after that.
    await rui.route('**/api/poker/', async (route) => {
      await route.fetch();
      await route.abort();
    });
    await button(rui, 'Sit down').click();
    await expect(chairs(ana)).toHaveCount(2, soon);
    await rui.unroute('**/api/poker/');
    await rui.reload();
    await expect(news(rui)).toHaveText('There are two of you. Whoever wants to can deal.', soon);
    await expect(chairs(rui)).toHaveCount(2);
  });

  test('asks nobody once somebody has left the table, or turned around on the way there', async ({ visit }) => {
    const page = await visit('backroom/poker/');
    await open(page);
    let asked = 0;
    page.on('request', (r) => r.url().includes('/api/poker') && asked++);
    await expect.poll(() => asked, soon).toBeGreaterThan(0);
    // Whoever stays after all still wants to know what is going on.
    await page.evaluate(() => {
      void window.casa.go('games');
      void window.casa.go('backroom/poker');
    });
    asked = 0;
    await expect.poll(() => asked, soon).toBeGreaterThan(1);
    await page.keyboard.press('Escape');
    await land(page, 'backroom');
    asked = 0;
    await page.waitForTimeout(4500);
    expect(asked).toBe(0);
    await page.evaluate(async () => {
      void window.casa.go('backroom/poker');
      while (window.casa.here !== 'backroom/poker') await new Promise(requestAnimationFrame);
    });
    await page.keyboard.press('Escape');
    await land(page, 'backroom');
    asked = 0;
    await page.waitForTimeout(4500);
    expect(asked).toBe(0);
  });

  test('tells whoever has never played what beats what', async ({ visit }) => {
    const page = await visit('backroom/poker/');
    const all = sheet(page).locator('.ranking');
    await all.locator('summary').click();
    await expect(all.locator('li')).toHaveCount(9);
    await expect(all.locator('li b')).toHaveText(['Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pairs', 'Pair', 'High card']);
    for (const cards of await all.locator('.cards').all()) await expect(cards.locator('.card')).toHaveCount(5);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, drawn: true });
    test('everybody has their name where nothing lies on top of it', async ({ visit }) => {
      const page = await visit('backroom/poker/');
      const code = await open(page, 'Wwwwwwwwwwwwww');
      for (const [i, name] of ['Mmmmmmmmmmmmmm', 'Eva', 'Wwwwwwwwwwwww', 'Marta', 'Mmmmmmmmmmmmm'].entries()) await ask(page, { do: 'sit', table: bare(code), key: String(i).repeat(32), name });
      const names = sheet(page).locator('.who:not(.pot)');
      await expect(names.filter({ visible: true })).toHaveCount(6, soon);
      await button(page, 'Deal').click();
      const boxes = await names.evaluateAll((all) => all.map((it) => it.getBoundingClientRect().toJSON() as DOMRect));
      const edge = (await sheet(page).locator('.sheet').boundingBox())!.y;
      const way = (await page.locator('.home').boundingBox())!;
      boxes.forEach((a, i) => {
        expect(a.x, `${i}`).toBeGreaterThanOrEqual(0);
        expect(a.right, `${i}`).toBeLessThanOrEqual(390);
        expect(a.y, `${i} and the way back`).toBeGreaterThanOrEqual(way.y + way.height);
        expect(a.bottom, `${i} and the sheet`).toBeLessThanOrEqual(edge);
        for (const [k, b] of boxes.entries()) if (k > i) expect(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y, `${i} and ${k}`).toBe(true);
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });
  });
});
