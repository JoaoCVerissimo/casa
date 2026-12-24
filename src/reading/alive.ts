import * as THREE from 'three';
import type { Light, Rgb } from '../casa/light';
import type { Thing } from '../casa/room';
import { SCREEN } from '../casa/screen';
import { Shared } from '../casa/shared';
import { town } from '../casa/view';
import { FIRE, HEARTH, ROOM, WINDOW } from './plan';

/**
 * What never stands still up here: the fire, and the rain at the window. Both are made of noise, and both of them are
 * one shader, because everybody has to wait for each one.
 */
const SORTS = { flame: 0, coal: 1, dance: 2, rain: 3 } as const;
/** How many pictures a second are enough for them. */
const RATE = 24;

const TEXT = {
  vertexShader: /* glsl */ `
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
in vec3 position, normal;
in vec2 uv;
out vec3 vWorld, vFace;
out vec2 vAt;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.);
  vWorld = p.xyz;
  vFace = mat3(modelMatrix) * normal;
  vAt = uv;
  gl_Position = projectionMatrix * viewMatrix * p;
}`,
  fragmentShader: /* glsl */ `
precision highp float;
precision highp int;
uniform vec3 cameraPosition;
uniform int uSort;
uniform float uTime, uSeed, uNight;
uniform vec3 uFog, uWalls;
uniform sampler2D uTown;
in vec3 vWorld, vFace;
in vec2 vAt;
layout(location = 0) out vec4 made;
${SCREEN}
float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(chance(i), chance(i + vec2(1., 0.)), f.x), mix(chance(i + vec2(0., 1.)), chance(i + vec2(1.)), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .54 + noise(p * 2.07 + 7.3) * .28 + noise(p * 4.21 + 1.7) * .18; }

/** One sheet of flames: 1 where it is hottest. They all rise, sway more the higher they get, and tear at the tips. */
float flames(vec2 p, float t, float seed) {
  float sway = cloud(vec2(p.x * 1.5 + seed * 3.1, p.y * 1.7 - t * 1.25)) - .5;
  float x = p.x + sway * (.1 + .85 * p.y);
  // How high they reach right here. Every tongue comes and goes at its own pace.
  float a = noise(vec2(x * 2.3 + seed * 5.7, t * .62 + seed)), b = noise(vec2(x * 4.9 - seed * 2.3, t * 1.15));
  float high = (.3 + .6 * smoothstep(.2, .78, a) + .2 * b) * (1. - pow(abs(x) * 1.02, 3.));
  float up = p.y / max(high, .02);
  float heat = 1. - smoothstep(0., 1., up);
  float torn = cloud(vec2(x * 4.6 + seed * 9.1, p.y * 2.9 - t * 2.3));
  return clamp(heat * 1.18 - (torn - .2) * .72 * smoothstep(.05, .9, up), 0., 1.) * smoothstep(1., .82, abs(p.x));
}
vec3 burning(float heat) {
  return vec3(1.55, .3, .035) * smoothstep(.03, .42, heat) + vec3(.95, .72, .12) * smoothstep(.28, .72, heat) + vec3(.35, .5, .42) * smoothstep(.62, 1., heat);
}

/** Drops that run down the glass. Gives back which way the light is bent, how wet it is here, and how clear the glass was wiped. */
vec4 running(vec2 p, float t, float wide, float seed) {
  float column = floor(p.x / wide), own = chance(vec2(column, seed));
  // Nothing on a window runs down straight.
  float bend = (chance(vec2(column, seed + 3.)) - .5) * .4 + .13 * sin(p.y * 17. + own * 40.) + .06 * sin(p.y * 43. + own * 90.);
  float x = (fract(p.x / wide) - .5 - bend) * wide;
  float span = .3 + .5 * chance(vec2(column, seed + 5.));
  // It stops, and goes on when it has grown heavy enough.
  float gone = t * (.035 + .07 * own), y = p.y + gone + .028 * sin(gone * 38. + own * 9.) + own * 7.;
  float which = floor(y / span), after = fract(y / span) * span, r = wide * (.13 + .13 * chance(vec2(column, which)));
  vec2 d = vec2(x, after - r * 1.6);
  d.y *= d.y > 0. ? .62 : 1.;
  float drop = smoothstep(r, r * .72, length(d));
  float trail = smoothstep(r * .8, r * .3, abs(x)) * step(r, after) * (1. - after / span);
  // It leaves some of itself behind.
  float bead = .019, row = floor(p.y / bead), size = r * (.16 + .34 * chance(vec2(row, column))) * (1. - after / span);
  vec2 e = vec2(x - (chance(vec2(column, row)) - .5) * r * .5, (fract(p.y / bead) - .5) * bead);
  float left = smoothstep(size, size * .6, length(e)) * step(r * 2., after);
  return vec4(drop > left ? d / r * drop : e / max(size, .001) * left, max(drop, left), trail);
}
/** Drops that only sit there, until they are gone. */
vec3 resting(vec2 p, float t, float cell, float seed) {
  vec2 c = floor(p / cell);
  float own = chance(c + seed), age = fract(t * (.05 + .05 * own) + own * 7.);
  vec2 d = (fract(p / cell) - .5 - (vec2(chance(c + 1.7 + seed), chance(c + 4.1 + seed)) - .5) * .56) * cell;
  float r = cell * (.09 + .2 * chance(c + 9.3 + seed)) * smoothstep(0., .1, age) * smoothstep(1., .72, age);
  return vec3(d / max(r, .0005), smoothstep(r, r * .7, length(d)) * step(.35, own));
}
/** What is out there, seen through the rain: the further away, the more of it there is in between. */
vec3 outside(vec2 at, float soft) {
  vec4 it = vec4(0.);
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472 + .4;
    it += textureLod(uTown, at + vec2(cos(a) * .5, sin(a)) * soft * .012, soft * 3.4);
  }
  it /= 6.;
  vec3 sky = uFog * (.72 + .5 * smoothstep(.3, .9, at.y));
  vec3 stone = it.b < .4 ? mix(vec3(1.3, 1.2, 1.05), vec3(.6, .56, .5), it.b * 2.5) : it.b < .75 ? vec3(.62, .66, .5) : vec3(1.1, .72, .5);
  vec3 c = mix(uWalls * stone * (.45 + .55 * it.r), sky, it.r > .97 ? 1. : pow(it.r, .8) * .93);
  return c + vec3(1.7, .86, .3) * it.g * uNight * 2.6;
}
vec3 rain() {
  vec2 p = vec2(vWorld.x, vWorld.y);
  float t = uTime;
  vec4 a = running(p, t, .062, 1.), b = running(p + .5, t * 1.12, .037, 2.);
  vec3 c = resting(p, t, .034, 3.), d = resting(p + .31, t, .019, 4.);
  float wet = max(max(a.z, b.z), max(c.z, d.z));
  vec2 bent = a.z > .02 ? a.xy : b.z > .02 ? b.xy : c.z > .02 ? c.xy * c.z : d.xy * d.z;
  float clear = max(max(a.w, b.w), wet);
  vec3 look = normalize(vWorld - cameraPosition);
  vec2 at = vec2(.44, .37) + look.xy / -look.z * vec2(.42, .84);
  // A drop is a small lens: everything in it stands on its head.
  vec3 seen = outside(at - bent * vec2(.09, .2), mix(1., .22, clear));
  // What falls outside, in front of the houses.
  float lines = 0.;
  for (int i = 0; i < 3; i++) {
    float k = float(i), wide = .017 - k * .004, lean = p.x + p.y * .07 + k * .13, col = floor(lean / wide);
    float y = p.y * (1.1 - k * .2) + t * (4.6 - k * .9) + chance(vec2(col, k)) * 9., cut = fract(y / .52);
    lines += smoothstep(.5, .12, abs(fract(lean / wide) - .5)) * step(.62, chance(vec2(col, floor(y / .52) + k * 31.))) * smoothstep(0., .05, cut) * smoothstep(.34, .1, cut) * (.6 - k * .14);
  }
  seen += (uFog * .55 + vec3(.035, .022, .01)) * lines * .34 * (1. - wet);
  // The rim of a drop is dark, and its upper left catches a bit of the room.
  float rim = dot(bent, bent);
  seen *= 1. - .5 * wet * smoothstep(.35, 1.1, rim);
  seen += (vec3(.5, .33, .16) * .22 + uFog * .3) * wet * smoothstep(.5, .1, length(bent - vec2(-.35, .4)));
  return seen;
}

void main() {
  vec3 c;
  if (uSort == ${SORTS.flame}) {
    float heat = flames(vec2(vAt.x * 2. - 1., vAt.y), uTime, uSeed);
    c = burning(heat) * .62;
    // Sparks, one now and then. They are as small as sparks are.
    vec2 p = vec2(vAt.x * 8. + .6 * sin(vAt.y * 8. + uTime * .7 + uSeed), vAt.y * 4. - uTime * 1.2), i = floor(p);
    float own = chance(i + uSeed);
    vec2 d = (fract(p) - .5 - (vec2(chance(i + 3.1), chance(i + 5.7)) - .5) * .6) * vec2(.082, .15);
    c += vec3(3.2, 1.3, .3) * step(.9, own) * smoothstep(.0042, .0016, length(d)) * smoothstep(1., .55, vAt.y);
  } else if (uSort == ${SORTS.coal}) {
    // Lumps with ash on them. What glows is below, and somebody breathes on it all the time.
    vec2 p = vWorld.xz * 34. + (cloud(vWorld.xz * 60.) - .5) * 1.1;
    float near = 9., next = 9., own = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 k = floor(p) + vec2(i, j), at = k + .5 + (vec2(chance(k), chance(k + 5.)) - .5) * .9;
      float far = length(p - at);
      if (far < near) { next = near; near = far; own = chance(k + 11.); } else next = min(next, far);
    }
    float crack = 1. - smoothstep(.02, .3, next - near), breath = .35 + .65 * cloud(vec2(vWorld.x * 9. + own * 3., uTime * .55 + vWorld.z * 7.));
    vec2 off = (vWorld.xz - vec2(${FIRE.x.toFixed(3)}, ${FIRE.z.toFixed(3)})) / vec2(${(FIRE.half * 0.98).toFixed(3)}, .125);
    float hot = smoothstep(1.02, .35, length(off));
    vec3 ash = mix(vec3(.05, .036, .03), vec3(.2, .16, .135), cloud(vWorld.xz * 130.) * step(.4, own));
    c = ash * (.35 + hot * .5) + (vec3(2.3, .5, .055) * crack + vec3(1.5, .23, .02) * smoothstep(.5, .95, own + breath * .3)) * hot * breath * 1.25;
  } else if (uSort == ${SORTS.dance}) {
    // Whatever is there gets lighter by this much.
    vec2 p = (vAt - .5) * 2.;
    float r = length(p * vec2(1., p.y < 0. ? 1. : 1.25));
    float a = noise(vec2(uTime * 3.1, .5)) * .6 + noise(vec2(uTime * 7.3, 4.5)) * .4;
    made = vec4(vec3(1., .74, .46) * a * .34 * pow(max(0., 1. - r), 1.6), 1.);
    return;
  } else c = rain();
  made = vec4(onScreen(c, true), 1.);
}`,
};

