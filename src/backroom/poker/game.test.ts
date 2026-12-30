import { beforeEach, describe, expect, it } from 'vitest';
import { cards, pack } from '../../../test/poker';
import { dice } from '../../lib/dice';
import { act, begin, BIG, buy, CHAIRS, fresh, GONE, LATE, leave, live, owes, PAUSE, range, rest, sit, SMALL, START, THINK, tick, TURN, type Game, type Move } from './game';

const any = pack('As Kh');

let game: Game;
let now: number;
beforeEach(() => {
  game = fresh();
  now = 1_000_000;
});
const table = (...names: string[]) => names.forEach((name) => sit(game, `id ${name}`, name));
const does = (name: string, move: Move, to = 0) => act(game, game.seats.findIndex((p) => p?.name === name), game.step, move, to, now);
const who = () => game.seats[game.turn]?.name ?? '';
const of = (name: string) => game.seats.find((p) => p?.name === name)!;
const chips = () => Object.fromEntries(game.seats.flatMap((p) => (p ? [[p.name, p.chips]] : [])));
const said = () => game.news.map(({ who, what, much }) => [who, what, much].filter(Boolean).join(' '));

describe('a hand', () => {
  it('goes from two cards to five on the table, with a round of bets before each', () => {
    table('Ana', 'Rui', 'Eva');
    // Rui is the first after the button, then Eva, and Ana has it.
    expect(begin(game, now, pack('Ks 2h Ah Kd 7c Ad 9s 8s 3d 4c 5h'))).toBe(true);
    expect([game.button, of('Rui').bet, of('Eva').bet, who()]).toEqual([0, SMALL, BIG, 'Ana']);
    expect(of('Rui').cards).toEqual(cards('Ks Kd'));
    expect(does('Ana', 'raise', 30)).toBe(true);
    expect(does('Rui', 'call')).toBe(true);
    expect(does('Eva', 'fold')).toBe(true);
    expect(game.board).toEqual(cards('9s 8s 3d'));
    expect(who()).toBe('Rui');
    does('Rui', 'check');
    does('Ana', 'raise', 50);
    does('Rui', 'call');
    expect(game.board).toHaveLength(4);
    does('Rui', 'check');
    does('Ana', 'check');
    expect(game.board).toHaveLength(5);
    does('Rui', 'raise', 100);
    does('Ana', 'call');
    // Aces against kings.
    expect(game).toMatchObject({ phase: 'over', turn: -1, shown: true, until: now + PAUSE });
    expect(chips()).toEqual({ Ana: 1190, Rui: 820, Eva: 990 });
    expect(game.won).toMatchObject([{ seat: 0, chips: 370 }]);
    expect(said().slice(-3)).toEqual(['Rui bet 100', 'Ana call 100', 'Ana wins 370']);
  });

  it('with only two, the one with the button puts in less, and begins before the first cards, but not after', () => {
    table('Ana', 'Rui');
    begin(game, now, any);
    expect([of('Ana').bet, of('Rui').bet, who()]).toEqual([SMALL, BIG, 'Ana']);
    does('Ana', 'call');
    // Rui has not said anything yet, and may raise.
    expect(who()).toBe('Rui');
    expect(range(game, 1)).toEqual([20, 1000]);
    does('Rui', 'check');
    expect([game.board.length, who()]).toEqual([3, 'Rui']);
  });

  it('is over as soon as nobody else is left, and nobody gets to see what somebody had', () => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
    does('Ana', 'raise', 200);
    does('Rui', 'fold');
    does('Eva', 'fold');
    expect(game).toMatchObject({ phase: 'over', shown: false, won: [{ seat: 0, chips: 25, worth: -1, cards: [] }] });
    expect(chips()).toEqual({ Ana: 1015, Rui: 995, Eva: 990 });
    // The rest of her two hundred never was in the game.
    expect(said().slice(-2)).toEqual(['Ana back 190', 'Ana wins 25']);
  });

  it('is followed by the next one, where somebody else has the button', () => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
    does('Ana', 'fold');
    does('Rui', 'fold');
    expect(tick(game, now + PAUSE - 1, any)).toBe(false);
    expect(tick(game, now + PAUSE, any)).toBe(true);
    expect(game).toMatchObject({ phase: 'play', hand: 2, button: 1, won: [] });
    expect(who()).toBe('Rui');
  });

  it('only listens to whose turn it is, and only once', () => {
    table('Ana', 'Rui');
    begin(game, now, any);
    const before = JSON.stringify(game);
    expect(does('Rui', 'fold')).toBe(false);
    expect(does('Ana', 'check')).toBe(false);
    for (const to of [0, 10, 19, 1001, 20.5, NaN, -50]) expect(does('Ana', 'raise', to), String(to)).toBe(false);
    expect(act(game, 0, game.step - 1, 'call', 0, now)).toBe(false);
    expect(JSON.stringify(game)).toBe(before);
    const { step } = game;
    expect(act(game, 0, step, 'call', 0, now)).toBe(true);
    expect(act(game, 0, step, 'call', 0, now)).toBe(false);
  });
});

