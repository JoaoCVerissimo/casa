import { beforeEach, describe, expect, it } from 'vitest';
import { dice } from '../../lib/dice';
import { begin, bound, fresh, GONE, holds, LATE, leave, PAUSE, play, REST, rest, seatOf, sit, THINK, tick, type Game } from './game';
import { DEAL, legal, MOST, PACK, result, showing, standing, who } from './round';

let now = 0;
let game: Game;
let random = dice(1);
const shuffle = () => [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
beforeEach(() => {
  now = 1_000_000;
  game = fresh();
  random = dice(1);
});
const join = (...names: string[]) => names.forEach((name) => sit(game, name.toLowerCase(), name, -1, now));
const turn = () => standing(game).turn;
const led = () => (game.plays.length % 4 ? game.plays[game.plays.length - (game.plays.length % 4)] : undefined);
/** Whoever's turn it is plays the first card they may. */
const go = (card = legal(holds(game, turn()), led())[0]!) => play(game, turn(), game.round, game.plays.length, card, now);
const names = () => game.seats.map((p) => p?.name ?? null);
/** Plays on until the round is over. */
const finish = () => {
  while (game.phase === 'play') {
    now = Math.max(now, game.shown);
    expect(go()).toBe(true);
  }
};

describe('the chairs', () => {
  it('put the second one across from the first, because that is where a partner sits', () => {
    join('Ana', 'Rui');
    expect(names()).toEqual(['Ana', null, 'Rui', null]);
    join('Eva', 'Tom', 'Zoe');
    expect(names().toSorted()).toEqual(['Ana', 'Eva', 'Rui', 'Tom']);
  });
  it('can be chosen, and changed as long as nobody plays', () => {
    join('Ana');
    expect(sit(game, 'rui', 'Rui', 1, now)).toBe(true);
    expect(sit(game, 'eva', 'Eva', 1, now)).toBe(false);
    expect(sit(game, 'rui', 'Rui', 2, now)).toBe(true);
    expect(names()).toEqual(['Ana', null, 'Rui', null]);
    expect(game.news.map((it) => `${it.who} ${it.what}`)).toEqual(['Ana sits', 'Rui sits', 'Rui moves']);
    begin(game, now, shuffle);
    expect(sit(game, 'rui', 'Rui', 3, now)).toBe(false);
  });
  it('give two people of the same name different ones, but nobody a number for changing chairs', () => {
    join('Ana');
    sit(game, 'x', 'ana', 1, now);
    expect(names()).toEqual(['Ana', 'ana 2', null, null]);
    sit(game, 'ana', 'Ana', 3, now);
    expect(names()).toEqual([null, 'ana 2', null, 'Ana']);
  });
});

describe('a round', () => {
  it('begins with ten cards for everybody, and one of the dealer’s says what is trumps', () => {
    join('Ana');
    expect(begin(game, now, shuffle)).toBe(true);
    expect([game.dealer, game.round, game.phase]).toEqual([0, 1, 'play']);
    expect(game.hands.map((it) => it.length)).toEqual([10, 10, 10, 10]);
    expect(game.hands[0]).toContain(game.trump);
    // Ana has dealt, so the other three have played already.
    expect([game.plays.length, turn()]).toEqual([3, 0]);
  });

  it('lets the house play for whoever is not there, and nobody else', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    // The one after Ana is the house, and then it is up to Rui.
    expect([game.plays.length, turn()]).toEqual([1, 2]);
    expect(play(game, 0, 1, 1, game.hands[0]![0]!, now)).toBe(false);
    finish();
    expect(game.plays).toHaveLength(40);
    expect(new Set(game.plays).size).toBe(40);
  });

  it('is played by a house that knows nothing about the cards of the others', () => {
    let compared = 0;
    for (let round = 0; round < 48; round++) {
      game = fresh();
      join('Ana');
      begin(game, now, shuffle);
      while (turn() !== 0) go();
      // Everything stays as it is, only the three others have something else in their hands. Whoever plays next still does the same.
      const other = structuredClone(game);
      const next = 1;
      const [mine, theirs] = [holds(game, next), [2, 3].map((i) => holds(game, i).filter((c) => c !== game.trump))];
      other.hands[2] = [...other.hands[2]!.filter((c) => !theirs[0]!.includes(c)), ...theirs[1]!.slice(0, theirs[0]!.length), ...theirs[0]!.slice(theirs[1]!.length)];
      other.hands[3] = [...other.hands[3]!.filter((c) => !theirs[1]!.includes(c)), ...theirs[0]!.slice(0, theirs[1]!.length), ...theirs[1]!.slice(theirs[0]!.length)];
      const at = game.plays.length;
      const card = legal(holds(game, 0), led())[0]!;
      for (const it of [game, other]) play(it, 0, it.round, at, card, now);
      // Unless Ana was the last one in this trick.
      if (game.plays.length < at + 2 || who(game, at + 1) !== next) continue;
      compared++;
      expect(mine).toContain(game.plays[at + 1]);
      expect(other.plays[at + 1]).toBe(game.plays[at + 1]);
    }
    expect(compared).toBeGreaterThan(8);
  });
  it('only takes a card from whoever has it, when it is their turn, and only if it follows', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    // The gardener has led a heart, and Rui has some, but not only those.
    const [hearts, others] = [PACK.slice(10, 20), [...PACK.slice(0, 10), ...PACK.slice(20)]];
    game.hands = [others.slice(0, 10), [...hearts.slice(0, 5), ...others.slice(10, 15)], [...hearts.slice(5, 8), ...others.slice(15, 22)], [...hearts.slice(8), ...others.slice(22)]];
    game.plays = [hearts[0]!];
    const may = legal(holds(game, 2), led());
    expect(may).toEqual(hearts.slice(5, 8));
    const wrong = holds(game, 2).find((c) => !may.includes(c))!;
    expect(go(wrong)).toBe(false);
    expect(go(game.hands[0]![0]!)).toBe(false);
    // Twice the same, because an answer got lost.
    const step = game.plays.length;
    expect(play(game, 2, 1, step, may[0]!, now)).toBe(true);
    expect(play(game, 2, 1, step, may[0]!, now)).toBe(false);
    expect(play(game, 0, 2, game.plays.length, holds(game, 0)[0]!, now)).toBe(false);
  });

  it('gives everybody the time to see what the house has played, and then as long as anybody else', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    expect(game.until).toBe(now + DEAL + showing(0) + THINK);
    now = game.shown + 5000;
    const from = game.plays.length;
    go();
    let long = 0;
    for (let i = from; i < game.plays.length; i++) long += showing(i);
    expect(game.until).toBe(now + long + THINK);
  });

  it('does not make anybody wait for cards that nobody has to look at', () => {
    // Somebody who has just loaded the page sees everything at once, so they can be faster than the cards.
    join('Ana');
    begin(game, now, shuffle);
    while (game.phase === 'play') expect(go()).toBe(true);
    expect(game.shown - now).toBeLessThanOrEqual(MOST);
    expect(game.until).toBe(game.shown + (game.won === null ? PAUSE : REST));
  });
  it('ends with the points, and the next one comes by itself', () => {
    join('Ana');
    begin(game, now, shuffle);
    finish();
    const { side, games } = result(game);
    expect(game.score[side!]).toBe(games);
    expect(game.until).toBe(game.shown + PAUSE);
    now = game.until - 1;
    expect(tick(game, now, shuffle)).toBe(false);
    now++;
    expect(tick(game, now, shuffle)).toBe(true);
    // The next one to the right deals.
    expect([game.round, game.dealer, game.phase, turn()]).toEqual([2, 1, 'play', 0]);
  });

  it('is worth more after a draw, and the match ends with four games', () => {
    join('Ana');
    begin(game, now, shuffle);
    let [draws, matches] = [0, 0];
    for (let i = 0; i < 160 && !(draws && matches); i++) {
      const before = [...game.score];
      const { extra } = game;
      finish();
      const { side, games } = result(game, extra);
      if (side !== null) expect(game.score[side]).toBe(before[side]! + games);
      else expect(game.score).toEqual(before);
      expect(game.won).toBe(side !== null && game.score[side] >= 4 ? side : null);
      expect(game.until - game.shown).toBe(game.won === null ? PAUSE : REST);
      const over = game.won !== null;
      now = game.until;
      tick(game, now, shuffle);
      expect(game.extra).toBe(side === null ? extra + 1 : 0);
      if (side === null) draws++;
      if (!over) continue;
      matches++;
      expect(game.score).toEqual([0, 0]);
      expect(game.matches[0] + game.matches[1]).toBe(matches);
    }
    expect(Math.min(draws, matches)).toBeGreaterThan(0);
  });
});

