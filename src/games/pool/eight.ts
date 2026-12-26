import { dice } from '../../lib/dice.ts';
import { seedOf } from '../exact.ts';
import type { Seat } from '../together/wire.ts';
import { ball, FOOT, rack, returned, step, strike, type Ball } from './physics.ts';

/**
 * Pool for two: one of them plays the plain ones, the other the striped ones, and whoever has none left goes for the
 * eight. What a game is like at any moment follows from nothing but the shots there have been, so that is all two people
 * have to send each other.
 *
 * These are the rules most people play by where there is no referee: whoever does something wrong gives the other one two
 * shots, and the white one goes back to its spot.
 */

const EIGHT = 8;
/** What the first seat plays: the plain ones from 1 to 7, the striped ones from 9 on, or nobody knows yet. */
export type Kind = 1 | -1 | 0;
export const kindOf = (id: number): Kind => (id === EIGHT || !id ? 0 : id < EIGHT ? 1 : -1);

/** A shot, in whole numbers: which way in hundred-thousandths of a radian, how hard in thousandths, and where the tip meets the ball in hundredths. */
export interface Stroke {
  way: number;
  power: number;
  side: number;
  high: number;
}
const AROUND = Math.floor(Math.PI * 2e5);
export const stroke = (way: number, power: number, side: number, high: number): Stroke => ({
  way: ((Math.round(way * 1e5) % AROUND) + AROUND) % AROUND,
  power: Math.min(1000, Math.max(20, Math.round(power * 1000))),
  // Without the `+ 0` there would be a zero below zero, and that is written like the other one.
  side: Math.round(side * 100) + 0,
  high: Math.round(high * 100) + 0,
});
export const written = ({ way, power, side, high }: Stroke): string => `${way} ${power} ${side} ${high}`;
/** The same the other way round, or null if it is not a shot. There is only one way to write each of them. */
export function read(text: string): Stroke | null {
  if (!/^\d{1,6} \d{2,4} -?\d{1,3} -?\d{1,3}$/.test(text)) return null;
  const [way, power, side, high] = text.split(' ').map(Number) as [number, number, number, number];
  const it = { way, power, side, high };
  return written(it) === text && way < AROUND && power >= 20 && power <= 1000 && side * side + high * high <= 101 * 101 ? it : null;
}
/** Hits the white one that way. */
export const hit = (balls: readonly Ball[], { way, power, side, high }: Stroke): void => strike(balls.find((b) => b.id === 0)!, { way: way / 1e5, power: power / 1000, side: side / 100, high: high / 100 });

/** What a shot has done, as far as the rules want to know. */
export interface Deed {
  /** The first one the white ball has touched, or 0. */
  first: number;
  /** Who went down, in that order. */
  potted: number[];
}
/** Why the other one gets two shots. */
export type Foul = 'white' | 'nothing' | 'wrong' | 'eight';
export interface Told extends Deed {
  by: Seat;
  foul: Foul | null;
  /** The same person goes on. */
  goes: boolean;
  /** It has been decided just now who plays what. */
  decided: boolean;
}

export interface Frame {
  balls: Ball[];
  turn: Seat;
  kind: Kind;
  /** Whoever is at the table may miss once, because the other one has done something wrong. */
  spare: boolean;
  winner: Seat | 0;
  /** What the last shot has done. */
  told: Told | null;
}

/**
 * All fifteen on the table. Nobody puts them down perfectly, and it is the first shot that decides by how much. Otherwise
 * the same break would do the same thing every time, and somebody would find out which one is the best.
 */
export const fresh = (first = ''): Frame => ({ balls: rack(dice(seedOf(first))).sort((a, b) => a.id - b.id), turn: 1, kind: 0, spare: false, winner: 0, told: null });

export const left = (balls: readonly Ball[], kind: Kind): number => balls.filter((b) => !b.gone && kind && kindOf(b.id) === kind).length;
/** What somebody plays. */
export const plays = ({ kind }: Pick<Frame, 'kind'>, seat: Seat): Kind => (kind * seat + 0) as Kind;
/** The balls somebody may touch first. */
export const wanted = (frame: Pick<Frame, 'kind' | 'balls'>, seat: Seat): number[] => {
  const kind = plays(frame, seat);
  const there = frame.balls.filter((b) => b.id && !b.gone).map((b) => b.id);
  if (!kind) return there.filter((id) => id !== EIGHT);
  return left(frame.balls, kind) ? there.filter((id) => kindOf(id) === kind) : there.filter((id) => id === EIGHT);
};

/** Everybody has come to rest. `balls` is how they lie now, and `frame` how things were before the shot. */
export function after(frame: Frame, balls: Ball[], { first, potted }: Deed): Frame {
  const { turn, told: before } = frame;
  const other = -turn as Seat;
  const opening = !before;
  const may = wanted(frame, turn);
  const white = potted.includes(0);
  // At the beginning nobody can choose what the white one touches first.
  const foul: Foul | null = white ? 'white' : !first ? 'nothing' : opening || may.includes(first) ? null : first === EIGHT ? 'eight' : 'wrong';

  const down = potted.includes(EIGHT);
  const winner: Seat | 0 = !down || opening ? 0 : !foul && may.includes(EIGHT) ? turn : other;
  if (white) returned(balls);
  // Right at the beginning it was an accident, and the eight comes back.
  if (down && opening) returned(balls, EIGHT, FOOT);

  // The break decides nothing. After that, the first one that goes down does.
  const one = potted.find(kindOf) ?? 0;
  const decided = !frame.kind && !opening && !foul && !!one;
  const kind = decided ? ((kindOf(one) * turn) as Kind) : frame.kind;

  const own = potted.some((id) => kindOf(id) && (opening || kindOf(id) === kind * turn));
  const goes = !winner && !foul && (own || frame.spare);
  return {
    balls,
    turn: winner || goes ? turn : other,
    kind,
    // Whoever puts one down keeps the one they may miss.
    spare: !winner && (foul ? true : own && frame.spare),
    winner,
    told: { by: turn, first, potted, foul, goes, decided },
  };
}

/** What a shot does, without anybody watching. The balls it began with stay the way they are. */
export function rolled(before: readonly Ball[], shot: Stroke): { balls: Ball[]; deed: Deed } {
  const balls = before.map((b) => (b.gone ? { ...b } : ball(b.id, b.x, b.y)));
  const deed: Deed = { first: 0, potted: [] };
  hit(balls, shot);
  while (step(balls, (e) => {
    if (e.sort === 'pot') deed.potted.push(e.a);
    else if (e.sort === 'ball' && !deed.first && !(e.a && e.b)) deed.first = e.a || e.b;
  }));
  return { balls, deed };
}
/** The same for two, by the rules. */
export function played(frame: Frame, shot: Stroke): Frame {
  const { balls, deed } = rolled(frame.balls, shot);
  return after(frame, balls, deed);
}

/** The games somebody has asked for last. Whoever has put down a move is asked about the next one soon. */
const known = new Map<string, Frame>();
/** How things are after these shots. Whatever is not a shot ends it there. */
export function replayed(moves: readonly string[]): Frame {
  // The nearest one that is known already.
  let n = moves.length;
  while (n && !known.has(moves.slice(0, n).join('|'))) n--;
  let frame = n ? known.get(moves.slice(0, n).join('|'))! : fresh(moves[0]);
  for (; n < moves.length && !frame.winner; n++) {
    const shot = read(moves[n]!);
    if (!shot) break;
    frame = played(frame, shot);
    known.set(moves.slice(0, n + 1).join('|'), frame);
    if (known.size > 60) known.delete(known.keys().next().value!);
  }
  return frame;
}
