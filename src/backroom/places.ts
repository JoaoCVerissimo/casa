import type { Casa } from '../casa/casa';
import type { Place } from '../casa/room';
import type { Backroom } from './backroom';
import { poker } from './poker/set';
import { sueca } from './sueca/set';

/** All the places in the back room: a large table with a lamp above it, and a small one in the corner. */
export const places = (casa: Casa, { lamp }: Backroom): Place[] => [poker(casa, casa.renderer, lamp), sueca(casa, casa.renderer)];
