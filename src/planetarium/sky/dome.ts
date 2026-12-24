import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { SCREEN } from '../../casa/screen';
import { Shared } from '../../casa/shared';
import { bring } from '../../lib/bring';
import { moonFace, skyline, TALL } from '../patterns';
import { DOME, MIDDLE } from '../plan';
import { Traces } from '../traces';
import { colourOf, figures, stars } from './catalogue';
import { type Ground, LISBON, moonAt, type Seen, skyIn, turnedBy, wanderers, type Wanderer, type Xyz } from './heaven';
import milkyWayUrl from './milkyway.webp?url';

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
/** Towards the sun, how much of the day is left, how bright the Milky Way is, and how much light the room throws up there. */
uniform vec3 uSun;
uniform float uDusk, uMilk, uLamps;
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
  c += vec3(.05, .062, .088) * milk * milk * 1.7 * uMilk;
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
const at = ([x, y, z]: readonly number[], r: number): Xyz => [x! * r, y! * r, z! * r];

/** How wide a star is on the dome, in pixels, and how much of it shows. */
export function sizeOf(mag: number): [wide: number, clear: number] {
  return [1.05 + 5.2 * 10 ** (-0.2 * (mag + 1.5)), Math.min(1, Math.max(0.16, 1.12 - Math.max(0, mag - 1.6) * 0.21))];
}

