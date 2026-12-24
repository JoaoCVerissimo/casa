import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { handled } from '../../casa/hands';
import { alike, type Pose } from '../../casa/pose';
import type { Place } from '../../casa/room';
import { desks, listen, putDown } from '../desk';
import { Names } from '../names';
import { TABLE } from '../plan';
import type { Planetarium } from '../planetarium';
import { FLOAT } from '../things/orrery';
import { box, clamp, free, layerOf, place } from './place';

/** The table. It turns with a finger, and whoever wants to look closer gets closer to the one it is about. */
export function table(casa: Casa, planetarium: Planetarium): Place {
  const { orrery } = planetarium;
  const layer = layerOf(casa, 'missions');
  const names = new Names(layer);
  const NOD = 0.62;
  const hold = { turn: 0, nod: NOD, zoom: 1, tall: 0 };
  /** Where it goes by itself, until somebody touches it. */
  let wish: { turn: number; nod: number; zoom: number } | null = null;
  let stale = true;
  let last: Pose | null = null;
  const heart = new THREE.Vector3();
  const wide = TABLE.r + 0.06;
  const above = box([TABLE.x - wide, TABLE.top - 0.02, TABLE.z - wide], [TABLE.x + wide, TABLE.top + FLOAT + 0.95, TABLE.z + wide]);
  const missions = place(casa, 'missions', box([TABLE.x - TABLE.r, 0.4, TABLE.z - TABLE.r * 0.6], [TABLE.x + TABLE.r, TABLE.top + 0.25, TABLE.z + TABLE.r * 0.6]), () => {
    const k = clamp((hold.zoom - 1) / 1.2, 0, 1);
    const { there, group } = orrery;
    group.localToWorld(heart.copy(there));
    const all = new THREE.Vector3(TABLE.x, TABLE.top - 0.06 + hold.tall / 2, TABLE.z);
    return { middle: all.lerp(heart, k * k * (3 - 2 * k)), wide: TABLE.r * 2.16, high: 1.24 + hold.tall * 0.82, lens: 0.36 };
  }, {
    zoom: () => hold.zoom,
    nod: () => hold.nod,
    update(_, dt, share) {
      if (!share) {
        names.hide();
        return orrery.update(dt, casa.still) && above;
      }
      const k = casa.still ? 1 : 1 - Math.exp(-dt * 4.2);
      let moved = orrery.update(dt, casa.still) || stale;
      const { tall } = orrery;
      if (Math.abs(tall - hold.tall) > 0.0004) {
        hold.tall += (tall - hold.tall) * k;
        moved = true;
      }
      if (wish) {
        const off = ((((wish.turn - hold.turn) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const far = Math.abs(off) + Math.abs(wish.nod - hold.nod) + Math.abs(Math.log(wish.zoom / hold.zoom));
        hold.turn += off * k;
        hold.nod += (wish.nod - hold.nod) * k;
        hold.zoom *= (wish.zoom / hold.zoom) ** k;
        turned();
        if (far < 0.0008) wish = null;
        moved = true;
      }
      const pose = missions.pose(casa.width, casa.height);
      if (share < 0.99) names.hide();
      else if (moved || !last || !alike(pose, last)) {
        const { w, h, beside } = free(casa, missions.root, casa.width, casa.height);
        names.show(orrery.names, pose, casa.width, casa.height, beside ? w + 14 : w, h);
        last = pose;
      }
      stale = false;
      return moved && above;
    },
    resize() {
      names.measure();
      stale = true;
    },
    leave() {
      putDown('missions');
      names.hide();
      last = null;
    },
  });
  const turned = () => {
    orrery.turn(hold.turn);
    if (orrery.close !== hold.zoom) {
      orrery.close = hold.zoom;
      orrery.set(casa.now());
    }
  };
  const grab = (then: () => void) => {
    wish = null;
    then();
    turned();
    stale = true;
    casa.wake();
  };
  const ours = (x: number, y: number) => names.under(x, y, (id) => id.startsWith('ours '));
  handled(layer, {
    turn: (dx, dy) => grab(() => {
      hold.turn += (dx / casa.height) * 3.6;
      hold.nod = clamp(hold.nod + (dy / casa.height) * 2.6, 0.07, 1.5);
    }),
    zoom: (by) => grab(() => (hold.zoom = clamp(hold.zoom * by, 0.75, 14))),
    tap(x, y) {
      const id = ours(x, y);
      if (id) desks.hand?.touched?.(id.slice(5));
    },
    over(x, y) {
      const id = x === null ? null : ours(x, y);
      layer.classList.toggle('over', !!id);
      names.mark(id);
    },
  }, casa.still);
  listen('missions', (it) => {
    if (it.kind === 'mission') {
      const { sunny } = orrery;
      orrery.show(it.flight, it.others);
      if (orrery.sunny !== sunny) {
        planetarium.dim();
        casa.wake();
      }
      wish = { turn: orrery.best, nod: it.flight?.mission.world ? 0.8 : NOD, zoom: 1 };
    } else orrery.goTo(it.at);
    stale = true;
    casa.next();
    return true;
  });

  return missions;
}
