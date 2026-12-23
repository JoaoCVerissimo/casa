import { Box3, Vector3 } from 'three';
import type { Casa } from '../../casa/casa';
import type { Vec } from '../../casa/plan';
import type { Around, Probe } from '../../casa/probe';
import type { Thing } from '../../casa/room';
import type { Stage } from '../../casa/stage';
import { PERCHES } from '../plan';
import { probe } from '../stuff';
import { towards } from './cat-body';
import { flight, type Flight } from './flight';
import type { Friends, Story } from './friends';
import { SITS, type Owl, type OwlBody } from './owl-body';
import { sees } from './sight';
import { around, between, clamp, ease, mix, TURN } from './sums';

/**
 * What the owl does all day, which is not much: it sits and looks around, one quick turn of the head at a
 * time. Every now and then it flies to another place. At night more often, that is when owls are up.
 */

interface Perch {
  id: string;
  feet: Vector3;
  turn: number;
  light: Around;
}

/** How fast it flies, in metres per second, and how often it beats its wings. */
const SPEED = 3.3;
const BEATS = 3.4;
const UP = new Vector3(0, 1, 0);

export function owl(casa: Casa, stage: Stage, lit: Probe, it: OwlBody, friends: Friends): Thing {
  const perches: Perch[] = PERCHES.map(({ id, at, turn }) => ({ id, feet: new Vector3(...at), turn, light: probe(`perch ${id}` as 'perch sign') }));
  const air = probe('air');
  const random = Math.random;

  let now = 0;
  let dt = 0;
  let perch = perches[0]!;
  let wanted = false;
  const me: Owl = {
    middle: perch.feet.clone().setY(perch.feet.y + SITS), feet: perch.feet.clone(), held: 1, turn: perch.turn,
    lean: 0, bank: 0, spread: 0, beat: 0, twist: 0, fan: 0, fluff: 0, look: [perch.turn, 0, 0], neck: [0, 0, 0], eyes: 1,
  };
  friends.owl = me.middle;

  function* rest(seconds: number): Story<Owl> {
    const until = now + seconds;
    while (now < until && !wanted) yield until - now;
  }

  /** Something that takes a while. `at` is how much of it is done. */
  function* over(long: number, at: (t: number) => void): Story<Owl> {
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + dt / long);
      at(t);
      yield me;
    }
  }

  /** Where to turn its head to see something. Nearly all the way around is no trouble. */
  function aim(target: Vector3): [number, number] {
    const [a, b] = towards(it.face, target);
    return [me.turn + clamp(around(a - me.turn), -2.7, 2.7), clamp(b, -1, 1)];
  }

  /** One quick turn of the head. In between it does not move at all, because its eyes cannot. */
  function* look([a, b]: [number, number], tipped = 0, long = 0.17, neck: Vec = [0, 0, 0]): Story<Owl> {
    const [from, bent] = [me.look, me.neck];
    // Never over the back.
    const to = me.turn + around(a - me.turn);
    const start = me.turn + around(from[0] - me.turn);
    yield* over(long * (1 + Math.abs(to - start) * 0.35), (t) => {
      const k = 1 - (1 - t) ** 3;
      me.look = [mix(start, to, k), mix(from[1], b, k), mix(from[2], tipped, k)];
      me.neck = [0, 1, 2].map((i) => mix(bent[i]!, neck[i]!, k)) as Vec;
    });
  }

  function* blink(long = 0.2): Story<Owl> {
    const { eyes } = me;
    yield* over(long, (t) => (me.eyes = eyes * (1 - Math.sin(t * Math.PI) ** 0.6)));
    me.eyes = eyes;
  }

  /** Shakes itself until every feather is where it belongs. */
  function* ruffle(): Story<Owl> {
    const [turn, look] = [me.turn, me.look];
    yield* over(1.1, (t) => {
      const k = Math.sin(t * Math.PI) ** 0.7;
      const shake = Math.sin(t * TURN * 9) * between(0.15, 0.35, t) * (1 - between(0.6, 0.85, t));
      me.fluff = k;
      me.turn = turn + shake * 0.07;
      me.look = [look[0] + shake * 0.22, look[1], look[2] + shake * 0.12];
      me.eyes = 1 - k * 0.8;
    });
    me.eyes = 1;
  }

  /** Opens its wings, just to have done it. */
  function* stretch(): Story<Owl> {
    yield* over(2, (t) => {
      const k = Math.sin(t * Math.PI) ** 0.8;
      me.spread = k * 0.95;
      me.beat = 0.55 * k;
      me.fan = k;
      me.lean = 0.22 * k;
    });
  }

  /** Turns around where it sits, with a hop. */
  function* hop(turn: number): Story<Owl> {
    const [from, look] = [me.turn, me.look];
    const far = around(turn - from);
    if (Math.abs(far) < 0.05) return;
    const { y } = me.middle;
    yield* over(0.24 + Math.abs(far) * 0.09, (t) => {
      const k = ease(t);
      const high = Math.sin(t * Math.PI);
      me.turn = from + far * k;
      me.middle.y = y + high * 0.05;
      me.held = 1 - high * 0.35;
      me.spread = high * 0.32 * Math.min(1, Math.abs(far));
      me.beat = 0.5 * high;
      me.look = [look[0] + around(turn - look[0]) * k, look[1] * (1 - k), look[2] * (1 - k)];
    });
    me.turn = turn;
    me.middle.y = y;
  }

  function* fly(to: Perch, way: Flight): Story<Owl> {
    const from = perch;
    const goal = to.feet.clone().setY(to.feet.y + SITS);
    const off = way.at(0.06).sub(way.at(0));
    const flat = Math.atan2(off.x, off.z);
    // First it looks where it wants to go, and thinks about it.
    yield* look(aim(goal));
    yield* rest(0.4);
    if (wanted) return;
    friends.flying = true;
    yield* hop(flat);
    const start = me.middle.clone();
    yield* over(0.2, (t) => {
      me.middle.y = start.y - 0.03 * ease(t);
      me.lean = 0.35 * ease(t);
      me.spread = 0.35 * ease(t);
      me.beat = 0.5 * ease(t);
    });

    const [up, down] = [0.2, 0.26];
    const all = 1 - (up + down) / 2;
    const low = goal.clone().setY(me.middle.y - start.y).setX(0).setZ(0);
    let beat = 0.2;
    let turned = me.turn;
    const { look: before, spread } = me;
    yield* over(clamp(way.long / SPEED / all, 1.2, 5.4), (t) => {
      const p = (t < up ? t ** 2 / (2 * up) : t < 1 - down ? t - up / 2 : all - (1 - t) ** 2 / (2 * down)) / all;
      // It has bent its knees, so it begins a bit lower.
      const at = way.at(p).addScaledVector(low, 1 - between(0, 0.1, t));
      const next = way.at(p + 0.02).sub(way.at(p - 0.02));
      const climbs = next.y / Math.max(1e-4, next.length());
      const flying = between(0, 0.1, t) * (1 - between(0.8, 0.96, t));
      // It works hardest when it sets out, when it has to go up, and when it stops.
      const work = clamp(1 - between(0.1, 0.35, t) + Math.max(0, climbs) * 1.7 + between(0.82, 0.95, t) * 0.5, 0.12, 1);
      beat += dt * BEATS * (0.75 + 0.35 * work);
      const [s, c] = [Math.sin(beat * TURN), Math.cos(beat * TURN)];
      const flare = between(0.8, 0.95, t);
      me.beat = mix(0.14, 0.42, flare) + work * 0.7 * s;
      me.twist = work * 0.24 * c + flare * 0.3;
      // On the way up it holds its wings closer.
      me.spread = mix(spread, 1, between(0, 0.07, t)) * (1 - 0.3 * work * Math.max(0, c));
      me.lean = mix(0.35, 1, flying) * (1 - flare) - flare * 0.24;
      me.fan = 0.3 + 0.7 * flare;
      const turn = next.lengthSq() > 1e-9 ? Math.atan2(next.x, next.z) : turned;
      me.bank = mix(me.bank, clamp(around(turn - turned) * 9, -0.6, 0.6), 0.12);
      turned = turn;
      me.turn += clamp(around(turn - me.turn) * Math.min(1, dt * 9), -dt * 6, dt * 6);
      me.middle.copy(at).addScaledVector(UP, -0.02 * work * s * flying);
      me.held = 1 - between(0, 0.05, t) + between(0.93, 1, t);
      if (t > 0.5) me.feet.copy(to.feet);
      const k = between(0, 0.12, t);
      me.look = [before[0] + around(me.turn - before[0]) * k, mix(before[1], clamp(climbs * 0.6 * (1 - flare) - flare * 0.35, -0.5, 0.4), k), 0];
      me.neck = [0, 0, 0];
      const [w0, w1] = [1 - between(0, 0.4, t), between(0.6, 1, t)];
      lit.set([from.light, w0], [to.light, w1], [air, 1 - w0 - w1]);
    });
    perch = to;
    lit.set([to.light, 1]);
    me.middle.copy(goal);
    const landed = { ...me };
    yield* over(0.5, (t) => {
      const k = ease(t);
      me.spread = landed.spread * (1 - k);
      me.beat = mix(landed.beat, 0.3, k);
      me.twist = landed.twist * (1 - k);
      me.lean = landed.lean * (1 - k);
      me.bank = landed.bank * (1 - k);
      me.fan = 1 - k;
      me.held = 1;
      me.middle.y = goal.y - 0.03 * Math.sin(Math.min(1, t * 1.6) * Math.PI);
    });
    me.middle.copy(goal);
    friends.flying = false;
    yield* rest(0.3);
    yield* hop(to.turn);
  }

  /** Whether the visitor could see it there. */
  function visible({ feet }: Perch): boolean {
    const head = feet.clone().setY(feet.y + 0.3);
    const there = casa.window(head);
    if (!there) return !!casa.here;
    const [x, y] = there;
    return x > 34 && x < casa.width - 34 && y > 30 && y < casa.height - 40 && sees(casa.eye, head, 0.08);
  }

  /** The ways it has been before. */
  const ways = new Map<string, Flight | null>();
  function wayTo(to: Perch): Flight | null {
    const name = `${perch.id} ${to.id}`;
    if (!ways.has(name)) ways.set(name, flight(me.middle, to.feet.clone().setY(to.feet.y + SITS)));
    return ways.get(name)!;
  }

  function somewhere(): [Perch, Flight] | null {
    const some = perches.filter((p) => p !== perch && visible(p) && !(friends.cat && friends.cat.distanceTo(p.feet) < 1.3))
      // It likes to be high up, and it likes the sign.
      .map((p) => [random() * (p.id === 'sign' ? 2.2 : p.feet.y > 3 ? 1.3 : 1), p] as const)
      .sort(([a], [b]) => b - a);
    for (const [, p] of some) {
      const way = wayTo(p);
      if (way) return [p, way];
    }
    return null;
  }

  const corners = [new Vector3(-6, 1, -3), new Vector3(6, 2, -5), new Vector3(1, 0.8, -2), new Vector3(-3, 0, 2), new Vector3(3, 6, -3)];
  const something = (): [number, number] => {
    const r = random();
    if (friends.cat && r < 0.35) return aim(friends.cat);
    return aim(r < 0.7 ? casa.eye : corners[Math.floor(random() * corners.length)]!);
  };

  /** Finds out what it is that somebody wants. Its head goes from one side to the other for that. */
  function* greet(): Story<Owl> {
    me.eyes = 1;
    if (me.fluff) {
      const { fluff } = me;
      yield* over(0.2, (t) => (me.fluff = fluff * (1 - t)));
    }
    if (Math.abs(around(perch.turn - me.turn)) > 0.3) yield* hop(perch.turn);
    let side = random() < 0.5 ? 1 : -1;
    let next = now + 0.5;
    let blinks = now + 1.5;
    yield* look(aim(casa.pointing(it.face.z + 1.6) ?? casa.eye));
    for (let until = now + 1.2; now < until; ) {
      if (wanted) until = now + 1.2;
      const to = aim(casa.pointing(it.face.z + 1.6) ?? casa.eye);
      if (now > next) {
        next = now + 0.7 + random() * 1.3;
        const tipped = random() < 0.25 ? 0 : side * (0.35 + random() * 0.75);
        side = -side;
        yield* look(to, tipped, 0.26, [Math.sin(tipped) * 2.6, -Math.abs(tipped) * 0.9, 0.8]);
      } else if (now > blinks) {
        blinks = now + 1.5 + random() * 3;
        yield* blink();
      } else if (Math.hypot(to[0] - me.look[0], to[1] - me.look[1]) > 0.12) yield* look(to, me.look[2], 0.13, me.neck);
      else yield 0.06;
    }
    yield* look([perch.turn, 0]);
  }

  /** Closes its eyes and gets rounder. */
  function* doze(seconds: number): Story<Owl> {
    yield* look([perch.turn, -0.16], 0, 0.6);
    yield* over(1.4, (t) => {
      me.eyes = 1 - ease(t);
      me.fluff = 0.7 * ease(t);
    });
    me.eyes = 0;
    yield* rest(seconds);
    const { fluff } = me;
    yield* over(0.3, (t) => {
      me.eyes = ease(t);
      me.fluff = fluff * (1 - t);
    });
  }

  function* life(): Story<Owl> {
    lit.set([perch.light, 1]);
    yield me;
    yield* rest(1.5);
    let sits = now + 9 + random() * 8;
    for (;;) {
      if (wanted) yield* greet();
      // Nobody watches: nothing has to happen.
      if (casa.quiet > 90 && !wanted) {
        if (me.eyes) yield* doze(20);
        yield* rest(5);
        continue;
      }
      if (now > sits || (!casa.here && !casa.flying && !visible(perch))) {
        const { night } = casa.light;
        sits = now + mix(26, 13, night) + random() * mix(30, 16, night);
        const to = somewhere();
        if (to) {
          yield* fly(...to);
          continue;
        }
        // Nowhere better to be than here.
      }
      const r = random();
      if (r < 0.52) {
        const to = something();
        yield* look(to, random() < 0.25 ? (random() - 0.5) * 1.3 : 0);
      } else if (r < 0.7) yield* blink();
      else if (r < 0.8) yield* look([perch.turn, 0]);
      else if (r < 0.88) yield* ruffle();
      else if (r < 0.92) yield* stretch();
      else if (casa.light.night < 0.4 && now < sits - 9) yield* doze(6 + random() * 9);
      yield* rest(0.5 + random() ** 2 * 5);
    }
  }

  /* The thing --------------------------------------------------------------------------------- */

  const handle = new Box3();
  const redraw = new Box3();
  let story: Story<Owl> | null = null;
  let shades = false;

  return {
    id: 'owl',
    handle,
    reach: (on) => {
      wanted = on;
    },
    update(seconds, passed) {
      now = seconds;
      dt = passed;
      if (!story) story = life();
      else if (casa.still) return false;
      const next = story.next().value as Owl | number;
      if (typeof next === 'number') return next;
      it.wear(next);
      it.bounds(handle);
      redraw.copy(handle).expandByScalar(0.12);
      // Through the beam of the sun it takes its shadow along.
      const sunny = stage.sunny(me.middle, 0.7);
      if (sunny || shades) {
        stage.stir(false);
        const { to } = stage;
        const long = Math.min(12, handle.max.y / Math.max(0.05, to.y));
        for (const p of [handle.min, handle.max]) redraw.expandByPoint(p.clone().addScaledVector(to, -long).setY(0));
      }
      shades = sunny;
      return redraw;
    },
  };
}
