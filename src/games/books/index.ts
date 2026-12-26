import type { GameId } from '../pages';
import { pages as chess } from './chess';
import type { Page } from './film';
import { pages as patience } from './patience';
import { pages as pinball } from './pinball';
import { pages as pool } from './pool';

/** All of them at once, for the page that whoever has no JavaScript gets to read, and for the tests. In a browser each one is only sent for when it is opened. */
export const books: Record<GameId, readonly Page[]> = { chess, pool, patience, pinball };
