import { long, named } from './names';
import { BISHOP, Game, KNIGHT, PAWN, QUEEN, ROOK, type Ending, to, type Move, type Side } from './rules';
import { MATE, SURE, think, WORTH, type Memory, type Thought } from './think';

/**
 * Looks back at a game that is over, and finds the moves where it turned.
 *
 * It is the same engine that plays in here, so it is good at what is lost within a few moves, and not at what only shows
 * twenty moves later. That is why it looks twice: once at every position, and then longer at the few moves that seem to
 * have mattered. Only what is still a clear loss at the second look is called a mistake.
 */

/** What one move has cost, apart from the place on the scales: why it did. */
export type Why =
  /** There was a mate in so many moves, and now there is none, or one that takes much longer. */
  | { how: 'missed'; moves: number }
  /** It lets the other one mate in so many moves. */
  | { how: 'mated'; moves: number }
  /** It was nearly won, and now nobody wins. */
  | { how: 'drawn'; ending: Exclude<Ending, 'mate'> }
  /** Something of their own goes, or something of the other one's could have been taken. `what` is a piece, or null if it is only about as much as one. */
  | { how: 'lost' | 'left'; what: number | null; worth: number }
  /** Nothing is gone that anybody could point at, and still it is worse. */
  | { how: 'place' };

export interface Moment {
  /** Which move of the game it was, from 0. */
  at: number;
  /** The one that was played, and the one that was better, written the way computers do. */
  played: string;
  better: string;
  /** What the other one should answer to it, or nothing if it is over. */
  answer: string;
  /** How far the scales have tipped, from 0 to 2. */
  tipped: number;
  /** Nobody has lost anything by it: they win all the same, and only could have done so sooner. */
  harmless: boolean;
  why: Why;
}

export interface Hindsight {
  /** How good each position was for white, in hundredths of a pawn. One more than there are moves. */
  worth: number[];
  /** The moves that mattered, in the order they were played. */
  moments: Moment[];
  /** How many positions it has looked at. */
  nodes: number;
}

/** How far it looks the first time, and how far the second time. */
export const FIRST = { deep: 9, nodes: 14_000 };
export const SECOND = { deep: 14, nodes: 110_000 };
/** How many moves get a second look, how many of them if there is hardly any time, and how many anybody hears about. */
const LOOKS = 8;
const FEW = 3;
const MOST = 6;
/** From here on it is a mistake: a pawn and a half, and that much on the scales. If nobody can say what has gone, it takes more. */
const CLEAR = { worth: 150, tipped: 0.24 };
const VAGUE = { worth: 260, tipped: 0.4 };
/** A mate that is further away than this is no shame to miss. */
const NEAR = 3;

/** How far the scales tip, from -1 to 1. A pawn matters a lot while things are even, and not at all once somebody is two rooks ahead. */
export const scales = (worth: number): number => Math.tanh(worth / 420);
/** In how many moves there is a mate, for whoever is ahead: 0 if it is on the board already, and null if nobody can see one. */
export const mateIn = (worth: number): number | null => (Math.abs(worth) <= SURE ? null : Math.ceil((MATE - Math.abs(worth)) / 2));
/** The same, but only if it is good for somebody. */
const soon = (worth: number): number => (worth > 0 ? (mateIn(worth) ?? Infinity) : Infinity);

/** What is on the board of each kind, for one side. */
const army = (game: Game, side: Side): number[] => {
  const all = [0, 0, 0, 0, 0, 0, 0];
  for (const it of game.board) if (it * side > 0) all[it * side]!++;
  return all;
};
const points = (all: readonly number[]): number => all.reduce((sum, n, i) => sum + n * WORTH[i]!, 0);

/** Thinks about a position, unless there is nothing left to think about. */
function weigh(game: Game, most: { deep: number; nodes: number }, known?: Memory): Thought {
  const end = game.over();
  return end ? { move: 0, worth: end === 'mate' ? -MATE : 0, deep: 0, nodes: 0 } : think(game, most, known);
}

/**
 * Plays on from here the way both sides would, and says what `side` and the other one have left in the end. It stops after
 * a few moves, but never while somebody is about to take something back.
 */
