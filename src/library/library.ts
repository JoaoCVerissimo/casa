import * as THREE from 'three';
import type { Light } from '../casa/light';
import { lettering, litBy, lookOf, sheetAt, shell, slab } from '../casa/shell';
import type { Box } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { person } from '../data/profile';
import { dice } from '../lib/dice';
import type { Sun } from '../lib/sun';
import { air, paper, probe } from './paper';
import { GALLERY, HALL, LAMP, LANDING, LEVEL, OCULUS, plan, rows, SET_BACK, type Row } from './plan';

/** Part of a shelf that has something real on it, in metres along the wall. */
export interface Taken {
  row: Row;
  from: number;
  to: number;
}

/** The walls, and the back of every shelf, seen wherever a book is missing. That is the darkest place there is. */
const walls = () => shell(plan, ['floor'], (quad) => {
  for (const r of rows) {
    const b = plan.boxes[r.box]!;
    const { axis, sign } = lookOf(r.wall.out);
    quad({ ...b, size: b.size.map((d, k) => (k === 1 ? r.clear : d)) as Box['size'], at: [b.at[0], r.foot + r.clear / 2, b.at[2]] },
      r.wall.out, (s, t) => sheetAt(plan, r.box, r.wall.out, s, t), r.clear > 0.5 ? 0.86 : 0.42, -sign * (b.size[axis]! / 2 - 0.002));
  }
});

/**
 * A book one unit big, standing on its own foot, its spine at the front and a little rounded.
 * `cover` leaves out the top and the bottom, so the pages show. `pages` is what goes inside.
 */
