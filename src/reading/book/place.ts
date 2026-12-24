import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { facing } from '../../casa/pose';
import type { Place } from '../../casa/room';
import { pickUp, putDown } from '../desk';
import { onRest, REST } from '../plan';
import { table } from '../table';
import { HIGH } from './format';
import { FOOT, type Leaves, TOP } from './leaves';
import { open } from './open';

/** How far away somebody holds a book: half the height of the picture, one metre away. */
const LENS = 0.21;

/** The open book as a place to go to. */
export function book(casa: Casa, leaves: Leaves): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-reading="book"]')!;
  const middle = new THREE.Vector3(...onRest(0, FOOT + HIGH / 2, TOP));
  open.still = casa.still;
  open.room = {
    wake: () => casa.next(),
    send: (canvas) => leaves.send(canvas),
  };
  const dress = () => {
    if (table.look) leaves.cloth(table.look.cloth);
    casa.next();
  };
  table.listen(dress);
  void table.lookOf(table.id).then((look) => {
    if (look) leaves.cloth(look.cloth);
    casa.next();
  });

  return {
    id: 'reading/book',
    root,
    handle: leaves.box,
    middle: () => middle,
    pose(width, height) {
      const { x, y, high, scale } = open.format;
      return facing(middle, 0, scale, LENS, width, height, x, y + high / 2, Math.PI / 2 - REST.lean);
    },
    resize: () => leaves.fit(open.measure()),
    approach: () => void pickUp('book'),
    arrive() {
      open.there = true;
      open.arrived?.();
      casa.next();
    },
    leave() {
      open.there = false;
      putDown('book');
    },
    update(_, dt) {
      if (!open.there) open.repaint?.();
      const moves = open.step(dt);
      return leaves.set() || moves ? leaves.air : false;
    },
  };
}
