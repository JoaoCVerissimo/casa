import type { Shuffle } from '../table/server.ts';
import { best } from './hands.ts';

/**
 * A table for poker, Texas hold'em without a limit, for two to six people. Everything about it is in here: whose turn it
 * is, what they may do, and who gets what in the end. It runs on the server, because it knows all the cards, and nobody
 * at the table may. What each of them gets to see is up to `wire.ts` and `service.ts`.
 *
 * Nobody keeps time over there: a server like that only runs while somebody asks it something. So `tick` catches up with
 * whatever should have happened by now, and whoever asks first makes it happen.
 */

export const CHAIRS = 6;
/** What everybody gets when they sit down. The chips are worth nothing, and nobody can buy any. */
export const START = 1000;
/** What two of them have to put in before they have seen their cards. */
export const [SMALL, BIG] = [5, 10];
/** How long somebody can think about it, and how much longer it may take until their answer is here, in milliseconds. */
export const [THINK, LATE] = [45_000, 2500];
/** How long everybody can look at how it went, and how much longer for each time that cards were turned with nobody left to ask. */
export const [PAUSE, TURN] = [7000, 1600];
/** Whoever has been away for that long loses their chair. */
export const GONE = 600_000;
/** So many things that happened are kept, for whoever was not looking. */
const NEWS = 16;
/** Of so many who have got up, the table still knows how many chips they had. */
const FORMER = 12;

export interface Player {
  name: string;
  /** What the server knows them by. */
  id: string;
  /** What they still have, without what is on the table. */
  chips: number;
  /** What lies in front of them in this round, and what they have put in during this hand altogether. */
  bet: number;
  put: number;
  /** Their two cards. Whoever is not playing this hand has none. */
  cards: number[];
  folded: boolean;
  /** How high the bet was when they last had a say in this round. Null if they have not had one. */
  faced: number | null;
  /** Since when they have not been playing, or 0 if they are. */
  away: number;
  /** They have got up, but what they put in is still in the middle. */
  left: boolean;
  /** How often they have got chips. */
  bought: number;
}

export type Move = 'fold' | 'check' | 'call' | 'raise';
/** Something that has happened: to whom, what, and how much it was about. Each one has a number, so that nobody hears of it twice. */
export interface Said {
  n: number;
  who: string;
  what: Move | 'bet' | 'all in' | 'small' | 'big' | 'sits' | 'leaves' | 'late' | 'back' | 'buys' | 'deal' | 'flop' | 'turn' | 'river' | 'wins';
  much: number;
}
export interface Won {
  seat: number;
  chips: number;
  /** What they had, and the five cards that make it. Nothing if everybody else has folded, because then nobody gets to know. */
  worth: number;
  cards: number[];
}

export interface Game {
  seats: (Player | null)[];
  /** Before the first hand, or when there is nobody to play with. In the middle of one. Or it is over, and everybody can see how. */
  phase: 'before' | 'play' | 'over';
  /** How many hands there have been, and how often anybody has decided anything. */
  hand: number;
  step: number;
  button: number;
  /** Who has put in the big blind last, or -1. */
  big: number;
  /** Whose turn it is, or -1. */
  turn: number;
  /** What nobody has seen yet, the next one first. */
  deck: number[];
  board: number[];
  /** What everybody has to match, and by how much somebody has to raise at least. */
  high: number;
  raise: number;
  /** When whoever is thinking has to be done, or when the next hand begins. */
  until: number;
  /** Whether everybody who was still there in the end has to show their cards. */
  shown: boolean;
  won: Won[];
  /** What those had who have got up. It waits for them, or getting up would be a way to get new chips. */
  former: Pick<Player, 'id' | 'chips' | 'bought'>[];
  news: Said[];
  /** The number of the next piece of news. */
  next: number;
}

export const fresh = (): Game => ({ seats: Array.from({ length: CHAIRS }, () => null), phase: 'before', hand: 0, step: 0, button: -1, big: -1, turn: -1, deck: [], board: [], high: 0, raise: BIG, until: 0, shown: false, won: [], former: [], news: [], next: 1 });

const say = (game: Game, who: string, what: Said['what'], much = 0): void => {
  game.news = [...game.news, { n: game.next++, who, what, much }].slice(-NEWS);
};

/* Who is there -------------------------------------------------------------------------------- */

