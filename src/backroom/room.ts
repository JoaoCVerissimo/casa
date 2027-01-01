import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import { Backroom, stand } from './backroom';
import sheetUrl from './light.webp?url';
import { places } from './places';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', '700 104px "Besley Variable"'];
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(fonts.map((f) => lettersFor(f, 'A28')));
  const pause = breather();
  await pause();
  const backroom = new Backroom(casa.renderer, sheet, casa.small);
  const { stage, clock } = backroom;
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  await pause();
  const things = places(casa, backroom);
  return {
    id: 'backroom',
    stage,
    stand,
    clock,
    door: doorway('backroom'),
    things,
    alive: [{ it: clock.hands }],
    light: (light, sun) => backroom.light(light, sun),
  };
}