describe('raising', () => {
  beforeEach(() => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
  });

  it('takes at least as much as the last one who did', () => {
    expect(range(game, 0)).toEqual([20, 1000]);
    does('Ana', 'raise', 60);
    expect(range(game, 1)).toEqual([110, 1000]);
    expect(does('Rui', 'raise', 100)).toBe(false);
    does('Rui', 'raise', 300);
    expect(range(game, 2)).toEqual([540, 1000]);
    does('Eva', 'fold');
    expect(range(game, 0)).toEqual([540, 1000]);
  });

  it('with less than that is only possible with everything, and does not let anybody raise again who has had their say', () => {
    of('Rui').chips = 145;
    does('Ana', 'raise', 100);
    does('Rui', 'raise', 150);
    expect(said().at(-1)).toBe('Rui all in 150');
    // Eva has not said anything yet, so she could. Ana could only do so after that.
    expect(range(game, 2)).toEqual([240, 1000]);
    does('Eva', 'call');
    expect([who(), owes(game, 0), range(game, 0)]).toEqual(['Ana', 50, null]);
    expect(does('Ana', 'raise', 400)).toBe(false);
    expect(does('Ana', 'call')).toBe(true);
    expect(game.board).toHaveLength(3);
  });

  it('is not possible when nobody is left who could answer', () => {
    does('Ana', 'raise', 1000);
    does('Rui', 'fold');
    expect(range(game, 2)).toBeNull();
    expect(owes(game, 2)).toBe(990);
  });
});

describe('with everything somebody has', () => {
  it('turns the rest of the cards at once, and leaves time to look at them', () => {
    table('Ana', 'Rui');
    begin(game, now, any);
    does('Ana', 'raise', 1000);
    expect(does('Rui', 'call')).toBe(true);
    expect(game).toMatchObject({ phase: 'over', shown: true, until: now + PAUSE + 3 * TURN });
    expect(game.board).toHaveLength(5);
    expect(said()).toEqual(expect.arrayContaining(['flop', 'turn', 'river']));
  });

  it('nobody wins more from anybody than they have put in themselves', () => {
    table('Ana', 'Rui', 'Eva', 'Tom');
    [50, 200, 600, 1000].forEach((much, i) => (game.seats[i]!.chips = much));
    // The button is Ana's, so Rui gets the first card. She has the best cards, Rui the next, then Eva, and Tom has nothing.
    begin(game, now, pack('Ks Qs 2h As Kh Qh 7c Ah 3d 4d 9c Jc 8s'));
    expect(who()).toBe('Tom');
    does('Tom', 'raise', 1000);
    does('Ana', 'call');
    does('Rui', 'call');
    does('Eva', 'call');
    // 4 times 50 for Ana, 3 times 150 for Rui, twice 400 for Eva. Tom gets back what nobody could match.
    expect(chips()).toEqual({ Ana: 200, Rui: 450, Eva: 800, Tom: 400 });
    expect(game.won.map((w) => [w.seat, w.chips]).sort()).toEqual([[0, 200], [1, 450], [2, 800]]);
  });

  it('shares when two of them have the same, and the chip that is left goes to the first one after the button', () => {
    table('Ana', 'Rui', 'Eva');
    of('Eva').chips = 25;
    begin(game, now, pack('As 2h Ah Kd 3c Kc Qs Js 10d 9h 9d'));
    does('Ana', 'raise', 25);
    does('Rui', 'call');
    does('Eva', 'call');
    for (let i = 0; i < 3; i++) for (const name of ['Rui', 'Ana']) does(name, 'check');
    expect(game.won.map((w) => [game.seats[w.seat]!.name, w.chips])).toEqual([['Rui', 38], ['Ana', 37]]);
  });

  it('somebody who can’t even pay what they have to put in is all in with that', () => {
    table('Ana', 'Rui');
    of('Rui').chips = 4;
    begin(game, now, pack('2h As 7d Ah Kd Kc Qs Js 3d'));
    // Ana has put in five, and that is enough. There is nothing to ask her any more.
    expect(game.phase).toBe('over');
    expect(chips()).toEqual({ Ana: 1004, Rui: 0 });
    expect(of('Rui').away).toBe(now);
  });
});

