import type { Casa } from '../casa/casa';
import type { Place } from '../casa/room';
import type { Backroom } from './backroom';
import { poker } from './poker/set';

/** All the places in the back room. There is one table so far, and room for another. */
export const places = (casa: Casa, { lamp }: Backroom): Place[] => [poker(casa, casa.renderer, lamp)];
