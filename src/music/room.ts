import { lettersFor } from '../casa/dom';
import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway, STOREY } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import sheetUrl from './light.webp?url';
import { Music, stand } from './music';
import { records } from './crate/place';
import { piano } from './piano/place';
import { player } from './player/place';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', 'italic 400 46px "EB Garamond Variable"'];
  const sheet = sheetFrom(sheetUrl);
  await Promise.all(fonts.map((f) => lettersFor(f, 'XII')));
  const pause = breather();
  await pause();
  const music = new Music(casa.renderer, sheet, casa.small);
  const { stage, clock } = music;
  const things = [player(casa, music), records(casa, music), piano(casa, music)];
  // There is more to come, but the graphics card can already begin.
  await stage.begin();
  return {
    id: 'music',
    stage,
    floor: STOREY,
    stand,
    clock,
    door: doorway('music'),
    things,
    alive: [{ it: clock.hands }],
    light: (light, sun) => music.light(light, sun),
  };
}
