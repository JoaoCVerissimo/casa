import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { handled } from '../../casa/hands';
import { alike, type Pose } from '../../casa/pose';
import type { Place } from '../../casa/room';
import { desks, listen, pickUp, putDown } from '../desk';
import { onSpot, spot } from '../ground';
import { LOWEST, mod, short } from '../held/aim';
import type { Phone } from '../held/phone';
import { type Name, Names } from '../names';
import { DOME, MACHINE, MIDDLE } from '../plan';
import type { Planetarium } from '../planetarium';
import { linked } from '../sky/catalogue';
import type { Xyz } from '../sky/heaven';
import { shapeAt, type Thing, things, type Things } from '../sky/things';
import { raining } from '../sky/tonight';
import { Meteors } from '../things/meteors';
import { box, clamp, free, layerOf, rootOf } from './place';

const DEG = 180 / Math.PI;
/** Right in the middle of the dome. */
const EYE = new THREE.Vector3(MIDDLE.x, DOME.y, MIDDLE.z);
/** How much of the sky there is to see: half the height of the picture, one metre away. */
const [CLOSE, FIRST, WIDE] = [0.1, 0.72, 1.15];
/** The time it takes the sky to turn once, in milliseconds. */
const ROUND = 86_164_091;

/** Which way something is in the room: from the north by the east, and how high up. In degrees. */
const looks = ([x, y, z]: Xyz) => ({ az: mod(Math.atan2(x, -z) * DEG, 360), up: Math.asin(clamp(y, -1, 1)) * DEG });