function outcome(game: Game, side: Side, known: Memory): { own: number[]; other: number[] } {
  let n = 0;
  for (; n < 12; n++) {
    const { worth, move } = weigh(game, { deep: 4, nodes: 9000 }, known);
    if (!move || Math.abs(worth) > SURE) break;
    const loud = !!game.board[to(move)];
    if (n >= 5 && !loud && !game.check()) break;
    game.play(move);
  }
  const left = { own: army(game, side), other: army(game, -side as Side) };
  while (n--) game.back();
  return left;
}

/** What `answer` takes, after `m` has been played. */
function taken(game: Game, m: Move, answer: Move): number {
  game.play(m);
  const it = Math.abs(game.board[to(answer)]!);
  game.back();
  return it;
}

const KINDS = [QUEEN, ROOK, BISHOP, KNIGHT, PAWN];
/** What has gone, if it can be said in a word. */
function reason(was: { own: number[]; other: number[] }, now: { own: number[]; other: number[] }, cost: number): Why {
  const own = points(was.own) - points(now.own);
  const other = points(now.other) - points(was.other);
  const worth = own + other;
  // If the pieces say something else than the scales, somebody gets something for them that only the scales have seen.
  if (worth < 80 || worth > cost + 260) return { how: 'place' };
  const how = own >= other ? 'lost' : 'left';
  const kind = KINDS.find((k) => Math.abs(WORTH[k]! - worth) < 70 && (how === 'lost' ? was.own[k]! > now.own[k]! : now.other[k]! > was.other[k]!));
  return { how, what: kind ?? null, worth };
}

/** Hardly anybody waits longer than about this. In milliseconds. A slow phone looks less closely, but never less than this share, or it would say things that are wrong. */
const PATIENCE = 32_000;
const LEAST = 0.4;

/**
 * Goes through a whole game, and says what it thinks of it. `report` hears how far it is, from 0 to 1. Whoever hands over a
 * clock gets an answer in time, and whoever does not gets the same one every time.
 */
