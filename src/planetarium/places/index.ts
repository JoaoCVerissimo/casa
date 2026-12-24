import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import type { Place } from '../../casa/room';
import { listen } from '../desk';
import { coming } from '../live/launches';
import { news } from '../live/news';
import { paths } from '../live/satellites';
import { onPaper, PAPER, READING } from '../plan';
import type { Planetarium } from '../planetarium';
import { clock } from '../time';
import { board } from './board';
import { globe } from './globe';
import { box, place } from './place';
import { sky } from './sky';
import { table } from './table';

/** All the places in the planetarium. What is on the board, on the paper and around the globe goes on by itself as long as somebody is in here. */
export function places(casa: Casa, planetarium: Planetarium): Place[] {
  const { paper } = planetarium;
  clock.now = () => casa.now();
  const { launches, coming: fly } = board(casa, planetarium);
  const { orbit, stations } = globe(casa, planetarium);

  /* The paper. */
  const sheet = onPaper(0, 0, 0.01);
  const reading = place(casa, 'news', box([sheet[0] - 0.38, sheet[1] - 0.4, sheet[2] - 0.3], [sheet[0] + 0.38, sheet[1] + 0.42, sheet[2] + 0.3]), {
    middle: new THREE.Vector3(...sheet),
    wide: PAPER.wide + 0.14,
    high: PAPER.high + 0.16,
    turn: READING.turn,
    // Not quite straight from above, so that it still lies on something.
    nod: Math.PI / 2 - PAPER.nod - 0.12,
  });
  listen('news', ({ stories }) => {
    if (paper.print(stories, casa.now())) casa.wake();
    return true;
  });

  /* The hall asks for what it shows, once somebody is in here and has a moment. */
  const here = (to = casa.here) => to.split('/')[0] === 'planetarium';
  const fetchAll = () => {
    if (!here()) return;
    coming().then(({ it }) => fly(it), () => fly(null));
    news().then(({ it }) => paper.print(it, casa.now()) && casa.wake(), () => undefined);
    paths('stations').then(({ it }) => stations(it), () => undefined);
  };
  let asks = 0;
  const begin = (after: number) => {
    clearTimeout(asks);
    asks = window.setTimeout(() => {
      fetchAll();
      asks = window.setInterval(fetchAll, 5 * 60_000);
    }, after);
  };
  casa.walks.push((to, long) => {
    clearTimeout(asks);
    if (here(to)) begin(long * 550);
  });
  casa.spare(() => here() && begin(0));

  return [sky(casa, planetarium), table(casa, planetarium), launches, orbit, reading];
}
