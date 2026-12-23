import * as THREE from 'three';
import { Door } from '../casa/door';
import { drawGrain } from '../casa/grain';
import type { Light } from '../casa/light';
import { Mirror } from '../casa/material';
import type { Stand } from '../casa/pose';
import type { Box } from '../casa/plan';
import { ball, turned } from '../casa/shapes';
import { carved, decal, lettering, litBy, lookOf, sheetAt, shell, slab, together } from '../casa/shell';
import { person } from '../data/profile';
import type { Sun } from '../lib/sun';
import { Clock } from './clock';
import { earth } from './earth';
import { ARMS, BALUSTER, balusters, CHANDELIERS, CLOCK, DOOR, DOORS, GALLERY, GLOBE, HALL, LAMPS, LANDING, OCULUS, plan, REACH, rows, TABLE } from './plan';
import { rug } from './rug';
import { bookShape, oldBooks, type Taken } from './shelving';
import { air, made, probe } from './stuff';

/** The room itself, and the back of every shelf, seen wherever a book is missing. That is the darkest place there is. */
const walls = () => shell(plan, ['floor'], (quad) => {
  for (const r of rows) {
    const b = plan.boxes[r.box]!;
    const { axis, sign } = lookOf(r.wall.out);
    quad({ ...b, size: b.size.map((d, k) => (k === 1 ? r.clear : d)) as Box['size'], at: [b.at[0], r.foot + r.clear / 2, b.at[2]] },
      r.wall.out, (s, t) => sheetAt(plan, r.box, r.wall.out, s, t), r.clear > 0.5 ? 0.8 : 0.4, -sign * (b.size[axis]! / 2 - 0.002));
  }
});

/** Where to stand to see all of it. Two things have to be in the picture at any size: a sliver of the sky, and the foot of the stairs. */
const EYE = 4;
const BACK = 14;
export const stand: Stand = {
  x: 0, eye: EYE, z: BACK,
  up: (HALL.top + 0.62 - EYE) / (BACK - OCULUS.z + OCULUS.r),
  down: EYE / (BACK - LANDING.south - 4.5),
  far: BACK - HALL.north,
  half: HALL.east + 0.2,
};

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);
const GLOW = lettering(128, 128, (g) => {
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [0.12, 0.55], [0.3, 0.2], [0.6, 0.05], [1, 0]] as const) glow.addColorStop(at, `rgb(255 255 255 / ${a})`);
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
});

/** A name in gold leaf on wood, between two carved branches: bright where it faces the light, dark below. */
function gilded(wide: number, high: number, text: string, size: number, spacing = 0): THREE.CanvasTexture {
  return lettering(wide, high, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `500 ${size}px "EB Garamond Variable", Garamond, serif`;
    g.letterSpacing = `${spacing}px`;
    const y = high * 0.5 + size * 0.31;
    const half = g.measureText(text).width / 2;
    const reach = wide / 2 - half - size * 0.62;
    const branch = new Path2D();
    // One stem that curls up at the end, with a leaf to either side every so often.
    const stem = (t: number) => [t * reach, Math.sin(t * 7.4) * size * 0.13 * (1 - t * 0.3)] as const;
    for (let i = 0; i < 9; i++) {
      const t = 0.05 + i * 0.105;
      const [a, b] = stem(t);
      const [c, d] = stem(t + 0.01);
      const way = Math.atan2(d - b, c - a);
      const long = size * (0.36 - i * 0.017);
      for (const s of [-1, 1]) {
        const at = (l: number, w: number): [number, number] => {
          const turn = way + s * 0.72;
          return [a + (Math.cos(turn) * l - Math.sin(turn) * w * s) * long, b + (Math.sin(turn) * l + Math.cos(turn) * w * s) * long];
        };
        branch.moveTo(a, b);
        branch.bezierCurveTo(...at(0.25, 0.3), ...at(0.7, 0.28), ...at(1, 0.02));
        branch.bezierCurveTo(...at(0.72, -0.06), ...at(0.3, -0.12), a, b);
      }
    }
    for (let i = 0; i <= 60; i++) {
      const [a, b] = stem(i / 60);
      const r = size * (0.02 + 0.012 * (1 - i / 60));
      branch.moveTo(a + r, b);
      branch.arc(a, b, r, 0, 7);
    }
    const [ex, ey] = stem(1);
    for (const [r, a] of [[0.07, 0], [0.045, 1.2], [0.045, -1.2]] as const) {
      branch.moveTo(ex + size * (Math.cos(a) * 0.09 + r), ey + size * Math.sin(a) * 0.09);
      branch.arc(ex + size * Math.cos(a) * 0.09, ey + size * Math.sin(a) * 0.09, size * r, 0, 7);
    }

    const edge = size * 0.016;
    const lay = (paint: string | CanvasGradient, dx: number, dy: number) => {
      g.fillStyle = paint;
      g.fillText(text, wide / 2 + spacing / 2 + dx, y + dy);
      for (const s of [-1, 1]) {
        g.save();
        g.translate(wide / 2 + s * (half + size * 0.34) + dx, high / 2 + dy);
        g.scale(s, 1);
        g.fill(branch);
        g.restore();
      }
    };
    g.filter = `blur(${edge * 1.6}px)`;
    lay('rgb(16 6 2 / .75)', edge * 0.6, edge * 2.4);
    g.filter = 'none';
    lay('#6f4313', edge * 0.5, edge);
    lay('#fff0b8', -edge * 0.4, -edge * 0.7);
    const gold = g.createLinearGradient(0, y - size * 0.75, 0, y + size * 0.2);
    for (const [at, c] of [[0, '#f0cd7c'], [0.45, '#d9a94e'], [0.55, '#c08c35'], [1, '#e2b75f']] as const) gold.addColorStop(at, c);
    lay(gold, 0, 0);
  });
}

