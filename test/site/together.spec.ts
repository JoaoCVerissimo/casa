import type { Page } from '@playwright/test';
import { replayed } from '../../src/games/pool/eight';
import { told } from '../../src/games/sheets/pool.words';
import type { Seat, State } from '../../src/games/together/wire';
import { whole } from '../pool';
import { drag, expect, land, PATIENT, SILENCE, test } from './kit';
import { squares } from './tables';

/** Two people at one table, each with a browser of their own. The one from `visit` lays it, and the other one is a `friend`. */
const sheet = (page: Page) => page.locator('[data-games].here');
const news = (page: Page) => sheet(page).getByRole('status');
const button = (page: Page, name: string) => sheet(page).getByRole('button', { name, exact: true });
const moves = (page: Page) => sheet(page).getByRole('list', { name: 'All moves so far' }).locator('span');
const link = (page: Page) => sheet(page).getByLabel('Send this link to whoever you want to play with');
const write = async (page: Page, move: string) => {
  const field = sheet(page).getByLabel('Your move, in letters');
  await field.fill(move);
  await field.press('Enter');
};
/** It takes a few seconds until somebody finds out what the other one has done. */
const soon = { timeout: 12_000 * PATIENT };

/** Lays a table, and says what comes after the `#`. */
async function lay(page: Page, side: 'White' | 'Black' = 'White'): Promise<string> {
  await sheet(page).getByRole('radio', { name: side }).check();
  await button(page, 'Play with somebody').click();
  await expect(link(page)).toHaveValue(/\/games\/chess\/#with-[a-z2-9]{16}$/);
  const { hash } = new URL(await link(page).inputValue());
  expect(new URL(page.url()).hash).toBe(hash);
  return hash.slice(1);
}

test.describe('chess with somebody else', () => {
  test('from a link to a game, with nobody but the two of them', { tag: '@core' }, async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    const hash = await lay(ana);
    await expect(news(ana)).toHaveText('Nobody else is here yet. You can begin all the same.');

    const rui = await friend('games/chess/', { hash });
    await expect(news(rui)).toHaveText('Somebody would like to play chess with you. You would be black.');
    // Nobody sits down by accident, only because they have opened a link.
    await expect(link(ana)).toBeVisible();
    await button(rui, 'Sit down').click();
    await expect(news(rui)).toHaveText('There are two of you. They begin.');
    await expect(news(ana)).toHaveText('There are two of you. You begin.', soon);
    await expect(link(ana)).toBeHidden();

    const white = await squares(ana);
    await drag(ana, white('e2'), white('e4'));
    await expect(news(ana)).toHaveText('It is their turn.');
    await expect(news(rui)).toHaveText('They play e4. Your move.', soon);
    const black = await squares(rui, -1);
    await drag(rui, black('c7'), black('c5'));
    await expect(moves(rui)).toHaveText(['e4', 'c5']);
    await expect(news(ana)).toHaveText('They play c5. Your move.', soon);
    await expect(moves(ana)).toHaveText(['e4', 'c5']);
  });

  test('goes on where it was after the page has been closed, and leaves the game against the house alone', async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    await write(ana, 'd4');
    await expect(news(ana)).toHaveText(/^The house plays/);
    const house = await moves(ana).allTextContents();
    const hash = await lay(ana);
    await expect(moves(ana)).toHaveCount(0);
    const rui = await friend('games/chess/', { hash });
    await button(rui, 'Sit down').click();
    await write(ana, 'Nf3');
    await expect(news(rui)).toHaveText('They play Nf3. Your move.', soon);

    await rui.reload();
    await expect(news(rui)).toHaveText('They play Nf3. Your move.', soon);
    // Without the link as well, for whoever has lost it.
    await visit('games/chess/');
    await expect(moves(ana)).toHaveText(house);
    await button(ana, 'Go on with somebody').click();
    await expect(moves(ana)).toHaveText(['Nf3']);
    await expect(news(ana)).toHaveText('It is their turn.');
    await button(ana, 'Play against the house').click();
    await expect(moves(ana)).toHaveText(house);
    expect(new URL(ana.url()).hash).toBe('');
  });

  test('can be won, and played once more from the other side', async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    const rui = await friend('games/chess/', { hash: await lay(ana) });
    await button(rui, 'Sit down').click();
    for (const [i, move] of ['f3', 'e5', 'g4', 'Qh4#'].entries()) {
      const [who, other] = i % 2 ? [rui, ana] : [ana, rui];
      await write(who, move);
      await expect(moves(other)).toHaveCount(i + 1, soon);
    }
    await expect(news(rui)).toHaveText('Qh4# Checkmate. You win.');
    await expect(news(ana)).toHaveText('Qh4# Checkmate. They win this one.');
    await button(ana, 'Once more').click();
    await expect(news(ana)).toHaveText('There are two of you. They begin.');
    // Nobody is taken away from a board they may still be looking at, but they hear of it.
    await expect(news(rui)).toHaveText('Qh4# Checkmate. You win. The next game is waiting.', soon);
    await button(rui, 'Once more').click();
    await expect(news(rui)).toHaveText('There are two of you. You begin.');
    expect(rui.url().split('#')[1]).toBe(ana.url().split('#')[1]);
    await write(rui, 'e4');
    await expect(news(ana)).toHaveText('They play e4. Your move.', soon);
  });

  test('can be given up, but not by accident', async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    const rui = await friend('games/chess/', { hash: await lay(ana, 'Black') });
    await expect(news(rui)).toHaveText('Somebody would like to play chess with you. You would be white.');
    await button(rui, 'Sit down').click();
    await button(rui, 'Give up').click();
    await expect(news(rui)).toHaveText('There are two of you. You begin.');
    await button(rui, 'Really? Then they win').click();
    await expect(news(rui)).toHaveText('You have given up, so this one is theirs.');
    await expect(news(ana)).toHaveText('They have given up. You win.', soon);
    await write(rui, 'e4');
    await expect(sheet(rui).getByRole('alert')).toHaveText('This game is over.');
  });

  test('can be looked back at by both of them, but only once it is over', async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    const rui = await friend('games/chess/', { hash: await lay(ana) });
    await button(rui, 'Sit down').click();
    for (const [i, move] of ['f3', 'e5', 'g4'].entries()) {
      const [who, other] = i % 2 ? [rui, ana] : [ana, rui];
      await write(who, move);
      await expect(moves(other)).toHaveCount(i + 1, soon);
      // Nobody gets any help against somebody else.
      for (const page of [ana, rui]) await expect(button(page, 'Look back at it')).toBeHidden();
    }
    await write(rui, 'Qh4#');
    await button(rui, 'Look back at it').click();
    await expect(sheet(rui).getByRole('list', { name: 'Where it turned' }).getByRole('listitem')).toContainText(['This lets Black mate at once, with Qh4#.'], { timeout: 40_000 * PATIENT });
    await button(rui, 'Start').click();
    await expect(sheet(rui).locator('.news')).toHaveText(/^Before the first move\./);
    // The other one still sees the end, on a board of their own.
    await expect(news(ana)).toHaveText('Qh4# Checkmate. They win this one.', soon);
    await button(rui, 'Once more').click();
    await expect(sheet(rui).getByRole('slider', { name: 'Where in the game' })).toBeHidden();
    await expect(news(rui)).toHaveText('There are two of you. You begin.');
  });

  test('with nothing but a keyboard, without ever losing the place', async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    await button(ana, 'Play with somebody').press('Enter');
    // The key is gone, and the link is what comes next.
    await expect(link(ana)).toBeFocused();
    const rui = await friend('games/chess/', { hash: new URL(await link(ana).inputValue()).hash.slice(1) });
    await button(rui, 'Sit down').press('Enter');
    await expect(news(rui)).toHaveText('There are two of you. They begin.');
    await expect(button(rui, 'Give up')).toBeFocused();
    await write(ana, 'e4');
    await expect(news(rui)).toHaveText('They play e4. Your move.', soon);
    const on = sheet(rui).getByRole('grid', { name: 'The board' }).locator(':focus');
    await sheet(rui).getByRole('gridcell', { name: 'e8, black king' }).focus();
    for (const key of ['ArrowUp', 'Enter', 'ArrowUp', 'ArrowUp']) await rui.keyboard.press(key);
    await expect(on).toHaveAccessibleName('e5, empty, can go here');
    await rui.keyboard.press('Enter');
    await expect(news(rui)).toHaveText('It is their turn.');
    await expect(news(ana)).toHaveText('They play e5. Your move.', soon);
  });

  test('says on the tab that it is your turn, for whoever looks at something else meanwhile', async ({ visit, friend }) => {
    const ana = await visit('games/chess/');
    const rui = await friend('games/chess/', { hash: await lay(ana) });
    await button(rui, 'Sit down').click();
    const title = await rui.title();
    const look = (away: boolean) => rui.evaluate((away) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => away });
      document.dispatchEvent(new Event('visibilitychange'));
    }, away);
    await look(true);
    await write(ana, 'e4');
    // Nobody asks as often for somebody who is not looking.
    await expect.poll(() => rui.title(), { timeout: 25_000 * PATIENT }).toBe(`Your move. ${title}`);
    await look(false);
    expect(await rui.title()).toBe(title);
  });

  test('can be watched by whoever comes later', async ({ visit, friend, page }) => {
    const ana = await visit('games/chess/');
    const hash = await lay(ana);
    // Somebody else has sat down in the meantime.
    const table = hash.replace('with-', '');
    await page.evaluate(async (table) => {
      await fetch('/api/table/', { method: 'POST', body: JSON.stringify({ do: 'sit', table, key: 'c'.repeat(32) }) });
    }, table);
    const eva = await friend('games/chess/', { hash });
    await expect(news(eva)).toHaveText('Nobody has moved yet.');
    await expect(button(eva, 'Sit down')).toBeHidden();
    await write(ana, 'e4');
    await expect(news(eva)).toHaveText('White plays e4.', soon);
    // There is nothing for them to do but look.
    await expect(sheet(eva).getByLabel('Your move, in letters')).toBeHidden();
    await expect(button(eva, 'Give up')).toBeHidden();
  });

  test('says so when there is no such table', async ({ visit }) => {
    const page = await visit('games/chess/', { hash: 'with-aaaaaaaaaaaaaaaa' });
    await expect(sheet(page).getByRole('alert').first()).toHaveText('This table is not there any more. They get cleared away when nobody has touched them for a week.');
    await button(page, 'Play against the house').click();
    await expect(news(page)).toHaveText('You begin.');
  });

  test('says so when there is no server for it', async ({ visit, context }) => {
    await context.route('**/api/table/', (route) => route.fulfill({ json: { why: 'closed' } }));
    const page = await visit('games/chess/');
    await button(page, 'Play with somebody').click();
    await expect(sheet(page).getByRole('alert').first()).toHaveText('Nobody can play through a link at the moment.');
    // The house still does.
    await write(page, 'e4');
    await expect(news(page)).toHaveText(/^The house plays/);
  });

  test('keeps a move until the line is back', async ({ visit, friend, context }) => {
    const ana = await visit('games/chess/', { fine: SILENCE });
    const rui = await friend('games/chess/', { hash: await lay(ana) });
    await button(rui, 'Sit down').click();
    await expect(news(ana)).toHaveText('There are two of you. You begin.', soon);
    await context.route('**/api/table/', (route) => route.abort());
    await write(ana, 'e4');
    await expect(sheet(ana).getByRole('alert').first()).toHaveText('Nobody answers at the moment. I keep trying.', soon);
    await expect(moves(ana)).toHaveText(['e4']);
    await expect(moves(rui)).toHaveCount(0);
    await context.unroute('**/api/table/');
    await expect(news(rui)).toHaveText('They play e4. Your move.', soon);
    await expect(sheet(ana).getByRole('alert').first()).toBeHidden();
  });

  test('asks nobody once somebody has left the table', async ({ visit }) => {
    const page = await visit('games/chess/');
    await lay(page);
    let asked = 0;
    page.on('request', (r) => r.url().includes('/api/table') && asked++);
    await expect.poll(() => asked, soon).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await land(page, 'games');
    asked = 0;
    await page.waitForTimeout(4500);
    expect(asked).toBe(0);
  });
});