/** The chairs in the order of play, beginning with the one after `from`. */
const after = (from: number): number[] => Array.from({ length: CHAIRS }, (_, i) => (from + 1 + i + CHAIRS) % CHAIRS);
const playing = (p: Player | null | undefined): p is Player => !!p && p.cards.length > 0 && !p.folded;
/** Everybody who can still win this hand. */
export const live = (game: Game): number[] => game.seats.flatMap((p, i) => (playing(p) ? [i] : []));
/** Whoever would get cards if the next hand began now. */
export const ready = (game: Game): number[] => game.seats.flatMap((p, i) => (p && p.chips > 0 && !p.away && !p.left ? [i] : []));
export const seatOf = (game: Game, id: string): number => game.seats.findIndex((p) => p?.id === id && !p.left);

/** Whether anybody else could still answer to what this one does. */
const rivals = (game: Game, seat: number): boolean => live(game).some((i) => i !== seat && game.seats[i]!.chips > 0);
/** What it takes to stay in. Without anybody to answer to it, nobody has to put in more than the others have. */
export function owes(game: Game, seat: number): number {
  const p = game.seats[seat]!;
  const high = rivals(game, seat) ? game.high : Math.max(0, ...live(game).filter((i) => i !== seat).map((i) => game.seats[i]!.bet));
  return Math.min(p.chips, Math.max(0, high - p.bet));
}
/** Whether this one still has to say something in this round. */
const asked = (game: Game, seat: number): boolean => {
  const p = game.seats[seat];
  return playing(p) && p.chips > 0 && (owes(game, seat) > 0 || (p.faced === null && rivals(game, seat)));
};
/**
 * From how much to how much somebody can raise, or null if they can't. Whoever has had their say can only do so again
 * once somebody has raised properly: going all in with a little more than the others does not count as that.
 */
export function range(game: Game, seat: number): [least: number, most: number] | null {
  const p = game.seats[seat]!;
  const most = p.bet + p.chips;
  if (most <= game.high || !rivals(game, seat) || (p.faced !== null && game.high - p.faced < game.raise)) return null;
  return [Math.min(most, game.high + game.raise), most];
}

/* A hand -------------------------------------------------------------------------------------- */

const pay = (p: Player, much: number): number => {
  const it = Math.min(much, p.chips);
  p.chips -= it;
  p.bet += it;
  p.put += it;
  return it;
};

const gone = (p: Player, now: number): boolean => p.left || (p.away > 0 && now - p.away > GONE);
/** Somebody's chair is free again. */
function free(game: Game, seat: number): void {
  const { id, chips, bought } = game.seats[seat]!;
  game.seats[seat] = null;
  game.former = [...game.former.filter((it) => it.id !== id), { id, chips, bought }].slice(-FORMER);
}
/** Nobody gets anything any more, and whoever is not coming back makes room. */
function clear(game: Game, now: number): void {
  game.seats.forEach((p, seat) => {
    if (p && gone(p, now)) free(game, seat);
    else if (p) Object.assign(p, { bet: 0, put: 0, cards: [], folded: false, faced: null } satisfies Partial<Player>);
  });
  Object.assign(game, { board: [], deck: [], won: [], shown: false, turn: -1, high: 0, raise: BIG, until: 0, phase: 'before' } satisfies Partial<Game>);
}

/** Deals the next hand, if there are enough people for one. */
function deal(game: Game, now: number, shuffle: Shuffle): boolean {
  clear(game, now);
  const all = ready(game);
  if (all.length < 2) return false;
  const next = (from: number) => after(from).find((i) => all.includes(i))!;
  const last = (from: number) => after(from).slice(0, -1).findLast((i) => all.includes(i))!;
  game.hand++;
  game.step++;
  game.phase = 'play';
  // The big blind goes around, and the rest follows from that. If the button did, somebody would have to put it in twice as
  // soon as anybody comes or goes. In the first hand, the first one has the button.
  const big = (game.big = game.big < 0 ? all[Math.min(2, all.length - 1)]! : next(game.big));
  const small = last(big);
  // With only two of them, whoever has the button puts in less, and begins.
  game.button = all.length === 2 ? small : last(small);
  game.deck = shuffle();
  for (let k = 0; k < 2; k++) for (const i of after(game.button)) if (all.includes(i)) game.seats[i]!.cards.push(game.deck.shift()!);
  say(game, '', 'deal', game.hand);
  say(game, game.seats[small]!.name, 'small', pay(game.seats[small]!, SMALL));
  say(game, game.seats[big]!.name, 'big', pay(game.seats[big]!, BIG));
  game.high = BIG;
  goOn(game, big, now);
  return true;
}

