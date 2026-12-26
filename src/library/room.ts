import type { Casa } from '../casa/casa';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import { cat } from './animals/cat';
import type { Friends } from './animals/friends';
import { owl } from './animals/owl';
import { book } from './book/book';
import { celebrate } from './days/days';
import { Library, stand } from './library';
import sheetUrl from './light.webp?url';
import { rules } from './rules/rules';
import { taken } from './shelf/layout';
import { shelf } from './shelf/shelf';
import { tv } from './tv/tv';

/** The library, where the house begins. */
export async function open(casa: Casa): Promise<Room> {
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(['500 100px "EB Garamond Variable"', 'italic 400 60px "EB Garamond Variable"'].map((f) => document.fonts.load(f, 'João')));
  const library = new Library(casa.renderer, sheet, taken, casa.small);
  const { stage, clock, sign } = library;
  const party = await celebrate(stage, casa.now(), casa.width < casa.height, casa.small, document.querySelector<HTMLElement>('[data-room=""]')!);
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  const friends: Friends = { owl: null, flying: false, cat: null };
  // It has only just landed.
  if (!casa.still && !casa.here) sign.flash(3);
  const things = [shelf(casa, stage.scene), book(casa), tv(casa, stage.scene), rules(casa, stage), ...library.doors, sign.thing(() => casa.hurrying)];
  return {
    id: '',
    stage,
    stand,
    clock,
    things: [
      ...things,
      cat(casa, stage, library.low, library.cat, friends, things.map((t) => t.handle), party?.rounds), owl(casa, stage, library.high, library.owl, friends),
    ],
    alive: [{ it: clock.hands }, { it: library.cat.group, shade: library.cat.shade }, { it: library.owl.group }, ...(party ? [{ it: party.group }] : [])],
    light: (light, sun) => {
      library.light(light, sun);
      party?.light(light);
    },
  };
}
