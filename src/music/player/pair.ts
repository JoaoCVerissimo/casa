import { trackAt, type Side } from './groove.ts';
import { wanted, type Order, type State } from './works.ts';

/**
 * Some records are played by YouTube, so there is nothing in their groove. What this does is keep the needle and
 * the film together: the film goes on for as long as the needle is in the groove, and wherever somebody sends the
 * film, the needle goes there as well.
 *
 * It knows neither the record player nor YouTube, only what both of them can be asked for.
 */

/** Something that shows films. */
export interface Screen {
  /** The name of the film that is on it. */
  readonly id: string;
  /** How far that is, in seconds, and whether it has come to its end. */
  readonly at: number;
  readonly over: boolean;
  /** Plays a film from there on. It may take a while until something is to be seen. */
  play(id: string, at: number): void;
  pause(): void;
  /** 1 is the way it was made. */
  rate(to: number): void;
  /** How loud, from 0 to 1. */
  level(to: number): void;
}

/**
 * How far the needle may be off before somebody moves it, in seconds, and from where on it has to be lifted for that.
 * When it has only just landed, it may be a lot further off: the film has gone on in the meantime, and on a slow computer
 * that can be a while. Lifting it again would take just as long, so it would never get there.
 * Whoever has not looked for longer than the last one does not get to see it move.
 */
const [OFF, FAR, LATE, LONG] = [0.15, 3, 20, 1];
/** From so many turns a second on, it counts as playing. */
const FAST = 0.42;

export class Pair {
  /** The film goes, or is about to, because the needle says so. */
  private goes = false;
  /** The film goes, and the needle is still on its way there. */
  private ahead = false;
  /** Which piece of the side the film is. */
  private piece = -1;
  private before = 0;

  constructor(private screen: Screen, private order: (order: Order) => void) {}

  /** Another record is on. */
  fresh(): void {
    this.goes = false;
    this.piece = -1;
  }

  /** From now on the film goes first, and nobody stops it because the needle is somewhere else. */
  lead(): void {
    this.ahead = true;
    this.goes = false;
  }
  get leads(): boolean {
    return this.ahead;
  }

  /** Compares the two. Should happen all the time while anything moves. `now` is in seconds. */
  step(state: State, side: Side, films: readonly string[], now: number): void {
    const { screen } = this;
    let far = now - this.before > LONG ? Infinity : FAR;
    this.before = now;
    if (!(state.down && state.on && !state.held && state.speed > FAST)) {
      if (this.goes) screen.pause();
      this.goes = false;
      return;
    }
    const track = trackAt(side, state.at);
    if (this.ahead) {
      // There it is.
      [this.ahead, this.goes] = [false, true];
      far = Math.max(far, LATE);
    } else if (track >= 0 && (!this.goes || track !== this.piece)) {
      [this.goes, this.piece] = [true, track];
      screen.play(films[track]!, state.at - side.tracks[track]!.from);
    }
    screen.rate(Math.round(wanted(state) * side.turn * 100) / 100);
    const piece = side.tracks[this.piece];
    if (!this.goes || !piece) return;
    // After the last picture there is only the rest of the groove.
    if (screen.over && state.at >= piece.to) return;
    const at = screen.over ? piece.to : piece.from + screen.at;
    const off = Math.abs(at - state.at);
    if (off < OFF) return;
    if (off < far) this.order({ do: 'at', at });
    else this.hurry(at);
  }

  /** Somebody has started the film, or sent it somewhere else. The needle hurries after it. */
  started(state: State, side: Side, films: readonly string[]): void {
    this.piece = Math.max(0, films.indexOf(this.screen.id));
    const at = side.tracks[this.piece]!.from + this.screen.at;
    if (state.down && Math.abs(at - state.at) < FAR) {
      this.lead();
      this.order({ do: 'at', at });
      this.order({ do: 'start' });
    } else this.hurry(at);
  }

  private hurry(at: number): void {
    this.lead();
    this.order({ do: 'play', at });
  }

  /** Somebody has stopped the film. */
  stopped(): void {
    this.ahead = this.goes = false;
    this.order({ do: 'stop' });
  }

  /** Somebody has a hand on the record player. From now on the film does what the needle does. */
  touched(): void {
    if (!this.ahead) return;
    this.ahead = false;
    this.goes = true;
  }
}
