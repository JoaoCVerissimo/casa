import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { HEADS } from '../../src/games/chess/profiles';
import { BISHOP, QUEEN } from '../../src/games/chess/rules';
import { DEALS } from '../../src/games/patience/deals';
import { laid, next, spot, SPOTS } from '../../src/games/patience/layout';
import { called, deal, hint, open, play, type Move, type Spot, type Table } from '../../src/games/patience/rules';
import { solve } from '../../src/games/patience/solve';
import { CARDS, CHESS, TABLE } from '../../src/games/plan';
import { circles } from '../patience';
import { hear, listen } from './ear';
import { drag, expect, land, PATIENT, photo, settled, tab, test, touch } from './kit';
import { points, squares } from './tables';

const sheet = (page: Page, id: string) => page.locator(`[data-games=${id}]`);
const news = (page: Page, id: string) => sheet(page, id).getByRole('status');
const figure = (page: Page, id: string, name: string) => sheet(page, id).locator('.figures div', { has: page.getByText(name, { exact: true }) }).locator('dd');

/** Leaves a game behind that somebody has begun some other day. */
const left = (page: Page, game: string, kept: object) => page.addInitScript(([game, kept]) => localStorage.getItem(`games:${game}`) ?? localStorage.setItem(`games:${game}`, kept!), [game, JSON.stringify(kept)] as const);

test.describe('the chess pieces', () => {
  test.use({ drawn: true, contextOptions: { reducedMotion: 'reduce' } });

  for (const [when, at] of [['by day', '2026-06-21T13:00'], ['at night', '2026-12-03T23:00']] as const)
    test(`can be told apart ${when}, and from the squares they stand on`, async ({ visit }) => {
      const page = await visit('games/chess/', { at });
      // The room only comes up slowly.
      await expect(page.locator('.postcard img')).toHaveCount(0);
      await settled(page);
      const seen = await points(page, 'chess');
      const { data, info } = await sharp(await photo(page)).greyscale().raw().toBuffer({ resolveWithObject: true });
      const scale = info.width / page.viewportSize()!.width;
      /** How bright it is around a point above a square, from 0 to 255. */
      const bright = (square: string, up: number, across = 0, near = 0): number => {
        const { x, y } = seen(CHESS.x + (square.charCodeAt(0) - 100.5) * CHESS.square + across, CHESS.top + up, CHESS.z - (Number(square[1]) - 4.5) * CHESS.square + near);
        const all = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => data[((Math.round(y * scale) + i) * info.width + Math.round(x * scale) + j) * info.channels]!));
        return all.reduce((sum, it) => sum + it, 0) / all.length;
      };
      const foot = (square: string) => bright(square, 0.007, 0, 0.0135);
      // From above, a bishop, a queen and a king are three round things. So what is on top of them is made of the other wood.
      const tips = { bishop: ['c', HEADS[BISHOP]![1]], queen: ['d', HEADS[QUEEN]![1]], king: ['e', 0.0845] } as const;
      for (const [name, [file, up]] of Object.entries(tips)) {
        expect(bright(`${file}1`, up), `the tip of a white ${name} is dark`).toBeLessThan(foot(`${file}1`) * 0.6);
        expect(bright(`${file}8`, up), `the tip of a black ${name} is pale`).toBeGreaterThan(foot(`${file}8`) * 1.8);
      }
      // Nobody gets lost on a square of their own colour.
      expect(foot('a7'), 'a black pawn on a dark square').toBeLessThan(bright('a5', 0) * 0.75);
    });
});

