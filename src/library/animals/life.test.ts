import { Box3, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Casa } from '../../casa/casa';
import { DOOR, DOORS } from '../../casa/house';
import { aim, overlook } from '../../casa/pose';
import { Probe } from '../../casa/probe';
import { outline } from '../../casa/rect';
import type { Stage } from '../../casa/stage';
import { stand } from '../library';
import { ARMCHAIR, CATALOGUE, GROUND, HALL, NOTICE, PERCHES, plan } from '../plan';
import { probe } from '../stuff';
import { cat } from './cat';
import type { Cat } from './cat-body';
import type { Body } from './cat-moves';
import type { Friends } from './friends';
import { flight } from './flight';
import { owl } from './owl';
import { SITS, type Owl, type OwlBody } from './owl-body';
import { around } from './sums';

/** Chance, but the same one every time. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Everything but the cat and the owl themselves: somebody who stands in the library, in a window of that size. */
function house(width: number, height: number, sun: Vector3 | null = null) {
  const pose = overlook(stand, width, height, 0);
  const camera = new PerspectiveCamera();
  aim(camera, pose, width / height);
  const casa = {
    width, height, here: '', flying: false, still: false, quiet: 0, light: { night: 0 }, eye: pose.at,
    window(p: Vector3) {
      if (this.here) return null;
      const { x, y, z } = p.clone().project(camera);
      return z > 1 ? null : [((x + 1) / 2) * width, ((1 - y) / 2) * height];
    },
    outline: (box: Box3) => outline(box, camera, width, height, 0),
    pointing: () => null as Vector3 | null,
  };
  const stage = { sunny: (p: Vector3) => !!sun && Math.hypot(p.x - sun.x, p.z - sun.z) < 1.4, cast: () => false };
  return { casa, stage };
}

/** What somebody may want to touch downstairs: the doors, the rules on their stand, and the card catalogue. */
const OTHERS: Record<string, Box3> = {
  ...Object.fromEntries(Object.entries(DOORS).filter(([, { y }]) => y === 0).map(([id, { x }]) => [id, new Box3(new Vector3(x - DOOR.wide / 2, 0.02, HALL.north), new Vector3(x + DOOR.wide / 2, DOOR.high, HALL.north))])),
  rules: new Box3(new Vector3(NOTICE.x - 0.23, 0, NOTICE.z - 0.17), new Vector3(NOTICE.x + 0.23, 1.52, NOTICE.z + 0.17)),
  find: new Box3(new Vector3(CATALOGUE.x - CATALOGUE.wide / 2, 0.02, CATALOGUE.z + CATALOGUE.deep / 2), new Vector3(CATALOGUE.x + CATALOGUE.wide / 2, CATALOGUE.top, CATALOGUE.z + CATALOGUE.deep / 2)),
};

interface Frame {
  at: number;
  cat: { body: Body; middle: Vector3 };
  owl: Owl;
}

/** Lets both of them live for so many seconds, and has a look at every picture. */
function live(seed: number, seconds: number, { casa, stage }: ReturnType<typeof house>, look: (f: Frame) => void, happens?: (at: number) => void): void {
  vi.spyOn(Math, 'random').mockImplementation(dice(seed));
  const friends: Friends = { owl: null, flying: false, cat: null };
  let body!: Body;
  let bird!: Owl;
  const catBody = { face: new Vector3(), dark: 0, shade: { value: [new Vector4(0, 0, 0, 0.7)] }, bounds: (b: Box3) => b.setFromPoints(body.paws), wear(next: Body) { body = next; this.face.copy(next.head); } };
  const owlBody = { face: new Vector3(), bounds: (b: Box3) => b.setFromPoints([bird.middle]), wear(next: Owl) { bird = { ...next, middle: next.middle.clone() }; this.face.copy(next.middle); this.face.y += 0.12; } };
  const [ground, high] = [new Probe(probe('ground 21')), new Probe(probe('perch sign'))];
  const things = [
    cat(casa as unknown as Casa, stage as unknown as Stage, ground, catBody as unknown as Cat, friends, Object.values(OTHERS)),
    owl(casa as unknown as Casa, stage as unknown as Stage, high, owlBody as unknown as OwlBody, friends),
  ];
  const due = [0, 0];
  const dt = 1 / 30;
  for (let at = 0; at < seconds; at += dt) {
    happens?.(at);
    casa.quiet += dt;
    let moved = false;
    things.forEach((t, i) => {
      if (at < due[i]!) return;
      const next = t.update!(at, dt, 0, false);
      if (typeof next === 'number') due[i] = at + next;
      else moved = true;
    });
    if (moved) look({ at, cat: { body, middle: friends.cat!.clone() }, owl: bird });
  }
}

