import { svg } from '../../casa/dom';
import type { GameId } from '../pages';

/** A small sign for each of the games, in a square of 48: a knight, six balls, a spade and a star. On the shelf it is stamped on the back of the book, and inside it stands on the first page. */
export const SIGNS: Record<GameId, string> = {
  chess: 'M12 41h22v-4l-3-3c1-6 5-9 5-16 0-8-6-13-13-14l-2-3-2 4c-7 4-11 11-14 18l3 4 6-3c3 0 5-1 7-3 0 5-6 8-7 14l-2 2z',
  pool: 'M24 6a5 5 0 1 0 .01 0zM18 17a5 5 0 1 0 .01 0zM30 17a5 5 0 1 0 .01 0zM12 28a5 5 0 1 0 .01 0zM24 28a5 5 0 1 0 .01 0zM36 28a5 5 0 1 0 .01 0z',
  patience: 'M24 4c4 9 17 14 17 24 0 9-11 11-15 4 0 5 2 8 5 11H17c3-3 5-6 5-11-4 7-15 5-15-4C7 18 20 13 24 4z',
  pinball: 'm24 4 5.5 12.6 13.7 1.3-10.3 9.1 3 13.4L24 33.4l-11.9 7 3-13.4L4.8 17.9l13.7-1.3z',
};
export const emblem = (id: GameId): SVGSVGElement => svg('svg', { viewBox: '0 0 48 48', class: 'emblem', 'aria-hidden': 'true' }, svg('path', { d: SIGNS[id] }));
