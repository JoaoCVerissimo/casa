import type { Casa } from '../casa/casa';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import { book } from './book/book';
import { Library, stand } from './library';
import sheetUrl from './light.webp?url';
import { taken } from './shelf/layout';
import { shelf } from './shelf/shelf';
import { tv } from './tv/tv';

/** The library, where the house begins. */
export async function open(casa: Casa): Promise<Room> {
  const [sheet] = await Promise.all([
    sheetFrom(sheetUrl),
    ...['500 100px "EB Garamond Variable"', 'italic 400 60px "EB Garamond Variable"', '800 30px "Archivo Variable"'].map((f) => document.fonts.load(f, 'João')),
  ]);
  const library = new Library(casa.renderer, sheet, taken, casa.small);
  const { stage, scene, clock } = library;
  return {
    id: '',
    scene,
    stand,
    clock,
    things: [shelf(casa, scene), book(casa), tv(casa, scene), ...library.doors],
    light: (light, sun) => library.light(light, sun),
    polish: () => stage.polish(),
    restore: () => stage.restore(),
  };
}
