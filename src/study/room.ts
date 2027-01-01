import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import sheetUrl from './light.webp?url';
import { places } from './places';
import { taken } from './shelf/layout';
import { stand, Study } from './study';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', 'italic 400 46px "EB Garamond Variable"'];
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(fonts.map((f) => lettersFor(f, 'João')));
  const pause = breather();
  await pause();
  const study = new Study(casa.renderer, sheet, taken, casa.small);
  const { stage, clock } = study;
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  await pause();
  const things = places(casa, study);
  return {
    id: 'study',
    stage,
    stand,
    clock,
    door: doorway('study'),
    things,
    alive: [{ it: clock.hands }],
    light: (light, sun) => study.light(light, sun),
  };
}