test.describe('pool with somebody else', () => {
  const play = (page: Page) => sheet(page).getByRole('button', { name: 'Play', exact: true });
  const left = (page: Page) => sheet(page).locator('.figures dt').allTextContents();
  /** Lays a table, and says what it is called. */
  const lay = async (page: Page): Promise<string> => {
    await button(page, 'Play with somebody').click();
    await expect(link(page)).toHaveValue(/\/games\/pool\/#with-[a-z2-9]{16}$/);
    return new URL(await link(page).inputValue()).hash.slice('#with-'.length);
  };
  /** What the server knows about it. Whoever asks like this is nobody who plays. */
  const ask = (page: Page, table: string, more: object = {}): Promise<State> => page.evaluate(async (it) => (await fetch('/api/table/', { method: 'POST', body: JSON.stringify(it) })).json() as Promise<State>, { do: 'look', table, key: 'e'.repeat(32), ...more });
  /** What both of them should be reading after all of these shots. The rules get worked out here once more. */
  const both = async (table: string, one: Page, other: Page) => {
    const state = await ask(one, table);
    const words = (seat: Seat) => told({ ...state, seat }, replayed(state.moves));
    // Until they have seen it, and everybody has come to rest.
    await expect(news(one)).toHaveText(words(1), { timeout: 40_000 * PATIENT });
    await expect(news(other)).toHaveText(words(-1), { timeout: 40_000 * PATIENT });
    return replayed(state.moves);
  };

  test('is seen by both of them, and ends the same way for both', { tag: '@core' }, async ({ visit, friend }) => {
    const ana = await visit('games/pool/');
    const table = await lay(ana);
    await expect(news(ana)).toHaveText('Nobody else is here yet. You can break all the same.');
    const rui = await friend('games/pool/', { hash: `with-${table}` });
    await expect(news(rui)).toHaveText('Somebody would like to play pool with you. They break.');
    await expect(play(rui)).toBeHidden();
    await button(rui, 'Sit down').click();
    await expect(news(rui)).toHaveText('There are two of you. They break.');
    await expect(play(rui)).toBeDisabled();

    await sheet(ana).getByLabel('How hard').fill('90');
    await play(ana).press('Enter');
    await expect(news(rui)).toHaveText('Here comes their shot.', soon);
    const { turn, told: last } = await both(table, ana, rui);
    expect(last!.by).toBe(1);
    // Only one of them has the cue now.
    const [next, waits] = turn === 1 ? [ana, rui] : [rui, ana];
    await expect(play(waits)).toBeDisabled();
    await play(next).press('Enter');
    await expect.poll(async () => (await ask(ana, table)).moves.length, soon).toBe(2);
    await both(table, ana, rui);
  });

  test('can be won, and whoever has been away finds the balls where they are', async ({ visit, friend }) => {
    const ana = await visit('games/pool/');
    const table = await lay(ana);
    const shots = whole(0.013);
    const seats = { [1]: 'a'.repeat(32), [-1]: 'b'.repeat(32) };
    // Two others play it up to the last shot, and then these two sit down on their chairs.
    const theirs = await ask(ana, table, { do: 'open', game: 'pool', seat: 1, key: seats[1] });
    await ask(ana, theirs.table, { do: 'sit', key: seats[-1] });
    for (const [n, move] of shots.slice(0, -1).entries()) expect((await ask(ana, theirs.table, { do: 'play', key: seats[replayed(shots.slice(0, n)).turn], n, move })).moves).toHaveLength(n + 1);
    const before = replayed(shots.slice(0, -1));
    const chair = async (page: Page, seat: Seat) => {
      await page.evaluate(([table, key]) => localStorage.setItem('games:together', JSON.stringify({ keys: { [table!]: key }, tables: { pool: table } })), [theirs.table, seats[seat]] as const);
      await page.goto('about:blank');
    };
    await chair(ana, 1);
    await visit('games/pool/');
    await button(ana, 'Go on with somebody').click();
    const rui = await friend('games/pool/', { hash: `with-${theirs.table}` });
    await expect(news(rui)).toContainText('is next');
    await chair(rui, -1);
    await friend('games/pool/', { hash: `with-${theirs.table}` });
    await both(theirs.table, ana, rui);
    expect(await left(ana)).toEqual(before.kind === 1 ? ['Yours, plain', 'Theirs, striped'] : ['Yours, striped', 'Theirs, plain']);
    expect(await left(rui)).toEqual(before.kind === 1 ? ['Yours, striped', 'Theirs, plain'] : ['Yours, plain', 'Theirs, striped']);

    await ask(ana, theirs.table, { do: 'play', key: seats[before.turn], n: shots.length - 1, move: shots.at(-1) });
    const { winner } = await both(theirs.table, ana, rui);
    await expect(news(winner === 1 ? ana : rui)).toContainText('You win.');
    await button(rui, 'Once more').click();
    // Whoever has waited the last time breaks now.
    await expect(news(rui)).toHaveText('There are two of you. You break.');
    await expect(news(ana)).toContainText('The next game is waiting.', soon);
  });

  test('leaves the table somebody plays at alone the way it was', async ({ visit, page }) => {
    await page.addInitScript(() => localStorage.getItem('games:pool') ?? localStorage.setItem('games:pool', JSON.stringify({ balls: [[0, 0.3, 0.1], [3, 0.86, 0.38]], shots: 20, best: 24 })));
    await visit('games/pool/');
    const figures = sheet(page).locator('.figures dd');
    await expect(figures).toHaveText(['20', '1', '24']);
    await lay(page);
    await expect(figures).toHaveText(['15']);
    await button(page, 'Play alone').click();
    await expect(figures).toHaveText(['20', '1', '24']);
    expect(new URL(page.url()).hash).toBe('');
    // A table where somebody plays chess is not one for pool.
    const chess = await ask(page, '', { do: 'open', game: 'chess', seat: 1 });
    await visit('games/pool/', { hash: `with-${chess.table}` });
    await expect(sheet(page).getByRole('alert').first()).toHaveText('This table is not there any more. They get cleared away when nobody has touched them for a week.');
  });
});
