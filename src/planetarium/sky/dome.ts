import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { SCREEN } from '../../casa/screen';
import { Shared } from '../../casa/shared';
import { bring } from '../../lib/bring';
import { hills, skyline, TALL } from '../patterns';
import { DOME, MIDDLE } from '../plan';
import { type Rgba, Traces } from '../traces';
import { colourOf, type Figure, figures, stars } from './catalogue';
import { type Ground, LISBON, moonAt, type Seen, skyIn, turnedBack, turnedBy, wanderers, type Wanderer, type Xyz } from './heaven';
import milkyWayUrl from './milkyway.webp?url';
import { axes, moonComes, MoonPicture, shadow } from './moon';

/** What is painted on the dome behind the stars: the dark, the Milky Way, and what is left of the day where the sun is. */
const TEXT = {
  vertexShader: /* glsl */ `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
out vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`,
  fragmentShader: /* glsl */ `
precision highp float;
uniform sampler2D uMap;
/** Turns the sky into the room. */
uniform mat3 uSky;
/** Towards the sun, how much of the day is left, how closely somebody looks, and how much light the room throws up there. */
uniform vec3 uSun;
uniform float uDusk, uNear, uLamps;
in vec3 vWay;
layout(location = 0) out vec4 made;
${SCREEN}
void main() {
  vec3 w = normalize(vWay);
  float up = max(w.y, 0.);
  vec3 c = mix(vec3(.0122, .0248, .064), vec3(.0034, .0074, .0235), smoothstep(0., .85, up));
  // The other way around, so this is where in the sky it is.
  vec3 e = w * uSky;
  float milk = textureLod(uMap, vec2(atan(e.y, e.x) * .159155 + .5, asin(clamp(e.z, -1., 1.)) * .31831 + .5), 0.).r;
  // Whoever stands in the dark for a while sees more of it.
  c += vec3(.05, .062, .088) * mix(milk * milk * 1.7, pow(milk, 1.25) * 1.9, uNear);
  // It is brightest right above where the sun is, and has no end to the sides.
  vec2 flatSun = normalize(uSun.xz + 1e-5);
  float side = dot(normalize(w.xz + 1e-5), flatSun) * .5 + .5;
  float low = exp(-up * 7.5);
  c += uDusk * low * mix(vec3(.05, .055, .11), mix(vec3(.62, .26, .1), vec3(.2, .13, .16), smoothstep(0., .2, up)), pow(side, 5.));
  c += vec3(.055, .032, .014) * exp(-up * 11.) * uLamps;
  made = vec4(onScreen(c, true), 1.);
  float grid = fract(sin(mod(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)), 3.141592653589793)) * 43758.5453);
  made.rgb += mix(vec3(.5, -.5, .5), vec3(-.5, .5, -.5), grid) / 255.;
}`,
};

const R = DOME.r;
/** How far the ledge around the dome reaches above the horizon, in metres. */
const LEDGE = 0.015;
const at = ([x, y, z]: readonly number[], r: number): Xyz => [x! * r, y! * r, z! * r];

/** The part of a square that has something above it: its corners, one after the other. `high` says how far above it is, anywhere on the square. */
export function trimmed(high: (x: number, y: number) => number): [x: number, y: number][] {
  const square = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;
  return square.flatMap(([x, y], i): [number, number][] => {
    const [u, v] = square[(i + 1) % 4]!;
    const [a, b] = [high(x, y), high(u, v)];
    const k = a / (a - b);
    return [...(a >= 0 ? [[x, y] as [number, number]] : []), ...(a * b < 0 ? [[x + (u - x) * k, y + (v - y) * k] as [number, number]] : [])];
  });
}
/** Something flat on the dome. Whatever is below the horizon has to go, or it would hang in front of the wall. */
class Flat {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, Bright>;
  private axes: Xyz[] = [];