describe('whoever', () => {
  it('has lost everything sits out until they get more, and the others wait', () => {
    table('Ana', 'Rui');
    begin(game, now, pack('2h As 7d Ah Kd Kc Qs Js 3d'));
    does('Ana', 'raise', 1000);
    expect(buy(game, 1)).toBe(false);
    does('Rui', 'call');
    now = game.until;
    expect(tick(game, now, any)).toBe(true);
    expect(game).toMatchObject({ phase: 'before', board: [], until: 0 });
    expect(begin(game, now, any)).toBe(false);
    const broke = game.seats.findIndex((p) => !p?.chips && p);
    expect(rest(game, broke, false, now)).toBe(false);
    expect(buy(game, broke)).toBe(true);
    expect(game.seats[broke]).toMatchObject({ chips: START, bought: 2, away: 0 });
    expect(begin(game, now, any)).toBe(true);
  });

  it('does not answer in time stays in for free, or folds, and is not asked again until they are back', () => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
    expect(tick(game, now + THINK, any)).toBe(false);
    now += THINK + LATE;
    expect(tick(game, now, any)).toBe(true);
    expect(of('Ana')).toMatchObject({ folded: true, away: now });
    expect(who()).toBe('Rui');
    does('Rui', 'call');
    now += THINK + LATE;
    tick(game, now, any);
    // Eva has already put in what it takes.
    expect(of('Eva')).toMatchObject({ folded: false, away: now });
    expect([who(), game.board.length]).toEqual(['Rui', 3]);
    does('Rui', 'raise', 10);
    expect(game.phase).toBe('over');
    now = game.until;
    tick(game, now, any);
    expect(game.phase).toBe('before');
    rest(game, 0, false, now);
    expect(begin(game, now, any)).toBe(true);
    expect(game.seats.map((p) => p?.cards.length)).toEqual([2, 2, 0, undefined, undefined, undefined]);
  });

  it('is gone for good loses their chair', () => {
    table('Ana', 'Rui', 'Eva');
    rest(game, 2, true, now);
    begin(game, now, any);
    expect(of('Eva').cards).toEqual([]);
    does('Ana', 'fold');
    tick(game, now + GONE + 1, any);
    expect(game.seats[2]).toBeNull();
    // Even if nobody plays. Otherwise a table could be full of people who are not there.
    leave(game, 1, now);
    now = game.until;
    tick(game, now, any);
    rest(game, 0, true, now);
    expect([game.phase, game.seats.filter(Boolean).length]).toEqual(['before', 1]);
    expect(tick(game, now + GONE, any)).toBe(false);
    expect(tick(game, now + GONE + 1, any)).toBe(true);
    expect(game.seats.filter(Boolean)).toHaveLength(0);
  });

  it('gets up leaves in the middle what they have put in', () => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
    does('Ana', 'raise', 100);
    // Rui is thinking. Eva goes, with her ten on the table.
    leave(game, 2, now);
    expect(who()).toBe('Rui');
    does('Rui', 'fold');
    expect(game.won).toMatchObject([{ seat: 0, chips: 25 }]);
    now = game.until;
    tick(game, now, any);
    expect(game.seats[2]).toBeNull();
    // And then it is up to somebody else at once.
    const turn = game.turn;
    leave(game, turn, now);
    expect(game.phase).toBe('over');
  });

  it('gets up after a bet that nobody has answered to does not take anything from whoever stays', () => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
    does('Ana', 'raise', 300);
    leave(game, 0, now);
    does('Rui', 'call');
    does('Eva', 'call');
    for (let i = 0; i < 3; i++) for (const name of ['Rui', 'Eva']) does(name, 'check');
    expect(game.won.reduce((sum, w) => sum + w.chips, 0)).toBe(900);
  });

  it('gets up after winning keeps their chair until the next hand, because it says there who has won', () => {
    table('Ana', 'Rui', 'Eva', 'Leo', 'Mia', 'Zoe');
    begin(game, now, any);
    for (const name of ['Leo', 'Mia', 'Zoe', 'Ana', 'Rui']) does(name, 'fold');
    const { seat } = game.won[0]!;
    expect(game.seats[seat]!.name).toBe('Eva');
    leave(game, seat, now);
    // Somebody else would read that they have won.
    expect(sit(game, 'id Tom', 'Tom')).toBe(false);
    expect(game.seats[seat]!.name).toBe('Eva');
    tick(game, now + PAUSE, any);
    expect(game.seats[seat]).toBeNull();
    expect(game.phase).toBe('play');
    expect(sit(game, 'id Tom', 'Tom')).toBe(true);
  });

  it('comes back gets the chips they had, and new ones only if there were none left', () => {
    table('Ana', 'Rui');
    of('Ana').chips = 10;
    leave(game, 0, now);
    sit(game, 'id Ana', 'Ana');
    expect(of('Ana')).toMatchObject({ chips: 10, bought: 1 });
    of('Ana').chips = 0;
    leave(game, 0, now);
    sit(game, 'id Ana', 'Ana');
    expect(of('Ana')).toMatchObject({ chips: START, bought: 2 });
    // In the middle of a hand, it is still the same chair. But the cards are gone.
    begin(game, now, any);
    leave(game, 0, now);
    expect(game.phase).toBe('over');
    expect(sit(game, 'id Ana', 'Ana')).toBe(true);
    expect(game.seats.filter(Boolean)).toHaveLength(2);
    expect(of('Ana')).toMatchObject({ chips: START - SMALL, left: false, folded: true });
    tick(game, now + PAUSE, any);
    expect(of('Ana').cards).toHaveLength(2);
    // The same for whoever has been away for so long that the chair was given away.
    rest(game, 0, true, now);
    tick(game, now += PAUSE * 10, any);
    tick(game, now += PAUSE * 10, any);
    expect(game.phase).toBe('before');
    const { chips: had } = of('Ana');
    tick(game, now += GONE, any);
    expect(of('Ana')).toBeUndefined();
    sit(game, 'id Ana', 'Ana');
    expect(of('Ana').chips).toBe(had);
  });

  it('has put in the big blind does not have to do so again right after, whoever comes and goes', () => {
    table('Ana', 'Rui', 'Eva');
    begin(game, now, any);
    expect(of('Eva').bet).toBe(BIG);
    does('Ana', 'fold');
    does('Rui', 'fold');
    // The one with the button gets up, and only two are left.
    leave(game, 0, now);
    tick(game, now += PAUSE, any);
    expect([of('Rui').bet, of('Eva').bet]).toEqual([BIG, SMALL]);
    expect(game.seats[game.button]!.name).toBe('Eva');

    const roll = dice(7);
    let before = 'Rui';
    let [hands, news] = [0, 0];
    for (let i = 0; i < 600; i++) {
      // Whoever is asked folds, until the hand is over.
      while (game.phase === 'play') does(who(), 'fold');
      const there = game.seats.flatMap((p, seat) => (p && !p.left ? [seat] : []));
      if (there.length > 2 && roll() < 0.4) leave(game, there[Math.floor(roll() * there.length)]!, now);
      else if (roll() < 0.6) sit(game, `id ${++news}`, `Nr ${news}`);
      tick(game, now += PAUSE, any);
      const big = game.seats.filter((p) => p?.bet === BIG);
      expect(big).toHaveLength(1);
      expect(big[0]!.name).not.toBe(before);
      before = big[0]!.name;
      hands++;
    }
    expect(hands).toBe(600);
    expect(news).toBeGreaterThan(50);
  });

  it('comes to a full table, or for the second time, does not get a chair', () => {
    ['Ana', 'Ana', 'ana', 'Rui', 'Eva', 'Tom'].forEach((name, i) => sit(game, i < 3 ? `id ${i}` : `id ${name}`, name));
    expect(game.seats.map((p) => p!.name)).toEqual(['Ana', 'Ana 2', 'ana 3', 'Rui', 'Eva', 'Tom']);
    expect(sit(game, 'id Zoe', 'Zoe')).toBe(false);
    leave(game, 1, now);
    expect(sit(game, 'id Rui', 'Rui')).toBe(false);
    expect(sit(game, 'id Zoe', 'Zoe')).toBe(true);
  });
});

