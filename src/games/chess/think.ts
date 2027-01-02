import { becomes, BISHOP, from, Game, KING, KNIGHT, type Move, PAWN, QUEEN, ROOK, to } from './rules';

/**
 * Somebody to play chess against. It looks at what could happen, as many moves ahead as it may, and expects the other
 * side to do the same. What it sees at the end of that it judges by the pieces and by where they stand, in hundredths of
 * a pawn.
 */

export const WORTH = [0, 100, 320, 333, 500, 950, 0];
export const MATE = 30_000;
/** Everything beyond this is a mate that somebody can see coming. */
export const SURE = MATE - 200;

/** How good a place is for a piece, for white. Two of them each: while there is a lot on the board, and at the end. */
const PLACES = [PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING].map((piece) =>
  [false, true].map((late) =>
    Int16Array.from({ length: 128 }, (_, at) => {
      const [row, column] = [at >> 4, at & 7];
      // 0 in the middle of the board, 3 at its edge.
      const [x, y] = [Math.max(3 - column, column - 4), Math.max(3 - row, row - 4)];
      const edge = x + y;
      switch (piece) {
        case PAWN: return late ? [0, 0, 6, 16, 34, 62, 100, 0][row]! : [0, 0, 2, 6, 14, 26, 50, 0][row]! + (x === 0 ? [0, -16, 6, 22, 20, 14, 0, 0][row]! : x === 1 && row === 3 ? 6 : 0);
        case KNIGHT: return 26 - edge * 11 - (x === 3 || y === 3 ? 10 : 0) - (row === 0 && !late ? 8 : 0);
        case BISHOP: return 14 - edge * 4 - (row === 0 && !late ? 12 : 0) + (row === 1 && x === 2 ? 8 : 0);
        case ROOK: return (row === 6 ? 20 : 0) + (late ? 0 : 6 - x * 3);
        case QUEEN: return late ? 14 - edge * 5 : 4 - edge * 2 - (row > 1 && row < 5 ? 4 : 0);
        default: return late ? 34 - edge * 13 : row > 1 ? -40 - row * 8 : (column === 6 || column === 2 || column === 1 ? 32 : x === 0 ? -6 : 12) - row * 24;
      }
    })));

/** How good it looks for whoever moves next. */
export function judge(game: Game): number {
  const { board, turn } = game;
  let [now, late, big] = [0, 0, 0];
  const pawns = [new Uint8Array(10), new Uint8Array(10)];
  const bishops = [0, 0];
  const rooks: [at: number, side: 0 | 1][] = [];
  const mine: number[] = [];
  for (let at = 0; at < 120; at = at & 8 ? at + 8 : at + 1) {
    const it = board[at]!;
    if (!it) continue;
    const [piece, side, sign] = it > 0 ? [it, 0 as const, 1] : [-it, 1 as const, -1];
    const place = PLACES[piece - 1]!;
    const seen = side ? at ^ 0x70 : at;
    now += sign * (WORTH[piece]! + place[0]![seen]!);
    late += sign * (WORTH[piece]! + place[1]![seen]!);
    if (piece === PAWN) {
      pawns[side]![(at & 7) + 1]!++;
      mine.push(at);
    } else if (piece === KNIGHT || piece === BISHOP) big += 1;
    else if (piece === ROOK) big += 2;
    else if (piece === QUEEN) big += 4;
    if (piece === BISHOP) bishops[side]!++;
    if (piece === ROOK) rooks.push([at, side]);
  }
  let both = 0;
  // Two bishops see everything.
  both += (bishops[0]! > 1 ? 32 : 0) - (bishops[1]! > 1 ? 32 : 0);
  for (const [at, side] of rooks) if (!pawns[side]![(at & 7) + 1]) both += (side ? -1 : 1) * (pawns[1 - side]![(at & 7) + 1] ? 12 : 24);
  for (const at of mine) {
    const side = board[at]! > 0 ? 0 : 1;
    const sign = side ? -1 : 1;
    const c = (at & 7) + 1;
    if (!pawns[side]![c - 1] && !pawns[side]![c + 1]) both -= sign * 13;
    if (pawns[side]![c]! > 1) both -= sign * 8;
    // Nobody can stop it any more, except by standing in its way.
    let free = true;
    for (let there = at + 16 * sign; free && !(there & 0x88); there += 16 * sign) for (const d of [-1, 0, 1]) if (!((there + d) & 0x88) && board[there + d] === -sign) free = false;
    if (free) {
      const row = side ? 7 - (at >> 4) : at >> 4;
      late += sign * row * row * 3;
      now += sign * row * row;
    }
  }
  const share = Math.min(1, big / 24);
  return Math.round((now * share + late * (1 - share) + both) * turn) + 8;
}