  constructor(map: THREE.Texture, order: number, more: ConstructorParameters<typeof Bright>[0] = {}) {
    // A square with a corner missing has five of them.
    const shape = new THREE.BufferGeometry();
    for (const [name, each] of [['position', 3], ['uv', 2]] as const) shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(5 * each), each).setUsage(THREE.DynamicDrawUsage));
    shape.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
    this.mesh = new THREE.Mesh(shape, new Bright({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, print: true, ...more }));
    this.mesh.renderOrder = order;
    this.mesh.matrixAutoUpdate = this.mesh.frustumCulled = false;
  }

  /** Puts it there, looking at whoever stands in the middle. */
  put(way: Xyz, north: Xyz, size: number): void {
    const [x, y, z] = axes(way, north);
    this.axes = [at(x!, size), at(y!, size), at(way, R - 0.1)];
    const [a, b, c] = [this.axes[0]!, this.axes[1]!, z!].map((v) => new THREE.Vector3(...v)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    this.mesh.matrix.makeBasis(a, b, c).setPosition(...this.axes[2]!);
    this.mesh.matrixWorldNeedsUpdate = true;
  }
  /** The sky has turned. `up` says how high something is in the room, above the horizon. */
  trim(up: (it: Xyz) => number): void {
    const [a, b, c] = this.axes.map(up) as [number, number, number];
    const all = trimmed((x, y) => c + a * x + b * y);
    this.mesh.visible = all.length > 2;
    if (!this.mesh.visible) return;
    const { position, uv } = this.mesh.geometry.attributes as Record<'position' | 'uv', THREE.BufferAttribute>;
    all.forEach(([x, y], i) => {
      position.setXYZ(i, x, y, 0);
      uv.setXY(i, x + 0.5, y + 0.5);
    });
    position.needsUpdate = uv.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, (all.length - 2) * 3);
  }
}

/** How wide a star is on the dome, in pixels, and how much of it shows. Venus would be as large as the moon, so there is an end to it. */
export function sizeOf(mag: number): [wide: number, clear: number] {
  return [Math.min(8.5, 1.05 + 5.2 * 10 ** (-0.2 * (mag + 1.5))), Math.min(1, Math.max(0.16, 1.12 - Math.max(0, mag - 1.6) * 0.21))];
}

const PAINT: Record<Wanderer, [number, number, number]> = {
  sun: [1, 0.9, 0.66], moon: [1, 1, 1], mercury: [0.93, 0.86, 0.78], venus: [1, 0.98, 0.9], mars: [1, 0.55, 0.32],
  jupiter: [1, 0.93, 0.8], saturn: [1, 0.87, 0.6], uranus: [0.68, 0.93, 0.95], neptune: [0.5, 0.66, 1],
};

/** The colour of the lines between the stars, by how well known they are, and of those that somebody has picked. */
const LINE = (rank: number): Rgba => [0.72, 0.62, 0.44, rank === 1 ? 0.46 : rank === 2 ? 0.34 : 0.24];
const PICKED: Rgba = [1, 0.8, 0.48, 1];