export function bookShape(columns = 1, bulge = 0, only: 'all' | 'cover' | 'pages' = 'all'): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const face = (corners: [number, number, number][], normals: [number, number, number][], uvs: [number, number][]) => {
    const first = position.length / 3;
    corners.forEach((p, i) => {
      position.push(...p);
      normal.push(...normals[i]!);
      uv.push(...uvs[i]!);
    });
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const flat = (n: [number, number, number]) => [n, n, n, n] as [number, number, number][];
  const round = (x: number) => -bulge * (x * 2) ** 2;
  const lean = (x: number): [number, number, number] => (columns > 1 ? [Math.sin(x * 1.25), 0, Math.cos(x * 1.25)] : [0, 0, 1]);
  const none: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  if (only !== 'pages') {
    for (let i = 0; i < columns; i++) {
      const a = i / columns - 0.5;
      const b = (i + 1) / columns - 0.5;
      face([[a, 0, round(a)], [b, 0, round(b)], [b, 1, round(b)], [a, 1, round(a)]], [lean(a), lean(b), lean(b), lean(a)], [[a + 0.5, 0], [b + 0.5, 0], [b + 0.5, 1], [a + 0.5, 1]]);
    }
    face([[-0.5, 0, -1], [-0.5, 0, -bulge], [-0.5, 1, -bulge], [-0.5, 1, -1]], flat([-1, 0, 0]), none);
    face([[0.5, 0, -bulge], [0.5, 0, -1], [0.5, 1, -1], [0.5, 1, -bulge]], flat([1, 0, 0]), none);
  }
  if (only !== 'cover') {
    const [x, y, z] = only === 'pages' ? [0.47, 0.988, -bulge - 0.004] : [0.5, 1, -bulge];
    face([[-x, y, z], [x, y, z], [x, y, -1], [-x, y, -1]], flat([0, 1, 0]), none);
    face([[-x, 0, -1], [x, 0, -1], [x, 0, z], [-x, 0, z]], flat([0, -1, 0]), none);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Which way a book on this wall looks. */
export const facing = (row: Row): number => ({ north: 0, west: Math.PI / 2, east: -Math.PI / 2 })[row.wall.id];

/** A book's share of the light on its shelf: a corner, and how far it reaches from there. */
export function shareOf(row: Row, from: number, to: number, high: number): [number, number, number, number] {
  const s = (a: number) => {
    const share = (a - row.from) / (row.to - row.from);
    return row.wall.id === 'west' ? 1 - share : share;
  };
  const [x0, y0] = sheetAt(plan, row.box, row.wall.out, s(from), 0);
  const [x1, y1] = sheetAt(plan, row.box, row.wall.out, s(to), Math.min(1, high / row.clear));
  return [x0, y0, x1 - x0, y1 - y0];
}

interface Blank {
  matrix: THREE.Matrix4;
  share: number[];
  tone: number;
  /** Somebody will see this one from close by. */
  near: boolean;
}

const THINNEST = 0.017;

/** Fills whatever is left of the shelves with books nobody has written yet. */
function blanks(taken: Taken[]): Blank[] {
  const random = dice(1913);
  const books: Blank[] = [];
  const turn = new THREE.Quaternion();
  const tip = new THREE.Quaternion();
  const upright = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(0, 0, 1);

  for (const row of rows) {
    const busy = taken.filter((t) => t.row === row);
    turn.setFromAxisAngle(upright, facing(row));
    const bay = row.wall.length / row.wall.bays;
    for (let n = Math.round(row.from / bay); n < Math.round(row.to / bay); n++) {
      let u = n * bay + 0.024;
      const end = (n + 1) * bay - 0.024;
      while (u < end - THINNEST) {
        // Books come in ones and in sets.
        const many = random() < 0.34 ? 3 + Math.floor(random() * 8) : 1;
        const wide = Math.min(THINNEST + random() ** 1.7 * 0.042, end - u - 0.0005);
        const high = 0.215 + random() * 0.13;
        const deep = 0.17 + random() * 0.09;
        const tone = 0.88 + random() * 0.12;
        for (let k = 0; k < many && u + wide < end; k++) {
          const next = busy.find((t) => u + wide > t.from && u < t.to);
          if (next) {
            u = next.to;
            break;
          }
          const out = -SET_BACK + (many > 1 ? 0.002 : 0.012) * (random() - 0.5);
          // Now and then there is a gap, and the last book before it leans into the space.
          const gap = random() < 0.012 && u + wide + 0.2 < end && !busy.some((t) => u + wide + 0.2 > t.from && u < t.to) ? 0.06 + random() * 0.09 : 0;
          const lean = gap ? -Math.asin(Math.min(0.32, gap / high)) * 0.9 : 0;
          tip.setFromAxisAngle(forward, lean);
          const at = row.wall.at(u + wide / 2 + (gap ? Math.cos(lean) * 0.002 : 0), row.foot, out);
          books.push({
            matrix: new THREE.Matrix4().compose(new THREE.Vector3(...at), turn.clone().multiply(tip), new THREE.Vector3(wide - 0.0012, high, deep)),
            share: shareOf(row, u, u + wide, high),
            tone: tone * (0.975 + random() * 0.05),
            near: busy.length > 0 || (row.wall.id === 'north' && row.level === 0 && u > 3.2 && u < 12.8),
          });
          u += wide + gap + random() * 0.0012;
        }
      }
    }
  }
  return books;
}

/** Hands and face, seen from the front. */
class Clock {
  readonly group = new THREE.Group();
  readonly box = new THREE.Box3();
  private hour: THREE.Mesh;
  private minute: THREE.Mesh;
  private second: THREE.Mesh;

  constructor(radius: number) {
    const lit = probe('clock');
    const face = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.93, 72), paper({
      probe: lit,
      map: lettering(512, 512, (g) => {
        g.fillStyle = '#fffdfa';
        g.fillRect(0, 0, 512, 512);
        g.fillStyle = '#14110f';
        g.translate(256, 256);
        for (let i = 0; i < 60; i++) {
          const long = i % 5 === 0;
          g.fillRect(long ? -7 : -2.5, -240, long ? 14 : 5, long ? 58 : 20);
          g.rotate(Math.PI / 30);
        }
      }),
    }));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.07, 72).rotateX(Math.PI / 2), paper({ probe: lit }));
    rim.castShadow = true;
    face.position.z = 0.037;
    face.receiveShadow = true;
    const hand = (long: number, wide: number, z: number, colour = '#14110f') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).translate(0, long * 0.36, 0), new THREE.MeshBasicMaterial({ color: colour }));
      m.position.z = z;
      return m;
    };
    this.hour = hand(radius * 0.72, radius * 0.1, 0.042);
    this.minute = hand(radius * 1.02, radius * 0.068, 0.045);
    this.second = hand(radius * 1.06, radius * 0.03, 0.048, '#c9222a');
    this.group.add(rim, face, this.hour, this.minute, this.second);
  }

  set(hours: number, ticking: boolean): void {
    this.hour.rotation.z = (-hours / 12) * Math.PI * 2;
    this.minute.rotation.z = -(hours % 1) * Math.PI * 2;
    this.second.rotation.z = -((hours * 60) % 1) * Math.PI * 2;
    this.second.visible = ticking;
  }
}