/** What is known about a position. */
interface Known {
  spare: number;
  deep: number;
  worth: number;
  /** Exactly that, at least that, or at most that. */
  sort: 0 | 1 | 2;
  move: Move;
}

export interface Thought {
  move: Move;
  /** How good that looks for whoever moves, in hundredths of a pawn. */
  worth: number;
  deep: number;
  /** How many positions it has looked at. */
  nodes: number;
}

/** Everything somebody knows by now about the positions they have seen, by their mark. */
export type Memory = Map<number, Known>;

/** Looks for the best move until it has been so many moves deep, or has seen so many positions. Whoever has thought about the same game before may bring what they remember. */
export function think(game: Game, most: { deep: number; nodes: number }, known: Memory = new Map()): Thought {
  const lately = new Int32Array(128 * 128);
  const killers: Move[] = [];
  let nodes = 0;
  let tired = false;

  /** How many pieces whoever moves next has left, without the king and the pawns. */
  const pieces = (): number => {
    let n = 0;
    for (const p of game.board) if (p * game.turn > PAWN && p * game.turn < KING) n++;
    return n;
  };

  /** The best ones first: then most of the others need no look at all. */
  const sorted = (all: Move[], first: Move, at: number): Move[] => {
    const rank = (m: Move): number => {
      if (m === first) return 1e9;
      const took = Math.abs(game.board[to(m)]!);
      if (took || becomes(m)) return 1e8 + WORTH[took]! * 16 + WORTH[becomes(m)]! - Math.abs(game.board[from(m)]!);
      return m === killers[at] ? 1e7 : lately[(from(m) << 7) | to(m)]!;
    };
    const ranks = new Map(all.map((m) => [m, rank(m)]));
    return all.sort((a, b) => ranks.get(b)! - ranks.get(a)!);
  };

  /** Nobody stops thinking in the middle of a fight. */
  function calm(low: number, high: number): number {
    nodes++;
    let best = judge(game);
    if (best >= high) return best;
    low = Math.max(low, best);
    for (const m of sorted(game.rough(true), 0, 99)) {
      // Even that would not be enough.
      if (best + WORTH[Math.abs(game.board[to(m)]!)]! + (becomes(m) ? 850 : 0) + 180 < low) continue;
      const worth = game.play(m) ? -calm(-high, -low) : -Infinity;
      game.back();
      if (worth > best) best = worth;
      if (best >= high) break;
      low = Math.max(low, best);
    }
    return best;
  }

  function look(deep: number, low: number, high: number, at: number, skipped = false): number {
    if (at && (game.quiet >= 100 || game.seen() || game.bare())) return 0;
    const check = game.check();
    if (check) deep++;
    if (deep <= 0) return calm(low, high);
    if (++nodes > most.nodes) tired = true;
    if (tired) return 0;
    const it = known.get(game.mark);
    const mine = it?.spare === game.spare ? it : undefined;
    if (at && mine && mine.deep >= deep) {
      // A mate that is so many moves away from there is further away from here.
      const worth = mine.worth > SURE ? mine.worth - at : mine.worth < -SURE ? mine.worth + at : mine.worth;
      if (mine.sort === 0 || (mine.sort === 1 && worth >= high) || (mine.sort === 2 && worth <= low)) return worth;
    }
    // If it is good enough even without a move, it is good enough. With hardly anything left on the board that is not true: there, having to move is what loses many games.
    if (at && !check && !skipped && deep > 2 && high < SURE && judge(game) >= high && pieces() > 2) {
      game.skip();
      const worth = -look(deep - 3, -high, -high + 1, at + 1, true);
      game.unskip();
      if (!tired && worth >= high) return worth;
    }
    let [best, move, n] = [-Infinity, 0, 0];
    const floor = low;
    for (const m of sorted(game.rough(), mine?.move ?? 0, at)) {
      const quiet = !game.board[to(m)] && !becomes(m);
      if (!game.play(m)) {
        game.back();
        continue;
      }
      n++;
      let worth: number;
      if (n === 1) worth = -look(deep - 1, -high, -low, at + 1);
      else {
        // The first one is probably the best. This only asks whether that is true, and not so deep for the last ones.
        const less = quiet && !check && deep > 2 && n > 4 ? (n > 12 ? 2 : 1) : 0;
        worth = -look(deep - 1 - less, -low - 1, -low, at + 1);
        if (worth > low && (less || worth < high)) worth = -look(deep - 1, -high, -low, at + 1);
      }
      game.back();
      if (tired) return 0;
      if (worth > best) [best, move] = [worth, m];
      low = Math.max(low, best);
      if (low >= high) {
        if (quiet) {
          killers[at] = m;
          lately[(from(m) << 7) | to(m)]! += deep * deep;
        }
        break;
      }
    }
    if (!n) return check ? at - MATE : 0;
    if (known.size > 600_000) known.clear();
    known.set(game.mark, { spare: game.spare, deep, worth: best > SURE ? best + at : best < -SURE ? best - at : best, sort: best >= high ? 1 : best <= floor ? 2 : 0, move });
    return best;
  }

  let best: Thought = { move: game.moves()[0]!, worth: 0, deep: 0, nodes: 0 };
  for (let deep = 1; deep <= most.deep; deep++) {
    const worth = look(deep, -Infinity, Infinity, 0);
    if (tired) break;
    best = { move: known.get(game.mark)!.move, worth: worth + 0, deep, nodes };
    if (Math.abs(worth) > SURE) break;
  }
  return { ...best, nodes };
}

