import type { Casa } from '../casa/casa';
import type { Place } from '../casa/room';
import { chess } from './chess/set';
import type { Games } from './games';
import { cards } from './patience/set';
import { pinball } from './pinball/set';
import { pool } from './pool/set';

/** All the places in the games room. */
export const places = (casa: Casa, games: Games): Place[] => [chess(casa, casa.renderer), pool(casa, casa.renderer, games.lamp), cards(casa, casa.renderer), pinball(casa, casa.renderer)];