/** The sky. Whoever comes here stands in the middle of the dome, and the lamps go down. */
export function sky(casa: Casa, planetarium: Planetarium): Place {
  const { dome } = planetarium;
  const root = rootOf(casa, 'sky');
  const layer = layerOf(casa, 'sky');
  const names = new Names(layer);
  const meteors = new Meteors(DOME.r - 0.07);
  meteors.traces.knobs.uCut.value.copy(dome.stars.knobs.uCut.value);
  meteors.traces.mesh.renderOrder = 7;
  dome.sky.add(meteors.traces.mesh);

  /** Where somebody looks, and how closely. */
  const hold = { az: 0, up: 36, lens: FIRST };
  /** Where it goes by itself, until somebody touches it. */
  let wish: { az: number; up: number; lens?: number } | null = null;
  /** How fast it does that: nobody turns their head all at once. */
  let ramp = 0;
  /** The phone that somebody holds up to the sky. Then that decides, and not a finger. */
  let phone: Phone | null = null;
  /** How the phone is held. It follows with a little delay, because hands tremble. */
  const held = new THREE.Quaternion();
  /** What the sheet is about, and whether it stays in the middle. */
  let on: Thing | null = null;
  let follow = false;
  /** What a mouse is over. */
  let over: Thing | null = null;
  let all: Things | null = null;
  let when: { at: number | null; turned?: number } = { at: null };
  const shows = { figures: true, names: true, way: true };
  let [seen, stale, dark, first] = [false, true, 0, true];
  let last: Pose | null = null;
  let next = 14;

  /* Names ------------------------------------------------------------------------------------- */

  interface Tag extends Name {
    thing?: Thing;
    at: THREE.Vector3;
    /** Below the horizon, nobody sees it. */
    up: boolean;
    /** It is only there for whoever looks at least that closely. */
    lens: number;
    /** Which stars the lines go to that begin here. */
    next?: Xyz[];
  }
  let tags: Tag[] = [];
  const ways: Tag[] = ['North', 'East', 'South', 'West'].map((text, i) => {
    const a = (i * Math.PI) / 2;
    return { id: text, text, at: new THREE.Vector3(Math.sin(a) * 4.98, -0.045, -Math.cos(a) * 4.98).add(EYE), rank: 5, off: 0, kind: 'way', over: true, up: true, lens: 9 };
  });
  void things().then((them) => {
    all = them;
    const tag = (thing: Thing, rank: number, lens: number, more: Partial<Tag> = {}): Tag => ({ id: thing.id, text: thing.name, at: new THREE.Vector3(), rank, off: 2, dot: true, kind: thing.kind, thing, up: false, lens, ...more });
    tags = [
      // Nobody sees the last two without a telescope.
      ...them.planets.map((it, i) => tag(it, 1 + i / 10, i > 6 ? 0.4 : 9, { off: i === 0 ? 0.12 : i === 1 ? 0.058 : 4, dot: i > 1, text: it.name.replace('The m', 'M').replace('The s', 'S') })),
      ...them.shapes.map((it) => {
        const { rank } = (it as Extract<Thing, { kind: 'figure' }>).figure;
        return tag(it, 10 + rank, rank === 1 ? 9 : rank === 2 ? 0.8 : 0.5, { over: true, off: 0 });
      }),
      ...them.lights.flatMap((it) => (it.kind === 'star' && it.star.name ? [tag(it, 20 + it.star.mag, 0.75 * 2 ** ((1.3 - it.star.mag) * 0.78), { next: linked(it.way) })] : [])),
    ];
    settle();
    casa.wake();
  }, () => undefined);

  /** Where something in the sky is in the room, on the inside of the dome. */
  const onDome = ([x, y, z]: Xyz) => new THREE.Vector3(x, y, z).multiplyScalar(DOME.r - 0.08).add(EYE);
  const wayOf = (it: Thing): Xyz => (it.kind === 'planet' ? dome.seen.find((s) => s.id === it.body)!.way : it.way);
  /** Puts all names to where their things are by now. */
  function settle(): void {
    if (!dome.turn.length) return;
    for (const t of tags) {
      const [x, y, z] = dome.into(wayOf(t.thing!));
      t.at.set(x, y, z).multiplyScalar(DOME.r - 0.08).add(EYE);
      t.up = y > 0.006;
    }
  }
  function write(pose: Pose): void {
    const { w, h, beside } = room(casa.width, casa.height);
    // While somebody holds up the phone, there is only a strip of paper left, at the bottom.
    const low = phone ? root.querySelector<HTMLElement>('.sheet')!.getBoundingClientRect().top : h;
    const about = (t: Tag) => t.thing === on || t.thing === over;
    const some = tags.filter((t) => t.up && (about(t) || (shows.names && (t.lens >= hold.lens) && (t.kind !== 'figure' || shows.figures))))
      .map((t) => ({ ...t, ...(about(t) && { rank: t.thing === on ? -2 : -1 }), ...(shows.figures && t.next && { lines: t.next.map((to) => onDome(dome.into(to))) }) }));
    const it = on && tags.find((t) => t.thing === on);
    names.about = on?.id ?? null;
    // The moon is large. Everything else is a dot, however closely somebody looks.
    const wide = !it || on!.kind === 'figure' ? 0 : on!.id === 'moon' ? (2.2 * it.off * casa.height) / 2 / (DOME.r - 0.1) / pose.lens + 16 : 32;
    const spare = on?.kind === 'star' && !on.star.name ? dome.into(on.way) : null;
    names.ring = wide && it?.up ? { at: it.at, wide } : spare && spare[1] > 0 ? { at: onDome(spare), wide: 32 } : null;
    names.show([...ways, ...some], pose, casa.width, casa.height, beside ? w + 14 : w, low);
  }

  /* Looking around ---------------------------------------------------------------------------- */

  /** How much of the window there is for the sky: all of it, for whoever holds up their phone. */
  const room = (width: number, height: number) => (phone ? { w: width, h: height, beside: true } : free(casa, root, width, height));
  const turned = (az: number, up: number, roll = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(up / DEG, -az / DEG, roll / DEG, 'YXZ'));
  const pose = (width: number, height: number): Pose => {
    const { w, h, beside } = room(width, height);
    return {
      at: EYE,
      turn: phone ? held.clone() : turned(hold.az, hold.up),
      lens: (hold.lens * height) / h,
      shift: [w / width - 1, 1 - (h * (beside ? 1 : 1.12)) / height],
      exposure: 1,
    };
  };
  /** Which way somebody points, in the room. */
  function wayAt(x: number, y: number): Xyz {
    const { lens, shift, turn } = pose(casa.width, casa.height);
    const v = new THREE.Vector3(((x / casa.width) * 2 - 1 - shift[0]) * lens * (casa.width / casa.height), (1 - (y / casa.height) * 2 - shift[1]) * lens, -1).normalize().applyQuaternion(turn);
    return [v.x, v.y, v.z];
  }
  /** How many degrees there are to a pixel, in the middle. */
  const step = () => (2 * pose(casa.width, casa.height).lens * DEG) / casa.height;

  /** What is there: something with a name on it, or whatever is close enough, or else the figure it is in. */
  function hit(x: number, y: number, figures = true): Thing | null {
    if (!all) return null;
    const { at } = all;
    const name = names.under(x, y, (id) => {
      const it = at(id);
      return !!it && (figures || it.kind !== 'figure');
    });
    if (name) return at(name)!;
    const there = wayAt(x, y);
    if (there[1] < -0.01) return null;
    const way = dome.out(there);
    const px = step();
    const from = (to: Xyz) => (Math.acos(clamp(way[0] * to[0] + way[1] * to[1] + way[2] * to[2], -1, 1)) * DEG) / px;
    let [best, near]: [Thing | null, number] = [null, Infinity];
    for (const it of all.planets) {
      const off = from(wayOf(it)) - (it.id === 'moon' ? 0.62 / px : 0);
      if (off < 26 && off < near) [best, near] = [it, off];
    }
    if (best) return best;
    // Whoever points at a faint one has to do that exactly. Otherwise nobody would ever get to touch a figure.
    const plenty = 2.6 + 2.4 * Math.log2(FIRST / hold.lens);
    for (const it of all.lights) {
      if (it.kind !== 'star') break;
      const { mag } = it.star;
      const reach = clamp(24 - (mag - plenty) * 7, 7, 24);
      const cos = way[0] * it.way[0] + way[1] * it.way[1] + way[2] * it.way[2];
      if (cos < 0.9) continue;
      const off = from(it.way);
      if (off < reach && off + mag * 3 < near) [best, near] = [it, off + mag * 3];
    }
    return best ?? (figures ? shapeAt(way) : null);
  }

  function go(to: typeof wish): void {
    wish = to;
    ramp = 0;
    if (to && casa.still) {
      Object.assign(hold, to);
      wish = null;
    }
    casa.wake();
  }
  /** Turns to something, and gets a bit closer if it is far off. */
  function turnTo(it: Thing): void {
    const { az, up } = looks(dome.into(wayOf(it)));
    follow = true;
    go({ az, up: clamp(up, 5, 89), lens: Math.min(hold.lens, it.kind === 'figure' ? 0.56 : 0.5) });
  }
  /** The first look goes to the best there is. */
  function begin(): void {
    first = false;
    const up = dome.seen.filter((s) => s.id !== 'sun' && s.mag < 1).map((s) => ({ ...looks(dome.into(s.way)), mag: s.mag })).filter((s) => s.up > 14).sort((a, b) => a.mag - b.mag)[0];
    const { lat } = spot();
    go(up ? { az: up.az, up: clamp(up.up, 26, 62) } : { az: lat < 0 ? 0 : 180, up: 40 });
  }
  const grab = () => {
    wish = null;
    follow = false;
    stale = true;
    casa.wake();
  };
  handled(layer, {
    turn(dx, dy) {
      const k = step();
      if (phone) {
        // Up and down, it knows better than any compass does.
        phone.push((-dx * k) / Math.max(0.2, Math.cos(hold.up / DEG)));
        stale = true;
        return casa.next();
      }
      hold.az = mod(hold.az - (dx * k) / Math.max(0.2, Math.cos(hold.up / DEG)), 360);
      hold.up = clamp(hold.up + dy * k, LOWEST, 89.5);
      grab();
    },
    zoom(by, x, y) {
      const before = looks(wayAt(x, y));
      hold.lens = clamp(hold.lens / by, CLOSE, WIDE);
      if (phone) {
        stale = true;
        return casa.next();
      }
      // What somebody points at stays there. Off to the side, looking up further does not take it up by as much, so this gets closer step by step.
      for (let i = 0; i < 4; i++) {
        const after = looks(wayAt(x, y));
        hold.az = mod(hold.az + short(before.az - after.az), 360);
        hold.up = clamp(hold.up + before.up - after.up, LOWEST, 89.5);
      }
      const kept = follow;
      grab();
      if (kept) follow = true;
    },
    tap(x, y) {
      const it = hit(x, y);
      if (it) desks.hand?.touched?.(it.id);
    },
    over(x, y) {
      const it = x === null ? null : hit(x, y, false);
      layer.classList.toggle('over', !!it);
      if (it === over) return;
      over = it;
      stale = true;
      casa.next();
    },
  }, casa.still);

  listen('sky', (it) => {
    stale = true;
    if (it.kind === 'when') when = it;
    else if (it.kind === 'show') {
      Object.assign(shows, it);
      seen = false;
    } else if (it.kind === 'hold') {
      // It has moved, and the next picture shows where to.
      if (phone && phone === it.phone) {
        casa.next();
        return true;
      }
      phone = it.phone;
      wish = null;
      first = follow = false;
      phone?.from(hold.az);
      held.copy(turned(hold.az, hold.up));
      names.measure();
    } else if (it.kind === 'look') {
      follow = false;
      const at = { north: 0, east: 90, south: 180, west: 270 } as const;
      go(it.way === 'up' ? { az: hold.az, up: 89, lens: Math.max(hold.lens, FIRST) } : { az: at[it.way], up: 32, lens: Math.max(hold.lens, FIRST) });
    } else {
      on = it.on;
      first = false;
      follow = false;
      dome.pick(on?.kind === 'figure' ? on.figure : null);
      if (on && it.go) {
        planetarium.look(when.at, when.turned);
        turnTo(on);
      }
    }
    casa.wake();
    return true;
  });
  onSpot(() => {
    // It is the sky over the whole room.
    planetarium.look(null);
    stale = true;
    casa.wake();
  });

  const see = () => {
    dome.lines.mesh.visible = shows.figures || on?.kind === 'figure';
    dome.ecliptic.mesh.visible = shows.way;
  };

  return {
    id: 'planetarium/sky',
    root,
    handle: box([MACHINE.x - 0.62, 0.3, MACHINE.z - 0.5], [MACHINE.x + 0.62, 1.7, MACHINE.z + 0.5]),
    ready: () => dome.ready(),
    pose,
    middle: () => new THREE.Vector3(EYE.x, EYE.y + 3, EYE.z - 4),
    approach: () => void pickUp('sky'),
    arrive: () => void (first && begin()),
    leave() {
      putDown('sky');
      names.hide();
      last = null;
      over = null;
      meteors.stop();
    },
    resize() {
      names.measure();
      stale = true;
    },
    update(_, dt, share) {
      if (!share && !dark) return false;
      let moved = stale;
      stale = false;
      if (dark !== share) {
        dark = share;
        planetarium.dim(1 - 0.86 * share);
        moved = true;
      }
      const here = casa.here === 'planetarium/sky';
      if (!share) {
        // Somebody has left. The dome shows the hour again.
        planetarium.look(null);
        dome.lines.mesh.visible = dome.ecliptic.mesh.visible = true;
        seen = false;
        dome.look(0);
        return true;
      }
      if (here) {
        if (!seen) see();
        seen = true;
        if (planetarium.look(when.at, when.turned)) moved = true;
      } else {
        // On the way out, it turns back, but not as many times as there are days in between.
        const now = casa.now();
        const off = mod((when.turned ?? when.at ?? now) - now + ROUND / 2, ROUND) - ROUND / 2;
        planetarium.look(now, now + off * share);
        names.hide();
        return true;
      }
      if (moved) settle();
      if (on && follow) {
        const { az, up } = looks(dome.into(wayOf(on)));
        const to = clamp(up, 5, 89);
        if (wish) Object.assign(wish, { az, up: to });
        else if (Math.abs(short(az - hold.az)) * Math.cos(up / DEG) > 0.02 || Math.abs(to - hold.up) > 0.02) wish = { az, up: to };
      }
      if (phone?.at) {
        const { az, up, roll } = phone.at;
        const to = turned(az, up, roll);
        const far = held.angleTo(to) * DEG;
        // A hand always trembles a bit. Nobody sees a hundredth of a degree, but the battery does.
        if (far > 0.015) {
          held.slerp(to, casa.still ? 1 : 1 - Math.exp(-dt * 13));
          moved = true;
        }
        // Once somebody puts it down, the sky stays there.
        Object.assign(hold, { az, up: clamp(up, LOWEST, 89.5) });
      }
      if (wish) {
        ramp = Math.min(1, ramp + dt * 1.6);
        const k = 1 - Math.exp(-dt * 3.1 * ramp);
        const [a, b, c] = [short(wish.az - hold.az), wish.up - hold.up, Math.log((wish.lens ?? hold.lens) / hold.lens)];
        hold.az = mod(hold.az + a * k, 360);
        hold.up += b * k;
        hold.lens *= Math.exp(c * k);
        if (Math.abs(a) + Math.abs(b) + Math.abs(c) < 0.01) wish = null;
        moved = true;
      }
      // Whoever looks more closely sees more of the faint ones.
      dome.look(share, clamp((FIRST / hold.lens) ** 0.22, 0.94, 1.7));
      if (!casa.still && share === 1) {
        if (!meteors.flying && (next -= dt) < 0) {
          const { from, wait } = rain();
          next = wait;
          // Only when it is dark out there.
          if (dome.into(dome.seen[0]!.way)[1] < -0.12) meteors.fly(dome.out(wayAt(...middle())), from);
        }
        if (meteors.update(dt)) moved = true;
      }
      const view = pose(casa.width, casa.height);
      if (share < 1) names.hide();
      else if (moved || !last || !alike(view, last)) {
        write(view);
        last = view;
      }
      return moved || Math.min(4, Math.max(0.05, next));
    },
  };

  /** The middle of what there is to see, in pixels. */
  function middle(): [x: number, y: number] {
    const { w, h } = free(casa, root, casa.width, casa.height);
    return [w / 2, h * 0.45];
  }
  /** Where shooting stars come from tonight, and how long it takes until the next one. There are more of them in here than outside. */
  function rain(): { from: Xyz | null; wait: number } {
    const it = raining(when.at ?? casa.now());
    return it && Math.random() < 0.85 ? { from: it.way, wait: 0.5 + Math.random() * 150 / it.rate } : { from: null, wait: 14 + Math.random() * 30 };
  }
}