test.describe('chess against the house', () => {
  const moves = (page: Page) => sheet(page, 'chess').getByRole('list', { name: 'All moves so far' }).locator('span');
  const write = async (page: Page, move: string) => {
    const field = sheet(page, 'chess').getByLabel('Your move, in letters');
    await field.fill(move);
    await field.press('Enter');
  };
  /** Until it is somebody's turn again. */
  const answered = (page: Page) => expect(news(page, 'chess')).toHaveText(/^The house plays \S+( .*)? Your move\.$/);

  test('with a hand on the pieces, and it is still there the next day', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('games/chess/');
    await expect(news(page, 'chess')).toHaveText('You begin.');
    const at = await squares(page);
    await drag(page, at('e2'), at('e4'));
    await expect(moves(page).first()).toHaveText('e4');
    await answered(page);
    // Whoever does not like to drag touches the piece, and then where it should go.
    await page.mouse.click(at('g1').x, at('g1').y);
    await page.mouse.click(at('f3').x, at('f3').y);
    await expect(moves(page).nth(2)).toHaveText('Nf3');
    await answered(page);
    const all = await moves(page).allTextContents();
    expect(all).toHaveLength(4);
    await page.reload();
    await expect(moves(page)).toHaveText(all);
    await answered(page);
  });

  test('with nothing but a keyboard', async ({ visit }) => {
    const page = await visit('games/chess/');
    const board = sheet(page, 'chess').getByRole('grid', { name: 'The board' });
    const on = board.locator(':focus');
    await board.locator('[tabindex="0"]').focus();
    await expect(on).toHaveAccessibleName('e1, white king');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    await expect(on).toHaveAccessibleName('d2, white pawn');
    await page.keyboard.press('Enter');
    await expect(on).toHaveAccessibleName('d2, white pawn, picked up');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(on).toHaveAccessibleName('d4, empty, can go here');
    // Nobody falls off the board.
    await page.keyboard.press('ArrowUp');
    await expect(on).toHaveAccessibleName('d5, empty');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(on).toHaveAccessibleName('d4, white pawn');
    await answered(page);
  });

  test('with letters, and it says so when something is not allowed', async ({ visit }) => {
    const page = await visit('games/chess/');
    const wrong = sheet(page, 'chess').getByRole('alert');
    await write(page, 'Ke2');
    await expect(wrong).toHaveText('“Ke2” is not a move right now.');
    await expect(moves(page)).toHaveCount(0);
    await write(page, 'c4');
    await expect(wrong).toBeHidden();
    await expect(moves(page).first()).toHaveText('c4');
    await answered(page);
  });

  test('can be taken back, and begun again from the other side', async ({ visit }) => {
    const page = await visit('games/chess/');
    const it = sheet(page, 'chess');
    await expect(it.getByRole('button', { name: 'Take it back' })).toBeDisabled();
    await write(page, 'e4');
    await answered(page);
    await it.getByRole('button', { name: 'Take it back' }).click();
    await expect(news(page, 'chess')).toHaveText('You begin.');
    await expect(moves(page)).toHaveCount(0);
    await write(page, 'd4');
    await answered(page);
    await it.getByRole('radio', { name: 'Black' }).check();
    // Something would be gone, so it asks first.
    await it.getByRole('button', { name: 'New game' }).click();
    await expect(moves(page)).toHaveCount(2);
    await it.getByRole('button', { name: 'Really? This one will be gone' }).click();
    await expect(moves(page)).toHaveCount(1);
    await answered(page);
    const at = await squares(page, -1);
    await drag(page, at('a7'), at('a6'));
    await expect(moves(page)).toHaveCount(3);
    await answered(page);
  });

  test('ends when somebody is mated', async ({ visit, page }) => {
    await left(page, 'chess', { moves: ['f2f3', 'e7e5', 'g2g4'], side: -1 });
    await visit('games/chess/');
    await answered(page);
    const at = await squares(page, -1);
    await drag(page, at('d8'), at('h4'));
    await expect(news(page, 'chess')).toHaveText('Qh4# Checkmate. You win.');
    await write(page, 'a6');
    await expect(sheet(page, 'chess').getByRole('alert')).toHaveText('This game is over.');
    // There is nothing to lose any more, so nobody has to say it twice.
    await sheet(page, 'chess').getByRole('button', { name: 'New game' }).click();
    await expect(moves(page)).toHaveCount(1);
  });

  test.describe('once it is over', () => {
    /** The scholar's mate: black has let it happen at the third move. */
    const over = { moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'], side: -1 };
    const slide = (page: Page) => sheet(page, 'chess').getByRole('slider', { name: 'Where in the game' });
    const status = (page: Page) => sheet(page, 'chess').locator('.news');
    const turned = (page: Page) => sheet(page, 'chess').getByRole('list', { name: 'Where it turned' }).getByRole('listitem');
    const button = (page: Page, name: string) => sheet(page, 'chess').getByRole('button', { name, exact: true });
    /** What the board on the table shows, and not only the sheet. */
    const lies = (page: Page, square: string) => sheet(page, 'chess').getByRole('grid').getByRole('gridcell', { name: new RegExp(`^${square},`) });

    test('the house shows where it turned, and leads back to the end', { tag: '@core' }, async ({ visit, page }) => {
      await left(page, 'chess', over);
      await visit('games/chess/');
      await expect(status(page)).toHaveText('Qxf7# Checkmate. The house wins this one.');
      await button(page, 'Look back at it').click();
      await expect(slide(page)).toBeFocused();
      await expect(turned(page)).toHaveCount(1, { timeout: 40_000 * PATIENT });
      await expect(turned(page)).toContainText(/^This lets White mate at once, with Qxf7#\. Better was \S+\./);
      await expect(sheet(page, 'chess').getByRole('progressbar')).toBeHidden();

      await button(page, '3… Nf6').click();
      await expect(status(page)).toHaveText('3… Nf6, by Black. White has a mate in one.');
      await expect(lies(page, 'f6')).toHaveAccessibleName('f6, black knight');
      await expect(lies(page, 'f7')).toHaveAccessibleName('f7, black pawn');
      // What would have been better is on the board as well, and the knight is back where it was.
      await turned(page).getByRole('button', { name: /^Show me/ }).click();
      await expect(status(page)).toHaveText(/^3… \S+ would have been better for Black\.$/);
      await expect(lies(page, 'f6')).not.toHaveAccessibleName('f6, black knight');

      await button(page, 'Done looking').click();
      await expect(status(page)).toHaveText('Qxf7# Checkmate. The house wins this one.');
      await expect(lies(page, 'f7')).toHaveAccessibleName('f7, white queen');
      await expect(button(page, 'Look back at it')).toBeFocused();
      // Nothing of that has touched the game.
      expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('games:chess')!) as { moves: string[] }).moves)).toEqual(over.moves);
      await button(page, 'Look back at it').click();
      await expect(turned(page)).toHaveCount(1);
    });

    test('with nothing but a keyboard, and somebody may have enough of it', async ({ visit, page }) => {
      await left(page, 'chess', over);
      await visit('games/chess/');
      await button(page, 'Look back at it').focus();
      await page.keyboard.press('Enter');
      await expect(slide(page)).toBeFocused();
      await button(page, 'Stop').focus();
      await page.keyboard.press('Enter');
      await expect(sheet(page, 'chess').getByRole('progressbar')).toBeHidden();
      await expect(turned(page)).toHaveCount(0);
      // Looking around works all the same.
      await slide(page).focus();
      await page.keyboard.press('ArrowLeft');
      await expect(slide(page)).toHaveAttribute('aria-valuetext', '3… Nf6, by Black.');
      await expect(lies(page, 'h5')).toHaveAccessibleName('h5, white queen');
      await page.keyboard.press('Home');
      await expect(status(page)).toHaveText('Before the first move.');
      await expect(lies(page, 'e2')).toHaveAccessibleName('e2, white pawn');
      await expect(button(page, 'Back')).toBeDisabled();
      await button(page, 'On').press('Enter');
      await expect(status(page)).toHaveText('1. e4, by White.');
      await button(page, 'Go through it').press('Enter');
      await expect(turned(page)).toHaveCount(1, { timeout: 40_000 * PATIENT });
    });

    test('and nobody gets any help before that', async ({ visit, page }) => {
      await left(page, 'chess', over);
      await visit('games/chess/');
      await button(page, 'Look back at it').click();
      await expect(slide(page)).toBeVisible();
      // Whoever takes their move back still plays, so there is nothing more to see.
      await button(page, 'Take it back').click();
      await expect(slide(page)).toBeHidden();
      await expect(button(page, 'Look back at it')).toBeHidden();
      await expect(turned(page)).toHaveCount(0);
      await expect(moves(page)).toHaveCount(5);
    });

    test.describe('on a phone', () => {
      test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
      test('with a finger', async ({ visit, page }) => {
        await left(page, 'chess', over);
        await visit('games/chess/');
        await button(page, 'Look back at it').tap();
        await expect(slide(page)).toBeVisible();
        for (const name of ['Start', 'Back', 'On', 'End']) {
          const { width, height } = (await button(page, name).boundingBox())!;
          expect(Math.min(width, height), name).toBeGreaterThanOrEqual(40);
        }
        // The slide runs from the first position to the last one, and a finger can go anywhere on it.
        const box = (await slide(page).boundingBox())!;
        await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height / 2);
        await expect(status(page)).toHaveText(/^2\. Bc4, by White\.|^2… Nc6, by Black\./);
        await expect(turned(page)).toHaveCount(1, { timeout: 40_000 * PATIENT });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      });
    });
  });

  test('asks what a pawn becomes, once there is one that gets there', async ({ visit, page }) => {
    await left(page, 'chess', { moves: ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'g8f6'], side: 1 });
    await visit('games/chess/');
    const it = sheet(page, 'chess');
    await expect(it.getByRole('group', { name: 'A pawn on the last row becomes a' })).toBeVisible();
    await it.getByRole('radio', { name: 'Knight' }).check();
    const at = await squares(page);
    await drag(page, at('b7'), at('a8'));
    await expect(moves(page).nth(8)).toHaveText('bxa8=N');
    await expect(it.getByRole('group', { name: 'A pawn on the last row becomes a' })).toBeHidden();
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('with a finger', async ({ visit }) => {
      const page = await visit('games/chess/');
      const at = await squares(page);
      for (const name of ['e2', 'e4']) await page.touchscreen.tap(at(name).x, at(name).y);
      await expect(moves(page).first()).toHaveText('e4');
    });
  });
});