describe('whoever is late, or away', () => {
  it('has the house play for them, until they come back', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    now = game.until + LATE - 1;
    expect(tick(game, now, shuffle)).toBe(false);
    now++;
    expect(tick(game, now, shuffle)).toBe(true);
    expect(game.seats[2]).toMatchObject({ name: 'Rui', away: now });
    expect(game.news.at(-1)).toMatchObject({ who: 'Rui', what: 'late' });
    // The house has played for him and for the gardener, and nobody hurries Ana any more.
    expect([turn(), game.until]).toEqual([0, 0]);
    go();
    expect(turn()).toBe(0);
    expect(rest(game, 2, false, now)).toBe(true);
    expect(game.until).toBeGreaterThan(now);
    // From then on, it is up to him again.
    for (let i = 0; i < 10 && turn() === 0; i++) go();
    expect(turn()).toBe(2);
  });

  it('does not come back to a round that has gone on without anybody', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    const many = game.plays.length;
    rest(game, 0, true, now);
    rest(game, 2, true, now);
    expect([game.plays.length, game.until, game.phase]).toEqual([many, 0, 'play']);
    now += 60_000;
    expect(tick(game, now, shuffle)).toBe(false);
    rest(game, 0, false, now);
    expect(turn()).toBe(0);
  });

  it('nobody hurries whoever plays with nobody but the house', () => {
    join('Ana');
    begin(game, now, shuffle);
    expect(game.until).toBe(0);
    now += GONE * 5;
    expect(tick(game, now, shuffle)).toBe(false);
    expect(go()).toBe(true);
    // As soon as somebody comes, there is a clock, and it only begins now.
    sit(game, 'rui', 'Rui', 2, now);
    expect(game.until === 0 || game.until >= now + THINK).toBe(true);
    expect(turn() === 0 ? game.until : now + THINK).toBeGreaterThanOrEqual(now + THINK);
    leave(game, 2, now);
    expect([turn(), game.until]).toEqual([0, 0]);
  });

  it('loses the chair after ten minutes, and the house keeps the cards', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    rest(game, 2, true, now);
    now += GONE + 1;
    while (tick(game, now, shuffle));
    expect(names()).toEqual(['Ana', null, null, null]);
    expect(game.phase).toBe('play');
    finish();
    expect(game.plays).toHaveLength(40);
  });

  it('and with nobody left, no new round begins', () => {
    join('Ana');
    begin(game, now, shuffle);
    finish();
    leave(game, 0, now);
    now = game.until;
    tick(game, now, shuffle);
    expect([game.phase, game.until]).toEqual(['before', 0]);
    expect(begin(game, now, shuffle)).toBe(false);
    join('Rui');
    expect(begin(game, now, shuffle)).toBe(true);
    // What has been won so far stays.
    expect(game.score[0] + game.score[1]).toBeGreaterThan(0);
  });
});

