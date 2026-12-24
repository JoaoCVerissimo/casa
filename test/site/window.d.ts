import type axe from 'axe-core';
import type { Casa } from '../../src/casa/casa';
import type { deck } from '../../src/music/player/deck';
import type { open } from '../../src/reading/book/open';
import type { reader } from '../../src/reading/book/reader';
import type { teller } from '../../src/reading/tell/teller';
import type { Ear } from './ear';
import type { Lips } from './voices';
import type { Tube } from './youtube';

declare global {
  interface Window {
    casa: Casa;
    /** Knows the rules, see `everybody.spec.ts`. */
    axe: typeof axe;
    /** Once somebody has been to the record player. */
    deck: typeof deck;
    /** Whoever reads aloud, once somebody has been to the reading room. */
    teller: typeof teller;
    /** The open book, once somebody has been there. */
    pages: { reader: typeof reader; open: typeof open };
    /** The made-up voices, see `voices.ts`. */
    lips: Lips;
    /** Hears what comes out of the loudspeakers, see `ear.ts`. */
    ear: Ear;
    /** The made-up YouTube, see `youtube.ts`. */
    tube: Tube;
    /** When something has changed, for whoever wants to compare. */
    seen: number[];
    /** What the graphics card had to do so far, see `thrift.spec.ts`. The area is in windows. */
    asked: { draws: number; shaders: number; area: number; pictures: number };
    /** When there was something to see, and when it was alive, in milliseconds. See `speed.spec.ts` for these three. */
    took: { seen: number; alive: number };
    /** Stops counting pictures, and says how long there was between them, the shortest first. */
    stop(): number[];
    /** How long it took until somebody who touched something could see that. */
    felt: number[];
  }
}