test.describe('pool', () => {
  const table = async (page: Page) => {
    const at = await points(page, 'pool');
    return (x: number, y: number) => at(TABLE.x + x, TABLE.bed, TABLE.z - y);
  };
  const POCKET = [1.12, 0.56] as const;

  test('is played by holding on, and letting go', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('games/pool/');
    await expect(news(page, 'pool')).toHaveText('Aim, and break them up.');
    await expect(figure(page, 'pool', 'Left')).toHaveText('15');
    const { x, y } = (await table(page))(0.4, 0.004);
    await page.mouse.move(x, y);
    // A short click only aims.
    await page.mouse.click(x, y);
    await expect(figure(page, 'pool', 'Shots')).toHaveText('0');
    await page.mouse.down();
    await expect.poll(async () => Number(await sheet(page, 'pool').getByLabel('How hard').inputValue())).toBeGreaterThan(70);
    await page.mouse.up();
    await expect(figure(page, 'pool', 'Shots')).toHaveText(/[12]/);
    // Until everybody has come to rest.
    await expect(news(page, 'pool')).toHaveText(/in\.|down\.|shot\./, { timeout: 25_000 * PATIENT });
    const many = await figure(page, 'pool', 'Left').textContent();
    await page.reload();
    await expect(figure(page, 'pool', 'Left')).toHaveText(many!);
    await expect(figure(page, 'pool', 'Shots')).toHaveText(/[12]/);
  });

  test('aims for whoever wants that, and is over when the table is empty', async ({ visit, page }) => {
    await left(page, 'pool', { balls: [[0, 0.3, 0.1], [3, 0.86, 0.38]], shots: 20, best: 24 });
    await visit('games/pool/');
    const it = sheet(page, 'pool');
    await expect(figure(page, 'pool', 'Fewest')).toHaveText('24');
    await it.getByLabel('Aim for me').selectOption({ label: 'The 3, far right' });
    await it.getByRole('button', { name: 'Play', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(news(page, 'pool')).toContainText('The 3 is down.', { timeout: 20_000 * PATIENT });
    await expect(news(page, 'pool')).toContainText('The table is empty after 21 shots. That is 3 fewer than ever before.');
    await expect(figure(page, 'pool', 'Fewest')).toHaveText('21');
    await expect(it.getByRole('button', { name: 'Play', exact: true })).toBeHidden();
    await it.getByRole('button', { name: 'New game' }).click();
    await expect(figure(page, 'pool', 'Left')).toHaveText('15');
    await expect(figure(page, 'pool', 'Shots')).toHaveText('0');
  });

  test('gives the white one back, but not for free', async ({ visit, page }) => {
    await left(page, 'pool', { balls: [[0, 0.8, 0.24], [5, -0.6, -0.2]], shots: 3 });
    await visit('games/pool/');
    const { x, y } = (await table(page))(...POCKET);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.up();
    await expect(news(page, 'pool')).toHaveText('The white one went down too. That costs you a shot.', { timeout: 20_000 * PATIENT });
    await expect(figure(page, 'pool', 'Shots')).toHaveText('5');
    await expect(figure(page, 'pool', 'Left')).toHaveText('1');
  });

  test('with nothing but a keyboard, and somebody may change their mind', async ({ visit }) => {
    const page = await visit('games/pool/');
    const shots = figure(page, 'pool', 'Shots');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.down('Space');
    await page.waitForTimeout(400);
    // This only lets go of the cue. Whoever wants to leave as well says it once more.
    await page.keyboard.press('Escape');
    await page.keyboard.up('Space');
    await expect(shots).toHaveText('0');
    await expect(page.locator('.casa')).toHaveAttribute('data-here', 'games/pool');
    await page.keyboard.down('Space');
    await page.waitForTimeout(400);
    await page.keyboard.up('Space');
    await expect(shots).toHaveText('1');
    await page.keyboard.press('Escape');
    await land(page, 'games');
  });

  test('can be told where the tip meets the ball', async ({ visit }) => {
    const page = await visit('games/pool/');
    const it = sheet(page, 'pool');
    const ball = (await it.locator('.tip').boundingBox())!;
    await page.mouse.click(ball.x + ball.width / 2, ball.y + ball.height * 0.2);
    const up = it.getByRole('slider', { name: 'from low to high' });
    await expect.poll(async () => Number(await up.inputValue())).toBeGreaterThan(50);
    await expect(it.getByRole('slider', { name: 'from left to right' })).toHaveValue('0');
    await up.focus();
    await page.keyboard.press('Home');
    await expect(up).toHaveValue('-100');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('a finger on the table only aims', async ({ visit }) => {
      const page = await visit('games/pool/');
      const at = await points(page, 'pool');
      const { x, y } = at(TABLE.x + 0.1, TABLE.bed, TABLE.z);
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(300);
      await expect(figure(page, 'pool', 'Shots')).toHaveText('0');
      // Nobody has to look for the button. It is right below the table, also on a small phone.
      await page.setViewportSize({ width: 390, height: 664 });
      const button = (await sheet(page, 'pool').getByRole('button', { name: 'Play', exact: true }).boundingBox())!;
      expect(button.y + button.height).toBeLessThan(664);
      await sheet(page, 'pool').getByRole('button', { name: 'Play', exact: true }).tap();
      await expect(figure(page, 'pool', 'Shots')).toHaveText('1');
    });
  });
});

test.describe('patience', () => {
  /** A deal, and how to win it. The table and the way are worked out here, so the page has to play by the same rules. */
  const SEED = Number(DEALS[1].split(' ')[0]);
  const way = () => solve(deal(SEED, 1), 200_000)!;
  const after = (moves: Move[]): Table => moves.reduce(play, deal(SEED, 1));
  const kept = (moves: Move[], more: object = {}) => ({ seed: SEED, draw: 1, moves: moves.map((m) => [m.from, m.to, m.many]), ...more });
  const cards = async (page: Page) => {
    const at = await points(page, 'patience');
    return ([x, z]: [number, number]) => at(CARDS.x + x, CARDS.top, CARDS.z + z);
  };
  /** Where to take hold of whatever a move takes along, and where to let go of it. */
  const grip = (table: Table, { from, to, many }: Move): [[number, number], [number, number]] => {
    const pile = laid(table).filter((l) => l.spot === from);
    const it = pile.at(-many)!;
    // Whatever lies further down only shows its upper edge.
    return [[it.x, many > 1 ? it.z - 0.047 : it.z], next(table, to)];
  };
  const button = (page: Page, at: Spot) => sheet(page, 'patience').getByRole('toolbar', { name: 'The cards' }).getByRole('button').nth(SPOTS.indexOf(at));

  test('is played by dragging cards, and by touching them', { tag: '@core' }, async ({ visit, page }) => {
    const all = way();
    const i = all.findIndex((m) => m.from.startsWith('pile') && m.to.startsWith('pile'));
    await left(page, 'patience', kept(all.slice(0, i)));
    await visit('games/patience/');
    const at = await cards(page);
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(i));
    const move = all[i]!;
    const table = after(all.slice(0, i));
    const [from, to] = grip(table, move).map(at) as [{ x: number; y: number }, { x: number; y: number }];
    await drag(page, from, to);
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(i + 1));
    const card = called(laid(table).filter((l) => l.spot === move.from).at(-move.many)!.card);
    await expect(news(page, 'patience')).toContainText(`${card[0]!.toUpperCase()}${card.slice(1)}`);
    // The stock only wants to be touched.
    const stock = at(spot('stock'));
    await page.mouse.click(stock.x, stock.y);
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(i + 2));
    // Somewhere else it goes back to where it was.
    await drag(page, at(grip(play(table, move), { from: 'pile 6', to: 'pile 0', many: 1 })[0]), at(spot('stock')));
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(i + 2));
    await page.reload();
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(i + 2));
  });

  test('with nothing but a keyboard, until it is won', async ({ visit, page }) => {
    const all = way();
    // The last few moves before the rest is only work.
    let i = all.findIndex((_, k) => open(after(all.slice(0, k + 1))));
    if (i < 0) i = all.length - 1;
    const first = Math.max(0, i - 5);
    await left(page, 'patience', kept(all.slice(0, first), { won: 2 }));
    await visit('games/patience/');
    const it = sheet(page, 'patience');
    await expect(figure(page, 'patience', 'Games won')).toHaveText('2');
    const finish = it.getByRole('button', { name: 'Put the rest home' });
    await expect(finish).toBeHidden();
    await button(page, 'stock').focus();
    let here = 0;
    const walk = async (to: Spot) => {
      const goal = SPOTS.indexOf(to);
      for (; here < goal; here++) await page.keyboard.press('ArrowRight');
      for (; here > goal; here--) await page.keyboard.press('ArrowLeft');
      await expect(button(page, to)).toBeFocused();
    };
    for (let k = first; k <= i; k++) {
      const { from, to, many } = all[k]!;
      if (from === 'stock' || to === 'stock') {
        await walk('stock');
        await page.keyboard.press('Enter');
      } else {
        await walk(from);
        for (let n = 1; n < many; n++) await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        await walk(to);
        await page.keyboard.press('Enter');
      }
      await expect(figure(page, 'patience', 'Moves')).toHaveText(String(k + 1));
    }
    await finish.click();
    await expect(news(page, 'patience')).toContainText('You have won, with', { timeout: 25_000 * PATIENT });
    await expect(figure(page, 'patience', 'At home')).toHaveText('52');
    await expect(figure(page, 'patience', 'Games won')).toHaveText('3');
    // A game that has been won stays won.
    await expect(it.getByRole('button', { name: 'Take it back' })).toBeDisabled();
  });

  test('gives a hint, takes things back, and asks before it deals again', async ({ visit, page }) => {
    await left(page, 'patience', kept(way().slice(0, 4)));
    await visit('games/patience/');
    const it = sheet(page, 'patience');
    await it.getByRole('button', { name: 'Give me a hint' }).click();
    await expect(news(page, 'patience')).toHaveText(/could go|Turn/);
    await it.getByRole('button', { name: 'Take it back' }).click();
    await expect(figure(page, 'patience', 'Moves')).toHaveText('3');
    await it.getByRole('radio', { name: 'Three' }).check();
    await it.getByRole('button', { name: 'New game' }).click();
    await expect(figure(page, 'patience', 'Moves')).toHaveText('3');
    await it.getByRole('button', { name: 'Really? This one will be gone' }).click();
    await expect(figure(page, 'patience', 'Moves')).toHaveText('0');
    await expect(button(page, 'stock')).toHaveAccessibleName('Stock, 24 cards. Turn over three');
    await expect(button(page, 'pile 6')).toHaveAccessibleName(/^Pile 7: 6 on their back, \w+ of \w+$/);
  });

  test('says that a game is lost to whoever asks, and goes back to where it was not', async ({ visit, page }) => {
    // With these cards, the plain hints end where nobody can win any more.
    const all = circles(570, 3).slice(0, -1).map((t) => hint(t)!);
    await left(page, 'patience', { seed: 570, draw: 3, moves: all.map((m) => [m.from, m.to, m.many]) });
    await visit('games/patience/');
    const it = sheet(page, 'patience');
    const rewind = it.getByRole('button', { name: 'Go back to there' });
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(all.length));
    await expect(rewind).toBeHidden();
    await it.getByRole('button', { name: 'Give me a hint' }).click();
    await expect(news(page, 'patience')).toHaveText(/^There is no way to win this any more\. (One move|\d+ moves) ago there still was\.$/, { timeout: 15_000 * PATIENT });
    // Somebody in the back has worked that out, and the room has not stood still for it.
    expect(page.workers().map((w) => w.url()).join()).toContain('solve.worker');
    const ago = Number(/(\d+) moves/.exec((await news(page, 'patience').textContent())!)?.[1] ?? 1);
    await rewind.click();
    await expect(figure(page, 'patience', 'Moves')).toHaveText(String(all.length - ago));
    await expect(rewind).toBeHidden();
    await it.getByRole('button', { name: 'Give me a hint' }).click();
    await expect(news(page, 'patience')).toHaveText(/could go|^Turn/);
  });
});