/** Sunlight you can see, because there is dust in every library. It leans the way the sun does. */
class Beam {
  readonly mesh: THREE.Mesh;
  private to = { value: new THREE.Vector3(0, -1, 0) };
  private colour = { value: new THREE.Color(0, 0, 0) };

  constructor() {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTo: this.to, uColour: this.colour },
      vertexShader: `
uniform vec3 uTo;
varying vec3 vNormal, vEye;
varying float vDown;
void main() {
  vDown = position.y;
  vec3 at = vec3(position.x, 0., position.z) + uTo * position.y;
  // The outside of a leaning tube is square to its rim and to the way it leans.
  vNormal = normalize(cross(vec3(-position.z, 0., position.x), uTo));
  vec4 world = modelMatrix * vec4(at, 1.);
  vEye = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
      fragmentShader: `
uniform vec3 uColour;
varying vec3 vNormal, vEye;
varying float vDown;
void main() {
  // The middle is thicker than the edges, and all of it thins out on the way down.
  float thick = abs(dot(normalize(vNormal), normalize(vEye)));
  gl_FragColor = vec4(uColour * pow(thick, 1.7) * (1. - .62 * vDown) * smoothstep(0., .03, vDown), 1.);
}`,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
    });
    const tube = new THREE.CylinderGeometry(OCULUS.r - 0.05, OCULUS.r - 0.05, 1, 64, 12, true).translate(0, -0.5, 0).scale(1, -1, 1);
    this.mesh = new THREE.Mesh(tube, material);
    this.mesh.frustumCulled = false;
    this.mesh.position.set(OCULUS.x, HALL.top, OCULUS.z);
  }

  /** `sun` points to where the sun is. */
  set(sun: THREE.Vector3, colour: readonly [number, number, number]): void {
    this.mesh.visible = sun.y > 0.05 && Math.max(...colour) > 0.01;
    // Down to the floor, or as far as the walls.
    const far = Math.min(HALL.top / Math.max(0.05, sun.y), 14);
    this.to.value.copy(sun).multiplyScalar(-far);
    this.colour.value.setRGB(...colour).multiplyScalar(0.06);
  }
}

export class Library {
  readonly scene = new THREE.Scene();
  readonly clock = new Clock(CLOCK.r);
  readonly doors: Record<keyof typeof DOORS, Door>;
  private sun = new THREE.DirectionalLight('#ffffff', 1);
  private above = new THREE.MeshBasicMaterial();
  private well = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  private name: THREE.MeshLambertMaterial;
  private bulbs = new THREE.MeshBasicMaterial();
  private halos: THREE.SpriteMaterial[] = [];
  private shades: THREE.MeshLambertMaterial;
  private inside: THREE.MeshLambertMaterial;
  private bulb = new THREE.MeshBasicMaterial();
  private globe: THREE.Mesh;
  private beam = new Beam();
  private mirror = new Mirror(air, 0, 2.6, -0.5);
  /** The light has changed since anything polished last looked around. */
  private dull = true;

  constructor(private renderer: THREE.WebGLRenderer, sheet: THREE.Texture, taken: Taken[], private small: boolean) {
    air.uSheet.value = sheet;
    air.uGrain.value = drawGrain(renderer, small ? 512 : 1024);
    const { scene, sun } = this;
    const solid = <T extends THREE.Mesh>(m: T): T => {
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      return m;
    };

    solid(new THREE.Mesh(walls(), made()));
    solid(new THREE.Mesh(carved(plan), made({ lit: 'corners' })));

    const ground = boxOf('floor');
    const floor = solid(new THREE.Mesh(slab(plan, ground), made({ skin: 'oak', parquet: true })));
    floor.castShadow = false;
    const [wide, deep] = [6.7, 4.7];
    const carpet = solid(new THREE.Mesh(
      litBy(plan, ground, 'Y', 1, new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(TABLE.x - 0.25, 0.008, TABLE.z + 0.12)),
      made({ map: rug(wide, deep), colour: '#e3dccf' }),
    ));
    carpet.castShadow = false;

    // The ceiling, with a hole in it, and the sky above that.
    const roof = boxOf('roof');
    const plate = new THREE.Shape(([[HALL.west, HALL.north], [HALL.east, HALL.north], [HALL.east, HALL.south], [HALL.west, HALL.south]] as const).map(([x, z]) => new THREE.Vector2(x, z)));
    plate.holes.push(new THREE.Path().absarc(OCULUS.x, OCULUS.z, OCULUS.r + 0.1, 0, Math.PI * 2));
    const ceiling = new THREE.Mesh(litBy(plan, roof, 'y', 1, new THREE.ShapeGeometry(plate, 64).rotateX(Math.PI / 2)), made({ skin: 'plaster' }));
    ceiling.position.y = HALL.top;
    const sky = new THREE.Mesh(new THREE.CircleGeometry(OCULUS.r + 0.05, 72).rotateX(Math.PI / 2), this.above);
    sky.position.set(OCULUS.x, HALL.top + 0.22, OCULUS.z);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(OCULUS.r, OCULUS.r, 0.24, 72, 1, true), this.well);
    well.position.set(OCULUS.x, HALL.top + 0.12, OCULUS.z);
    scene.add(ceiling, sky, well, this.beam.mesh);

    this.turnedPosts();
    this.shelve(taken);

    // Lamps on the table: green glass over brass, the way banks and libraries had them.
    const shade = (r: number, side: THREE.Side) => {
      const half = new THREE.CylinderGeometry(r, r, 0.3, 28, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      half.scale(1, 1.08, 1);
      const ends = [-1, 1].map((s) => new THREE.CircleGeometry(r, 20, 0, Math.PI).scale(1, 1.08, 1).rotateY((s * Math.PI) / 2).translate(s * 0.15, 0, 0));
      const g = together([half, ...ends].map((p) => p.toNonIndexed()), [['position', 3], ['normal', 3], ['uv', 2]]);
      if (side === THREE.BackSide) return g;
      return g;
    };
    const lit = probe('lamp');
    this.shades = made({ skin: { colour: '#1c5a3a', grain: 'mottled', depth: 0.05, gloss: 0.85 }, lit });
    this.inside = made({ colour: '#e9efdf', lit, more: { side: THREE.BackSide } });
    for (const { x, y, z } of LAMPS) {
      for (const [r, m] of [[0.078, this.shades], [0.075, this.inside]] as const) {
        const it = solid(new THREE.Mesh(shade(r, m.side), m));
        it.position.set(x, y - 0.015, z + 0.03);
      }
      const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.12, 6, 12).rotateZ(Math.PI / 2), this.bulb);
      bulb.position.set(x, y + 0.012, z + 0.03);
      scene.add(bulb);
      this.halo(x, y - 0.06, z + 0.03, 0.9, 1);
    }

    // The globes of the chandeliers.
    const globes = CHANDELIERS.flatMap(({ x, y, z }) => Array.from({ length: ARMS }, (_, i) => {
      const a = ((i + 0.5) / ARMS) * Math.PI * 2;
      return [x + Math.cos(a) * REACH, y + 0.085, z + Math.sin(a) * REACH] as const;
    }));
    scene.add(new THREE.Mesh(together(globes.map(([x, y, z]) => ball(0.068, 18, 14).translate(x, y, z)), [['position', 3], ['normal', 3]]), this.bulbs));
    for (const [x, y, z] of globes) this.halo(x, y, z, 1.15, 0);

    // The globe, with land and sea on it.
    this.globe = solid(new THREE.Mesh(ball(GLOBE.r, 40, 28), made({ map: earth(), lit: probe('globe') })));
    this.globe.position.set(GLOBE.x, GLOBE.y, GLOBE.z);
    this.globe.rotation.set(0.32, -1.5, 0.18);

    // A name in gold leaf, and the time above it.
    const board = plan.boxes[boxOf('name')]!;
    const [w, h] = [7.5, 1.02];
    this.name = made({ map: gilded(4096, Math.round((4096 * h) / w), person.name, 416, 10), more: { transparent: true, depthWrite: false } });
    const share = [(1 - w / board.size[0]) / 2, (1 - h / board.size[1]) / 2] as const;
    scene.add(new THREE.Mesh(decal(plan, boxOf('name'), 'Z', [share[0], share[1], 1 - share[0], 1 - share[1]], 0.002), this.name));
    this.clock.group.position.set(0, CLOCK.y, HALL.north + GALLERY.deep + CLOCK.out - 0.028);
    this.clock.box.setFromCenterAndSize(this.clock.group.position, new THREE.Vector3(CLOCK.r * 2.2, CLOCK.r * 2.2, 0));
    scene.add(this.clock.group);

    // Two doors.
    const door = (x: number, hinge: 1 | -1, at: 'left' | 'right') => {
      const it = new Door(made, probe(at), { x, z: HALL.north - 0.06, wide: DOOR.wide, high: DOOR.high, hinge });
      scene.add(it.group);
      return it;
    };
    this.doors = { workshop: door(DOORS.workshop, -1, 'left'), gym: door(DOORS.gym, 1, 'right') };
    const dark = new THREE.MeshBasicMaterial({ color: '#1a100a' });
    for (const x of Object.values(DOORS)) {
      const behind = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.wide, DOOR.high), dark);
      behind.position.set(x, DOOR.high / 2, HALL.north - DOOR.deep);
      scene.add(behind);
    }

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

  /** What the eye adds around a light at night. `kind` 0 is a lamp overhead, 1 one on the table. */
  private halo(x: number, y: number, z: number, size: number, kind: 0 | 1): void {
    this.halos[kind] ??= new THREE.SpriteMaterial({ map: GLOW, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    const it = new THREE.Sprite(this.halos[kind]);
    it.position.set(x, y, z);
    it.scale.setScalar(size);
    this.scene.add(it);
  }

  /** The railing: hundreds of posts, turned on the same lathe. */
  private turnedPosts(): void {
    const shape = turned([[0.021, 0], [0.021, 0.05], [0.012, 0.075], [0.017, 0.1], [0.026, 0.19], [0.024, 0.28], [0.012, 0.44], [0.018, 0.5], [0.011, 0.53], [0.02, 0.63], [0.014, 0.7], [0.021, 0.73], [0.021, BALUSTER.high]], this.small ? 6 : 8);
    shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(balusters.map((b) => b.spot)), 1));
    const posts = new THREE.InstancedMesh(shape, made({ skin: 'walnut', lit: 'copy' }), balusters.length);
    const m = new THREE.Matrix4();
    balusters.forEach(({ at }, i) => posts.setMatrixAt(i, m.makeTranslation(...at)));
    posts.castShadow = posts.receiveShadow = true;
    posts.frustumCulled = false;
    this.scene.add(posts);
  }

  private shelve(taken: Taken[]): void {
    const all = oldBooks(taken);
    const tint = new THREE.Color();
    for (const near of [false, true]) {
      const some = all.filter((b) => b.near === near);
      const shape = near ? bookShape(5, 0.03) : bookShape();
      shape.setAttribute('sheet', new THREE.InstancedBufferAttribute(new Float32Array(some.flatMap((b) => b.share)), 4));
      shape.setAttribute('book', new THREE.InstancedBufferAttribute(new Float32Array(some.flatMap((b) => b.book)), 4));
      const books = new THREE.InstancedMesh(shape, made({ lit: 'books', bound: true }), some.length);
      some.forEach((b, i) => {
        books.setMatrixAt(i, b.matrix);
        books.setColorAt(i, tint.setRGB(...b.colour));
      });
      books.castShadow = books.receiveShadow = true;
      books.frustumCulled = false;
      this.scene.add(books);
    }
  }

  private polished = -1000;

  /** Lets everything polished see the room as it is now, though not on every frame of a day that flies by. */
  polish(): void {
    const now = performance.now();
    if (!this.dull || now - this.polished < 200) return;
    this.dull = false;
    this.polished = now;
    this.mirror.look(this.renderer, this.scene);
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, desk, night } = light;
    const l = air.uLight.value;
    l[0]!.setRGB(...sky);
    // Whatever has been to a wall comes back the colour of wood.
    l[1]!.setRGB(sky[0] * 0.6, sky[1] * 0.53, sky[2] * 0.45);
    l[2]!.setRGB(...lamps);
    l[3]!.setRGB(...desk);
    l[5]!.setRGB(lamps[0] * 0.52, lamps[1] * 0.47, lamps[2] * 0.4);
    this.above.color.setRGB(...light.above);
    this.well.color.setRGB(light.above[0] * 0.75 + 0.02, light.above[1] * 0.6 + 0.014, light.above[2] * 0.42 + 0.01);
    const on = Math.max(...lamps) / 2.6;
    this.bulbs.color.setRGB(0.62, 0.56, 0.46).multiplyScalar(0.25 + 0.75 * sky[1]).lerp(new THREE.Color(2.6, 1.95, 1.15), Math.min(1, on * 1.4));
    this.halos[0]!.color.setRGB(0.34, 0.2, 0.085).multiplyScalar(Math.min(1, on));
    this.halos[1]!.color.setRGB(0.2, 0.16, 0.075).multiplyScalar(Math.min(1, desk[0] / 3));
    this.shades.emissive.setRGB(0.012, 0.2, 0.07).multiplyScalar(desk[0] * 0.5);
    this.inside.emissive.setRGB(...desk).multiplyScalar(0.5);
    this.bulb.color.setRGB(...desk).multiplyScalar(1.6).addScalar(0.2);
    this.name.emissive.setRGB(0.1, 0.066, 0.024).multiplyScalar(0.5 + night * 1.2);

    const flat = Math.cos(sun.height);
    const to = air.uSun.value.set(Math.sin(sun.from) * flat, Math.sin(sun.height), -Math.cos(sun.from) * flat);
    const power = Math.max(...light.sun);
    this.sun.visible = power > 0.001 && to.y > 0.01;
    this.sun.color.setRGB(...light.sun);
    this.sun.position.set(OCULUS.x, HALL.top, OCULUS.z).addScaledVector(to, 5);
    this.sun.target.position.set(OCULUS.x, HALL.top, OCULUS.z);
    this.sun.shadow.needsUpdate = true;
    this.beam.set(to, light.sun);

    // Where the middle of the beam lands, as far as the bounce is concerned.
    const reaches: [number, [number, number, number]][] = [
      [HALL.top / Math.max(1e-4, to.y), [0, 1, 0]],
      [to.z > 0 ? (OCULUS.z - HALL.north - 0.7) / to.z : 99, [0, 0, 1]],
      [to.x > 0 ? (OCULUS.x - HALL.west - 0.7) / to.x : 99, [1, 0, 0]],
      [to.x < 0 ? (HALL.east - 0.7 - OCULUS.x) / -to.x : 99, [-1, 0, 0]],
    ];
    const [far, [fx, fy, fz]] = reaches.reduce((a, b) => (b[0] < a[0] ? b : a));
    air.uPatch.value.set(OCULUS.x, HALL.top, OCULUS.z).addScaledVector(to, -far).addScaledVector(air.uPatchFace.value.set(fx, fy, fz), 0.4);
    air.uPatchGlow.value.setRGB(light.sun[0], light.sun[1] * 0.72, light.sun[2] * 0.5).multiplyScalar(0.14 * Math.max(0, to.y) ** 0.5);
    this.dull = true;
  }

  /** After the graphics card has forgotten everything. */
  restore(): void {
    air.uGrain.value = drawGrain(this.renderer, this.small ? 512 : 1024);
    this.dull = true;
  }
}
