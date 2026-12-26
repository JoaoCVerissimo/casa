/**
 * The rules of chess: what may move where, and when a game is over.
 *
 * The board has 16 columns, and only the left half of them is real. A square is `row * 16 + column`, so a step off the
 * board always ends in a number with one of the bits of `OFF` in it. That is quicker than asking for rows and columns,
 * and whoever thinks ahead asks a few hundred thousand times a second.
 */

export const [PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING] = [1, 2, 3, 4, 5, 6] as const;
/** White is 1, black is -1, and so is the sign of their pieces. */
export type Side = 1 | -1;
export const OFF = 0x88;
/** A move is a number: from where, to where, what a pawn becomes, and whether something else happens as well. */
export type Move = number;
const [PASSING, CASTLES, DOUBLE] = [1, 2, 4];

export const from = (m: Move): number => m & 127;
export const to = (m: Move): number => (m >> 7) & 127;
export const becomes = (m: Move): number => (m >> 14) & 7;
const special = (m: Move) => m >> 17;
const move = (a: number, b: number, into = 0, also = 0): Move => a | (b << 7) | (into << 14) | (also << 17);

export const square = (name: string): number => name.charCodeAt(0) - 97 + (Number(name[1]) - 1) * 16;
export const nameOf = (at: number): string => 'abcdefgh'[at & 7]! + ((at >> 4) + 1);

const STRAIGHT = [1, -1, 16, -16];
const SLANTED = [15, 17, -15, -17];
const JUMPS = [14, 18, 31, 33, -14, -18, -31, -33];
const WAYS = [[], [], JUMPS, SLANTED, STRAIGHT, [...STRAIGHT, ...SLANTED], [...STRAIGHT, ...SLANTED]];

/** Who may still castle: white short, white long, black short, black long. Whoever leaves one of these squares, or comes to it, ends that. */
const KEEPS = new Uint8Array(128).fill(15);
for (const [at, bits] of [[4, 3], [7, 1], [0, 2], [116, 12], [119, 4], [112, 8]] as const) KEEPS[at] = 15 & ~bits;

/** Random numbers for every piece on every square. All of them together say which position it is. They are the same every time. */
let seed = 20261225;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return t ^ (t >>> 14);
};
const table = (n: number) => Int32Array.from({ length: n }, random);
const [MARKS, SPARE, RIGHTS, COLUMN, BLACK] = [table(13 * 128), table(13 * 128), table(16), table(8), random()];

interface Step {
  move: Move;
  /** What was taken. */
  took: number;
  rights: number;
  passing: number;
  quiet: number;
  mark: number;
  spare: number;
}

export type Ending = 'mate' | 'stalemate' | 'repetition' | 'fifty' | 'material';
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LETTERS = '.pnbrqk';

export class Game {
  readonly board = new Int8Array(128);
  turn: Side = 1;
  rights = 0;
  /** Where a pawn has just passed by two at a time, or -1. */
  passing = -1;
  /** Moves since somebody has taken something or moved a pawn. */
  quiet = 0;
  /** Which position this is, in two numbers. */
  mark = 0;
  spare = 0;
  readonly past: Step[] = [];
  private kings = [0, 0];
  private count = 1;

  constructor(fen = START) {
    const [rows, turn, rights, passing, quiet, count] = fen.split(' ') as [string, string, string, string, string?, string?];
    rows.split('/').forEach((row, i) => {
      let at = (7 - i) * 16;
      for (const c of row) {
        if (c >= '1' && c <= '8') at += Number(c);
        else this.put(at++, LETTERS.indexOf(c.toLowerCase()) * (c < 'a' ? 1 : -1));
      }
    });
    if (turn === 'b') this.pass();
    [...'KQkq'].forEach((c, i) => (this.rights |= rights.includes(c) ? 1 << i : 0));
    this.mark ^= RIGHTS[this.rights]!;
    if (passing !== '-') this.open(square(passing));
    this.quiet = Number(quiet ?? 0);
    this.count = Number(count ?? 1) * 2 - (this.turn === 1 ? 2 : 1);
  }

  private put(at: number, piece: number): void {
    const was = this.board[at]!;
    if (was) this.flip(at, was);
    this.board[at] = piece;
    if (!piece) return;
    this.flip(at, piece);
    if (piece === KING) this.kings[0] = at;
    else if (piece === -KING) this.kings[1] = at;
  }
  private flip(at: number, piece: number): void {
    this.mark ^= MARKS[(piece + 6) * 128 + at]!;
    this.spare ^= SPARE[(piece + 6) * 128 + at]!;
  }
  private pass(): void {
    this.turn = -this.turn as Side;
    this.mark ^= BLACK;
  }
  private open(at: number): void {
    if (this.passing >= 0) this.mark ^= COLUMN[this.passing & 7]!;
    this.passing = at;
    if (at >= 0) this.mark ^= COLUMN[at & 7]!;
  }