test.describe('pinball', () => {
  const score = async (page: Page) => Number((await figure(page, 'pinball', 'Points').textContent())!.replaceAll(',', ''));

  test('one ball, with nothing but a keyboard', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('games/pinball/');
    const it = sheet(page, 'pinball');
    await it.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(news(page, 'pinball')).toHaveText('Ball 1 of 5. Pull the plunger.');
    // Nobody knows where a ball goes. But all the way up there, it cannot help hitting something.
    await expect.poll(async () => {
      // On a slow computer the plunger is slow as well. After a gentle pull, a ball may roll past everything, and then it is the turn of the next one.
      if (/^Ball \d of 5/.test((await news(page, 'pinball').textContent())!)) {
        await page.keyboard.down('Space');
        await page.waitForTimeout(1000 * PATIENT);
        await page.keyboard.up('Space');
      }
      await page.keyboard.press('ArrowLeft', { delay: 60 });
      await page.keyboard.press('ArrowRight', { delay: 60 });
      return score(page);
    }, { timeout: 25_000 * PATIENT, intervals: [100] }).toBeGreaterThan(0);
    await expect(it.locator('.figures')).toContainText('of 5');
  });

  test('waits for whoever goes away in the middle of it', async ({ visit }) => {
    const page = await visit('games/pinball/');
    await sheet(page, 'pinball').getByRole('button', { name: 'Play', exact: true }).click();
    await page.keyboard.down('Space');
    await page.waitForTimeout(900);
    await page.keyboard.up('Space');
    await page.waitForTimeout(250);
    await page.keyboard.press('Escape');
    await land(page, 'games');
    await touch(page, 'games/pinball');
    await land(page, 'games/pinball');
    await expect(news(page, 'pinball')).toHaveText('The ball waits for you. Touch a flipper to go on.');
    const before = await score(page);
    await page.waitForTimeout(700);
    expect(await score(page)).toBe(before);
    await page.keyboard.press('ArrowLeft');
    await expect(news(page, 'pinball')).not.toHaveText('The ball waits for you. Touch a flipper to go on.');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
    test('a touch begins', async ({ visit }) => {
      const page = await visit('games/pinball/');
      await page.touchscreen.tap(200, 400);
      await expect(news(page, 'pinball')).toHaveText('Ball 1 of 5. Pull the plunger.');
    });
    test('the machine itself is the plunger, and then the flippers', async ({ visit, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chrome lends its fingers to a test.');
      const page = await visit('games/pinball/');
      const it = sheet(page, 'pinball');
      // Further down there is a button as well, and the way back up to the machine.
      await it.getByRole('button', { name: 'Play', exact: true }).tap();
      await expect(news(page, 'pinball')).toHaveText('Ball 1 of 5. Pull the plunger.');
      await expect.poll(() => it.evaluate((page) => page.scrollTop)).toBe(0);
      const chrome = await page.context().newCDPSession(page);
      const finger = (type: 'touchStart' | 'touchEnd', x = 0) => chrome.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x, y: 400 }] : [] });
      await finger('touchStart', 200);
      await page.waitForTimeout(1000);
      await finger('touchEnd');
      let side = 0;
      await expect.poll(async () => {
        await finger('touchStart', (side = 1 - side) ? 90 : 300);
        await page.waitForTimeout(80);
        await finger('touchEnd');
        return score(page);
      }, { timeout: 25_000 * PATIENT, intervals: [100] }).toBeGreaterThan(0);
      // Holding on must not bring up a menu, or mark any text.
      expect(await page.evaluate(() => String(getSelection()))).toBe('');
    });
  });
});

