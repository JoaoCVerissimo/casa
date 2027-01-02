import { mateIn, type Moment } from '../chess/hindsight';
import { named, replayed } from '../chess/names';
import { BISHOP, KNIGHT, PAWN, QUEEN, ROOK, type Ending } from '../chess/rules';

/** What the sheet says about a game that somebody looks back at. */

const A: Record<number, string> = { [PAWN]: 'a pawn', [KNIGHT]: 'a knight', [BISHOP]: 'a bishop', [ROOK]: 'a rook', [QUEEN]: 'the queen' };
const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const number = (n: number): string => NUMBERS[n] ?? String(n);
/** So many hundredths of a pawn, for whoever counts in pieces. */
const about = (worth: number): string => (worth < 150 ? 'a pawn' : worth < 265 ? 'two pawns' : worth < 420 ? 'a knight' : worth < 580 ? 'a rook' : worth < 760 ? 'two knights' : 'a queen');
const DRAWN: Record<Exclude<Ending, 'mate'>, string> = {
  stalemate: 'nobody can move any more',
  repetition: 'it is the same position for the third time',
  fifty: 'nothing has happened for fifty moves',
  material: 'nobody has enough left to win',
};

export const colour = (at: number): string => (at % 2 ? 'Black' : 'White');
/** Where a move is in the game, the way it is printed in books: `12. Nf3`, or `12… Nf6`. */
export const numbered = (at: number, move: string): string => `${(at >> 1) + 1}${at % 2 ? '…' : '.'} ${move}`;

/** Who is ahead, and how much. `worth` is what white has more, in hundredths of a pawn. */
export function standing(worth: number): string {
  const who = worth > 0 ? 'White' : 'Black';
  const much = Math.abs(worth);
  const mate = mateIn(worth);
  if (mate === 0) return 'Checkmate.';
  if (mate !== null) return `${who} has a mate in ${number(mate)}.`;
  if (much < 70) return 'Both sides are about even.';
  return much < 180 ? `${who} is a little better.` : much < 450 ? `${who} is clearly better.` : `${who} is winning.`;
}

/** A move out of the game `moves`, or one that could have been played instead, as people write it. */
export function written(moves: readonly string[], at: number, text: string): string {
  const game = replayed(moves.slice(0, at));
  const m = named(game, text);
  return m === null ? text : game.write(m);
}

/** Why a move mattered, in a sentence or two. */
export function why({ at, played, better, answer, harmless, why: it }: Moment, moves: readonly string[]): string {
  const [who, other] = [colour(at), colour(at + 1)];
  const good = written(moves, at, better);
  const then = answer && written([...moves.slice(0, at), played], at + 1, answer);
  const instead = ` Better was ${good}.`;
  switch (it.how) {
    case 'missed': {
      const mate = it.moves === 1 ? `${good} would have been mate at once.` : `There was a mate in ${number(it.moves)}, beginning with ${good}.`;
      return harmless ? `${mate} ${who} is winning all the same.` : mate;
    }
    case 'mated': return (it.moves === 1 ? `This lets ${other} mate at once, with ${then}.` : `After this, ${other} has a mate in ${number(it.moves)}, beginning with ${then}.`) + instead;
    case 'drawn': return `${who} was ahead, and now it is a draw: ${DRAWN[it.ending]}.${instead}`;
    case 'lost': return `This loses ${it.what ? A[it.what] : `about as much as ${about(it.worth)}`}. The answer to it is ${then}.${instead}`;
    case 'left': return it.what ? `There was ${A[it.what]!.replace('the queen', 'a queen')} to be had, with ${good}.` : `With ${good}, ${who} would have about as much as ${about(it.worth)} more.`;
    default: return `Nothing has gone yet, but ${other} is much better off after ${then}.${instead}`;
  }
}
