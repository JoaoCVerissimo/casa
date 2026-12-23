import type { Casa } from '../casa/casa';
import { doorway } from '../casa/house';
import type { Place, Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import sheetUrl from './light.webp?url';
import { place } from './place';
import { tools } from './tools';
import { stand, Workshop } from './workshop';

export async function open(casa: Casa): Promise<Room> {
  const [sheet] = await Promise.all([sheetFrom(sheetUrl), document.fonts.load('600 74px "EB Garamond Variable"', 'XII')]);
  const workshop = new Workshop(casa.renderer, sheet, casa.small);
  const { stage, scene, clock } = workshop;
  return {
    id: 'workshop',
    scene,
    stand,
    clock,
    door: doorway('workshop'),
    things: tools.map((tool): Place => place(casa, stage, tool)),
    light: (light, sun) => workshop.light(light, sun),
    polish: () => stage.polish(),
    restore: () => stage.restore(),
  };
}