const STREETS = { 0: ['flop', 3], 3: ['turn', 1], 4: ['river', 1] } as const;

/** Finds out what comes next, after somebody has had their say: another one, the next cards, or the end. */
function goOn(game: Game, from: number, now: number): void {
  let turned = 0;
  for (;;) {
    if (live(game).length < 2) return finish(game, now, 0);
    const next = after(from).find((i) => asked(game, i));
    if (next !== undefined) {
      game.turn = next;
      game.until = now + THINK;
      const p = game.seats[next]!;
      if (!p.away && !p.left) return;
      // Nobody waits for somebody who is not there.
      pass(game, next);
      from = next;
      continue;
    }
    for (const p of game.seats) if (p) [p.bet, p.faced] = [0, null];
    [game.high, game.raise] = [0, BIG];
    if (game.board.length === 5) return finish(game, now, turned);
    const [what, many] = STREETS[game.board.length as 0 | 3 | 4];
    game.board.push(...game.deck.splice(0, many));
    say(game, '', what);
    turned++;
    from = game.button;
  }
}

/** Whoever does not answer stays in for free, if that is possible. */
function pass(game: Game, seat: number): void {
  const p = game.seats[seat]!;
  const free = owes(game, seat) === 0;
  p.folded = !free;
  p.faced = game.high;
  game.step++;
  say(game, p.name, free ? 'check' : 'fold');
}

/** Gives everybody what is theirs. `turned` is how often cards were turned with nobody left to ask. */
function finish(game: Game, now: number, turned: number): void {
  const all = game.seats.flatMap((p, seat) => (p && p.put > 0 ? [{ p, seat }] : []));
  const still = live(game);
  // What nobody has answered to goes back first. It was never really in the game.
  const [first, second] = all.map(({ p }) => p.put).sort((a, b) => b - a) as [number, number];
  const top = all.find(({ p, seat }) => p.put === first && still.includes(seat));
  if (top && first > second) {
    top.p.chips += first - second;
    top.p.put = second;
    say(game, top.p.name, 'back', first - second);
  }
  game.shown = still.length > 1;
  const hands = new Map(still.map((i) => [i, game.shown ? best([...game.seats[i]!.cards, ...game.board]) : { worth: -1, cards: [] }]));
  const won = new Map<number, number>();
  // Nobody can win more from anybody than they have put in themselves. So there is a pot for everybody who had less than the others.
  const levels = [...new Set(still.map((i) => game.seats[i]!.put))].sort((a, b) => a - b);
  levels.forEach((level, k) => {
    const under = levels[k - 1] ?? 0;
    // Somebody may have left with more in the middle than anybody who stayed.
    const upTo = k === levels.length - 1 ? Infinity : level;
    const pot = all.reduce((sum, { p }) => sum + Math.max(0, Math.min(p.put, upTo) - under), 0);
    const able = still.filter((i) => game.seats[i]!.put >= level);
    const most = Math.max(...able.map((i) => hands.get(i)!.worth));
    const share = after(game.button).filter((i) => able.includes(i) && hands.get(i)!.worth === most);
    // A chip that can't be divided goes to whoever sits first after the button.
    share.forEach((i, n) => won.set(i, (won.get(i) ?? 0) + Math.floor(pot / share.length) + (n < pot % share.length ? 1 : 0)));
  });
  game.won = [...won].filter(([, chips]) => chips > 0).map(([seat, chips]) => ({ seat, chips, ...hands.get(seat)! }));
  for (const { seat, chips } of game.won) {
    const p = game.seats[seat]!;
    p.chips += chips;
    say(game, p.name, 'wins', chips);
  }
  // Whoever has nothing left sits it out, until they get more.
  for (const p of game.seats) if (p && !p.chips) p.away ||= now;
  Object.assign(game, { phase: 'over', turn: -1, until: now + PAUSE + turned * TURN } satisfies Partial<Game>);
  game.step++;
}

/* What somebody can do ------------------------------------------------------------------------- */

// Each of these says whether anything has come of it.