/** The dome with the sky on it. It shows what is above Lisbon, or any other place, with the daylight turned off. */
export class Dome {
  readonly group = new THREE.Group();
  /** Everything in here turns around the pole star. */
  readonly sky = new THREE.Group();
  /** The nine numbers that turn the sky into the room. */
  turn: number[] = [];
  /** Where the ones that wander are, at the moment. */
  seen: Seen[] = [];
  /** The brightest of the light that belongs to something, and not to the sky behind it. */
  readonly stars = new Traces(5200, 'add');
  /** The bright ones have a glow around them, for whoever looks more closely. The planets always have one. */
  private glow = new Traces(240, 'add');
  private auras = new Traces(12, 'add');
  readonly lines = new Traces(900, 'most');
  readonly wanderers = new Traces(24, 'add');
  readonly ecliptic = new Traces(120, 'most');
  private back: Shared;
  private numbers = { uSky: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3(0, -1, 0) }, uDusk: { value: 0 }, uNear: { value: 0 }, uLamps: { value: 1 } };
  private moon: Flat;
  private halo: Flat;
  private face: MoonPicture;
  private told = NaN;
  private turned = NaN;
  private planned = NaN;
  private ground: Ground = LISBON;
  /** Which lines belong to which figure, and the one that somebody has picked. */
  private parts = new Map<Figure, [from: number, to: number]>();
  private lit: Figure | null = null;
  private town: THREE.Mesh<THREE.CylinderGeometry, Bright>;
  private views: { lisbon?: THREE.Texture; hills?: THREE.Texture } = {};

  constructor(small: boolean) {
    const { group, sky } = this;
    group.position.set(MIDDLE.x, DOME.y, MIDDLE.z);
    sky.matrixAutoUpdate = false;

    this.back = new Shared(TEXT, this.numbers, { side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(R, small ? 48 : 72, small ? 16 : 24, 0, Math.PI * 2, 0, Math.PI / 2 + 0.008), this.back);
    shell.frustumCulled = false;
    this.shell = shell;

    // Lisbon stands on the ledge around it.
    const far = 5.03;
    const high = far * Math.tan((TALL * Math.PI) / 180);
    this.views.lisbon = skyline();
    const town = (this.town = new THREE.Mesh(new THREE.CylinderGeometry(far, far, high, 160, 1, true, 0, Math.PI * 2).translate(0, high / 2 - 0.012, 0), new Bright({ map: this.views.lisbon, transparent: true, side: THREE.BackSide, depthWrite: false, print: true })));
    // The picture begins in the north and goes around by the east. A cylinder begins in the south, and goes by the east as well.
    const uv = town.geometry.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 - uv.getX(i));
    this.views.lisbon.wrapS = THREE.RepeatWrapping;
    town.renderOrder = 6;

    for (const lot of [this.stars, this.glow, this.auras, this.lines, this.wanderers, this.ecliptic]) {
      // They come up from behind the ledge.
      lot.knobs.uCut.value.set(0, DOME.y + LEDGE, 0, -0.1);
      sky.add(lot.mesh);
    }
    this.lines.gap = 6;
    this.lines.mesh.renderOrder = 1;
    this.ecliptic.mesh.renderOrder = 1;
    this.stars.mesh.renderOrder = this.glow.mesh.renderOrder = 2;
    this.glow.mesh.visible = false;
    this.wanderers.mesh.renderOrder = this.auras.mesh.renderOrder = 3;
    this.glow.knobs.uSoft.value = this.auras.knobs.uSoft.value = 2.6;
    for (const it of figures) {
      const from = this.lines.many;
      for (const line of it.lines) this.lines.line(line.flatMap((p) => at(p, R - 0.06)), 3, LINE(it.rank), 1.15);
      this.parts.set(it, [from, this.lines.many]);
    }
    const tilt = (23.4393 * Math.PI) / 180;
    for (let i = 0; i < 120; i++) {
      const [a, b] = [i, i + 0.45].map((k) => (k / 120) * Math.PI * 2).map((l): Xyz => at([Math.cos(l), Math.sin(l) * Math.cos(tilt), Math.sin(l) * Math.sin(tilt)], R - 0.06));
      this.ecliptic.add(a!, b!, [0.85, 0.6, 0.3, 0.5], 1.2);
    }

    // The moon is drawn as it is: which part of it is lit changes all the time.
    this.face = new MoonPicture(small ? 128 : 256);
    const map = new THREE.CanvasTexture(this.face.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    this.moon = new Flat(map, 5);
    const glow = document.createElement('canvas');
    glow.width = glow.height = 128;
    const g = glow.getContext('2d')!;
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, a] of [[0, 1], [0.1, 0.94], [0.16, 0.42], [0.32, 0.15], [0.6, 0.04], [1, 0]] as const) light.addColorStop(k, `rgb(255 255 255 / ${a})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
    this.halo = new Flat(new THREE.CanvasTexture(glow), 4, { blending: THREE.AdditiveBlending, color: '#ffdf9c' });
    sky.add(this.halo.mesh, this.moon.mesh);
    group.add(shell, sky, town);
  }
  readonly shell: THREE.Mesh;

  /** Gets what has to be downloaded. */
  async ready(): Promise<void> {
    const [all, milk] = await Promise.all([
      stars(),
      bring(milkyWayUrl).then((r) => r.blob()).then((it) => createImageBitmap(it, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' })),
      moonComes(),
    ]);
    // The moon has a face now, so it has to be drawn again.
    this.told = this.planned = NaN;
    const map = new THREE.Texture(milk);
    Object.assign(map, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true });
    this.back.map = map;
    for (const { way, mag, hue } of all) {
      const [wide, clear] = sizeOf(mag);
      const p = at(way, R - 0.05);
      this.stars.add(p, p, [...colourOf(hue), clear], wide);
      if (mag > 2.8) continue;
      this.glow.add(p, p, [...colourOf(hue), 0.6 * Math.min(1, 1.15 - Math.max(0, mag) * 0.3)], wide * 6);
    }
  }

  /** How closely somebody looks: 0 for whoever stands in the room, and 1 for whoever has come to see the sky. Then how much larger everything is. */
  look(share: number, thick = 1): void {
    this.numbers.uNear.value = share;
    this.glow.mesh.visible = share > 0;
    this.stars.thick = this.glow.thick = this.wanderers.thick = this.auras.thick = 1 + (1.3 * thick - 1) * share;
  }

  /** How bright what is painted on it is, and how much light comes up from the room: both from 0 to 1. */
  set lamps(v: number) {
    this.numbers.uLamps.value = v;
  }

  /** Lights up the lines of a figure, and only of that one. */
  pick(it: Figure | null): void {
    if (it === this.lit) return;
    for (const [one, paint] of [[this.lit, this.lit && LINE(this.lit.rank)], [it, PICKED]] as const) {
      const [from, to] = (one && this.parts.get(one)) ?? [0, 0];
      for (let i = from; i < to; i++) this.lines.tint(i, paint!);
    }
    this.lit = it;
  }

  /** Lisbon stands around it, or else only some hills. */
  private around({ lat, lon }: Ground): void {
    const home = lat === LISBON.lat && lon === LISBON.lon;
    if (!home && !this.views.hills) {
      this.views.hills = hills();
      this.views.hills.wrapS = THREE.RepeatWrapping;
    }
    this.town.material.map = (home ? this.views.lisbon : this.views.hills)!;
  }

  /** Where a way through the sky leads to in the room. */
  into(way: readonly number[]): Xyz {
    return turnedBy(this.turn, way);
  }

  /** And a way in the room, through the sky. */
  out(way: readonly number[]): Xyz {
    return turnedBack(this.turn, way);
  }

  /**
   * Sets the time, and the place on earth. True when something has changed. When a year goes by in a minute, nobody
   * wants to see all the days and nights of it: then the sky is turned the way it is at another time.
   */
  set(ms: number, ground: Ground = LISBON, turned = ms): boolean {
    const moved = ground.lat !== this.ground.lat || ground.lon !== this.ground.lon;
    if (!moved && Math.abs(ms - this.told) < 8000 && Math.abs(turned - this.turned) < 8000) return false;
    this.told = ms;
    this.turned = turned;
    if (moved) this.around(ground);
    this.ground = ground;
    this.turn = skyIn(turned, ground);
    this.numbers.uSky.value.fromArray(this.turn);
    this.sky.matrix.setFromMatrix3(this.numbers.uSky.value);
    this.sky.matrixWorldNeedsUpdate = true;
    // The ones that wander take their time. Even the moon needs an hour for as far as it is wide.
    if (moved || Math.abs(ms - this.planned) > 300_000 || Number.isNaN(this.planned)) {
      this.planned = ms;
      this.wander(ms, ground);
    }
    for (const it of [this.moon, this.halo]) it.trim((v) => this.into(v)[1] - LEDGE);
    const sun = this.into(this.seen[0]!.way);
    this.numbers.uSun.value.set(...sun);
    const high = (Math.asin(sun[1]) * 180) / Math.PI;
    // Most of it is there right before the sun comes up. With the daylight turned off, less of it is left later on.
    this.numbers.uDusk.value = high < -2 ? Math.max(0, 1 + (high + 2) / 14) ** 1.6 : Math.max(0.16, 1 - (high + 2) / 12);
    return true;
  }

  private wander(ms: number, ground: Ground): void {
    const { wanderers: lot, auras, moon, halo } = this;
    this.seen = wanderers(ms, ground);
    lot.many = auras.many = 0;
    for (const { id, way, mag } of this.seen) {
      if (id === 'moon') continue;
      const p = at(way, R - 0.08);
      const [r, g, b] = PAINT[id];
      if (id === 'sun') {
        halo.put(way, [0, 0, 1], 0.95);
        continue;
      }
      const [wide, clear] = sizeOf(mag);
      auras.add(p, p, [r, g, b, 0.5 * clear], wide * 5.6);
      lot.add(p, p, [r, g, b, clear], wide * 1.12);
    }
    const look = moonAt(ms);
    const { way } = this.seen[1]!;
    // More than twice as large as it is. Nobody believes how small it is when it is drawn the way it is.
    moon.put(way, look.north, R * ((look.wide * Math.PI) / 180) * 2.4);
    this.face.draw(way, look.north, look.sun, shadow(ms));
    moon.mesh.material.map!.needsUpdate = true;
  }
}