/** Where to stand to see all of it. Two things have to be in the picture at any size: a sliver of the sky, and the foot of the stairs. */
const EYE = 4;
const BACK = 14;
export const stand: Stand = {
  x: 0, eye: EYE, z: BACK,
  up: (HALL.top - EYE) / (BACK - OCULUS.z + OCULUS.r),
  down: EYE / (BACK - LANDING.south - 4.5),
  far: BACK - HALL.north,
  half: HALL.east + 0.2,
};

export class Library {
  readonly scene = new THREE.Scene();
  readonly clock = new Clock(0.37);
  /** The name on the edge of the first gallery: ink by day, light by night. */
  private name = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  private sun = new THREE.DirectionalLight('#ffffff', 1);
  private above = new THREE.MeshBasicMaterial();
  private well = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  private shade: THREE.MeshLambertMaterial;
  private bulb = new THREE.MeshBasicMaterial();

  constructor(sheet: THREE.Texture, taken: Taken[], small: boolean) {
    air.uSheet.value = sheet;
    const { scene, sun } = this;
    const { boxes } = plan;

    const all = new THREE.Mesh(walls(), paper());
    all.castShadow = all.receiveShadow = true;
    scene.add(all);

    const floor = new THREE.Mesh(slab(plan, boxes.findIndex((b) => b.tag === 'floor')), paper({ floor: true }));
    floor.receiveShadow = true;
    scene.add(floor);

    // The roof, with a hole in it, and the sky above that.
    const roof = boxes.findIndex((b) => b.tag === 'roof');
    const plate = new THREE.Shape(([[HALL.west, HALL.north], [HALL.east, HALL.north], [HALL.east, HALL.south], [HALL.west, HALL.south]] as const).map(([x, z]) => new THREE.Vector2(x, z)));
    plate.holes.push(new THREE.Path().absarc(OCULUS.x, OCULUS.z, OCULUS.r, 0, Math.PI * 2));
    const ceiling = new THREE.Mesh(litBy(plan, roof, 'y', 0.9, new THREE.ShapeGeometry(plate, 64).rotateX(Math.PI / 2)), paper());
    ceiling.position.y = HALL.top;
    const well = new THREE.Mesh(new THREE.CylinderGeometry(OCULUS.r, OCULUS.r, 0.5, 96, 1, true), this.well);
    well.position.set(OCULUS.x, HALL.top + 0.25, OCULUS.z);
    const sky = new THREE.Mesh(new THREE.CircleGeometry(OCULUS.r, 96).rotateX(Math.PI / 2), this.above);
    sky.position.set(OCULUS.x, HALL.top + 0.5, OCULUS.z);
    scene.add(ceiling, well, sky);

    const filler = blanks(taken);
    const tone = new THREE.Color();
    for (const near of [false, true]) {
      const some = filler.filter((b) => b.near === near);
      const shape = near ? bookShape(5, 0.03) : bookShape();
      shape.setAttribute('sheet', new THREE.InstancedBufferAttribute(new Float32Array(some.flatMap((b) => b.share)), 4));
      const books = new THREE.InstancedMesh(shape, paper(), some.length);
      some.forEach((b, i) => {
        books.setMatrixAt(i, b.matrix);
        books.setColorAt(i, tone.setScalar(b.tone * 0.92));
      });
      books.castShadow = books.receiveShadow = true;
      books.frustumCulled = false;
      scene.add(books);
    }

    // The reading lamp.
    const card = paper({ probe: probe('lamp') });
    this.shade = paper({ probe: probe('lamp'), more: { side: THREE.DoubleSide } });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.17, 0.17, 40, 1, true), this.shade);
    shade.position.set(LAMP.x, LAMP.y, LAMP.z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 10), card);
    stem.position.set(LAMP.x, LAMP.y - 0.24, LAMP.z);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.105, 0.022, 40), card);
    foot.position.set(LAMP.x, LAMP.y - 0.459, LAMP.z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 14), this.bulb);
    bulb.position.set(LAMP.x, LAMP.y - 0.02, LAMP.z);
    for (const m of [shade, stem, foot]) m.castShadow = m.receiveShadow = true;
    scene.add(shade, stem, foot, bulb);

    const edge = HALL.north + GALLERY.deep + 0.012;
    this.clock.group.position.set(0, LEVEL * 2 + 0.36, edge + 0.03);
    this.clock.box.setFromCenterAndSize(this.clock.group.position, new THREE.Vector3(0.74, 0.74, 0));
    this.name.alphaMap = lettering(4096, 640, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 4096, 640);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = '500 520px "EB Garamond Variable", Garamond, serif';
      g.letterSpacing = '6px';
      g.fillText(person.name, 2048, 470);
    });
    const name = new THREE.Mesh(new THREE.PlaneGeometry(7.36, 1.15), this.name);
    name.position.set(0, LEVEL - GALLERY.thick + 0.575, edge);
    scene.add(this.clock.group, name);

    // The sun. Its shadow only has to cover the beam that comes through the roof.
    const reach = OCULUS.r + 0.25;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 42 });
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.autoUpdate = false;
    sun.castShadow = true;
    scene.add(sun, sun.target);
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    air.uSky.value.setRGB(...light.sky);
    air.uLamps.value.setRGB(...light.lamps);
    air.uDesk.value.setRGB(...light.desk);
    this.above.color.setRGB(...light.above);
    this.well.color.setRGB(...light.above).lerp(new THREE.Color(0.9, 0.9, 0.9).multiplyScalar(light.above[1]), 0.6);
    this.shade.emissive.setRGB(...light.desk).multiplyScalar(0.42);
    this.bulb.color.setRGB(...light.desk).multiplyScalar(2);
    this.name.color.set('#14110f').lerp(new THREE.Color(1.15, 0.92, 0.62), light.night > 0.5 ? 1 : 0);

    const flat = Math.cos(sun.height);
    const to = air.uSun.value.set(Math.sin(sun.from) * flat, Math.sin(sun.height), -Math.cos(sun.from) * flat);
    const power = Math.max(...light.sun);
    this.sun.visible = power > 0.001 && to.y > 0.01;
    this.sun.color.setRGB(...light.sun);
    this.sun.position.set(OCULUS.x, HALL.top, OCULUS.z).addScaledVector(to, 5);
    this.sun.target.position.set(OCULUS.x, HALL.top, OCULUS.z);
    this.sun.shadow.needsUpdate = true;

    // Where the middle of the beam lands, as far as the bounce is concerned.
    const reaches: [number, [number, number, number]][] = [
      [HALL.top / Math.max(1e-4, to.y), [0, 1, 0]],
      [to.z > 0 ? (OCULUS.z - HALL.north - 0.7) / to.z : 99, [0, 0, 1]],
      [to.x > 0 ? (OCULUS.x - HALL.west - 0.7) / to.x : 99, [1, 0, 0]],
      [to.x < 0 ? (HALL.east - 0.7 - OCULUS.x) / -to.x : 99, [-1, 0, 0]],
    ];
    const [far, [fx, fy, fz]] = reaches.reduce((a, b) => (b[0] < a[0] ? b : a));
    air.uPatch.value.set(OCULUS.x, HALL.top, OCULUS.z).addScaledVector(to, -far).addScaledVector(air.uPatchFace.value.set(fx, fy, fz), 0.4);
    air.uPatchGlow.value.setRGB(...light.sun).multiplyScalar(0.3 * Math.max(0, to.y) ** 0.5);
  }
}

