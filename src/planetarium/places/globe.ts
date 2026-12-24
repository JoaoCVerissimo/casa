import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { handled } from '../../casa/hands';
import type { Place } from '../../casa/room';
import { desks, listen, putDown } from '../desk';
import { flow } from '../flow';
import { onSpot, spot } from '../ground';
import type { Path } from '../live/satellites';
import { GLOBE } from '../plan';
import type { Planetarium } from '../planetarium';
import { under } from '../sky/heaven';
import { box, clamp, layerOf, place } from './place';

export interface Globe {
  orbit: Place;
  /** What goes around it while nobody has asked for anything else. */
  stations(all: Path[]): void;
}

/** The globe. It turns with a finger, and with whatever somebody follows. */
export function globe(casa: Casa, { earth, around }: Planetarium): Globe {
  const middle = new THREE.Vector3(GLOBE.x, GLOBE.y, GLOBE.z);
  const hold = { lon: -9, nod: 0.3, zoom: 1, follow: true, due: 0 };
  const goal = { lon: -9, nod: 0.3 };
  let followed = false;
  const reach = GLOBE.r * 1.24;
  const all = box([GLOBE.x - reach, GLOBE.y - reach, GLOBE.z - reach], [GLOBE.x + reach, GLOBE.y + reach, GLOBE.z + reach]);
  /** What the globe has to do so that a place on it looks at whoever stands in front. */
  const towards = (lat: number, lon: number) => {
    const { lean } = GLOBE;
    const nod = clamp(Math.asin(clamp(Math.sin((lat * Math.PI) / 180) / Math.cos(lean), -1, 1)), -0.3, 0.72);
    // Where that is on a globe that leans to the side.
    const [x, z] = [-Math.sin(lean) * Math.sin(nod), Math.cos(nod)];
    return { nod, lon: lon - (Math.atan2(x, z) * 180) / Math.PI };
  };
  const orbit = place(casa, 'orbit', box([GLOBE.x - 0.5, GLOBE.y - 0.52, GLOBE.z - GLOBE.r], [GLOBE.x + 0.5, GLOBE.y + 0.52, GLOBE.z + GLOBE.r]), { middle, wide: GLOBE.r * 2.62, high: GLOBE.r * 2.62 }, {
    zoom: () => hold.zoom,
    nod: () => hold.nod,
    update(seconds, dt, share) {
      if (!share) return false;
      const ms = flow.at();
      if (hold.follow && around.at) {
        const to = towards(around.at.lat, around.at.lon);
        goal.lon = to.lon;
        goal.nod = to.nod;
      }
      const k = casa.still ? 1 : 1 - Math.exp(-dt * 4);
      const off = ((((goal.lon - hold.lon) % 360) + 540) % 360) - 180;
      const moves = hold.follow && (Math.abs(off) > 0.02 || Math.abs(goal.nod - hold.nod) > 0.0005);
      if (moves) {
        hold.lon += off * k;
        hold.nod += (goal.nod - hold.nod) * k;
        earth.face(hold.lon);
      }
      if (seconds < hold.due && !moves && flow.pace === 1) return Math.max(0.02, hold.due - seconds);
      // On a globe of that size, even a space station needs three seconds for a pixel.
      hold.due = seconds + (casa.still ? 1 : 0.5);
      earth.night(under(ms));
      around.set(ms);
      return all;
    },
    leave() {
      putDown('orbit');
      hold.due = 0;
    },
  });
  handled(layerOf(casa, 'orbit'), {
    turn(dx, dy) {
      const { height } = casa;
      const px = orbit.pose(casa.width, height);
      const scale = height / 2 / px.lens / px.at.distanceTo(middle);
      if (hold.follow) desks.hand?.touched?.('globe');
      hold.follow = false;
      hold.lon -= ((dx / (GLOBE.r * scale)) * 180) / Math.PI;
      hold.nod = clamp(hold.nod + dy / (GLOBE.r * scale), -0.34, 1.1);
      earth.face(hold.lon);
      hold.due = 0;
      casa.wake();
    },
    zoom(by) {
      // From any closer, the map on it would not look sharp.
      hold.zoom = clamp(hold.zoom * by, 0.85, 2);
      casa.wake();
    },
  }, casa.still);
  listen('orbit', ({ paths: some, first: one, follow }) => {
    followed = true;
    around.show(some, one);
    around.stand(spot());
    if (follow) hold.follow = true;
    hold.due = 0;
    casa.next();
    return true;
  });
  onSpot((at) => {
    around.stand(at);
    hold.due = 0;
    casa.wake();
  });

  return {
    orbit,
    stations(all) {
      if (followed) return;
      const iss = all.find((p) => p.id === 25544) ?? null;
      around.show(all.filter((p) => p.id === 25544 || p.id === 48274), iss);
      around.stand(spot());
      around.set(casa.now());
      casa.wake();
    },
  };
}