test('one box turns off the sound of all four', async ({ visit }) => {
  const page = await visit('games/chess/');
  await sheet(page, 'chess').getByLabel('Sound').uncheck();
  await page.keyboard.press('Escape');
  await land(page, 'games');
  await touch(page, 'games/pinball');
  await land(page, 'games/pinball');
  await expect(sheet(page, 'pinball').getByLabel('Sound')).not.toBeChecked();
});

test('all four are on the way of whoever only uses the tab key', async ({ visit }) => {
  const page = await visit('games/');
  const said: string[] = [];
  for (let i = 0; i < 8; i++) {
    await tab(page);
    said.push(await page.evaluate(() => (document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!).trim()));
  }
  expect(said).toEqual(expect.arrayContaining(['Chess', 'Pool', 'Patience', 'Pinball']));
});

test('a shot can be heard, and not when somebody wants it quiet', { tag: '@heard' }, async ({ visit, page }) => {
  await listen(page);
  await left(page, 'pool', { balls: [[0, -0.2, 0], [3, 0.2, 0]], shots: 1 });
  await visit('games/pool/');
  const it = sheet(page, 'pool');
  const loud = async () => {
    const heard = await hear(page, 2, () => it.getByRole('button', { name: 'Play', exact: true }).click());
    return heard.data.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  };
  expect(await loud()).toBeGreaterThan(0.05);
  await expect(it.getByRole('button', { name: 'Play', exact: true })).toBeEnabled({ timeout: 20_000 * PATIENT });
  await it.getByLabel('Sound').uncheck();
  expect(await loud()).toBeLessThan(0.001);
});
