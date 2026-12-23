import * as THREE from 'three';
import type { Also } from '../casa/lit';
import type { Made, Stuff } from '../casa/material';
import type { Around, Probe } from '../casa/probe';
import { CRATES, LAMP, SLEEVE, TABLE_LAMP } from './plan';
import { PLATTER } from './player/groove.ts';
import { made } from './stuff';

/**
 * Three things in this room do something with light that nothing else in the house does: a record, a sleeve between
 * two others, and the dots around the platter. That takes a shader of its own, and it is one for all three of them,
 * because everybody has to wait for each one.
 */
const SORTS = { vinyl: 0, card: 1, dots: 2 } as const;

/** How many dots there are in each row. Right at the right speed, the next one is where the last one was when the lamp lights up again. */
export const DOTS = { 33: 180, 45: 133 } as const;

const point = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;

const ALSO: Also = {
  passed: ['vec3 vAcross', 'vec3 vWarp', 'vec2 vShut'],
  wants: 'uniform float uOpen;',
  vertex: /* glsl */ `
  vAcross = mat3(modelMatrix) * vec3(position.x, 0., position.z);
  // No record is perfectly flat, and that is how you can see it turn.
  vWarp = mat3(modelMatrix) * vec3(.007, 0., .002);
  // How far down between two others, and how open it is there. If there are many, every one of them brings its own.
  vShut = vec2(${SLEEVE.toFixed(4)} - position.y, uOpen < 0. ? each : uOpen);`,
  helps: /* glsl */ `
uniform int uSpecial;
uniform sampler2D uGroove;
uniform vec3 uCentre;
uniform vec2 uLamp;
uniform vec4 uDots;
/** What one lamp does to the grooves. It reaches so far to each side, and is so thick. */
float wedge(vec3 p, vec3 look, vec3 up, vec3 across, vec3 lamp, float wide, float thick) {
  vec3 along = cross(up, across);
  float sum = 0.;
  for (int i = -3; i <= 3; i++) {
    vec3 l = lamp + vec3(float(i) * wide * .3, 0., 0.) - p;
    float far = length(l);
    l /= far;
    vec3 h = l - look;
    float off = dot(along, h), soft = .06 + thick / far;
    float lean = dot(normalize(h), across);
    sum += exp(-off * off / (soft * soft)) * exp(-lean * lean * 2.6) * max(0., dot(l, up)) / (far * far);
  }
  return sum / 7.;
}
/** The same lamp in something smooth: just a lamp. */
float lampIn(vec3 p, vec3 r, vec3 lamp, float wide, float thick) {
  vec3 q = p + r * max(0., (lamp.y - p.y) / max(r.y, .02)) - lamp;
  vec2 d = vec2(max(abs(q.x) - wide, 0.), q.z);
  return exp(-dot(d, d) / (thick * thick));
}
`,
  painted: /* glsl */ `
  vec3 lamp = vec3(0.);
  if (uSpecial == ${SORTS.dots}) {
    float around = atan(vWorld.x - uCentre.x, vWorld.z - uCentre.y) / 6.28318, up = vMap.y * 2.;
    bool top = up > 1.;
    float many = top ? ${DOTS[33].toFixed(1)} : ${DOTS[45].toFixed(1)}, turn = top ? uDots.x : uDots.y;
    float wide = 6.28318 * ${PLATTER.r.toFixed(4)} / many, high = uCentre.z * .5;
    vec2 p = vec2((fract(around * many + turn) - .5) * wide, (fract(up) - .5) * high);
    float apart = fwidth(p.y) + fwidth(vWorld.x) + fwidth(vWorld.z);
    float dot_ = calm(length(p), .0015, max(apart, 1e-5));
    // Without the lamp they are a blur as soon as it turns.
    vec3 toLamp = vec3(uLamp.x - vWorld.x, 0., uLamp.y - vWorld.z);
    float near = uDots.w * exp(-dot(toLamp, toLamp) * 900.);
    float seen = mix(dot_, .42, uDots.z * (1. - .85 * clamp(near * 2., 0., 1.)));
    paint *= mix(.5, 1.12, seen);
    lamp = vec3(1.9, .42, .1) * near * (.12 + .88 * dot_);
  }`,
  lit: /* glsl */ `
  if (uSpecial == ${SORTS.vinyl}) {
    // Every groove is a small valley around the middle, so a spot does not mirror one point of the room but a whole arc
    // of it, straight across the groove. That is where the bright wedges come from. Between two pieces of music there is
    // no groove, and it mirrors like black glass.
    vec3 look = normalize(vWorld - cameraPosition), across = normalize(vAcross), up = normalize(facing + vWarp);
    vec4 groove = texture(uGroove, vMap);
    float seen = clamp(dot(settled, vec3(.6)) * 2.2, 0., 1.);
    // A different beginning for every pixel, so that nobody can count the steps.
    float start = chance(gl_FragCoord.xy) - .5;
    vec3 arc = vec3(0.);
    float sum = 0.;
    for (int i = -5; i <= 5; i++) {
      float lean = (float(i) + start) / 5.5;
      float much = exp(-lean * lean * 2.6);
      vec3 wall = normalize(up + across * lean * .95);
      float d = clamp(-dot(look, wall), 0., 1.);
      arc += mirrored(vWorld, reflect(look, wall), .42) * (.055 + .8 * pow(1. - d, 5.)) * much;
      sum += much;
    }
    float d = clamp(-dot(look, up), 0., 1.);
    vec3 r = reflect(look, up), smooth_ = mirrored(vWorld, r, .16) * (.045 + .95 * pow(1. - d, 5.));
    // Light that comes straight from a lamp is so much brighter than all the rest.
    float lamps = wedge(vWorld, look, up, across, ${point(LAMP)}, .22, .012) * .05 + wedge(vWorld, look, up, across, ${point(TABLE_LAMP)}, 0., .09) * .1;
    float mirrors = lampIn(vWorld, r, ${point(LAMP)}, .21, .014) * 1.5 + lampIn(vWorld, r, ${point(TABLE_LAMP)}, .04, .08);
    float loud = .55 + groove.g * .9;
    soft += mix(smooth_ + uLight[4] * mirrors * .3, (pow(arc / sum, vec3(1.25)) * 4. + uLight[4] * lamps) * loud, groove.r) * mix(seen, 1., .25);
    // The sun is too small for the picture of the room.
    float line = dot(cross(facing, across), normalize(uSun - look));
    hard += uSunlight * pow(max(0., 1. - line * line), 260.) * max(0., dot(uSun, facing)) * groove.r * reached * .05;
  } else if (uSpecial == ${SORTS.card}) {
    float up = vWorld.y - ${(CRATES.top + 0.014).toFixed(4)};
    float some = mix(.06 + .94 * exp(-vShut.x / .012), mix(.16, 1., smoothstep(-.03, .19, up)), vShut.y);
    some = mix(some, 1., smoothstep(.8, .95, facing.y));
    // What light there is between two of them has been on wood and brown paper before.
    soft *= some * mix(vec3(1.3, .97, .68), vec3(1.), some);
  } else soft += lamp;`,
};