/** Catches up with the clock. */
export function tick(game: Game, now: number, shuffle: Shuffle): boolean {
  if (game.phase === 'before' && game.seats.some((p) => p && gone(p, now))) {
    clear(game, now);
    return true;
  }
  if (game.phase === 'play' && now >= game.until + LATE) {
    const p = game.seats[game.turn]!;
    p.away = now;
    say(game, p.name, 'late');
    const seat = game.turn;
    pass(game, seat);
    goOn(game, seat, now);
    return true;
  }
  if (game.phase === 'over' && now >= game.until) {
    deal(game, now, shuffle);
    return true;
  }
  return false;
}

/** Somebody has decided something. `step` is what they have decided about, in case the game has moved on. */
export function act(game: Game, seat: number, step: number, move: Move, to: number, now: number): boolean {
  if (game.phase !== 'play' || game.turn !== seat || game.step !== step) return false;
  const p = game.seats[seat]!;
  const owed = owes(game, seat);
  if (move === 'raise') {
    const may = range(game, seat);
    if (!may || !Number.isInteger(to) || to < may[0] || to > may[1]) return false;
    const first = game.high === 0;
    pay(p, to - p.bet);
    game.raise = Math.max(game.raise, to - game.high);
    game.high = to;
    say(game, p.name, p.chips ? (first ? 'bet' : 'raise') : 'all in', to);
  } else if (move === 'call') {
    if (!owed) return false;
    pay(p, owed);
    say(game, p.name, p.chips ? 'call' : 'all in', p.chips ? owed : p.bet);
  } else if (move === 'check') {
    if (owed) return false;
    say(game, p.name, 'check');
  } else {
    p.folded = true;
    say(game, p.name, 'fold');
  }
  p.faced = game.high;
  game.step++;
  goOn(game, seat, now);
  return true;
}

/**
 * Takes the first chair that is free. If somebody of that name is there already, the new one gets a number. Whoever has
 * been here before gets the chips they had, and new ones only if there were none left.
 */
export function sit(game: Game, id: string, name: string): boolean {
  if (seatOf(game, id) >= 0) return false;
  // Until the hand is over, not even the chair is gone.
  const mine = game.seats.find((p) => p?.id === id);
  if (mine) {
    mine.left = false;
    if (mine.chips) mine.away = 0;
    say(game, mine.name, 'sits');
    return true;
  }
  const seat = game.seats.indexOf(null);
  if (seat < 0) return false;
  const old = game.former.find((it) => it.id === id);
  const taken = (it: string) => game.seats.some((p) => p?.name.toLowerCase() === it.toLowerCase());
  let called = name;
  for (let n = 2; taken(called); n++) called = `${name} ${n}`;
  game.seats[seat] = { name: called, id, chips: old?.chips || START, bet: 0, put: 0, cards: [], folded: false, faced: null, away: 0, left: false, bought: old ? old.bought + (old.chips ? 0 : 1) : 1 };
  say(game, called, 'sits');
  return true;
}

/** Begins, once there are two of them. After that, one hand follows the other. */
export const begin = (game: Game, now: number, shuffle: Shuffle): boolean => game.phase === 'before' && ready(game).length > 1 && deal(game, now, shuffle);

/** Gets up. What they have put in stays where it is, and whoever had cards keeps their chair until the next hand: it still says there who has won. */
export function leave(game: Game, seat: number, now: number): boolean {
  const p = game.seats[seat]!;
  say(game, p.name, 'leaves');
  if (!p.cards.length) {
    free(game, seat);
    return true;
  }
  p.left = true;
  if (p.folded || game.phase !== 'play') return true;
  p.folded = true;
  // It may have been up to them, or to somebody who has nobody left to answer to now.
  if (live(game).length < 2 || game.turn === seat || !asked(game, game.turn)) {
    game.step++;
    goOn(game, game.turn, now);
  }
  return true;
}

/** Sits out for a while, or comes back. */
export function rest(game: Game, seat: number, on: boolean, now: number): boolean {
  const p = game.seats[seat]!;
  if (on === !!p.away || (!on && !p.chips)) return false;
  p.away = on ? now : 0;
  if (on && game.turn === seat) {
    pass(game, seat);
    goOn(game, seat, now);
  }
  return true;
}

/** Whoever has lost everything can begin again. */
export function buy(game: Game, seat: number): boolean {
  const p = game.seats[seat]!;
  if (p.chips || (game.phase === 'play' && playing(p))) return false;
  Object.assign(p, { chips: START, away: 0, bought: p.bought + 1 } satisfies Partial<Player>);
  say(game, p.name, 'buys', START);
  return true;
}
