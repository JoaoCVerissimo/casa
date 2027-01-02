import type { Casa } from '../casa/casa';
import type { Place } from '../casa/room';
import { type Spot, toolPlace } from '../casa/tool';
import { listen, pickUp, putDown } from './desk';
import type { Kitchen } from './kitchen';
import type { SheetId } from './pages';
import { BOX, EGG, PAD, TABLE } from './plan';
import { box } from './things/box';
import { egg } from './things/egg';
import { list } from './things/list';

/** What lies on the table: the box with the recipes, the egg timer, and the list. */
export function places(casa: Casa, { stage }: Kitchen): Place[] {
  const root = (id: SheetId) => casa.root.querySelector<HTMLElement>(`[data-kitchen="${id}"]`)!;
  const on = ({ x, z, turn }: { x: number; z: number; turn: number }, size: Spot['size']): Spot => ({ at: [x, TABLE.top, z], turn, size });
  return [
    toolPlace(casa, stage, { id: 'kitchen/recipes', root: root('recipes'), spot: on(BOX, [0.38, 0.24, 0.28]), gadget: box(), listen: (hear) => listen('recipes', hear), pickUp: () => void pickUp('recipes'), putDown: () => putDown('recipes') }),
    toolPlace(casa, stage, { id: 'kitchen/timers', root: root('timers'), spot: on(EGG, [0.19, 0.21, 0.19]), gadget: egg(), listen: (hear) => listen('timers', hear), pickUp: () => void pickUp('timers'), putDown: () => putDown('timers') }),
    toolPlace(casa, stage, { id: 'kitchen/list', root: root('list'), spot: on(PAD, [0.3, 0.05, 0.34]), gadget: list(), listen: (hear) => listen('list', hear), pickUp: () => void pickUp('list'), putDown: () => putDown('list') }),
  ];
}