/** Something that is always on the move, and only has to be drawn again so many times a second. */
class Moving implements Thing {
  readonly handle = new THREE.Box3();
  readonly group = new THREE.Group();
  protected uniforms = {
    uTime: { value: 0 }, uNight: { value: 0 }, uTown: { value: null as THREE.Texture | null },
    uFog: { value: new THREE.Color() }, uWalls: { value: new THREE.Color() },
  };
  private last = -1;

  constructor(readonly id: string, private box: THREE.Box3, private seen: () => boolean, private still: boolean) {}

  protected add(shape: THREE.BufferGeometry, sort: keyof typeof SORTS, seed: number, more: THREE.MaterialParameters = {}): THREE.Mesh {
    const it = new THREE.Mesh(shape, new Shared(TEXT, { ...this.uniforms, uSort: { value: SORTS[sort] }, uSeed: { value: seed } }, more));
    this.group.add(it);
    return it;
  }

  update(seconds: number): boolean | number | THREE.Box3 {
    if (this.still || !this.seen()) return false;
    const tick = Math.floor(seconds * RATE);
    if (tick === this.last) return (tick + 1) / RATE - seconds;
    this.last = tick;
    // It starts over once an hour. Nobody will notice, and numbers that get too large are not exact any more.
    this.uniforms.uTime.value = (tick % (RATE * 3600)) / RATE + 20;
    return this.box;
  }
}