const PAINT: Record<Wanderer, [number, number, number]> = {
  sun: [1, 0.9, 0.66], moon: [1, 1, 1], mercury: [0.93, 0.86, 0.78], venus: [1, 0.98, 0.9], mars: [1, 0.55, 0.32],
  jupiter: [1, 0.93, 0.8], saturn: [1, 0.87, 0.6], uranus: [0.68, 0.93, 0.95], neptune: [0.5, 0.66, 1],
};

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
  readonly lines = new Traces(900, 'most');
  readonly wanderers = new Traces(24, 'add');
  readonly ecliptic = new Traces(120, 'most');
  private back: Shared;
  private numbers = { uSky: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3(0, -1, 0) }, uDusk: { value: 0 }, uMilk: { value: 1 }, uLamps: { value: 1 } };
  private moon: THREE.Mesh<THREE.PlaneGeometry, Bright>;
  private halo: THREE.Mesh<THREE.PlaneGeometry, Bright>;
  private face: { map: THREE.CanvasTexture; pen: CanvasRenderingContext2D; full: HTMLCanvasElement };
  private told = NaN;
  private planned = NaN;
  private ground: Ground = LISBON;

  constructor(small: boolean) {
    const { group, sky } = this;
    group.position.set(MIDDLE.x, DOME.y, MIDDLE.z);
    sky.matrixAutoUpdate = false;

    this.back = new Shared(TEXT, this.numbers, { side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(R, small ? 48 : 72, small ? 16 : 24, 0, Math.PI * 2, 0, Math.PI / 2 + 0.03), this.back);
    shell.frustumCulled = false;
    this.shell = shell;

    // Lisbon stands on the ledge around it.
    const far = 5.03;
    const high = far * Math.tan((TALL * Math.PI) / 180);
    const town = new THREE.Mesh(new THREE.CylinderGeometry(far, far, high, 160, 1, true, 0, Math.PI * 2).translate(0, high / 2 - 0.012, 0), new Bright({ map: skyline(), transparent: true, side: THREE.BackSide, depthWrite: false, print: true }));
    // The picture begins in the north and goes around by the east. A cylinder begins in the south, and goes by the east as well.
    const uv = town.geometry.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 - uv.getX(i));
    town.material.map!.wrapS = THREE.RepeatWrapping;
    town.renderOrder = 6;

    for (const lot of [this.stars, this.lines, this.wanderers, this.ecliptic]) {
      // They come up from behind the ledge.
      lot.knobs.uCut.value.set(0, DOME.y + 0.015, 0, -0.1);
      sky.add(lot.mesh);
    }
    this.lines.gap = 6;
    this.lines.mesh.renderOrder = 1;
    this.ecliptic.mesh.renderOrder = 1;
    this.stars.mesh.renderOrder = 2;
    this.wanderers.mesh.renderOrder = 3;
    for (const { lines, rank } of figures) for (const line of lines) this.lines.line(line.flatMap((p) => at(p, R - 0.06)), 3, [0.72, 0.62, 0.44, rank === 1 ? 0.46 : rank === 2 ? 0.34 : 0.24], 1.15);
    const tilt = (23.4393 * Math.PI) / 180;
    for (let i = 0; i < 120; i++) {
      const [a, b] = [i, i + 0.45].map((k) => (k / 120) * Math.PI * 2).map((l): Xyz => at([Math.cos(l), Math.sin(l) * Math.cos(tilt), Math.sin(l) * Math.sin(tilt)], R - 0.06));
      this.ecliptic.add(a!, b!, [0.85, 0.6, 0.3, 0.5], 1.2);
    }

    // The moon is drawn as it is: which part of it is lit changes all the time.
    const size = small ? 128 : 256;
    const full = Object.assign(document.createElement('canvas'), { width: size, height: size });
    moonFace(full.getContext('2d')!, size);
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    this.face = { map, pen: canvas.getContext('2d', { willReadFrequently: true })!, full };
    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(), new Bright({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, print: true }));
    this.moon.renderOrder = 5;
    this.moon.matrixAutoUpdate = false;
    const glow = document.createElement('canvas');
    glow.width = glow.height = 128;
    const g = glow.getContext('2d')!;
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, a] of [[0, 1], [0.1, 0.94], [0.16, 0.42], [0.32, 0.15], [0.6, 0.04], [1, 0]] as const) light.addColorStop(k, `rgb(255 255 255 / ${a})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(), new Bright({ map: new THREE.CanvasTexture(glow), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, print: true, color: '#ffdf9c' }));
    this.halo.renderOrder = 4;
    this.halo.matrixAutoUpdate = false;
    sky.add(this.halo, this.moon);
    group.add(shell, sky, town);
  }
  readonly shell: THREE.Mesh;

  /** Gets what has to be downloaded. */
  async ready(): Promise<void> {
    const [all, milk] = await Promise.all([
      stars(),
      bring(milkyWayUrl).then((r) => r.blob()).then((it) => createImageBitmap(it, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' })),
    ]);
    const map = new THREE.Texture(milk);
    Object.assign(map, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true });
    this.back.map = map;
    for (const { way, mag, hue } of all) {
      const [wide, clear] = sizeOf(mag);
      this.stars.add(at(way, R - 0.05), at(way, R - 0.05), [...colourOf(hue), clear], wide);
    }
  }

  /** How bright what is painted on it is, and how much light comes up from the room: both from 0 to 1. */
  set lamps(v: number) {
    this.numbers.uLamps.value = v;
  }

  /** Where a way through the sky leads to in the room. */
  into(way: readonly number[]): Xyz {
    return turnedBy(this.turn, way);
  }

  /** Sets the time, and the place on earth. True when something has changed. */
  set(ms: number, ground: Ground = LISBON): boolean {
    const moved = ground !== this.ground;
    if (!moved && Math.abs(ms - this.told) < 8000) return false;
    this.told = ms;
    this.ground = ground;
    this.turn = skyIn(ms, ground);
    this.numbers.uSky.value.fromArray(this.turn);
    this.sky.matrix.setFromMatrix3(this.numbers.uSky.value);
    this.sky.matrixWorldNeedsUpdate = true;
    // The ones that wander take their time. Even the moon needs an hour for as far as it is wide.
    if (moved || Math.abs(ms - this.planned) > 300_000 || Number.isNaN(this.planned)) {
      this.planned = ms;
      this.wander(ms, ground);
    }
    const sun = this.into(this.seen[0]!.way);
    this.numbers.uSun.value.set(...sun);
    const high = (Math.asin(sun[1]) * 180) / Math.PI;
    // Most of it is there right before the sun comes up. With the daylight turned off, less of it is left later on.
    this.numbers.uDusk.value = high < -2 ? Math.max(0, 1 + (high + 2) / 14) ** 1.6 : Math.max(0.16, 1 - (high + 2) / 12);
    return true;
  }

  private wander(ms: number, ground: Ground): void {
    const { wanderers: lot, moon, halo } = this;
    this.seen = wanderers(ms, ground);
    lot.many = 0;
    for (const { id, way, mag } of this.seen) {
      if (id === 'moon') continue;
      const p = at(way, R - 0.08);
      const [r, g, b] = PAINT[id];
      if (id === 'sun') {
        this.lies(halo, way, [0, 0, 1], 0.95);
        continue;
      }
      const [wide, clear] = sizeOf(mag);
      lot.add(p, p, [r, g, b, 0.16 * clear], wide * 3.1);
      lot.add(p, p, [r, g, b, clear], wide * 1.12);
    }
    const look = moonAt(ms);
    const { way } = this.seen[1]!;
    // More than twice as large as it is. Nobody believes how small it is when it is drawn the way it is.
    this.lies(moon, way, look.north, R * ((look.wide * Math.PI) / 180) * 2.4);
    this.phase(way, look.north, look.sun);
  }

  /** Puts something flat onto the dome, looking at whoever stands in the middle. */
  private lies(it: THREE.Mesh, way: Xyz, north: Xyz, size: number): void {
    const z = new THREE.Vector3(...way).negate();
    const y = new THREE.Vector3(...north).addScaledVector(z, -new THREE.Vector3(...north).dot(z)).normalize();
    const x = y.clone().cross(z);
    it.matrix.makeBasis(x.multiplyScalar(size), y.multiplyScalar(size), z).setPosition(...at(way, R - 0.1));
    it.matrixWorldNeedsUpdate = true;
  }

  /** Paints the dark part of the moon. */
  private phase(way: Xyz, north: Xyz, sun: Xyz): void {
    const { pen: g, full, map } = this.face;
    const size = full.width;
    const R = size / 2;
    const z = new THREE.Vector3(...way).negate();
    const y = new THREE.Vector3(...north).addScaledVector(z, -new THREE.Vector3(...north).dot(z)).normalize();
    const x = y.clone().cross(z);
    const s = new THREE.Vector3(...sun);
    const [a, b, c] = [s.dot(x), s.dot(y), s.dot(z)];
    g.clearRect(0, 0, size, size);
    g.save();
    g.translate(R, R);
    g.save();
    // A bit of light from the earth gets to the dark side as well.
    g.globalAlpha = 1;
    g.drawImage(full, -R, -R);
    // Turned so that the sun is on the right, the edge of the light is half an ellipse.
    g.rotate(-Math.atan2(b, a));
    g.beginPath();
    g.arc(0, 0, R + 1, Math.PI / 2, (Math.PI * 3) / 2);
    g.ellipse(0, 0, Math.abs(c) * (R + 1), R + 1, 0, -Math.PI / 2, Math.PI / 2, c > 0);
    g.closePath();
    g.filter = `blur(${size / 90}px)`;
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgb(10 14 24 / .93)';
    g.fill();
    g.restore();
    g.restore();
    map.needsUpdate = true;
  }
}
