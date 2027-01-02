import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway, STOREY } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import { Kitchen, stand } from './kitchen';
import sheetUrl from './light.webp?url';
import { places } from './places';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', 'italic 400 46px "EB Garamond Variable"'];
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(fonts.map((f) => lettersFor(f, 'XII')));
  const pause = breather();
  await pause();
  const kitchen = new Kitchen(casa.renderer, sheet, casa.small);
  const { stage, clock } = kitchen;
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  await pause();
  const things = places(casa, kitchen);
  return {
    id: 'kitchen',
    stage,
    floor: STOREY,
    stand,
    clock,
    door: doorway('kitchen'),
    things,
    alive: [{ it: clock.hands }],
    light: (light, sun) => kitchen.light(light, sun),
  };
}