/** What somebody can choose: how far it looks ahead, and how often it does something else than the best it has seen. */
export const LEVELS = [
  { id: 'gentle', name: 'Gentle', deep: 1, nodes: 20_000, slips: 130 },
  { id: 'casual', name: 'Casual', deep: 2, nodes: 40_000, slips: 60 },
  { id: 'steady', name: 'Steady', deep: 4, nodes: 120_000, slips: 18 },
  { id: 'sharp', name: 'Sharp', deep: 12, nodes: 500_000, slips: 0 },
] as const;
export type Level = (typeof LEVELS)[number]['id'];

/** Picks a move the way somebody at that level would. `random` gives numbers from 0 to 1, and `share` is how much of its time it may take. */
export function answer(game: Game, level: Level, random: () => number = Math.random, share = 1): Move {
  const { deep, slips, ...most } = LEVELS.find((l) => l.id === level)!;
  const nodes = most.nodes * share;
  if (!slips) return think(game, { deep, nodes }).move;
  // It judges every move by itself, and is a little wrong about each of them.
  let [best, pick] = [-Infinity, 0];
  const all = game.moves();
  for (const m of all) {
    game.play(m);
    const end = game.over();
    const worth = end ? (end === 'mate' ? MATE : 0) : -think(game, { deep, nodes: Math.ceil(nodes / all.length) * 3 }).worth;
    game.back();
    // Three of them together are nearly always small, and seldom large.
    const off = (random() + random() + random() - 1.5) * 1.6 * slips;
    if (worth + off > best) [best, pick] = [worth + off, m];
  }
  return pick;
}