it('whatever anybody does, in ten thousand hands no chip gets lost and nobody waits forever', () => {
  const random = dice(7);
  const pick = (n: number) => Math.floor(random() * n);
  const shuffle = () => {
    const all = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const k = pick(i + 1);
      [all[i], all[k]] = [all[k]!, all[i]!];
    }
    return all;
  };
  let [hands, names, wins] = [0, 0, 0];
  /** All chips there should be. */
  let there = 0;
  const middle = () => game.seats.reduce((sum, p) => sum + (p ? p.chips + (game.phase === 'play' ? p.put : 0) : 0), 0);
  for (let i = 0; i < 260_000 && hands < 10_000; i++) {
    const odd = random();
    if (odd < 0.01 && sit(game, `id ${++names}`, `Somebody ${names}`)) there += START;
    else if (odd < 0.013) {
      const seat = pick(CHAIRS);
      const p = game.seats[seat];
      if (p && !p.left) {
        // Whatever they had left goes with them. The rest stays.
        there -= p.chips;
        p.chips = 0;
        const at = middle();
        leave(game, seat, now);
        // It may have been the last thing that hand was waiting for.
        expect(middle()).toBe(at);
      }
    } else if (odd < 0.02) {
      const seat = pick(CHAIRS);
      if (game.seats[seat] && !game.seats[seat].left) rest(game, seat, random() < 0.4, now);
    } else if (game.phase === 'play') {
      const { turn } = game;
      const p = game.seats[turn]!;
      expect(p.cards.length === 2 && !p.folded && p.chips > 0 && !p.away && !p.left).toBe(true);
      const [owed, may] = [owes(game, turn), range(game, turn)];
      if (random() < 0.01) {
        now = game.until + LATE;
        expect(tick(game, now, shuffle)).toBe(true);
      } else if (may && random() < 0.3) {
        expect(act(game, turn, game.step, 'raise', random() < 0.2 ? may[1] : may[0] + pick(Math.min(may[1] - may[0], 120) + 1), now)).toBe(true);
      } else expect(act(game, turn, game.step, owed ? (random() < 0.3 ? 'fold' : 'call') : 'check', 0, now)).toBe(true);
    } else if (game.phase === 'over') {
      hands++;
      wins += game.won.length;
      expect(game.won.length).toBeGreaterThan(0);
      if (game.shown) expect(game.board).toHaveLength(5);
      now = game.until;
      // Whoever has been away for too long takes their chips along.
      there -= game.seats.reduce((sum, p) => sum + (p?.away && now - p.away > GONE ? p.chips : 0), 0);
      expect(tick(game, now, shuffle)).toBe(true);
    } else {
      there -= game.seats.reduce((sum, p) => sum + (p?.away && now - p.away > GONE ? p.chips : 0), 0);
      game.seats.forEach((p, seat) => p?.away && now - p.away > GONE && (game.seats[seat] = null));
      game.seats.forEach((p, seat) => {
        if (p && !p.chips && buy(game, seat)) there += START;
        else if (p?.away) rest(game, seat, false, now);
      });
      if (!begin(game, now, shuffle) && sit(game, `id ${++names}`, `Somebody ${names}`)) there += START;
    }
    expect(middle()).toBe(there);
    const open = [...game.seats.flatMap((p) => p?.cards ?? []), ...game.board, ...game.deck];
    expect(new Set(open).size).toBe(open.length);
    expect(game.seats.every((p) => !p || (p.chips >= 0 && Number.isInteger(p.chips)))).toBe(true);
    if (game.phase === 'play') expect(live(game).length).toBeGreaterThan(1);
  }
  expect(hands).toBe(10_000);
  expect(wins).toBeGreaterThan(hands);
}, 60_000);
