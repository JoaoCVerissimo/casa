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
  const mat = new Mat();
  const gym = new Gym(casa.renderer, sheet, casa.small, mat.coach.figure.shade);
  const { stage, scene, clock } = gym;
  const board = new Board(() => casa.wake());
  scene.add(mat.coach.figure.group, board.mesh);
  if (import.meta.env.DEV) Object.assign(window, { mat, casa, stage, gymLook: null });
  return {
    id: 'gym',
    scene,
    stand,
    clock,
    door: doorway('gym'),
    things: places(casa, stage, mat, board),
    light: (light, sun) => gym.light(light, sun),
    polish: () => stage.polish(),
    restore: () => stage.restore(),
  };
}
