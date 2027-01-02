import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import type { Place } from '../../casa/room';
import { listen } from '../desk';
import { counted, type Launch, next } from '../live/launches';
import { BOARD, FACE, MACHINE, ROOM, STAND, X } from '../plan';
import type { Planetarium } from '../planetarium';
import { box, place } from './place';

export interface Board {
  launches: Place;
  /** Everybody who is going to fly, or nobody if they do not say. */
  coming(all: Launch[] | null): void;
}

/** The board: whoever flies next, unless somebody wants to know about another one. */
export function board(casa: Casa, { countdown }: Planetarium): Board {
  let [first, on]: (Launch | null)[] = [null, null];
  const shown = () => on ?? first;
  let said = '';
  const write = () => {
    const it = shown();
    if (!it || casa.here.split('/')[0] !== 'planetarium') return;
    const words = `${it.who}|${it.rocket}`;
    if (words !== said) countdown.show(it.who, it.rocket);
    said = words;
    casa.next();
  };
  const launches = place(casa, 'launches', box([X - FACE.half - 0.1, STAND.top - 0.1, ROOM.north], [X + FACE.half + 0.1, FACE.high + 0.08, STAND.z]), {
    middle: new THREE.Vector3(X, (FACE.high + STAND.top) / 2, BOARD.z),
    wide: FACE.half * 2 + 0.3,
    high: FACE.high - STAND.top + 0.36,
    // The projector stands in the middle of the room.
    near: MACHINE.z - MACHINE.apart - 0.3 - BOARD.z,
  }, {
    update(_, dt) {
      const it = shown();
      const t = casa.now();
      const since = it && counted(it, t);
      countdown.count(since === null ? null : -since);
      const what = countdown.update(dt, casa.still);
      return what || (1000 - (((t % 1000) + 1000) % 1000)) / 1000 + 0.004;
    },
  });
  listen('launches', ({ launch }) => {
    on = launch;
    write();
    return true;
  });

  return {
    launches,
    coming(all) {
      if (all) {
        first = next(all, casa.now()) ?? null;
        write();
      } else if (!first) {
        countdown.show('No word from', 'the launch pad');
        casa.next();
      }
    },
  };
}
