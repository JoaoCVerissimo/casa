import { keep, whenever } from '../../casa/keep';
import { Crew } from '../../lib/crew';
import { Company } from '../together/company';
import { Lookback } from './lookback';
import { long, named, replayed } from './names';
import { from, Game, KING, QUEEN, to, type Ending, type Move, type Side } from './rules';
import type { Level } from './think';
import type { ThinkJobs } from './think.worker';

const kept = keep('chess', { moves: [] as string[], side: 1 as Side, level: 'casual' as Level }, 'games');

/** A game of chess, against the house or against somebody with a link. The board, the sheet and the keyboard all look at this one. */
class Match extends Company {
  game: Game = replayed(kept.moves);
  /** Every move so far, the way people write them. */
  written: string[] = [];
  /** The last one, if there is one. */
  last: Move | null = null;
  thinking = false;
  /** The square somebody has picked up a piece from, the one they are about to touch, and the one the keyboard is at. */
  picked: number | null = null;
  over: number | null = null;
  focus: number | null = null;
  /** What a pawn becomes. */
  into: number = QUEEN;
  ended: Ending | null = null;
  /** Somebody looks back at the game, now that it is over. */
  looking: Lookback | null = null;
  /** The last one they looked back at. What the house thought of it is still true. */
  private earlier: Lookback | null = null;
  private crew = new Crew<ThinkJobs>(() => new Worker(new URL('./think.worker.ts', import.meta.url), { type: 'module' }));
  /** Which question the house is thinking about. */
  private asked = 0;

  constructor() {
    super('chess');
    this.look();
    // Somebody has gone on with it in another window, or on another device.
    whenever('games:chess', () => {
      if (this.with) return;
      this.change();
      this.look();
      this.tell();
      if (this.here && !document.hidden) void this.answer();
    });
  }

  private get moves(): readonly string[] {
    return this.with ? this.with.moves : kept.moves;
  }
  /** Where the visitor sits, or where they could. Whoever only watches does it from behind white. */
  get side(): Side {
    return this.with ? this.with.seat || this.with.state?.free || 1 : kept.side;
  }
  get level(): Level {
    return kept.level;
  }
  set level(to) {
    kept.level = to;
  }
  get done(): boolean {
    return !!this.ended || !!this.stopped;
  }
  get mine(): boolean {
    return !this.done && this.game.turn === this.side && (!this.with || !!this.with.seat);
  }
  /** What lies on the board: the game itself, or a moment of it that somebody looks back at. */
  get shown(): { readonly game: Game; readonly last: Move | null } {
    return this.looking ?? this;
  }
  /** The square of a king in check, if there is one. */
  get checked(): number | null {
    const { game } = this.shown;
    return game.check() ? game.board.indexOf(KING * game.turn) : null;
  }

  /** Nobody gets any help while they still play, so there has to be an end first. */
  get canLookBack(): boolean {
    return this.done && !this.looking && this.written.length > 1;
  }
  /** Looks back at the game, or goes back to how it ended. */
  lookBack(on: boolean): void {
    if (on ? !this.canLookBack : !this.looking) return;
    this.looking?.stop();
    this.looking = null;
    if (on) {
      const moves = [...this.moves];
      if (this.earlier?.moves.join(' ') !== moves.join(' ')) this.earlier = new Lookback(moves, () => this.tell());
      this.looking = this.earlier;
      this.looking!.go(moves.length);
      void this.looking!.think();
    }
    this.tell();
  }

  protected look(): void {
    const known = this.moves.join(' ');
    if (known === this.known) return;
    this.known = known;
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
    // It is another game now, or the same one goes on.
    if (this.looking && (!this.done || this.looking.moves.join(' ') !== known)) {
      this.looking.stop();
      this.looking = null;
    }
  }
  /** The moves it has worked all of that out for. */
  private known: string | null = null;

  /** With nobody else around, the house may have a move to make. */
  override arrive(): void {
    super.arrive();
    void this.answer();
  }
  override depart(): void {
    super.depart();
    // Nobody is there to read it. Whoever comes back can ask for it again.
    this.looking?.stop();
  }
  override join(...to: Parameters<Company['join']>): void {
    super.join(...to);
    void this.answer();
  }
  protected override change(): void {
    this.hush();
    this.known = null;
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
