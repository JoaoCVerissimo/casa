import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway } from '../casa/house';
import type { Place, Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import sheetUrl from './light.webp?url';
import { place } from './place';
import { tools } from './tools';
import { stand, Workshop } from './workshop';

export async function open(casa: Casa): Promise<Room> {
  const sheet = sheetFrom(sheetUrl);
  await lettersFor('600 74px "EB Garamond Variable"', 'XII');
  const pause = breather();
  await pause();
  const workshop = new Workshop(casa.renderer, sheet, casa.small);
  const { stage, clock } = workshop;
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  const things: Place[] = [];
  for (const tool of tools) {
    await pause();
    things.push(place(casa, stage, tool));
  }
  return {
    id: 'workshop',
    stage,
    stand,
    clock,
    door: doorway('workshop'),
    things,
    alive: [{ it: clock.hands }],
    light: (light, sun) => workshop.light(light, sun),
  };
}

