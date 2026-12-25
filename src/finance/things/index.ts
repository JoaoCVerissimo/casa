import type { Gadget } from '../../casa/gadget';
import type { SpotId } from '../plan';
import { bitcoin, type TickerNews } from './bitcoin';
import { cycles, type CyclesNews } from './cycles';
import { gold, type GoldNews } from './gold';
import { savings, type SavingsNews } from './savings';

/** What a sheet can tell the thing on the table that it belongs to. */
export interface TableNews {
  gold: GoldNews;
  bitcoin: TickerNews;
  cycles: CyclesNews;
  savings: SavingsNews;
}

/** How to build them. */
export const things: { [K in SpotId]: () => Gadget<TableNews[K]> } = { gold, bitcoin, cycles, savings };
