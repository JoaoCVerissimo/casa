import { ease } from '../casa/gadget';

/** How the door of the vault opens. All of it is told by one number, from 0 for closed to 1 for open. */
export interface Opening {
  /** How far around the wheel has gone, in turns. */
  wheel: number;
  /** How far the bars stick out: 1 is into the frame, and 0 is out of the way. */
  bars: number;
  /** How far the door has swung, from 0 to 1. */
  door: number;
}

const part = (t: number, from: number, to: number) => ease(Math.min(1, Math.max(0, (t - from) / (to - from))));

/** First the wheel turns and pulls in the bars, and only then does the door move. Once it is wide open, they come out again, just for show. */
export const opening = (t: number): Opening => ({
  wheel: part(t, 0, 0.36),
  bars: 1 - part(t, 0.06, 0.32) + part(t, 0.86, 1),
  door: part(t, 0.32, 0.96),
});
