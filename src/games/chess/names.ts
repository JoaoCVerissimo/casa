import { BISHOP, becomes, from, Game, KNIGHT, nameOf, QUEEN, ROOK, square, to, type Move } from './rules.ts';

/** Moves the way computers write them down, from one square to another: `e2e4`, or `a7a8q`. */
const INTO = { q: QUEEN, r: ROOK, b: BISHOP, n: KNIGHT } as const;

export const long = (m: Move): string => nameOf(from(m)) + nameOf(to(m)) + (Object.entries(INTO).find(([, piece]) => piece === becomes(m))?.[0] ?? '');

/** Finds a move by that name, if it is allowed. */
export function named(game: Game, text: string): Move | null {
  if (!/^([a-h][1-8]){2}[qrbn]?$/.test(text)) return null;
  return game.find(square(text.slice(0, 2)), square(text.slice(2, 4)), INTO[(text[4] ?? 'q') as keyof typeof INTO]);
}

/** A game from its beginning. Whatever makes no sense ends it there. */
export function replayed(moves: readonly string[]): Game {
  const game = new Game();
  for (const text of moves) {
    const m = named(game, text);
    if (m === null) break;
    game.play(m);
  }
  return game;
}