const special = (sort: keyof typeof SORTS, some: Made, uniforms: Record<string, THREE.IUniform>): Stuff =>
  made({ ...some, also: ALSO, uniforms: { uSpecial: { value: SORTS[sort] }, uGroove: { value: null }, uOpen: { value: -1 }, ...uniforms } });

/** Vinyl, with a picture of its groove: how much of it there is at every spot, and how loud it is there. */
export const grooved = (lit: Around | Probe, uGroove: { value: THREE.Texture | null }): Stuff =>
  special('vinyl', { skin: { colour: '#0b0a0a', grain: 'mottled', depth: 0, gloss: 0 }, lit }, { uGroove });

/**
 * Card in a crate: the further down between two others, the darker. `open` is 1 for one with nothing in front
 * of it. Without it, every copy of the card has its own, in `each`.
 */
export const card = (lit: Probe, some: Made, open?: { value: number }): Stuff => special('card', { ...some, lit }, open ? { uOpen: open } : {});

/**
 * Two rows of dots around a platter. `centre` is where its middle is and how high the rim, `lamp` where the lamp that
 * looks at them is, and `dots` how far both rows have turned, how much of a blur they are, and how bright the lamp is.
 */
export const dotted = (lit: Probe, centre: THREE.Vector3, lamp: THREE.Vector2, dots: { value: THREE.Vector4 }): Stuff =>
  special('dots', { skin: 'steel', lit }, { uCentre: { value: centre }, uLamp: { value: lamp }, uDots: dots });
