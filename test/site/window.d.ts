import type { Casa } from '../../src/casa/casa';
import type { deck } from '../../src/music/player/deck';
import type { Ear } from './ear';

declare global {
  interface Window {
    casa: Casa;
    /** Once somebody has been to the record player. */
    deck: typeof deck;
    /** Hears what comes out of the loudspeakers, see `ear.ts`. */
    ear: Ear;
    /** When something has changed, for whoever wants to compare. */
    seen: number[];
  }
}
