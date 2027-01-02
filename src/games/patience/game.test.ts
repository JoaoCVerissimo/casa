import { expect, test, vi } from 'vitest';
import { circles } from '../../../test/patience';
import { DEALS } from './deals';
import { Patience, type Solver } from './game';
import { deal, hint, type Move } from './rules';
import { look, solve, turning } from './solve';

/** The same that sits in the worker, only without one. */
const here = (): Solver => ({ look: vi.fn(async (table) => look(table)), turning: async (past) => turning(past), stop() {} });
/** A game with just these cards. */
function dealt(seed: number, draw: 1 | 3, solver = here()): Patience {
  let dice = 0;
  const it = new Patience(() => dice, solver);
  // Nobody gets the same cards twice in a row, so those of the first game are not in the hat.
  const all = DEALS[draw].split(' ').map(Number).filter((n) => n !== Number(DEALS[1].split(' ')[0]));
  dice = (all.indexOf(seed) + 0.5) / all.length;
  it.next = draw;
  it.fresh();
  expect(it.table).toEqual(deal(seed, draw));
  return it;
}
/** Follows the plain hints, which only know what somebody can see, until the stock has begun again three times for nothing. Nobody says anything on the way. */
async function strays(it: Patience): Promise<void> {
  for (let n = 0, idle = 0; idle < 3; n++) {
    await new Promise((go) => setTimeout(go));
    expect([it.lost, n < 500]).toEqual([false, true]);
    const move = hint(it.table)!;
    idle = move.to === 'stock' ? idle + 1 : move.from === 'stock' ? idle : 0;
    it.move(move);
  }
}

test('Every tenth deal in the list can really be won, with one card at a time and with three.', { timeout: 60_000 }, () => {
  for (const draw of [1, 3] as const) {
    const all = DEALS[draw].split(' ').map(Number);
    expect(all.length).toBeGreaterThan(300);
    expect(new Set(all).size).toBe(all.length);
    for (let i = 5; i < all.length; i += 10) expect(solve(deal(all[i]!, draw), 700)).not.toBe(null);
  }
});

test('Somebody plays a game to its end, takes a few moves back on the way, and has won once.', () => {
  const it = new Patience(() => 0.4);
  const way = solve(it.table, 700)!;
  for (const [i, move] of way.entries()) {
    expect(it.move(move)).toBe(true);
    if (i % 9 || it.won) continue;
    const { table } = it;
    it.back();
    expect(it.moves).toBe(i);
    it.move(move);
    expect(it.table).toEqual(table);
  }
  // The rest goes home by itself.
  it.finish();
  while (it.finishing) it.home();
  expect(it.won).toBe(true);
  expect(it.wins).toBe(1);
  expect(it.news).toContain('You have won');
  it.back();
  expect(it.won).toBe(true);
  it.fresh();
  expect(it.won).toBe(false);
  expect(it.moves).toBe(0);
});

test('Whoever follows the hints wins, with one card at a time and with three.', { timeout: 60_000 }, async () => {
  for (const draw of [1, 3] as const) {
    const all = DEALS[draw].split(' ').map(Number);
    for (let i = 7; i < all.length; i += 60) {
      const it = dealt(all[i]!, draw);
      for (let n = 0; !it.open && !it.won; n++) {
        expect(n, `${all[i]}`).toBeLessThan(400);
        await it.help();
        expect(it.move(it.shown!), `${all[i]}`).toBe(true);
      }
    }
  }
});

test('A game that is lost says so to whoever asks, and goes back to where it was not.', async () => {
  const it = dealt(570, 3);
  for (const table of circles(570, 3).slice(0, -1)) it.move(hint(table)!);
  const { moves } = it;
  expect(it.news).not.toContain('no way to win');
  await it.help();
  expect(it.news).toMatch(/^There is no way to win this any more\. (One move|\d+ moves) ago there still was\.$/);
  expect(it.shown).toBe(null);
  const { ago } = it;
  it.rewind();
  expect(it.moves).toBe(moves - ago);
  expect(it.proof).toHaveLength(moves - ago);
  expect([it.lost, it.ago]).toEqual([false, 0]);
  expect(look(it.table).way).not.toBe(null);
});

test('Nobody hears that a game is lost without asking, unless they have been through the whole stock twice for nothing.', async () => {
  const it = dealt(570, 3);
  await strays(it);
  await vi.waitFor(() => expect(it.news).toMatch(/^There is no way to win this any more\. .+ ago there still was\.$/));
});

test('Whoever goes round in circles in a game that can be won hears nothing, and neither does anybody if it takes too long to find out.', async () => {
  for (const solver of [here(), { ...here(), look: vi.fn(async () => ({ way: null, lost: false })) }]) {
    const it = dealt(570, 3, solver);
    // Eight times three cards, and back again.
    for (let i = 0; i < 27; i++) it.turn();
    expect(solver.look).toHaveBeenCalledTimes(1);
    await new Promise((go) => setTimeout(go));
    expect(it.news).toBe('The stock begins again.');
    expect([it.lost, it.shown]).toEqual([false, null]);
  }
});

test('A hint that nobody can work out in time is the plain one, and does not say anything about losing.', async () => {
  const it = dealt(570, 3, { ...here(), look: async () => ({ way: null, lost: false }) });
  await it.help();
  expect(it.shown).toEqual(hint(it.table));
  expect(it.lost).toBe(false);
  const broken = dealt(570, 3, { ...here(), look: () => Promise.reject(new Error('It did not arrive.')) });
  await broken.help();
  expect(broken.shown).toEqual(hint(broken.table));
});

test('A hint that comes after somebody has gone on is not shown any more.', async () => {
  const it = dealt(570, 3);
  const asked = it.help();
  it.turn();
  const { news } = it;
  await asked;
  expect([it.shown, it.news]).toEqual([null, news]);
});

test('With the cards of the day, a hint knows no more than whoever plays.', async () => {
  // Whoever knows all the cards would do this first. Nobody else would, because there are still cards in the stock.
  const way: Move[] = [{ from: 'waste', to: 'stock', many: 1 }];
  const it = new Patience(() => 0, { ...here(), look: async () => ({ way, lost: false }) });
  await it.help();
  expect(it.shown).toEqual(way[0]);
  it.choose(true);
  await it.help();
  expect(it.shown).toEqual(hint(it.table));
  expect(it.shown).not.toEqual(way[0]);
});
