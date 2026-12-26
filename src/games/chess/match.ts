import { keep } from '../../casa/keep';
import { Crew } from '../../lib/crew';
import { Heard } from '../table';
import { Shared, tableIn, tagOf } from '../together/shared';
import type { Why } from '../together/wire';
import { long, named, replayed } from './names';
import { from, Game, KING, QUEEN, to, type Ending, type Move, type Side } from './rules';
import type { Level } from './think';
import type { ThinkJobs } from './think.worker';

const kept = keep('chess', { moves: [] as string[], side: 1 as Side, level: 'casual' as Level }, 'games');

/** What to say when there is no table. */
const SORRY: Record<Why | 'silent' | 'lost', string> = {
  closed: 'Nobody can play through a link at the moment.',
  full: 'There are no tables left for today. Tomorrow there will be.',
  gone: 'This table is not there any more. They get cleared away when nobody has touched them for a week.',
  silent: 'Nobody answers. Are you online?',
  lost: 'Nobody answers at the moment. I keep trying.',
};

/** A game of chess, against the house or against somebody with a link. The board, the sheet and the keyboard all look at this one. */
class Match extends Heard {
  game: Game = replayed(kept.moves);
  /** Every move so far, the way people write them. */
  written: string[] = [];
  /** The last one, if there is one. */
  last: Move | null = null;
  thinking = false;
  /** Something went wrong on the way to the back room. */
  private wrong = '';
  /** Whoever sits on the other side, if it is not the house. The game against the house waits for as long as they play. */
  with: Shared | null = null;
  /** Somebody is getting a table for two. */
  private laying = false;
  /** Somebody is at the board. */
  private here = false;
  /** The square somebody has picked up a piece from, the one they are about to touch, and the one the keyboard is at. */
  picked: number | null = null;
  over: number | null = null;
  focus: number | null = null;
  /** What a pawn becomes. */
  into: number = QUEEN;
  ended: Ending | null = null;
  private crew = new Crew<ThinkJobs>(() => new Worker(new URL('./think.worker.ts', import.meta.url), { type: 'module' }));
  /** Which question the house is thinking about. */
  private asked = 0;

  constructor() {
    super();
    this.look();
    addEventListener('hashchange', () => this.here && this.arrive());
  }

  private get moves(): readonly string[] {
    return this.with ? this.with.moves : kept.moves;
  }
  /** Where the visitor sits, or where they could. Whoever only watches does it from behind white. */
  get side(): Side {
    return this.with ? this.with.seat || this.with.state?.free || 1 : kept.side;
  }
  /** Who has given up. The house never does. */
  get stopped(): Side | 0 {
    return this.with?.state?.stopped ?? 0;
  }
  get problem(): string {
    const { why = '', lost = false } = this.with ?? {};
    return this.wrong || (why && SORRY[why]) || (lost ? SORRY.lost : '');
  }
  get level(): Level {
    return kept.level;
  }
  set level(to) {
    kept.level = to;
  }
  /** Whether it is the visitor's turn. */
  get mine(): boolean {
    return !this.ended && !this.stopped && this.game.turn === this.side && (!this.with || !!this.with.seat);
  }
  /** The square of a king in check, if there is one. */
  get checked(): number | null {
    return this.game.check() ? this.game.board.indexOf(KING * this.game.turn) : null;
  }

  /** Works out what everybody wants to know about it. */
  private look(): void {
    const game = new Game();
    this.last = null;
    this.written = this.moves.map((text) => {
      const m = named(game, text)!;
      const how = game.write(m);
      game.play(m);
      this.last = m;
      return how;
    });
    this.game = game;
    this.ended = game.over();
    this.picked = null;
    this.known = this.moves.join(' ');
  }
  /** The moves it has worked that out for. */
  private known = '';

  /** Somebody comes to the board. Whoever has come by a link sits down at that table, and everybody else where they sat before. */
  arrive(): void {
    this.here = true;
    const table = tableIn(location.hash);
    if (table && table !== this.with?.table) this.join(Shared.at(table));
    this.address();
    this.with?.come(true);
    void this.answer();
  }
  depart(): void {
    this.here = false;
    this.with?.come(false);
  }
  /** The address says which table this is, so whoever loads the page again is still there. */
  private address(): void {
    const hash = this.with ? tagOf(this.with.table) : '';
    if (this.here && location.hash !== hash) history.replaceState(history.state, '', location.pathname + location.search + hash);
  }

