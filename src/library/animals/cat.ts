import { Box3, Vector3 } from 'three';
import type { Casa } from '../../casa/casa';
import type { Probe } from '../../casa/probe';
import { covers } from '../../casa/rect';
import type { Thing } from '../../casa/room';
import type { Stage } from '../../casa/stage';
import { floorAt } from '../floor';
import { ARMCHAIR, GLOBE, NOTICE, plan, RUG, TABLE } from '../plan';
import { air } from '../stuff';
import { Cat, towards } from './cat-body';
import { ahead, between, HOLDS, placed, taken, type Body, type Hold } from './cat-moves';
import type { Friends, Story as Told } from './friends';
import { Ground, Way, type Round, type Spot } from './ground';
import { sees } from './sight';
import { around, clamp, ease } from './sums';
import { Walk } from './walk';

/**
 * What the cat does all day: it goes somewhere, sits or lies down, looks around, and now and then it has a
 * nap. It comes to where it can be seen, and it waits for whoever reaches for it.
 */

const PACE = 0.62;

type Story<T = void> = Told<Body, T>;

/** `others` is what somebody may want to touch, and `rounds` is what stands in its way today, and does not on other days. */
export function cat(casa: Casa, stage: Stage, lit: Probe, it: Cat, friends: Friends, others: readonly Box3[], rounds: readonly Round[] = []): Thing {
  const ground = new Ground(plan.boxes, { west: -7.5, east: 7.5, north: -8.5, south: 4.6 }, {
    rounds: [{ at: [GLOBE.x, GLOBE.z], r: 0.3 }, { at: [NOTICE.x, NOTICE.z], r: 0.17 }, { at: [-2.17, -8.3], r: 0.24 }, ...rounds],
    dear: [{ at: [TABLE.x, TABLE.z], wide: TABLE.long, deep: TABLE.wide }],
  });
  /** The rug is only a finger thick, but a paw would sink into it. */
  const height = ([x, z]: Spot) => (Math.abs(x - RUG.x) < RUG.wide / 2 && Math.abs(z - RUG.z) < RUG.deep / 2 ? 0.01 : 0);
  const random = Math.random;

  let now = 0;
  let dt = 0;
  /** Where the middle of it is, and how it is turned. */
  const at = new Vector3();
  friends.cat = at;
  let turn = 0;
  let held: Hold = HOLDS.sit;
  /** The one of all its ways to be that comes closest to that. */
  let as: Hold = HOLDS.sit;
  /** Where its head is turned, compared to how it is held. */
  let gaze: [turn: number, up: number] = [0, 0];
  let flick: [number, number] = [0, 0];
  /** Somebody reaches for it. */
  let wanted = false;
  let slept = 0;

  /* Ways to be -------------------------------------------------------------------------------- */

  /** As it is held, with its head turned. */
  function being(): Body {
    const [a, b] = gaze;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // The neck goes along with the head.
    const head: Hold['head'] = [held.head[0] + s * 2.4, held.head[1] + b * 1.6, held.head[2] - (1 - c) * 3.2];
    return placed({ ...held, head, look: [held.look[0] + a, held.look[1] + b, held.look[2]] }, at, turn);
  }

  /** From how it is to something else, without going anywhere. */
  function* change(to: Hold, long: number, face = turn): Story {
    const [from, was, began] = [held, gaze, turn];
    const round = around(face - began);
    // It takes a while to turn around.
    long = Math.max(long, Math.abs(round) * 0.3);
    const moves = from.paws.map((p, i) => Math.hypot(...p.map((v, k) => v - to.paws[i]![k]!)) + Math.abs(round) * 12);
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + dt / long);
      const k = ease(t);
      held = between(from, to, k);
      gaze = [was[0] * (1 - k), was[1] * (1 - k)];
      turn = began + round * k;
      // Paws that end up somewhere else are lifted on the way, one after the other.
      held.paws = held.paws.map(([x, y, z], i) => {
        const own = clamp((t - [0.12, 0.3, 0, 0.2][i]!) / 0.6, 0, 1);
        return [x, y + Math.sin(own * Math.PI) * Math.min(3, moves[i]! * 0.3), z];
      }) as Hold['paws'];
      yield being();
    }
    held = as = to;
  }

  function* rest(seconds: number): Story {
    const until = now + seconds;
    while (now < until && !wanted) yield until - now;
  }

  /** What it would have to do to look at something, as far as its neck allows. */
  function aim(target: Vector3): [number, number] {
    const [a, b] = towards(it.face, target);
    let side = around(a - turn - held.look[0]);
    // Right behind it there is no left and no right. It stays on the side it has chosen.
    if (Math.abs(side) > 2.2 && side * gaze[0] < 0) side = -side;
    return [clamp(side, -1.25, 1.25), clamp(b - held.look[1], -0.75, 0.8)];
  }

  /** Has its head follow something, quickly, but not at once. True once it is there. */
  function follow(target: Vector3, haste: number): boolean {
    const to = aim(target);
    const [a, b] = [to[0] - gaze[0], to[1] - gaze[1]];
    const far = Math.hypot(a, b);
    if (far < 0.012) return true;
    const k = Math.min(1 - Math.exp(-dt * haste), (dt * 6) / far);
    gaze = [gaze[0] + a * k, gaze[1] + b * k];
    return false;
  }

  /** Turns its head, quickly, as cats do. */
  function* look(target: Vector3 | null, least = 0.24): Story {
    const [from, to] = [gaze, target ? aim(target) : ([0, 0] as [number, number])];
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (far < 0.06) return;
    const long = Math.max(least, 0.16 + far * 0.18);
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + dt / long);
      gaze = [from[0] + (to[0] - from[0]) * ease(t), from[1] + (to[1] - from[1]) * ease(t)];
      yield being();
    }
  }

  /** Closes its eyes for a moment. A slow one means that it trusts you. */
  function* blink(long = 0.24): Story {
    const { eyes } = held;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + dt / long);
      held = { ...held, eyes: eyes * (1 - Math.sin(t * Math.PI) ** 0.7) };
      yield being();
    }
    held = { ...held, eyes };
  }

  function* twitch(): Story {
    const [ear, times] = [random() < 0.5 ? 0 : 1, random() < 0.4 ? 2 : 1];
    for (let t = 0; t < times; ) {
      t = Math.min(times, t + dt / 0.17);
      flick[ear] = Math.sin((t % 1) * Math.PI) * 0.7;
      yield being();
    }
    flick = [0, 0];
  }

  function* swish(): Story {
    const { tail } = held;
    const way = random() < 0.5 ? 1 : -1;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + dt / 1.5);
      const k = Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI) * way;
      held = { ...held, tail: { rise: tail.rise, turn: [tail.turn[0], tail.turn[1] + k * 0.3, tail.turn[2] + k * 0.9] } };
      yield being();
    }
    held = { ...held, tail };
  }

  /** Licks a paw, and washes its ear with it. */
  function* wash(): Story {
    yield* look(null, 0.3);
    const { sit } = HOLDS;
    const lick: Hold = { ...sit, paws: [sit.paws[0], [-1.4, 21.4, 12.4], sit.paws[2], sit.paws[3]], bent: [0, 0.25, 1, 1], head: [-0.6, 28.2, 10.4], look: [-0.12, -0.72, -0.16], eyes: 0.25 };
    const wipe: Hold = { ...lick, paws: [sit.paws[0], [-3.4, 30.5, 11.4], sit.paws[2], sit.paws[3]], bent: [0, 0.8, 1, 1], head: [0.4, 28.4, 9.8], look: [0.3, -0.62, 0.42] };
    yield* change(lick, 0.6);
    for (let n = 0; n < 2 && !wanted; n++) {
      for (let t = 0; t < 2.2 && !wanted; t += dt) {
        const k = Math.sin(t * Math.PI * 2 * 2.1);
        held = { ...lick, head: [-0.6, 28.2 + k * 0.7, 10.4], look: [-0.12, -0.72 + k * 0.13, -0.16] };
        yield being();
      }
      for (let k = 0; k < 2 && !wanted; k++) {
        yield* change(wipe, 0.3);
        yield* change({ ...lick, look: [0, -0.6, 0.1] }, 0.36);
      }
    }
    yield* change(sit, 0.5);
  }

  /** Goes somewhere. Says whether it got there. */
  function* walk(to: Spot, into: number | null): Story<boolean> {
    const corners = ground.way([at.x, at.z], to);
    if (!corners) {
      // It has to think about that.
      yield 0.5;
      return false;
    }
    corners[0] = [at.x, at.z];
    if (as !== HOLDS.stand) yield* change(HOLDS.stand, 0.55);
    const way = new Way(corners, turn, into, (p) => ground.free(p));
    const off = Math.abs(around(way.turn(0) - turn));
    if (off > 0.04) yield* change(HOLDS.stand, 0.3 + off * 0.35, way.turn(0));
    const walking = new Walk(way, being().paws, height);
    gaze = [0, 0];
    while (!walking.done) {
      // Somebody who reaches for a door does not want a cat that walks by in front of it.
      if (wanted && !inTheWay(at)) walking.halt();
      // Nobody waits for a cat that cannot be seen.
      const body = walking.step(dt, casa.window(at) ? PACE : PACE * 1.5);
      const [x, z] = walking.at;
      at.set(x, height([x, z]), z);
      ({ turn } = walking);
      held = taken(body, at, turn);
      as = HOLDS.stand;
      yield body;
    }
    return !wanted;
  }

  /** Jumps to somewhere else, higher or lower. */
  function* jump(to: Vector3, face: number): Story {
    yield* change(HOLDS.crouch, 0.38, face);
    yield* rest(0.12);
    const from = at.clone();
    const top = Math.max(from.y, to.y) + 0.14;
    // Up, over, and down again, and not faster than anything else falls.
    const [u, w] = [Math.sqrt(top - from.y), Math.sqrt(top - to.y)];
    const long = (u + w) * Math.sqrt(2 / 9.81);
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + dt / long);
      const [a, b] = [clamp(t / 0.3, 0, 1), clamp((t - 0.62) / 0.38, 0, 1)];
      held = b ? between(HOLDS.leap, HOLDS.crouch, ease(b)) : between(HOLDS.crouch, HOLDS.leap, ease(a));
      at.lerpVectors(from, to, t);
      const x = -u + t * (u + w);
      at.y = top - x * x;
      yield being();
    }
    at.copy(to);
    held = as = HOLDS.crouch;
  }

  /* What there is to look at, and to do --------------------------------------------------------- */

  const things = [new Vector3(0, 1.4, -8.6), new Vector3(1.2, 1, -2.2), new Vector3(5.7, 1, -6.4), new Vector3(-3.2, 1, -9), new Vector3(3.2, 1, -9)];
  const something = (): Vector3 => {
    const r = random();
    if (friends.owl && r < 0.25) return friends.owl;
    return r < 0.7 ? casa.eye : things[Math.floor(random() * things.length)]!;
  };

  /** Looks at whoever reaches for it, and at where they point, until they stop. */
  function* greet(): Story {
    if (as === HOLDS.stand) yield* change(HOLDS.sit, 0.6, turn + clamp(around(towards(at, casa.eye)[0] - turn), -1.1, 1.1));
    if (as === HOLDS.sleep) {
      // One eye, at the most.
      held = { ...held, eyes: 0.4 };
      yield* twitch();
      while (wanted) yield 0.3;
      yield* blink(0.5);
      held = HOLDS.sleep;
      yield being();
      return;
    }
    const began = now;
    let slow = 1.6;
    for (let left = 1.2; left > 0; left = wanted ? 1.2 : left - Math.max(dt, 0.016)) {
      if (now - began > slow) {
        slow += 5 + random() * 4;
        yield* blink(0.9);
      }
      if (follow(casa.pointing(it.face.z + 1.4) ?? casa.eye, 11)) {
        yield 0.05;
        left -= 0.034;
      } else yield being();
    }
  }

  /** Watches the owl fly by. */
  function* watch(): Story {
    while (friends.flying && friends.owl && !wanted) yield follow(friends.owl, 9) ? 0.03 : being();
  }

  /** Stays where it is, and finds something to do every now and then. */
  function* stay(seconds: number, washes = false): Story {
    const until = now + seconds;
    let washed = !washes;
    while (now < until) {
      if (wanted) return;
      if (friends.flying) yield* watch();
      const r = random();
      if (r < 0.42) yield* look(something());
      else if (r < 0.58) yield* blink();
      else if (r < 0.72) yield* twitch();
      else if (r < 0.86) yield* swish();
      else if (!washed) {
        washed = true;
        yield* wash();
      } else yield* look(null, 0.4);
      yield* rest(0.5 + random() ** 2 * 3.4);
      // Out of sight is no fun.
      if (!casa.here && (!visible(at) || inTheWay(at))) return;
    }
  }

  function* nap(seconds: number): Story {
    yield* look(null, 0.4);
    yield* blink(0.7);
    yield* change(HOLDS.sleep, 1.3);
    slept = now;
    const until = now + seconds;
    // It sleeps for as long as nobody is there to see it.
    while (now < until || casa.quiet > 60) {
      if (wanted) yield* greet();
      yield* rest(3 + random() * 5);
      if (random() < 0.4) yield* twitch();
    }
    slept = now;
    yield* change(HOLDS.lie, 1.1);
    yield* look(casa.eye);
    yield* rest(1.4);
    yield* change(HOLDS.stand, 0.8);
    yield* change(HOLDS.stretch, 0.8);
    yield* rest(0.7);
    yield* change(HOLDS.stand, 0.7);
  }

  /** Whether the visitor could see it there, with some room around it. */
  function visible(p: Vector3): boolean {
    const there = casa.window(p.clone().setY(0.2));
    if (!there) return !!casa.here;
    const [x, y] = there;
    return x > 46 && x < casa.width - 46 && y < casa.height - 34 && sees(casa.eye, p.clone().setY(0.22), 0.13);
  }

  const room = new Box3();
  /**
   * Whether somebody who wants to touch something else would get hold of the cat there. It looks much closer to a door
   * from where the visitor stands than it is: a good part of the floor lies between the two of them.
   */
  function inTheWay({ x, z }: Vector3): boolean {
    room.min.set(x - 0.26, 0, z - 0.26);
    room.max.set(x + 0.26, 0.36, z + 0.26);
    const own = casa.outline(room);
    return !!own && others.some((box) => {
      const other = casa.outline(box);
      return !!other && covers(own, other);
    });
  }

  /** A good place to be, not too far from here. */
  function somewhere(first = false): Spot | null {
    let best: Spot | null = null;
    let most = -1;
    const patch = air.uPatch.value;
    const sunny = air.uPatchFace.value.y > 0.9 && stage.sunny(patch);
    for (let i = 0; i < 40; i++) {
      const it: Spot = sunny && i < 4 ? [patch.x + (random() - 0.5) * 1.6, patch.z + (random() - 0.5) * 1.6] : [-7 + random() * 14, -8 + random() * 12];
      if (!ground.good(it)) continue;
      const p = new Vector3(it[0], 0, it[1]);
      const far = p.distanceTo(at);
      if (!visible(p) || (!first && (far < 1.3 || far > 8)) || inTheWay(p)) continue;
      const worth = random() + (sunny && stage.sunny(p, -0.4) ? 0.7 : 0) + (height(it) ? 0.12 : 0);
      if (worth > most) [best, most] = [it, worth];
    }
    return best;
  }

  /** The armchair is the best place of all. */
  function* sitDown(): Story {
    const { x, z, turn: face, seat, deep } = ARMCHAIR;
    const front = ahead(face);
    const before = new Vector3(x, 0, z).addScaledVector(front, 0.74);
    if (!(yield* walk([before.x, before.z], face + Math.PI))) return;
    yield* jump(new Vector3(x, seat, z).addScaledVector(front, deep), face + Math.PI);
    yield* change(HOLDS.stand, 0.4);
    // Once around before lying down. That is the law.
    for (const part of [2.1, 1.05, 0]) yield* change(HOLDS.stand, 0.5, face + part);
    yield* change(HOLDS.lie, 0.9, face);
    yield* stay(6 + random() * 8);
    yield* nap(30 + random() * 40);
    yield* jump(before, face);
    yield* change(HOLDS.stand, 0.35);
  }

  function* life(): Story {
    for (;;) {
      if (wanted) yield* greet();
      const tired = now - slept > 100;
      if (random() < (tired ? 0.45 : 0.12) && visible(new Vector3(ARMCHAIR.x, 0, ARMCHAIR.z).addScaledVector(ahead(ARMCHAIR.turn), 0.6))) {
        yield* sitDown();
        continue;
      }
      const to = somewhere();
      if (!to) {
        yield* change(HOLDS.sit, 0.7);
        yield* stay(5);
        continue;
      }
      // It sits so that its face can be seen, more or less.
      const into = towards(new Vector3(to[0], 0, to[1]), casa.eye)[0] + (random() - 0.5) * 1.9;
      if (!(yield* walk(to, into))) continue;
      if (random() < 0.3) yield* rest(0.8);
      const warm = stage.sunny(at, -0.2);
      const face = turn + clamp(around(into - turn), -1.2, 1.2);
      if (tired ? random() < 0.6 : random() < (warm ? 0.6 : 0.25)) {
        yield* change(HOLDS.lie, 0.9, face);
        yield* stay(9 + random() * 9);
        if (!wanted && (tired || warm || casa.quiet > 60)) yield* nap(25 + random() * 30);
      } else {
        yield* change(HOLDS.sit, 0.7, face);
        yield* stay(6 + random() * 9, true);
      }
    }
  }

  /* The thing --------------------------------------------------------------------------------- */

  const handle = new Box3();
  const redraw = new Box3();
  const corner = new Vector3();
  let story: Story | null = null;
  let shades = false;

  function wear(body: Body): void {
    it.wear(body, flick);
    lit.set(...floorAt(at.x, at.z));
    it.dark = casa.light.night;
    it.bounds(handle);
    // The floor is a bit darker around it, as far as this ball goes.
    const { x, y, z, w } = it.shade.value.at(-1)!;
    redraw.copy(handle).expandByScalar(0.06);
    redraw.expandByPoint(corner.set(x - w, Math.min(0, y - w), z - w)).expandByPoint(corner.set(x + w, y, z + w));
    shades = stage.cast(handle, redraw, shades);
  }

  return {
    id: 'cat',
    handle,
    reach: (on) => {
      wanted = on;
    },
    update(seconds, passed) {
      now = seconds;
      dt = passed;
      if (!story) {
        // It has been here for a while.
        const [x, z] = somewhere(true) ?? [-1.6, -4.4];
        at.set(x, height([x, z]), z);
        turn = towards(at, casa.eye)[0] + (random() - 0.5) * 1.2;
        slept = now - random() * 100;
        story = (function* () {
          yield being();
          yield* stay(4 + random() * 5);
          yield* life();
        })();
      } else if (casa.still) return false;
      const next = story.next().value as Body | number;
      if (typeof next === 'number') return next;
      wear(next);
      return redraw;
    },
  };
}