  /** Whether `side` could take whatever stands there. */
  hits(at: number, side: Side): boolean {
    const { board } = this;
    for (const d of [15, 17]) {
      const by = at - d * side;
      if (!(by & OFF) && board[by] === side) return true;
    }
    for (const d of JUMPS) if (!((at + d) & OFF) && board[at + d] === KNIGHT * side) return true;
    for (let i = 0; i < 8; i++) {
      const d = WAYS[KING]![i]!;
      const slides = i < 4 ? ROOK : BISHOP;
      for (let by = at + d, near = true; !(by & OFF); by += d, near = false) {
        const it = board[by]! * side;
        if (!it) continue;
        if (it === QUEEN || it === slides || (near && it === KING)) return true;
        break;
      }
    }
    return false;
  }
  /** Whether a king is under attack: that of whoever moves next, or the other one. */
  check(side: Side = this.turn): boolean {
    return this.hits(this.kings[side === 1 ? 0 : 1]!, -side as Side);
  }

  /** Everything the pieces could do, even if it leaves their own king under attack. `loud` is only what takes something, or makes a queen. */
  rough(loud = false): Move[] {
    const { board, turn, rights } = this;
    const all: Move[] = [];
    for (let at = 0; at < 120; at = at & 8 ? at + 8 : at + 1) {
      const piece = board[at]! * turn;
      if (piece <= 0) continue;
      if (piece === PAWN) {
        const last = at >> 4 === (turn === 1 ? 6 : 1);
        const add = (there: number, also = 0) => {
          if (!last) all.push(move(at, there, 0, also));
          else for (const into of loud ? [QUEEN] : [QUEEN, KNIGHT, ROOK, BISHOP]) all.push(move(at, there, into));
        };
        const ahead = at + 16 * turn;
        if (!board[ahead] && (!loud || last)) {
          add(ahead);
          if (at >> 4 === (turn === 1 ? 1 : 6) && !board[ahead + 16 * turn]) add(ahead + 16 * turn, DOUBLE);
        }
        for (const d of [-1, 1]) {
          const there = ahead + d;
          if (there & OFF) continue;
          if (board[there]! * turn < 0) add(there);
          else if (there === this.passing) add(there, PASSING);
        }
        continue;
      }
      for (const d of WAYS[piece]!)
        for (let there = at + d; !(there & OFF); there += d) {
          const it = board[there]! * turn;
          if (it < 0 || (!it && !loud)) all.push(move(at, there));
          if (it || piece === KNIGHT || piece === KING) break;
        }
      if (piece !== KING || loud) continue;
      const mine = turn === 1 ? rights : rights >> 2;
      if (!(mine & 3) || this.check()) continue;
      const free = (...some: number[]) => some.every((d) => !board[at + d]);
      // The king may not pass by an attacked square. Whether he may stay where he gets to is up to `moves`, as always.
      if (mine & 1 && free(1, 2) && !this.hits(at + 1, -turn as Side)) all.push(move(at, at + 2, 0, CASTLES));
      if (mine & 2 && free(-1, -2, -3) && !this.hits(at - 1, -turn as Side)) all.push(move(at, at - 2, 0, CASTLES));
    }
    return all;
  }

  /** Everything whoever comes next may do. */
  moves(): Move[] {
    return this.rough().filter((m) => {
      const fine = this.play(m);
      this.back();
      return fine;
    });
  }

  /** Does it. False if that leaves the own king under attack. It has been done all the same, so take it `back`. */
  play(m: Move): boolean {
    const { board, turn } = this;
    const [a, b, also] = [from(m), to(m), special(m)];
    const piece = board[a]!;
    const taken = also & PASSING ? b - 16 * turn : b;
    const took = board[taken]!;
    this.past.push({ move: m, took, rights: this.rights, passing: this.passing, quiet: this.quiet, mark: this.mark, spare: this.spare });
    this.quiet = took || piece === turn ? 0 : this.quiet + 1;
    if (taken !== b) this.put(taken, 0);
    this.put(a, 0);
    this.put(b, becomes(m) ? becomes(m) * turn : piece);
    if (also & CASTLES) {
      const short = b > a;
      this.put(short ? b + 1 : b - 2, 0);
      this.put(short ? b - 1 : b + 1, ROOK * turn);
    }
    this.mark ^= RIGHTS[this.rights]!;
    this.rights &= KEEPS[a]! & KEEPS[b]!;
    this.mark ^= RIGHTS[this.rights]!;
    // Only if somebody is there who could take it. Otherwise the same position would look like two different ones.
    const beside = also & DOUBLE && [b - 1, b + 1].some((at) => !(at & OFF) && board[at] === -turn);
    this.open(beside ? a + 16 * turn : -1);
    this.pass();
    this.count++;
    return !this.check(turn);
  }
  /** Takes the last move back. */
  back(): void {
    const { move: m, took, rights, passing, quiet, mark, spare } = this.past.pop()!;
    const turn = (this.turn = -this.turn as Side);
    const [a, b, also] = [from(m), to(m), special(m)];
    this.put(a, becomes(m) ? turn : this.board[b]!);
    this.put(b, 0);
    if (took) this.put(also & PASSING ? b - 16 * turn : b, took);
    if (also & CASTLES) {
      const short = b > a;
      this.put(short ? b - 1 : b + 1, 0);
      this.put(short ? b + 1 : b - 2, ROOK * turn);
    }
    Object.assign(this, { rights, passing, quiet, mark, spare });
    this.count--;
  }
  /** Lets the other one move twice. Nobody may do that, but it helps to see how good a position is. */
  skip(): void {
    this.past.push({ move: 0, took: 0, rights: this.rights, passing: this.passing, quiet: this.quiet, mark: this.mark, spare: this.spare });
    this.open(-1);
    this.pass();
  }
  unskip(): void {
    const { passing, mark } = this.past.pop()!;
    this.turn = -this.turn as Side;
    Object.assign(this, { passing, mark });
  }