  /** Has somebody else on the other side from now on, or the house again. */
  join(table: Shared | null): void {
    this.hush();
    this.with?.come(false);
    this.with = table;
    this.wrong = '';
    table?.hear(() => this.with === table && this.follow());
    this.address();
    this.look();
    this.follow();
    if (this.here) table?.come(true);
    void this.answer();
  }
  /** Something has happened at the table for two. */
  private follow(): void {
    if (this.moves.join(' ') !== this.known) this.look();
    if (this.with) {
      this.with.mine = this.mine;
      if (this.ended || this.stopped) this.with.forget();
    }
    this.tell();
  }
  /** Lays a table for somebody else, with the visitor on this side of it. */
  async invite(side: Side): Promise<void> {
    if (this.laying) return;
    this.laying = true;
    this.wrong = '';
    this.tell();
    const it = await Shared.open('chess', side).catch(() => 'silent' as const);
    this.laying = false;
    if (typeof it !== 'string') return this.join(it);
    this.wrong = SORRY[it];
    this.tell();
  }
  /** Once more with the same person. */
  async again(): Promise<void> {
    const next = await this.with?.again();
    if (next) this.join(next);
  }
  /** Whether there is a table with somebody else to go back to. */
  get left(): boolean {
    return !this.with && !!Shared.last;
  }
  goOn(): void {
    if (this.left) this.join(Shared.at(Shared.last));
  }

  /** Where the piece on a square may go. */
  goes(at: number): Move[] {
    return this.mine ? this.game.moves().filter((m) => from(m) === at) : [];
  }

  /** Somebody touches a square: they pick something up, put it down, or let go of it. */
  touch(at: number): void {
    if (this.picked !== null && this.put(this.picked, at)) return;
    this.pick(at === this.picked ? null : at);
  }
  pick(at: number | null): void {
    this.picked = at !== null && this.mine && this.game.board[at]! * this.side > 0 ? at : null;
    this.tell();
  }
  /** Whether that was allowed. */
  put(a: number, b: number): boolean {
    const m = this.mine ? this.game.find(a, b, this.into) : null;
    if (m === null) return false;
    this.play(m);
    return true;
  }
  point(at: number | null): void {
    if (at === this.over) return;
    this.over = at;
    this.tell();
  }
  lookAt(at: number | null): void {
    this.focus = at;
    this.tell();
  }

  play(m: Move): void {
    if (this.with) return this.with.play(long(m));
    kept.moves = [...kept.moves, long(m)];
    this.look();
    this.tell();
    void this.answer();
  }

  /** It is the turn of the house. */
  async answer(): Promise<void> {
    if (this.with || this.mine || this.ended || this.thinking) return;
    this.thinking = true;
    this.wrong = '';
    const asked = ++this.asked;
    this.tell();
    try {
      // Whoever answers before the other one has let go of their piece is not polite.
      const [text] = await Promise.all([this.crew.do('answer', [kept.moves, kept.level]), new Promise((go) => setTimeout(go, 650))]);
      if (asked !== this.asked) return;
      this.thinking = false;
      this.play(named(this.game, text)!);
    } catch (e) {
      if (asked !== this.asked) return;
      this.thinking = false;
      this.wrong = e instanceof Error ? e.message : String(e);
      this.tell();
    }
  }

  private hush(): void {
    this.asked++;
    if (this.thinking) this.crew.stop();
    this.thinking = false;
  }

  /** Takes back the last move of the visitor, and whatever came after it. */
  back(): void {
    this.hush();
    const moves = [...kept.moves];
    do moves.pop();
    while (moves.length && moves.length % 2 !== (kept.side === 1 ? 0 : 1));
    kept.moves = moves;
    this.look();
    this.tell();
    void this.answer();
  }
  get canGoBack(): boolean {
    return !this.with && kept.moves.length > (kept.side === 1 ? 0 : 1);
  }

  fresh(side: Side): void {
    this.hush();
    kept.moves = [];
    kept.side = side;
    this.look();
    this.tell();
    void this.answer();
  }

  /** Whether the last move took somebody away, for whoever listens. */
  get landed(): number | null {
    return this.last === null ? null : to(this.last);
  }
}

let one: Match | undefined;
export const match = (): Match => (one ??= new Match());
export type { Match };
