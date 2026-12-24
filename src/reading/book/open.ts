import { type Edges, type Format, format } from './format';

/** What the letters on the page and the paper below them have to agree on. The page knows what is printed, and the room draws it. */

/** What is on one side of a sheet: a picture of it, nothing at all, or something that looks like lines from further away. */
export type Side = HTMLCanvasElement | 'blank' | 'lines';
export interface Faces {
  left: Side;
  right: Side;
  /** Both sides of the leaf that is on its way. */
  front: Side;
  back: Side;
}

/** Whoever draws the book. Without a room there is nobody. */
export interface Room {
  /** Something has changed, so it has to be drawn. */
  wake(): void;
  /** Gets a picture ready for the graphics card, so that nobody has to wait for it later. */
  send(canvas: HTMLCanvasElement): void;
}

/** How long it takes to turn a page, in seconds. */
const TURN = 0.62;
/** How far a leaf comes up by itself if the mouse is at its edge. */
export const PEEK = 0.055;

/** Only the style sheet knows how much of the window a phone keeps for itself. */
function edges(): Edges {
  const it = document.querySelector('.volume');
  const said = it && getComputedStyle(it);
  const of = (name: string) => parseFloat(said?.getPropertyValue(name) ?? '') || 0;
  return { top: of('--edge-top'), bottom: of('--edge-bottom') };
}

class Open {
  /** Null as long as nobody draws it. */
  room: Room | null = null;
  format: Format = format(innerWidth, innerHeight);
  /** How much larger somebody wants the letters. */
  zoom = 1;
  faces: Faces = { left: 'lines', right: 'lines', front: 'blank', back: 'blank' };
  /** Other pages are open than the ones that have been painted. Whoever looks from further away asks for new ones. */
  repaint: (() => void) | null = null;
  /** Nothing flies in here, because somebody has told their computer so. */
  still = false;
  /** The real letters are in front of the paper, so there is nothing to draw on it. */
  there = false;
  /** Somebody has arrived in front of it. */
  arrived: (() => void) | null = null;
  /** How much of the book lies on the left, from 0 to 1. */
  through = 0.3;
  /** The leaf that is not flat: 0 is on the right side, 1 on the left. Null if all of them lie flat. */
  leaf: number | null = null;
  /** Where it is going, and how much of the way it has behind it. */
  private goal: { to: number; from: number; gone: number; long: number; then: () => void } | null = null;
  /** Somebody holds it. */
  held = false;

  /** The window has changed, or somebody wants larger letters. */
  measure(): Format {
    return (this.format = format(innerWidth, innerHeight, this.zoom, edges()));
  }

  /** Lets the leaf fall to one side. */
  fall(to: 0 | 1, then: () => void, hurry = false): void {
    const from = this.leaf ?? 1 - to;
    this.held = false;
    this.goal = { to, from, gone: 0, long: TURN * (hurry ? 0.3 : 1) * Math.max(0.35, Math.abs(to - from)), then };
    this.leaf = from;
    this.room?.wake();
  }
  /** Holds it up a little, all by itself. */
  lift(to: number): void {
    const from = this.leaf ?? Math.round(to);
    this.goal = { to, from, gone: 0, long: 0.28, then: () => undefined };
    this.leaf = from;
    this.room?.wake();
  }
  /** Whoever cannot wait gets the next page sooner. */
  hurry(): void {
    if (this.goal) this.goal.long = Math.min(this.goal.long, this.goal.gone + 0.07);
  }
  get falling(): boolean {
    return !!this.goal;
  }
  /** Puts it somewhere, because a finger is there. */
  hold(at: number): void {
    this.goal = null;
    this.held = true;
    this.leaf = at;
    this.room?.wake();
  }
  /** There is no leaf in the air any more. */
  rest(): void {
    this.goal = null;
    this.held = false;
    this.leaf = null;
    this.room?.wake();
  }

  /** Moves it along. True if it is not lying flat. */
  step(dt: number): boolean {
    const { goal } = this;
    if (!goal) return this.leaf !== null;
    goal.gone += dt;
    const t = Math.min(1, goal.gone / goal.long);
    // It falls the way paper does: it sets off slowly, and the air holds it up before it lies flat.
    const s = t * t * (3 - 2 * t);
    this.leaf = goal.from + (goal.to - goal.from) * (0.35 * t + 0.65 * s);
    if (t >= 1) {
      this.goal = null;
      goal.then();
    }
    return true;
  }
}
export const open = new Open();