export function lookBack(moves: readonly string[], report: (share: number) => void = () => {}, clock?: () => number): Hindsight {
  let [first, second] = [FIRST, SECOND];
  const game = new Game();
  const played: Move[] = [];
  for (const text of moves) {
    const m = named(game, text);
    if (m === null) break;
    game.play(m);
    played.push(m);
  }
  const many = played.length;
  /** How good each position is for whoever moves next. */
  const worth = new Array<number>(many + 1).fill(0);
  /** Whether a move was the only one, or the one that it would have played itself. */
  const fine = new Array<boolean>(many).fill(false);
  let nodes = 0;
  let known: Memory = new Map();
  // Whoever waits should see it get on evenly, and a second look takes longer.
  const weight = SECOND.nodes / FIRST.nodes;
  const steps = many + 1 + LOOKS * 3 * weight;
  const began = clock?.() ?? 0;

  // From the end to the beginning: whoever knows how it went on judges better.
  for (let i = many; i >= 0; i--) {
    if (known.size > 150_000) known = new Map();
    const it = weigh(game, first, known);
    nodes += it.nodes;
    worth[i] = it.worth;
    if (i < many && (it.move === played[i] || game.moves().length < 2)) fine[i] = true;
    if (i) game.back();
    const done = many + 1 - i;
    report(done / steps);
    if (clock && done === Math.min(10, many + 1)) {
      // By now it is clear how fast this computer is.
      const all = ((clock() - began) / nodes) * (FIRST.nodes * (many + 1) + SECOND.nodes * LOOKS * 3);
      const share = Math.max(LEAST, Math.min(1, PATIENCE / all));
      first = { ...FIRST, nodes: FIRST.nodes * share };
      second = { ...SECOND, nodes: SECOND.nodes * share };
    }
  }

  const cost = (i: number) => scales(worth[i]!) + scales(worth[i + 1]!);
  const missed = (i: number) => {
    const before = soon(worth[i]!);
    return before <= NEAR && soon(-worth[i + 1]!) > before;
  };
  const some = played.map((_, i) => i).filter((i) => !fine[i] && (cost(i) > CLEAR.tipped * 0.7 || missed(i)));
  let looks = LOOKS;
  if (clock) {
    // The end of a game is quicker to look at than the middle, so there may be less time left than it seemed at first.
    const took = clock() - began;
    const each = (took / nodes) * second.nodes * 3;
    looks = Math.max(FEW, Math.min(LOOKS, Math.floor((PATIENCE - took) / each)));
  }
  const closer = some.sort((a, b) => cost(b) + (missed(b) ? 0.2 : 0) - cost(a) - (missed(a) ? 0.2 : 0)).slice(0, looks).sort((a, b) => a - b);

  /**
   * How good a move was for whoever made it, as far as the rest of the game can tell. What looks like a mistake may be the
   * beginning of something long. So if it turns out well, and not because the other one gave something away, it was fine.
   */
  const later = (i: number): number => {
    let [best, gifts] = [-1, 0];
    for (let j = i + 1; j + 1 < many && j < i + 16; j += 2) {
      if (!fine[j]) gifts += Math.max(0, cost(j));
      best = Math.max(best, scales(-worth[j + 2]!) - gifts);
    }
    return best;
  };

  const moments: Moment[] = [];
  let done = many + 1;
  for (const i of closer) {
    // Every second look begins without any memories, so that it does not only repeat what the first one said.
    known = new Map();
    while (game.past.length < i) game.play(played[game.past.length]!);
    const side = game.turn;
    const best = weigh(game, second, known);
    report((done += weight) / steps);
    const m = played[i]!;
    /** Both of them are judged in the same way, with the other one to move. */
    const after = (it: Move) => {
      game.play(it);
      const then = weigh(game, second, known);
      game.back();
      nodes += then.nodes;
      report((done += weight) / steps);
      return then;
    };
    nodes += best.nodes;
    const now = after(m);
    if (best.move === m) {
      worth[i] = -now.worth;
      worth[i + 1] = now.worth;
      done += weight;
      continue;
    }
    const then = after(best.move);
    const [good, bad] = [-then.worth, -now.worth];
    worth[i] = Math.max(good, bad);
    worth[i + 1] = now.worth;
    const tipped = scales(good) - Math.max(scales(bad), later(i));
    // Both are counted from the position after the move, so the move itself comes on top. One move more is no reason to complain.
    const inMoves = soon(good) + 1;
    const wasThere = inMoves <= NEAR && soon(bad) + 1 > inMoves + 1;
    const clear = good - bad >= CLEAR.worth && tipped >= CLEAR.tipped;
    if (!clear && !wasThere) continue;

    let why: Why;
    game.play(m);
    const end = game.over();
    game.back();
    if (wasThere) why = { how: 'missed', moves: inMoves };
    else if (soon(-bad) < Infinity) why = { how: 'mated', moves: soon(-bad) };
    else if (end && end !== 'mate') why = { how: 'drawn', ending: end };
    else {
      game.play(best.move);
      const was = outcome(game, side, known);
      game.back();
      game.play(m);
      const is = outcome(game, side, known);
      game.back();
      why = reason(was, is, good - bad);
      // Most of the time it is as simple as that: the answer takes something, or the better move would have.
      if (why.how === 'lost' || why.how === 'left') {
        const mine = now.move ? taken(game, m, now.move) : 0;
        const theirs = Math.abs(game.board[to(best.move)]!);
        const about = (k: number) => k && Math.abs(WORTH[k]! - (why as { worth: number }).worth) < 120;
        if (about(mine)) why = { ...why, how: 'lost', what: mine };
        else if (about(theirs)) why = { ...why, how: 'left', what: theirs };
      }
      if (why.how === 'place' && !(good - bad >= VAGUE.worth && tipped >= VAGUE.tipped)) continue;
    }
    moments.push({ at: i, played: long(m), better: long(best.move), answer: now.move ? long(now.move) : '', tipped, harmless: !clear, why });
  }
  report(1);
  // What changed nothing in the end only gets a place if there is one left.
  const top = [...moments].sort((a, b) => Number(a.harmless) - Number(b.harmless) || b.tipped - a.tipped).slice(0, MOST);
  return { worth: worth.map((it, i) => (i % 2 ? -it : it) || 0), moments: top.sort((a, b) => a.at - b.at), nodes };
}
