import type { Casa } from '../casa/casa';
import type { Gadget } from '../casa/gadget';
import type { Place } from '../casa/room';
import type { Stage } from '../casa/stage';
import { toolPlace } from '../casa/tool';
import { listen, pickUp, putDown } from './desk';
import { SPOTS } from './plan';
import { things } from './things';
import type { Tool, ToolId } from './tools';

export const place = (casa: Casa, stage: Stage, { id }: Tool & { id: ToolId }): Place =>
  toolPlace(casa, stage, {
    id: `workshop/${id}`,
    root: casa.root.querySelector<HTMLElement>(`[data-tool="${id}"]`)!,
    spot: SPOTS[id],
    gadget: things[id]() as Gadget<unknown>,
    listen: (hear) => listen(id, hear),
    pickUp: () => void pickUp(id),
    putDown: () => putDown(id),
  });
