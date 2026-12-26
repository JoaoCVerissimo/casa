import { from, Game, KING, square, START, to } from '../../chess/rules';
import { reads, type Scene } from '../film';

/** One step on a board in the book about chess. */
export interface ChessScene extends Scene {
  /** Somebody clears the board and sets up another position, the way every chess program writes it. */
  set?: string;
  /** A move, the way people write it. */
  move?: string;
  /** Whoever stands there: all the squares they could go to. */
  goes?: string;
  /** And there are none. */
  stuck?: true;
  /** Squares to look at. */
  marks?: string;
  /** From one square to another, like `e4e5`. */
  arrows?: string;
}
export type ChessFilm = readonly ChessScene[];

/** A piece, from when it is put on the board until it is taken off. */
export interface Man {
  id: number;
  piece: number;
  at: number;
  /** Where it was before this scene. */
  was: number;
  /** It was not there before, or is not any more. */
  comes?: boolean;
  gone?: boolean;
  /** What it was before it became something else. */
  before?: number;
}
export interface ChessFrame {
  say: string;
  /** In seconds. The first of them belong to the pieces, and the rest to whoever reads. */
  long: number;
  moves: number;
  men: readonly Man[];
  goes: readonly { at: number; takes: boolean }[];
  marks: readonly number[];
  arrows: readonly (readonly [from: number, to: number])[];
  /** The move that has just been played. */
  last: readonly [from: number, to: number] | null;
  /** The king that is in check, and whether that is the end of him. */
  check: number | null;
  /** How things stand after this scene. */
  fen: string;
}

const list = (text = '') => text.split(' ').filter(Boolean);

/** Works out every scene. It throws if somebody has written down a move that does not exist. */
export function played(film: ChessFilm): ChessFrame[] {
  let game = new Game();
  let men: Man[] = [];
  let ids = 0;
  const setUp = (fen: string) => {
    game = new Game(fen);
    // Whoever stands where somebody like them stood before does not have to move.
    const old = men;
    men = [];
    for (let at = 0; at < 120; at = at & 8 ? at + 8 : at + 1) {
      const piece = game.board[at]!;
      if (!piece) continue;
      const same = old.find((m) => m.at === at && m.piece === piece);
      men.push({ id: same?.id ?? ids++, piece, at, was: at, ...(!same && { comes: true }) });
    }
    return old.filter((m) => !men.some((n) => n.id === m.id)).map((m) => ({ ...m, was: m.at, gone: true }));
  };
  return film.map(({ say, set, move, goes, stuck, marks, arrows }, i): ChessFrame => {
    let left: Man[] = [];
    let last: [number, number] | null = null;
    men = men.map(({ id, piece, at }) => ({ id, piece, at, was: at }));
    if (set || !i) left = setUp(set ?? START);
    if (move) {
      const m = game.read(move);
      if (m === null || game.write(m) !== move) throw new Error(`Scene ${i + 1}: ${move} is not a move here. ${m === null ? '' : `It would be ${game.write(m)}.`}`);
      const before = game.board.slice();
      game.play(m);
      last = [from(m), to(m)];
      const mover = men.find((it) => it.at === from(m))!;
      left = men.filter((it) => it !== mover && game.board[it.at] !== it.piece && !(Math.abs(mover.piece) === KING && it.piece * mover.piece > 0) || (it !== mover && it.at === to(m))).map((it) => ({ ...it, gone: true }));
      men = men.filter((it) => !left.some((l) => l.id === it.id)).map((it) => {
        if (it === mover) {
          const piece = game.board[to(m)]!;
          return { ...it, at: to(m), piece, ...(piece !== it.piece && { before: it.piece }) };
        }
        // Whoever castles takes the rook along.
        if (game.board[it.at] === it.piece) return it;
        const at = [to(m) - 1, to(m) + 1].find((there) => game.board[there] === it.piece && before[there] !== it.piece)!;
        return { ...it, at };
      });
    }
    const dots = list(goes).flatMap((name) => {
      const at = square(name);
      // Whoever stands there gets to move, no matter whose turn it is.
      const other = Math.sign(game.board[at]!) !== game.turn;
      if (other) game.skip();
      const all = game.moves().filter((m) => from(m) === at).map((m) => ({ at: to(m), takes: game.board[to(m)] !== 0 }));
      if (other) game.unskip();
      return all;
    });
    // On some of these boards there is no king.
    const king = game.check() ? (men.find((it) => it.piece === KING * game.turn)?.at ?? null) : null;
    if (goes && !dots.length !== !!stuck) throw new Error(`Scene ${i + 1}: ${goes} ${stuck ? 'can' : 'cannot'} move.`);
    const moves = move ? 0.75 : left.length || men.some((it) => it.comes) ? 0.5 : 0;
    return {
      say, moves, long: moves + reads(say), men: [...left, ...men], goes: dots.filter((d, k) => dots.findIndex((e) => e.at === d.at) === k), marks: list(marks).map(square),
      arrows: list(arrows).map((a) => [square(a.slice(0, 2)), square(a.slice(2, 4))] as const), last, check: king, fen: game.fen(),
    };
  });
}