  /** How often this position has been there before. */
  seen(): number {
    let n = 0;
    for (let i = this.past.length - 2; i >= 0 && i >= this.past.length - this.quiet; i -= 2) if (this.past[i]!.mark === this.mark && this.past[i]!.spare === this.spare) n++;
    return n;
  }
  /** Nobody can win any more: there is only a knight or a bishop left, or only bishops that never meet. */
  bare(): boolean {
    const bishops = [0, 0];
    let knights = 0;
    for (let at = 0; at < 120; at = at & 8 ? at + 8 : at + 1) {
      const it = Math.abs(this.board[at]!);
      if (it === PAWN || it === ROOK || it === QUEEN) return false;
      if (it === KNIGHT) knights++;
      if (it === BISHOP) bishops[((at >> 4) + at) & 1]!++;
    }
    return knights ? knights + bishops[0]! + bishops[1]! < 2 : !bishops[0] || !bishops[1];
  }
  /** Whether it is over, and why. */
  over(): Ending | null {
    if (!this.moves().length) return this.check() ? 'mate' : 'stalemate';
    if (this.bare()) return 'material';
    if (this.quiet >= 100) return 'fifty';
    return this.seen() >= 2 ? 'repetition' : null;
  }

  /** The position in one line, the way every chess program writes it. */
  fen(): string {
    const rows = [7, 6, 5, 4, 3, 2, 1, 0].map((row) =>
      Array.from({ length: 8 }, (_, i) => this.board[row * 16 + i]!)
        .map((it) => (it > 0 ? LETTERS[it]!.toUpperCase() : LETTERS[-it]!)).join('').replace(/\.+/g, (gap) => String(gap.length)));
    const rights = [...'KQkq'].filter((_, i) => this.rights & (1 << i)).join('') || '-';
    return `${rows.join('/')} ${this.turn === 1 ? 'w' : 'b'} ${rights} ${this.passing < 0 ? '-' : nameOf(this.passing)} ${this.quiet} ${(this.count >> 1) + 1}`;
  }

  /** A move the way people write it down: Nf3, exd5, O-O, e8=Q#. */
  write(m: Move): string {
    const [a, b] = [from(m), to(m)];
    const piece = Math.abs(this.board[a]!);
    const takes = this.board[b] || special(m) & PASSING ? 'x' : '';
    let text = special(m) & CASTLES ? (b > a ? 'O-O' : 'O-O-O') : '';
    if (!text) {
      let which = piece === PAWN && takes ? nameOf(a)[0]! : '';
      if (piece !== PAWN) {
        // Only if another one of the same kind could get there as well.
        const others = this.moves().map(from).filter((it, i, all) => it !== a && Math.abs(this.board[it]!) === piece && all.indexOf(it) === i && this.moves().some((o) => from(o) === it && to(o) === b));
        if (others.length) which = others.every((o) => (o & 7) !== (a & 7)) ? nameOf(a)[0]! : others.every((o) => o >> 4 !== a >> 4) ? nameOf(a)[1]! : nameOf(a);
      }
      text = (piece === PAWN ? '' : LETTERS[piece]!.toUpperCase()) + which + takes + nameOf(b) + (becomes(m) ? `=${LETTERS[becomes(m)]!.toUpperCase()}` : '');
    }
    this.play(m);
    if (this.check()) text += this.moves().length ? '+' : '#';
    this.back();
    return text;
  }
  /** The move somebody means, from one square to another, or null if it isn't one. */
  find(a: number, b: number, into = QUEEN as number): Move | null {
    return this.moves().find((m) => from(m) === a && to(m) === b && (!becomes(m) || becomes(m) === into)) ?? null;
  }
  /** Reads what `write` has written, and forgives a missing + or #. */
  read(text: string): Move | null {
    const plain = (t: string) => t.replace(/[+#!?x=\s]/g, '').replace(/0/g, 'O');
    const all = this.moves();
    return all.find((m) => plain(this.write(m)) === plain(text)) ?? all.find((m) => nameOf(from(m)) + nameOf(to(m)) === plain(text).slice(0, 4).toLowerCase()) ?? null;
  }
}
