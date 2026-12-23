import type { Casa } from '../casa/casa';
import { doorway } from '../casa/house';
import type { Room } from '../casa/room';
import { sheetFrom } from '../casa/shell';
import { WAIT } from './coach/idle';
import { MOVES } from './coach/moves/index';
import { Gym, stand } from './gym';
import sheetUrl from './light.webp?url';
import { Mat } from './mat';

export async function open(casa: Casa): Promise<Room> {
  const [sheet] = await Promise.all([sheetFrom(sheetUrl), document.fonts.load('600 74px "EB Garamond Variable"', 'XII')]);
  const mat = new Mat();
  const gym = new Gym(casa.renderer, sheet, casa.small, mat.coach.figure.shade);
  const { stage, scene, clock } = gym;
  scene.add(mat.coach.figure.group);
  mat.show({ move: WAIT });
  if (import.meta.env.DEV) Object.assign(window, { mat, casa, MOVES, stage, gymLook: null });
  return {
    id: 'gym',
    scene,
    stand,
    clock,
    door: doorway('gym'),
    things: [{
      id: 'gym/workout', handle: mat.handle,
      update: (_s, dt) => {
        const { busy, moved } = mat.coach.update(dt);
        if (moved) stage.stir(false);
        return mat.update(dt) || busy;
      },
    }],
    light: (light, sun) => gym.light(light, sun),
    polish: () => stage.polish(),
    restore: () => stage.restore(),
  };
}
