import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { handled } from '../casa/hands';
import { alike, facing, type Pose } from '../casa/pose';
import type { Place } from '../casa/room';
import { desks, listen, pickUp, putDown } from './desk';
import { flow } from './flow';
import { onSpot, spot } from './ground';
import { coming, type Launch, next } from './live/launches';
import { news } from './live/news';
import { paths } from './live/satellites';
import { Names } from './names';
import type { SheetId } from './pages';
import { BOARD, FACE, GLOBE, MACHINE, onPaper, PAPER, READING, ROOM, STAND, TABLE, X } from './plan';
import type { Planetarium } from './planetarium';
import { under } from './sky/heaven';
import { FLOAT } from './things/orrery';
import { clock } from './time';

type Vec = readonly [number, number, number];
const box = (a: Vec, b: Vec) => new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b));
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** How much room there is next to the sheet of paper, or above it. */
function free(casa: Casa, root: HTMLElement, width: number, height: number): { w: number; h: number; beside: boolean } {
  const beside = !casa.stacked;
  return beside ? { w: width - root.querySelector<HTMLElement>('.sheet')!.offsetWidth - 28, h: height, beside } : { w: width, h: height * 0.42, beside };
}

/** All the places in the planetarium. What is on the board, on the paper and around the globe goes on by itself as long as somebody is in here. */
export function places(casa: Casa, planetarium: Planetarium): Place[] {
  const { countdown, paper, earth, around, dome, orrery } = planetarium;
  clock.now = () => casa.now();
  const here = (to = casa.here) => to.split('/')[0] === 'planetarium';

  interface Look {
    middle: THREE.Vector3;
    wide: number;
    high: number;
    turn?: number;
    nod?: number;
    lens?: number;
  }
  const place = (id: SheetId, handle: THREE.Box3, looks: Look | (() => Look), more: Partial<Place> & { zoom?: () => number; nod?: () => number } = {}): Place => {
    const root = casa.root.querySelector<HTMLElement>(`[data-planetarium="${id}"]`)!;
    const { zoom, nod, ...rest } = more;
    return {
      id: `planetarium/${id}`,
      root,
      handle,
      pose(width, height): Pose {
        const look = typeof looks === 'function' ? looks() : looks;
        const { w, h, beside } = free(casa, root, width, height);
        const scale = Math.min((w * 0.9) / look.wide, (h * 0.84) / look.high) * (zoom?.() ?? 1);
        return facing(look.middle, look.turn ?? 0, scale, look.lens ?? 0.34, width, height, w / 2 + (beside ? 6 : 0), h * (beside ? 0.5 : 0.53), nod?.() ?? look.nod ?? 0);
      },
      approach: () => void pickUp(id),
      leave: () => putDown(id),
      ...rest,
    };
  };

  /* The board: whoever flies next, unless somebody wants to know about another one. */
  let [first, on]: (Launch | null)[] = [null, null];
  const shown = () => on ?? first;
  let said = '';
  const write = () => {
    const it = shown();
    if (!here() || !it) return;
    const words = `${it.who}|${it.rocket}`;
    if (words !== said) countdown.show(it.who, it.rocket);
    said = words;
    casa.next();
  };
  /* The hall asks for what it shows, once somebody is in here and has a moment. */
  const fetchAll = () => {
    if (!here()) return;
    coming().then(({ it }) => {
      first = next(it, casa.now()) ?? null;
      write();
    }, () => {
      if (first) return;
      countdown.show('No word from', 'the launch pad');
      casa.next();
    });
    news().then(({ it }) => paper.print(it, casa.now()) && casa.wake(), () => undefined);
    paths('stations').then(({ it }) => {
      if (followed) return;
      const iss = it.find((p) => p.id === 25544) ?? null;
      around.show(it.filter((p) => p.id === 25544 || p.id === 48274), iss);
      around.stand(spot());
      around.set(casa.now());
      casa.wake();
    }, () => undefined);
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

  const launches = place('launches', box([X - FACE.half - 0.1, STAND.top - 0.1, ROOM.north], [X + FACE.half + 0.1, FACE.high + 0.08, STAND.z]), {
    middle: new THREE.Vector3(X, (FACE.high + STAND.top) / 2, BOARD.z),
    wide: FACE.half * 2 + 0.3,
    high: FACE.high - STAND.top + 0.36,
  }, {
    update(_, dt) {
      const it = shown();
      const t = casa.now();
      countdown.count(it && it.sure === 'time' ? (it.net - t) / 1000 : null);
      const what = countdown.update(dt, casa.still);
      return what || (1000 - (((t % 1000) + 1000) % 1000)) / 1000 + 0.004;
    },
  });
  listen('launches', ({ launch }) => {
    on = launch;
    write();
    return true;
  });

  /* The paper. */
  const sheet = onPaper(0, 0, 0.01);
  const reading = place('news', box([sheet[0] - 0.38, sheet[1] - 0.4, sheet[2] - 0.3], [sheet[0] + 0.38, sheet[1] + 0.42, sheet[2] + 0.3]), {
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

  /* The globe. It turns with a finger, and with whatever somebody follows. */
  const middle = new THREE.Vector3(GLOBE.x, GLOBE.y, GLOBE.z);
  const globe = { lon: -9, nod: 0.3, zoom: 1, follow: true, due: 0 };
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
  const orbit = place('orbit', box([GLOBE.x - 0.5, GLOBE.y - 0.52, GLOBE.z - GLOBE.r], [GLOBE.x + 0.5, GLOBE.y + 0.52, GLOBE.z + GLOBE.r]), { middle, wide: GLOBE.r * 2.62, high: GLOBE.r * 2.62 }, {
    zoom: () => globe.zoom,
    nod: () => globe.nod,
    update(seconds, dt, share) {
      if (!share) return false;
      const ms = flow.at();
      if (globe.follow && around.at) {
        const to = towards(around.at.lat, around.at.lon);
        goal.lon = to.lon;
        goal.nod = to.nod;
      }
      const k = casa.still ? 1 : 1 - Math.exp(-dt * 4);
      const off = ((((goal.lon - globe.lon) % 360) + 540) % 360) - 180;
      const moves = globe.follow && (Math.abs(off) > 0.02 || Math.abs(goal.nod - globe.nod) > 0.0005);
      if (moves) {
        globe.lon += off * k;
        globe.nod += (goal.nod - globe.nod) * k;
        earth.face(globe.lon);
      }
      if (seconds < globe.due && !moves && flow.pace === 1) return Math.max(0.02, globe.due - seconds);
      globe.due = seconds + 0.25;
      earth.night(under(ms));
      around.set(ms);
      return all;
    },
    leave() {
      putDown('orbit');
      globe.due = 0;
    },
  });
  handled(orbit.root.querySelector<HTMLElement>('.touch')!, {
    turn(dx, dy) {
      const { height } = casa;
      const px = orbit.pose(casa.width, height);
      const scale = height / 2 / px.lens / px.at.distanceTo(middle);
      if (globe.follow) desks.hand?.touched?.('globe');
      globe.follow = false;
      globe.lon -= ((dx / (GLOBE.r * scale)) * 180) / Math.PI;
      globe.nod = clamp(globe.nod + dy / (GLOBE.r * scale), -0.34, 1.1);
      earth.face(globe.lon);
      globe.due = 0;
      casa.wake();
    },
    zoom(by) {
      globe.zoom = clamp(globe.zoom * by, 0.85, 3);
      casa.wake();
    },
  }, casa.still);
  listen('orbit', ({ paths: some, first: one, follow }) => {
    followed = true;
    around.show(some, one);
    around.stand(spot());
    if (follow) globe.follow = true;
    globe.due = 0;
    casa.next();
    return true;
  });
  onSpot((at) => {
    around.stand(at);
    globe.due = 0;
    casa.wake();
  });

  /* The table. It turns with a finger, and whoever wants to look closer gets closer to the one it is about. */
  const layer = casa.root.querySelector<HTMLElement>('[data-planetarium="missions"] .touch')!;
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
  const missions = place('missions', box([TABLE.x - TABLE.r, 0.4, TABLE.z - TABLE.r * 0.6], [TABLE.x + TABLE.r, TABLE.top + 0.25, TABLE.z + TABLE.r * 0.6]), () => {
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

  return [
    place('sky', box([MACHINE.x - 0.62, 0.3, MACHINE.z - 0.5], [MACHINE.x + 0.62, 1.7, MACHINE.z + 0.5]), { middle: new THREE.Vector3(MACHINE.x, MACHINE.y, MACHINE.z), wide: 1.6, high: 1.6 }, { ready: () => dome.ready() }),
    missions,
    launches,
    orbit,
    reading,
  ];
}