/** Boxes something as large as `r` would bump into. */
const solid = plan.boxes.filter(({ tag }) => tag !== 'floor' && tag !== 'roof').map((b) => ({ ...b, s: Math.sin(b.turn), c: Math.cos(b.turn), far: Math.hypot(...b.size) / 2 }));
const bumps = (p: Vector3, r: number): string[] => solid.filter(({ at, size, s, c, far }) => {
  const [dx, dy, dz] = [p.x - at[0], p.y - at[1], p.z - at[2]];
  if (Math.abs(dx) > far + r || Math.abs(dy) > far + r || Math.abs(dz) > far + r) return false;
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - size[0] / 2), Math.max(0, Math.abs(dy) - size[1] / 2), Math.max(0, Math.abs(dx * s + dz * c) - size[2] / 2)) < r;
}).map(({ tag, at, size }) => tag ?? `${size.map((v) => v.toFixed(2)).join('×')} at ${at.map((v) => v.toFixed(2)).join(', ')}`);

/** What went wrong, how badly, and when it did so for the first time. Asking about every single picture would take minutes. */
class Trouble {
  readonly all = new Map<string, string>();
  most(what: string, value: number, limit: number, at: number): void {
    if (!(value <= limit) && !this.all.has(what)) this.all.set(what, `${value.toFixed(3)} instead of ${limit} after ${at.toFixed(2)} s`);
  }
  none(what: string, which: string[], at: number): void {
    if (which.length && !this.all.has(what)) this.all.set(what, `${which.join('; ')} after ${at.toFixed(2)} s`);
  }
}

const MINUTES = 20;
/** Every number is another day. `DAYS=7,8,9 pnpm vitest animals` tries others. */
const DAYS = (process.env.DAYS ?? '1,2,3').split(',').map(Number);

