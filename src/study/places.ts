import type { Casa } from '../casa/casa';
import type { Place } from '../casa/room';
import { toolPlace } from '../casa/tool';
import { book } from './book/book';
import { sheet } from './cv/sheet';
import { PAD } from './plan';
import { shelf } from './shelf/shelf';
import type { Study } from './study';
import { tv } from './tv/tv';

/** Everything in the study that somebody can go to. */
export const places = (casa: Casa, { stage }: Study): Place[] => [
  toolPlace(casa, stage, {
    id: 'study/cv',
    root: casa.root.querySelector<HTMLElement>('[data-study="cv"]')!,
    spot: { at: [PAD.x, PAD.y, PAD.z], turn: PAD.turn, size: [PAD.wide, 0.02, PAD.deep] },
    gadget: sheet(),
    // It is there to be read, and the key on it works by itself.
    listen: () => undefined,
    pickUp: () => undefined,
    putDown: () => undefined,
  }),
  shelf(casa, stage.scene),
  book(casa, stage),
  tv(casa, stage.scene),
];
