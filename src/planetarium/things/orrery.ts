import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { enamel } from '../../casa/gadget';
import { Glow } from '../../casa/glow';
import { Parts } from '../../casa/parts';
import { ball, turned } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import type { Course } from '../live/courses';
import { type Mission, moment, type World } from '../missions';
import type { Name } from '../names';
import { SUN, TABLE } from '../plan';
import { many } from '../../lib/numbers';
import type { Xyz } from '../sky/heaven';
import { ACROSS, moonFrom, orbitOf, type Planet, planetAt, PLANETS } from '../sky/orbits';
import { made, probe } from '../stuff';
import { type Rgba, Traces } from '../traces';
import { type Craft, craftOf } from './craft';

/** How high above the table the planets go around, in metres, and how far from its middle there is room for them. */
export const FLOAT = SUN[1] - TABLE.top;
export const REACH = TABLE.r - 0.05;

/** They look the way they do, but not as small as they would have to be: on this table, the earth would be a speck of dust. */
const LOOKS: Record<Planet, { r: number; skin: Skin; ring?: true; lean: number }> = {
  mercury: { r: 0.0085, skin: enamel('#8d8073', 0.3), lean: 0 },
  venus: { r: 0.0135, skin: enamel('#d8bd86', 0.4), lean: 0.05 },
  earth: { r: 0.0145, skin: enamel('#2f6390', 0.6), lean: 0.41 },
  mars: { r: 0.011, skin: enamel('#a9512f', 0.3), lean: 0.44 },
  jupiter: { r: 0.031, skin: enamel('#c9a37a', 0.4), lean: 0.05 },
  saturn: { r: 0.026, skin: enamel('#d5b683', 0.4), ring: true, lean: 0.44 },
  uranus: { r: 0.019, skin: enamel('#8fc0c2', 0.5), lean: 1.7 },
  neptune: { r: 0.0185, skin: enamel('#3f62a8', 0.5), lean: 0.49 },
};
/** Bands, for the ones that have some: where each of them begins and ends, from the south pole to the north pole. */
const BANDS: Partial<Record<Planet, [string, number, number][]>> = {
  jupiter: [['#8c5a3c', 0.14, 0.34], ['#8c5a3c', -0.36, -0.16], ['#a87a56', 0.52, 0.62], ['#a87a56', -0.7, -0.58]],
  saturn: [['#b4925e', 0.1, 0.28], ['#b4925e', -0.42, -0.24]],
  earth: [['#e8e8e2', 0.93, 1], ['#e8e8e2', -1, -0.93], ['#56703c', 0.35, 0.62], ['#8a7747', -0.3, 0.02]],
  mars: [['#e6ddd0', 0.95, 1]],
};
const NAMES: Record<Planet, string> = { mercury: 'Mercury', venus: 'Venus', earth: 'Earth', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune' };
const SUN_R = 0.034;

const RING: Rgba = [0.78, 0.6, 0.32, 0.62];
const PIN: Rgba = [0.62, 0.47, 0.24, 0.85];
const WAY: Rgba = [1, 0.66, 0.34, 1];
const FENCE: Rgba = [1, 0.7, 0.42, 0.24];
const GOAL: Rgba = [0.72, 0.78, 0.86, 0.5];
const DAY = 86_400_000;

/** Out to Jupiter, in astronomical units. That is what the table shows when nobody asks for anything else. */
const WIDE = 5.6;
/** With everybody on it, whatever is close to the sun gets more room than it should have, and whatever is far away gets less: a distance counts as this power of it. */
const CLOSE = 0.42;
/** Behind the earth: where the middle of the table is, and how far it reaches, in thousands of kilometres. */
const [OUT, AROUND] = [700, 1230];
/** Where the sun and the earth together hold on to whatever is there. */
const L2 = 1_500;
/** Around the earth, everything is as large as it should be. In thousands of kilometres. */
const BALLS = { earth: ACROSS.earth / 2000, moon: ACROSS.moon / 2000 } as const;

/** One of ours, with everything that belongs onto the table. */
export interface Flight {
  mission: Mission;
  course: Course;
  /** Small ones that it flies to, with a path of their own. */
  goals: { id: string; name: string; course: Course }[];
}

/** Where it is, seen from the middle of its world. Null once there is nothing left of it. */
export function whereIs({ mission, course, goals }: Flight, ms: number): Xyz | null {
  const { stays, beside, there, end, world } = mission;
  if (ms < course.from) return world ? [0, 0, 0] : planetAt('earth', ms);
  if (end && ms > moment(end)) return null;
  if (ms <= course.till) return course.at(ms);
  if (stays) return planetAt(stays, ms);
  const host = goals.find((g) => g.id === beside)?.course;
  if (!host) return course.at(ms);
  // Whatever was left of the way when somebody stopped writing it down gets shorter until it is there.
  const long = there ? moment(there) - course.till : 0;
  const left = long > 0 ? Math.max(0, 1 - (ms - course.till) / long) : 0;
  const [a, b, c] = [host.at(ms), course.at(ms), host.at(course.till)];
  return a.map((v, i) => v + (b[i]! - c[i]!) * left) as Xyz;
}
/** Whether anybody knows where it is at that moment. */
export const lost = ({ mission: { stays, beside, world }, course, goals }: Flight, ms: number): boolean =>
  !world && !stays && ms > (goals.find((g) => g.id === beside)?.course.till ?? course.till);

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** What stands on the table: the sun, whatever goes around it, and the way that one of our own took. Or the earth and the moon. */
export class Orrery {
  readonly group = new THREE.Group();
  /** Everything in here is measured in what the world is measured in, so that the table can show more or less of it. */
  private system = new THREE.Group();
  private orbits = new Traces(PLANETS.length * 160, 'over', { depthTest: true });
  private way = new Traces(6000, 'over', { depthTest: true });
  private fence = new Traces(700, 'over', { depthTest: true });
  private goals = new Traces(3000, 'over', { depthTest: true });
  /** What is measured in metres. */
  private pins = new Traces(90, 'over', { depthTest: true });
  private spots = new Traces(60, 'over', { depthTest: true });
  private balls = new Map<Planet, THREE.Mesh>();
  private moon: THREE.Mesh;
  private sun: THREE.Mesh<THREE.BufferGeometry, Bright>;
  private glow: Glow;
  private halo: THREE.Object3D;
  private crafts = new Map<Craft, THREE.Mesh>();
  private craft: THREE.Mesh | null = null;

  private flight: Flight | null = null;
  /** Everybody else. They are only there as long as nobody asks for one of them. */
  private others: readonly Flight[] = [];
  private world: World = 'sun';
  private near = Infinity;
  /** How far its path goes down and up, seen from the plane that everything goes around in. */
  private low = 0;
  private high = 0;
  /** How high above the plane something is, in metres. The picture has to be that much taller. */
  tall = 0;
  /** How far the table turns, so that whatever matters is not in front of everything else. */
  best = 0;
  /** How far the table reaches: right now, and where that is going. */
  private reach = WIDE;
  private goal = WIDE;
  /** How distances count: 1 is the way they are. Right now, and where that is going. */
  private power = CLOSE;
  private fair = CLOSE;
  /** The moment that somebody wants to see. Otherwise it is now. */
  private when: number | null = null;
  private now = 0;
  private drawn = NaN;
  private rings = new Map<Planet, { line: Xyz[]; far: number }>();
  private seen = '';
  private at = new Map<Planet, Xyz>();
  /** Where the one that matters is, in metres, and how high above the others. */
  readonly there = new THREE.Vector3();
  private list: Name[] = [];
  /** How much larger than usual somebody sees it. The models do not have to grow as much as the rest. */
  close = 1;

  constructor(private small: boolean) {
    const { group, system } = this;
    group.position.set(TABLE.x, TABLE.top + FLOAT, TABLE.z);
    group.add(system);
    this.glow = new Glow(group);
    [this.orbits, this.goals, this.fence, this.way].forEach((lot, i) => {
      lot.mesh.renderOrder = 1 + i;
      system.add(lot.mesh);
    });
    this.pins.mesh.renderOrder = 1;
    this.spots.mesh.renderOrder = 6;
    group.add(this.pins.mesh, this.spots.mesh);
    for (const lot of [this.orbits, this.goals, this.fence, this.way]) lot.knobs.uCut.value.set(TABLE.x, 0, TABLE.z, REACH + 0.03);
    this.way.knobs.uLater.value = 0.36;
    this.fence.knobs.uLater.value = 0;
    this.sun = new THREE.Mesh(ball(SUN_R, small ? 18 : 28, small ? 12 : 20), new Bright());
    group.add(this.sun);
    this.halo = this.glow.add([0, 0, 0], 0.42);
    const material = made({ lit: probe('table') });
    for (const id of PLANETS) {
      const { r, skin, ring: rings, lean } = LOOKS[id];
      const it = new Parts().add(ball(r, small ? 14 : 22, small ? 10 : 16), skin);
      for (const [colour, low, high] of BANDS[id] ?? []) {
        // A hair larger than the ball itself, and only from here to there.
        const [a, b] = [Math.asin(low), Math.asin(high)];
        const profile = Array.from({ length: 7 }, (_, i) => a + ((b - a) * i) / 6).map((t): [number, number] => [Math.cos(t) * r * 1.006, Math.sin(t) * r * 1.006]);
        it.add(turned(profile, small ? 14 : 22), enamel(colour, 0.4));
      }
      if (rings) for (const [from, to, colour] of [[1.3, 1.62, '#b99a68'], [1.68, 2.1, '#d3ba8a']] as const) for (const side of [1, -1]) it.add(new THREE.RingGeometry(r * from, r * to, 40).rotateX((-Math.PI / 2) * side), enamel(colour, 0.3));
      const mesh = it.mesh(material);
      mesh.rotation.z = lean;
      this.balls.set(id, mesh);
      group.add(mesh);
    }
    this.moon = new Parts().add(ball(1, small ? 14 : 22, small ? 10 : 16), enamel('#a39c90', 0.2)).mesh(material);
    group.add(this.moon);
    this.light(1);
  }

  /** From astronomical units, or thousands of kilometres, to metres on the table. The way north is up. */
  private put([x, y, z]: readonly [number, number, number], to = new THREE.Vector3()): THREE.Vector3 {
    const { system } = this;
    const k = this.squeezed(x, y, z);
    return to.set(x * k, z * k, -y * k).applyQuaternion(system.quaternion).multiplyScalar(system.scale.x).add(system.position);
  }
  /** How much further out it is on the table than it should be. */
  private squeezed(x: number, y: number, z: number): number {
    const far = Math.hypot(x, y, z);
    return this.power === 1 || far < 1e-6 ? 1 : (far / this.reach) ** (this.power - 1);
  }
  /** The same for a point of a line, which gets everything else done by the graphics card. */
  private bent([x, y, z]: readonly [number, number, number]): [number, number, number] {
    const k = this.squeezed(x, y, z);
    return [x * k, z * k, -y * k];
  }
  private bend(): void {
    PLANETS.forEach((id, k) => {
      const all = this.rings.get(id)!.line.map((p) => this.bent(p));
      for (let i = 0; i + 1 < all.length; i++) this.orbits.move(k * 160 + i, all[i]!, all[i + 1]!);
    });
  }

  /** Whether the sun is there, with the lamp in it. */
  get sunny(): boolean {
    return this.world === 'sun';
  }

  /** Turns the lamp in the sun up or down. */
  light(bright: number): void {
    this.sun.material.color.setRGB(2.8, 2.0, 1.02).multiplyScalar(0.3 + 0.7 * bright);
    this.glow.colour.setRGB(0.5, 0.31, 0.12).multiplyScalar(0.25 + 0.75 * bright);
  }

  /** Puts one of ours onto the table. Or all of them at once, as small dots with a tail. */
  show(flight: Flight | null, others: readonly Flight[] = []): void {
    const was = this.world;
    this.flight = flight;
    this.others = flight ? [] : others;
    const { mission, course, goals = [] } = flight ?? {};
    this.world = mission?.world ?? 'sun';
    const { way, fence, goals: lines } = this;
    way.many = fence.many = lines.many = 0;
    this.drawn = NaN;
    this.near = Infinity;
    this.low = this.high = 0;
    for (const it of this.crafts.values()) it.visible = false;
    this.craft = null;
    if (mission && course) {
      const day = (t: number) => (t - course.from) / DAY;
      const at = (t: number, it = course): [number, number, number, number] => {
        const [x, y, z] = it.at(t);
        return [x, z, -y, day(t)];
      };
      const all = course.moments(this.small ? 0.1 : 0.06);
      const [near, far] = course.reach();
      for (const it of [course, ...goals.map((g) => g.course)])
        for (const t of it.moments(0.2)) {
          const z = it.at(t)[2] * (mission.south ? -1 : 1);
          [this.low, this.high] = [Math.min(this.low, z), Math.max(this.high, z)];
        }
      this.near = near;
      const step = Math.max(1, Math.ceil(all.length / (way.most - 2)));
      way.line(all.filter((_, i) => i % step === 0 || i === all.length - 1).flatMap((t) => at(t)), 4, WAY, 2.6);
      const [back, ahead] = mission.trail ?? [1e9, 1e9];
      way.knobs.uAge.value.set(back, ahead);
      // Something that leaves the plane of the planets is easier to see with a line down to it every now and then.
      if (!mission.world) {
        let last: number[] | null = null;
        const [some, over] = mission.leaves ? [(course.till - course.from) / 90, 3] : [(course.till - course.from) / 120, far * 0.02];
        for (let t = course.from; t < course.till && fence.many < fence.most - 1; t += some) {
          const p = at(t);
          if (Math.abs(p[1]) < over || (last && Math.hypot(p[0] - last[0]!, p[2] - last[2]!) < far / 60)) continue;
          fence.add(p, [p[0], 0, p[2], p[3]], FENCE, 1);
          last = p;
        }
      }
      for (const { course: it } of goals) lines.line(it.moments(0.09).flatMap((t) => at(t, it).slice(0, 3)), 3, GOAL, 1.3);
      let model = this.crafts.get(mission.craft);
      if (!model) {
        model = craftOf(mission.craft, this.small);
        this.crafts.set(mission.craft, model);
        this.group.add(model);
      }
      this.craft = model;
      // How much the table has to show.
      const to = mission.stays ?? mission.aims;
      const there = Math.max(to ? Math.max(...orbitOf(to, course.till, 40).map((p) => Math.hypot(p[0], p[1]))) : 0, ...goals.map((g) => g.course.reach()[1]));
      this.goal = mission.world === 'behind' ? AROUND : (mission.leaves ? WIDE / 1.05 : Math.max(far, there)) * 1.05;
    } else this.goal = WIDE;
    this.fair = flight ? 1 : CLOSE;
    // From another world, it comes from far away.
    if (was !== this.world) {
      this.reach = this.goal * 2.6;
      this.power = this.fair;
    }
    this.system.rotation.x = mission?.south ? Math.PI : 0;
    this.system.updateMatrix();
    this.best = 0;
    // Whatever matters is on the right, and a bit closer than the middle. With everybody there, that is the earth.
    const p = !flight ? planetAt('earth', this.now) : mission!.leaves || mission!.world === 'earth' ? whereIs(flight, moment(mission!.best ?? mission!.stops.at(-1)![0])) : null;
    if (p) this.best = Math.atan2(mission?.south ? p[1] : -p[1], p[0]) - (flight ? 0.35 : 0.85);
    if (!flight) {
      way.knobs.uAge.value.set(1e9, 1e9);
      way.knobs.uNow.value = Infinity;
    }
    this.set(this.now);
  }

  /** Turns all of it around, as far as that. */
  turn(to: number): void {
    this.group.rotation.y = to;
    this.group.updateMatrixWorld();
  }

  /** Shows another moment. Null is now, and stays that way. */
  goTo(when: number | null): void {
    this.when = when;
    this.set(this.now);
  }

  /** Lets time pass: `now` is what time it is in the house. */
  set(now: number): void {
    this.now = now;
    this.place();
  }

  /** The table takes a moment to show more or less than before. True while it does. */
  update(dt: number, still: boolean): boolean {
    const off = Math.log(this.goal / this.reach);
    if (Math.abs(off) < 0.0015 && this.power === this.fair) return false;
    const k = still ? 1 : 1 - Math.exp(-dt * 4.5);
    this.reach *= Math.exp(off * k);
    if (this.power !== this.fair) {
      this.power += (this.fair - this.power) * k;
      if (Math.abs(this.fair - this.power) < 0.002) this.power = this.fair;
    }
    if (this.world === 'sun') this.bend();
    this.place();
    return true;
  }

  /** Everything goes where it is at that moment. */
  private place(): void {
    const { group, system, world, flight, others, list, pins, spots, way } = this;
    const ms = this.when ?? this.now;
    const p = flight && whereIs(flight, ms);
    // Whoever leaves for good needs more and more room.
    if (flight?.mission.leaves && p) {
      const goal = Math.max(WIDE, Math.hypot(p[0], p[1]) * 1.07);
      if (Math.abs(Math.log(this.reach / this.goal)) < 0.004) this.reach = goal;
      this.goal = goal;
    }
    const scale = REACH / this.reach;
    system.scale.setScalar(scale);
    // Nothing goes through the table. If something goes down that far, everything is higher up.
    const plane = Math.max(0, 0.03 - FLOAT - this.low * scale);
    system.position.set(world === 'behind' ? -OUT * scale : 0, plane, 0);
    pins.many = spots.many = 0;
    list.length = 0;
    const at = new THREE.Vector3();
    const pin = (to: THREE.Vector3, r: number, paint = PIN, wide = 1.4) => pins.add([to.x, -FLOAT + 0.001, to.z], [to.x, to.y - r, to.z], paint, wide);
    const name = (id: string, text: string, to: THREE.Vector3, rank: number, off: number, kind?: string) => list.push({ id, text, at: to.clone(), rank, off, ...(kind && { kind }) });

    // They get smaller when there is more to see, but not as much as they would have to.
    const size = world === 'sun' ? clamp((WIDE / this.reach) ** 0.35, 0.3, 1.2) : 1;
    this.sun.visible = this.halo.visible = world === 'sun';
    this.moon.visible = world !== 'sun';
    if (world !== 'sun') way.mesh.visible = this.fence.mesh.visible = true;
    for (const mesh of this.balls.values()) mesh.visible = false;
    if (world === 'sun') {
      if (Number.isNaN(this.drawn) || Math.abs(ms - this.drawn) > DAY * 3650) {
        this.drawn = ms;
        this.rings = new Map(PLANETS.map((id) => {
          const line = orbitOf(id, ms);
          return [id, { line, far: Math.max(...line.map((q) => Math.hypot(...q))) }];
        }));
        this.orbits.many = 0;
        for (const id of PLANETS) this.orbits.line(this.rings.get(id)!.line.flatMap((p) => this.bent(p)), 3, RING, 1.3);
        this.seen = '';
      }
      // Nobody has to see the ones that are too close to the sun, or not on the table any more.
      const fits = PLANETS.map((id) => {
        const far = this.rings.get(id)!.far;
        const there = far * scale * this.squeezed(far, 0, 0);
        return there > 0.024 && there < REACH * 1.5;
      });
      if (fits.join() !== this.seen) {
        this.seen = fits.join();
        PLANETS.forEach((_, k) => {
          for (let i = 0; i < 160; i++) this.orbits.tint(k * 160 + i, fits[k] ? RING : [0, 0, 0, 0]);
        });
      }
      PLANETS.forEach((id, k) => {
        const there = planetAt(id, ms);
        this.at.set(id, there);
        this.put(there, at);
        const mesh = this.balls.get(id)!;
        const far = Math.hypot(at.x, at.z);
        mesh.visible = fits[k]! && far < REACH + 0.01;
        if (!mesh.visible) return;
        mesh.position.copy(at);
        mesh.scale.setScalar(size);
        const r = LOOKS[id].r * size;
        // Every one of them stands on a pin.
        pin(at, r);
        name(id, NAMES[id], at, id === flight?.mission.stays ? 2 : id === 'earth' ? (flight ? 3 : 0) : 10 - k, r * (LOOKS[id].ring ? 2.1 : 1));
      });
      const r = Math.min(SUN_R * size, this.near * scale * 0.42);
      // Its path is only right once everything else is.
      way.mesh.visible = this.goals.mesh.visible = this.fence.mesh.visible = !flight || this.power > 0.985;
      this.sun.scale.setScalar(r / SUN_R);
      this.halo.scale.setScalar((r / SUN_R) * 0.42);
      this.sun.position.y = this.halo.position.y = plane;
      pins.add([0, -FLOAT + 0.001, 0], [0, plane - r, 0], PIN, 2);
    } else {
      const earth = this.balls.get('earth')!;
      this.put([0, 0, 0], at);
      earth.visible = true;
      earth.position.copy(at);
      const r = BALLS.earth * scale;
      earth.scale.setScalar(r / LOOKS.earth.r);
      pin(at, r, PIN, 2);
      name('earth', 'Earth', at, 3, r);
      if (Number.isNaN(this.drawn) || Math.abs(ms - this.drawn) > DAY * 3) {
        this.drawn = ms;
        // Once around, half of it before and half of it after.
        // Seen from the sun that takes two days longer, because the earth has moved on as well.
        const month = (world === 'behind' ? 29.53 : 27.32) * DAY;
        const line = Array.from({ length: 121 }, (_, i) => ms + ((i - 60) / 120) * month).map((t) => this.behind(moonFrom(t), t));
        this.orbits.many = 0;
        this.orbits.line(line.flatMap(([x, y, z]) => [x, z, -y]), 3, RING, 1.3);
        this.seen = '';
      }
      this.put(this.behind(moonFrom(ms), ms), at);
      this.moon.position.copy(at);
      const m = BALLS.moon * scale;
      this.moon.scale.setScalar(m);
      pin(at, m);
      name('moon', 'Moon', at, 4, m);
      if (world === 'behind') {
        this.put([L2, 0, 0], at);
        for (const [x, z] of [[1, 0], [0, 1]] as const) pins.add([at.x - x * 0.018, at.y, at.z - z * 0.018], [at.x + x * 0.018, at.y, at.z + z * 0.018], [0.8, 0.86, 0.95, 0.8], 1.2);
        name('l2', 'Nothing at all', at, 6, 0.02);
        name('sun', '← To the sun', at.set(-REACH * 0.8, plane, REACH * 0.45), 7, 0);
      }
    }
    flight?.goals.forEach(({ name: text, course }, i) => {
      this.put(course.at(ms), at);
      if (Math.hypot(at.x, at.z) > REACH) return;
      spots.add([...at], [...at], [0.86, 0.9, 0.96, 1], 7);
      name(`goal ${i}`, text, at, 1.5, 0.008);
    });
    if (this.craft) this.craft.visible = !!p;
    if (p && flight) {
      this.put(p, this.there);
      const { there, craft } = this;
      const big = 2.5 / this.close ** 0.38;
      spots.add([...there], [...there], WAY, 7);
      if (Math.abs(there.y - plane) > 0.02) pins.add([there.x, plane, there.z], [...there], [1, 0.72, 0.42, 0.6], 1.3);
      pin(at.copy(there).setY(Math.min(plane, there.y)), 0);
      this.tall = flight.mission.leaves ? there.y : plane + this.high * scale;
      // It hovers a bit above the place where it is, so that it does not end up inside of somebody it flies past.
      craft!.position.copy(there).y += 0.013 * big + 0.012;
      craft!.scale.setScalar(big);
      const ahead = flight.course.way(clamp(ms, flight.course.from, flight.course.till));
      if (world === 'sun' && flight.mission.craft === 'car') craft!.rotation.y = Math.atan2(ahead[1], ahead[0]) * (flight.mission.south ? -1 : 1);
      else craft!.rotation.set(0.34, 0.5, 0.1);
      name('craft', flight.mission.name, craft!.position, 0, 0.018 * big, 'main');
      way.knobs.uNow.value = this.fence.knobs.uNow.value = (ms - flight.course.from) / DAY;
    } else {
      this.there.set(0, plane, 0);
      this.tall = 0;
      if (flight) way.knobs.uNow.value = this.fence.knobs.uNow.value = 1e9;
    }
    if (!flight) way.many = 0;
    /** How many of them are already waiting above a planet. */
    const above = new Map<Planet, number>();
    for (const it of others) {
      const { mission, course } = it;
      const home = !!mission.world;
      const p = ms < course.from || lost(it, ms) ? null : home ? planetAt('earth', ms) : whereIs(it, ms);
      if (!p) continue;
      this.put(p, at);
      const far = Math.hypot(at.x, at.z);
      if (far > REACH) {
        // Somewhere outside. All that fits onto the table is which way to go. How far that is depends on how far it is to us.
        const metres = Math.hypot(p[0], p[1]) * REACH * (1 / this.reach) ** this.power;
        const [x, z] = [at.x / far, at.z / far];
        way.add([x * this.reach * 0.93, 0, z * this.reach * 0.93, 0], [x * this.reach * 1.02, 0, z * this.reach * 1.02, 0], WAY, 1.8);
        name(`ours ${mission.id}`, `${mission.name}, ${many(Math.round(metres), 'metre')} that way`, at.set(x * REACH, 0, z * REACH), 2, 0.012, 'ours');
        continue;
      }
      const host = home ? 'earth' : ms > course.till ? mission.stays : undefined;
      if (host) {
        const n = above.get(host) ?? 0;
        above.set(host, n + 1);
        at.y += LOOKS[host].r * size * 1.15 + 0.014 + n * 0.017;
      } else {
        // Where it was in the last few months.
        let last: Xyz | null = null;
        // Whoever is close to the sun turns faster.
        const n = Math.hypot(...p) < 0.8 ? 60 : 20;
        for (let k = n; k >= 0; k--) {
          const t = ms - (k / n) * 182 * DAY;
          if (t < course.from) continue;
          const there = this.bent(course.at(t));
          if (last) way.add(last, there, [1, 0.66, 0.34, 0.75 * (1 - k / n) ** 1.6], -1.9);
          last = there;
        }
        at.y = Math.max(at.y, 0.012 - FLOAT);
        if (Math.abs(at.y) > 0.02) pins.add([at.x, 0, at.z], [...at], [1, 0.72, 0.42, 0.4], 1);
      }
      spots.add([...at], [...at], [0.1, 0.05, 0.02, 0.9], 9);
      spots.add([...at], [...at], WAY, 6.2);
      name(`ours ${mission.id}`, mission.name, at, 1 + (host ? 0.5 : 0), 0.008, 'ours');
    }
    group.updateMatrixWorld();
  }

  /** With the sun always on the left, everything turns once a year. */
  private behind(p: Xyz, ms: number): Xyz {
    if (this.world !== 'behind') return p;
    const [x, y] = planetAt('earth', ms);
    const a = Math.atan2(y, x);
    return [p[0] * Math.cos(a) + p[1] * Math.sin(a), p[1] * Math.cos(a) - p[0] * Math.sin(a), p[2]];
  }

  /** What everything is called, and where in the room that is. */
  get names(): Name[] {
    return this.list.map((it) => ({ ...it, at: it.at.clone().applyMatrix4(this.group.matrixWorld) }));
  }
}