describe('twenty minutes in the library', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(DAYS)('the cat goes around everything, and has a day like a cat (%i)', (seed) => {
    const here = house(1440, 900, new Vector3(0.4, 0, -4));
    let before: Frame | undefined;
    let walked = 0;
    const did = new Set<string>();
    const trouble = new Trouble();
    live(seed, MINUTES * 60, here, (now) => {
      // Whoever is watched stays awake.
      here.casa.quiet = Math.min(here.casa.quiet, 30);
      const { at, cat: { middle, body } } = now;
      const chair = Math.hypot(middle.x - ARMCHAIR.x, middle.z - ARMCHAIR.z) < 0.9;
      const parts = [body.hip, body.chest, body.head, ...body.paws];
      trouble.none('is nowhere', parts.filter((p) => !Number.isFinite(p.x + p.y + p.z)).map(String), at);
      trouble.most('is under the floor', -Math.min(...parts.map((p) => p.y)), 0.001, at);
      // It is about 16 cm wide.
      if (!chair) trouble.none('bumps into', bumps(middle.clone().setY(0.15), 0.09), at);
      if (before) {
        const was = before.cat.body;
        const step = middle.distanceTo(before.cat.middle);
        const face = (b: Body) => Math.atan2(b.chest.x - b.hip.x, b.chest.z - b.hip.z);
        walked += step;
        // A jump is as fast as something that falls.
        trouble.most('goes too fast', step / Math.max(1 / 30, at - before.at), chair ? 4 : 0.96, at);
        trouble.most('moves a paw too fast', Math.max(...body.paws.map((p, i) => p.distanceTo(was.paws[i]!))), chair ? 0.17 : 0.12, at);
        trouble.most('moves its head too fast', body.head.distanceTo(was.head), chair ? 0.16 : 0.09, at);
        trouble.most('turns around too fast', Math.abs(around(face(body) - face(was))), 0.2, at);
        trouble.most('turns its head too fast', Math.abs(around(body.look[0] - was.look[0])), 0.36, at);
        trouble.most('turns its tail too fast', Math.max(...body.tail.turn.map((v, i) => Math.abs(v - was.tail.turn[i]!))), 0.7, at);
      }
      if (chair && middle.y > 0.4) did.add('armchair');
      if (body.eyes === 0) did.add('sleep');
      if (body.paws[1].y > middle.y + 0.25) did.add('wash');
      before = now;
    });
    expect(Object.fromEntries(trouble.all)).toEqual({});
    expect(walked).toBeGreaterThan(40);
    expect([...did].sort()).toEqual(['armchair', 'sleep', 'wash']);
  }, 20_000);

  it.each(DAYS)('the owl flies from place to place without bumping into anything (%i)', (seed) => {
    const here = house(1440, 900);
    let before: Frame | undefined;
    const sat = new Set<string>();
    const trouble = new Trouble();
    live(seed, MINUTES * 60, here, (now) => {
      here.casa.quiet = Math.min(here.casa.quiet, 30);
      const { at, owl: { middle, held, look, lean } } = now;
      const home = PERCHES.find(({ at: [x, y, z] }) => Math.hypot(middle.x - x, middle.y - y - SITS, middle.z - z) < 0.09);
      if (home && held > 0.99) sat.add(home.id);
      // On the way out and in it is close to what it sits on. That does not count.
      const near = Math.min(...PERCHES.map(({ at: [x, y, z] }) => Math.hypot(middle.x - x, middle.y - y, middle.z - z)));
      if (near > 0.6) trouble.none('bumps into', bumps(middle, 0.2), at);
      trouble.most('leaves the room', Math.abs(middle.x), HALL.east - 0.4, at);
      if (before) {
        trouble.most('goes too fast', middle.distanceTo(before.owl.middle) / Math.max(1 / 30, at - before.at), 4.4, at);
        trouble.most('tips over too fast', Math.abs(lean - before.owl.lean), 0.3, at);
        trouble.most('turns its head too fast', Math.abs(around(look[0] - before.owl.look[0])), 1.1, at);
        trouble.most('turns around too fast', Math.abs(around(now.owl.turn - before.owl.turn)), 0.4, at);
        trouble.most('opens its wings too fast', Math.abs(now.owl.spread - before.owl.spread), 0.35, at);
      }
      before = now;
    });
    expect(Object.fromEntries(trouble.all)).toEqual({});
    expect(sat.size).toBeGreaterThan(3);
  }, 20_000);

  it('there is a way through the air from every place an owl can sit to every other one', () => {
    const at = PERCHES.map(({ at: [x, y, z] }) => new Vector3(x, y + SITS, z));
    const ways = PERCHES.flatMap((a, i) => PERCHES.flatMap((b, k) => (i === k ? [] : [{ name: `${a.id} to ${b.id}`, way: flight(at[i]!, at[k]!) }])));
    expect(ways.filter((w) => !w.way).map((w) => w.name)).toEqual([]);
    for (const { name, way } of ways) expect(way!.long, name).toBeLessThan(15);
  });

  it('they come to where a phone can see them', () => {
    const here = house(390, 844);
    let [inside, all] = [0, 0];
    let last = 0;
    live(4, MINUTES * 60, here, ({ at, cat: { middle } }) => {
      here.casa.quiet = Math.min(here.casa.quiet, 30);
      const [x, y] = here.casa.window(middle.clone().setY(0.2))!;
      all += at - last;
      if (x! > 0 && x! < 390 && y! < 844) inside += at - last;
      last = at;
    });
    expect(inside / all).toBeGreaterThan(0.9);
  });

  it.each([['phone', 390, 844], ['small phone', 320, 568], ['phone on its side', 844, 390]] as const)('the cat never settles where somebody would touch it instead of a door, on a %s', (_, width, height) => {
    const here = house(width, height);
    const others = Object.entries(OTHERS).flatMap(([id, one]) => {
      const it = here.casa.outline(one);
      return it ? [{ id, x: it.x + it.w / 2, y: it.y + it.h / 2 }] : [];
    });
    expect(others.length).toBeGreaterThan(2);
    const box = new Box3();
    const over: string[] = [];
    let last = new Vector3();
    let since = 0;
    // Most visits are short, and with less movement the cat stays where it is.
    for (let seed = 0; seed < 300; seed++) {
      live(seed, seed ? 0.1 : MINUTES * 60, here, ({ at, cat: { body, middle } }) => {
        here.casa.quiet = Math.min(here.casa.quiet, 30);
        if (!last.equals(middle)) [last, since] = [middle, at];
        // It may walk by.
        if (at && at - since < 1) return;
        const it = here.casa.outline(box.setFromPoints([body.hip, body.chest, body.head, ...body.paws]))!;
        for (const { id, x, y } of others) if (Math.abs(it.x + it.w / 2 - x) < Math.max(48, it.w) / 2 && Math.abs(it.y + it.h / 2 - y) < Math.max(48, it.h) / 2) over.push(`${id}: visit ${seed}, after ${at.toFixed(1)} s`);
      });
    }
    expect(over).toEqual([]);
  }, 20_000);

  it('goes on while somebody is somewhere else, and while nobody is there at all', () => {
    const here = house(1440, 900);
    let pictures = 0;
    live(5, MINUTES * 60, here, () => pictures++, (at) => {
      here.casa.here = at > 200 && at < 500 ? 'rules' : '';
    });
    // Everybody is asleep most of the time.
    expect(pictures).toBeGreaterThan(300);
    expect(pictures).toBeLessThan(MINUTES * 60 * 30 * 0.5);
  });

  it('has a light for every place an animal can be', () => {
    for (let i = 0; i < GROUND.columns * GROUND.rows; i++) expect(probe(`ground ${i}` as 'ground 0').flat().every(Number.isFinite)).toBe(true);
    for (const { id } of PERCHES) expect(probe(`perch ${id}` as 'perch sign').flat().every(Number.isFinite)).toBe(true);
  });
});