const boxed = (x: number, y: number, z: number, wide: number, high: number, deep: number) => new THREE.Box3(new THREE.Vector3(x - wide, y - high, z - deep), new THREE.Vector3(x + wide, y + high, z + deep));

export class Fire extends Moving {
  constructor(seen: () => boolean, still: boolean) {
    const { x, low, z, half, high } = FIRE;
    // The light dances on everything around it, down to the rug.
    const [reach, up] = [1.25, 0.42];
    super('reading/fire', boxed(x, up, HEARTH.face, reach, reach, 0.02), seen, still);
    const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.add(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(half * 0.98, 0.055, 0.125).translate(x, HEARTH.low - 0.002, z), 'coal', 0);
    for (const [dz, wide, tall, seed, dx] of [[-0.09, 1, 1, 1.3, 0], [0.012, 0.92, 0.84, 5.1, 0.03], [0.085, 0.78, 0.55, 8.7, -0.04]] as const)
      this.add(new THREE.PlaneGeometry(half * 2 * wide, high * tall).translate(x + dx, low - 0.03 + (high * tall) / 2, z + dz), 'flame', seed, light);
    const dance = this.add(new THREE.PlaneGeometry(reach * 2, reach * 2).translate(x, up, HEARTH.face + 0.01), 'dance', 0, {
      transparent: true, depthWrite: false, depthTest: false,
      // What is there already, times what comes from here, on top of itself.
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
    });
    dance.renderOrder = 10;
  }
}

export class Rain extends Moving {
  constructor(seen: () => boolean, still: boolean) {
    const { x, half, sill, top, deep } = WINDOW;
    const at = [x, (sill + top) / 2, ROOM.north - deep + 0.03] as const;
    super('reading/rain', boxed(...at, half, (top - sill) / 2, 0.01), seen, still);
    this.uniforms.uTown.value = town();
    this.add(new THREE.PlaneGeometry(half * 2, top - sill).translate(...at), 'rain', 0);
  }

  light({ sky, night }: Light): void {
    const grey = (sky[0] + sky[1] + sky[2]) / 3;
    // At night, clouds are not blue. They have the colour of all the lamps below them.
    const own = 0.45 * (1 - night * 0.85);
    const mix = (tint: Rgb, much: number) => sky.map((v, i) => (v * own + grey * (1 - own)) * tint[i]! * much) as Rgb;
    this.uniforms.uFog.value.setRGB(...mix([0.84 + 0.24 * night, 0.98 - 0.04 * night, 1.1 - 0.18 * night], 0.56));
    this.uniforms.uWalls.value.setRGB(...mix([1.05, 1, 0.92], 0.3));
    this.uniforms.uNight.value = night;
  }
}