describe('whoever comes in the middle of a round', () => {
  it('goes on with the cards the house had there', () => {
    join('Ana');
    begin(game, now, shuffle);
    go();
    const had = holds(game, 2);
    join('Rui');
    expect(seatOf(game, 'rui')).toBe(2);
    expect(holds(game, 2)).toEqual(had);
    finish();
  });
  it('can’t get up and sit down somewhere else, once they have seen their cards', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    leave(game, 2, now);
    expect(bound(game, 'rui')).toBe(2);
    expect(sit(game, 'rui', 'Rui', 1, now)).toBe(false);
    // Somebody else may have their chair by now.
    sit(game, 'eva', 'Eva', 2, now);
    expect(sit(game, 'rui', 'Rui', -1, now)).toBe(false);
    leave(game, 2, now);
    expect(sit(game, 'rui', 'Rui', -1, now)).toBe(true);
    finish();
    leave(game, 2, now);
    expect(bound(game, 'rui')).toBe(-1);
    expect(sit(game, 'rui', 'Rui', 1, now)).toBe(true);
  });
});

it('gets through a whole evening with people who come and go', () => {
  const people = ['Ana', 'Rui', 'Eva', 'Tom', 'Zoe'];
  const any = dice(42);
  const one = <T,>(all: readonly T[]) => all[Math.floor(any() * all.length)]!;
  for (let i = 0; i < 1500; i++) {
    now += any() < 0.02 ? 60_000 : 900;
    while (tick(game, now, shuffle));
    const name = one(people);
    const seat = seatOf(game, name);
    const what = any();
    if (what < 0.02) sit(game, name, name, Math.floor(any() * 5) - 1, now);
    else if (what < 0.03 && seat >= 0) leave(game, seat, now);
    else if (what < 0.05 && seat >= 0) rest(game, seat, any() < 0.4, now);
    else if (what < 0.1) begin(game, now, shuffle);
    else if (game.phase === 'play' && game.seats[turn()] && !game.seats[turn()]!.away) expect(go()).toBe(true);
    // Whatever happens, there are 40 cards, and nobody waits for a chair without anybody on it.
    if (game.phase !== 'play') continue;
    expect(new Set([...game.plays, ...[0, 1, 2, 3].flatMap((s) => holds(game, s))]).size).toBe(40);
    if (game.seats.some((p) => p && !p.away)) expect(game.seats[turn()]?.away).toBe(0);
  }
  expect(game.round).toBeGreaterThan(5);
}, 60_000);
