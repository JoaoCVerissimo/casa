import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway, STOREY } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import sheetUrl from './light.webp?url';
import { places } from './places';
import { Planetarium, stand } from './planetarium';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', 'italic 400 46px "EB Garamond Variable"', '600 104px "Besley Variable"'];
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(fonts.map((f) => lettersFor(f, 'XII')));
  const pause = breather();
  await pause();
  const planetarium = new Planetarium(casa.renderer, sheet, casa.small);
  const { stage, clock } = planetarium;
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  await pause();
  const things = places(casa, planetarium);
  return {
    id: 'planetarium',
    stage,
    floor: STOREY,
    stand,
    clock: { box: clock.box, set: (hours, ticking) => clock.set(hours, ticking) },
    door: doorway('planetarium'),
    things,
    alive: [{ it: clock.hands }],
    light: (light, sun) => planetarium.light(light, sun, casa.now()),
    timely: true,
  };
}
