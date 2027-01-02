import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway, STOREY } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import sheetUrl from './light.webp?url';
import { book } from './book/place';
import { ready } from './covers/print';
import { label } from './label';
import { bindery, bookcase, radio } from './nooks';
import { Reading, stand } from './reading';
import { keys } from './tell/keys';
import { teller } from './tell/teller';
import { weather } from './weather';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', 'italic 400 46px "EB Garamond Variable"', '600 104px "Besley Variable"'];
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(fonts.map((f) => lettersFor(f, 'XII')));
  const pause = breather();
  await pause();
  const reading = new Reading(casa.renderer, sheet, casa.small, () => casa.here !== 'reading/book' || casa.flying, casa.still);
  const { stage, clock } = reading;
  // Whoever prints the covers needs their letters.
  await ready();
  const things = [bookcase(casa, reading), book(casa, reading.leaves), radio(casa, reading), bindery(casa, reading), reading.fire, reading.rain];
  reading.shown.update(0);
  reading.radio.update(0, true);
  reading.press.update(0, true);
  label(casa, casa.root.querySelector<HTMLElement>('[data-radio]')!.dataset.radio!);
  keys();
  // The console can have something read aloud as well, and so can the tests.
  Object.assign(window, { teller });
  const near = (to: string) => to.split('/')[0] === 'reading';
  casa.walks.push((to, long) => weather.come(near(to), long));
  weather.come(near(casa.here));
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  return {
    id: 'reading',
    stage,
    floor: STOREY,
    stand,
    clock,
    door: doorway('reading'),
    things,
    alive: [{ it: clock.hands }],
    light: (light) => reading.light(light),
  };
}
