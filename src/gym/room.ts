import { breather } from '../casa/breath';
import type { Casa } from '../casa/casa';
import { doorway } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import { Board } from './board';
import { Gym, stand } from './gym';
import sheetUrl from './light.webp?url';
import { Mat } from './mat';
import { places } from './places';

export async function open(casa: Casa): Promise<Room> {
  const fonts = ['600 74px "EB Garamond Variable"', 'italic 400 46px "EB Garamond Variable"', '560 92px "Besley Variable"'];
  const [sheet] = await Promise.all([sheetFrom(sheetUrl), ...fonts.map((f) => document.fonts.load(f, 'XII'))]);
  const pause = breather();
  await pause();
  const mat = new Mat();
  await pause();
  const gym = new Gym(casa.renderer, sheet, casa.small, mat.coach.figure.shade);
  await pause();
  const { stage, clock } = gym;
  const board = new Board(() => casa.wake());
  stage.scene.add(mat.coach.figure.group, board.mesh);
  return {
    id: 'gym',
    stage,
    stand,
    clock,
    door: doorway('gym'),
    things: places(casa, gym, mat, board),
    light: (light, sun) => gym.light(light, sun),
  };
}
