import * as THREE from 'three';
import { CUT } from './grain';
import { CHANNELS, SHEET, type Opening, type Plan } from './plan';
import { Probe, type Around } from './probe';
import { exposed, MIRROR } from './screen';
import { GRAINS, skinOf, type Skin, type SkinName } from './skins';

/**
 * Everything in a room is lit the same way: by the light measured beforehand (`scripts/bake.ts`),
 * plus the sun, which moves and so has to be worked out as it goes. What is polished also mirrors
 * the room, from a small picture of it that is taken again whenever the light changes.
 */

const colour = (r = 0, g = r, b = r) => ({ value: new THREE.Color(r, g, b) });

/** One set of numbers for every material in a room, so the time of day changes in one place. */
const airOf = (even: readonly number[], plan: Plan) => ({
  uSheet: { value: null as THREE.Texture | null },
  uGrain: { value: null as THREE.Texture | null },
  /** What a mirror in the middle of the room would see. */
  uRoom: { value: null as THREE.CubeTexture | THREE.Texture | null },
  uEye: { value: new THREE.Vector3() },
  uLow: { value: new THREE.Vector3(plan.walls.west, 0, plan.walls.north) },
  uHigh: { value: new THREE.Vector3(plan.walls.east, plan.walls.top, plan.walls.south) },
  /** The colour of each of the six kinds of light the sheet knows. */
  uLight: { value: Array.from({ length: CHANNELS }, () => new THREE.Color(0, 0, 0)) },
  /**
   * For each of them: below 1 brings dark corners up, the way eyes do once they are used to a room.
   * Above 1 does the opposite, which makes the night. What is lit glows, and the rest stays dark.
   */
  uEven: { value: even.map((e) => e * 2) },
  /** Towards the sun. */
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  /** The patch of sun, which lights the room around it. */
  uPatch: { value: new THREE.Vector3() },
  uPatchFace: { value: new THREE.Vector3(0, 1, 0) },
  uPatchGlow: colour(),
});
export type Air = ReturnType<typeof airOf>;

/** GLSL for how much sun gets to `p` through one opening: 1 for all of it, soft at the edges. */
const through = (o: Opening): string => {
  const [x, y, z] = o.at.map((v) => v.toFixed(3));
  const roof = o.kind !== 'window';
  // How far it is to the plane the opening is in, and where in that plane the light went through.
  const [t, q, outside] = roof
    ? [`(${y} - p.y) / uSun.y`, `p.xz + uSun.xz * t - vec2(${x}, ${z})`,
      o.kind === 'round' ? `length(q) - ${o.r.toFixed(3)}` : `max(abs(q.x) - ${(o.wide / 2).toFixed(3)}, abs(q.y) - ${(o.deep / 2).toFixed(3)})`]
    : [`(${x} - p.x) / (abs(uSun.x) < 1e-4 ? 1e-4 : uSun.x)`, `p.zy + uSun.zy * t - vec2(${z}, ${y})`, `max(abs(q.x) - ${(o.wide / 2).toFixed(3)}, abs(q.y) - ${(o.high / 2).toFixed(3)})`];
  // In a row of windows, only the nearest one matters.
  const row = o.kind === 'window' && o.many ? `q.x -= ${o.apart!.toFixed(3)} * clamp(floor(q.x / ${o.apart!.toFixed(3)} + .5), ${(-(o.many - 1) / 2).toFixed(1)}, ${((o.many - 1) / 2).toFixed(1)});` : '';
  return `{
    float t = ${t};
    vec2 q = ${q};
    ${row}
    float soft = .015 + abs(t) * .011;
    if (t > 0.) most = max(most, 1. - smoothstep(-soft, soft, ${outside}));
  }`;
};
const areaOf = (o: Opening) => (o.kind === 'round' ? Math.PI * o.r ** 2 : o.wide * (o.kind === 'flat' ? o.deep : o.high * (o.many ?? 1)));
/** How much of them the sun can come through at the same time. It is never in the west and in the east at once. */
const sunny = (openings: Opening[], walls: Plan['walls']): number => {
  const all = (some: (o: Opening) => boolean) => openings.filter(some).reduce((sum, o) => sum + areaOf(o), 0);
  const west = (o: Opening) => o.at[0] < (walls.west + walls.east) / 2;
  return all((o) => o.kind !== 'window') + Math.max(all((o) => o.kind === 'window' && west(o)), all((o) => o.kind === 'window' && !west(o)));
};

const lightIn = (openings: Opening[], walls: Plan['walls']) => /* glsl */ `
uniform sampler2D uSheet, uGrain;
uniform samplerCube uRoom;
uniform vec3 uEye, uLow, uHigh;
uniform vec3 uLight[${CHANNELS}];
uniform float uEven[${CHANNELS}];
uniform vec3 uSun, uPatch, uPatchFace, uPatchGlow;
varying vec3 vWorld;

/** 1 where the sun comes in, 0 where it does not, soft in between. */
float sunAt(vec3 p) {
  float most = 0.;
  if (uSun.y < .005) return most;
  ${openings.map(through).join('\n  ')}
  return most;
}

/** What the sunlit patch gives back to the rest of the room. */
vec3 fromPatch(vec3 p, vec3 n) {
  vec3 v = uPatch - p;
  float d = dot(v, v);
  v /= sqrt(d);
  const float A = ${sunny(openings, walls).toFixed(2)};
  return uPatchGlow * (.12 + max(0., dot(n, v)) * (.25 + .75 * max(0., -dot(v, uPatchFace)))) * A / (3.1416 * d + A);
}

/** Six values out of the sheet, each in the colour its light has at the moment. */
vec3 colours(vec3 a, vec3 b) {
  return uLight[0] * pow(a.r, uEven[0]) + uLight[1] * pow(a.g, uEven[1]) + uLight[2] * pow(a.b, uEven[2])
    + uLight[3] * pow(b.r, uEven[3]) + uLight[4] * pow(b.g, uEven[4]) + uLight[5] * pow(b.b, uEven[5]);
}

/** The room as a polished surface sees it. The rougher it is, the more of the room every spot sees at once. */
vec3 mirrored(vec3 p, vec3 r, float rough) {
  vec3 way = max((uHigh - p) / r, (uLow - p) / r);
  float far = max(0., min(min(way.x, way.y), way.z));
  return textureLod(uRoom, p + r * far - uEye, rough * 6.5).rgb;
}
`;

/** Thin lines and small spots stay calm from far away: they fade into what they average out to. */
const CALM = /* glsl */ `
float calm(float d, float half_, float wide) { return clamp((half_ - d) / wide + .5, 0., 1.) * min(1., half_ * 2. / wide); }
float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/** Parquet: short boards, laid herringbone. Gives back which board it is, and where on it. */
const PARQUET = /* glsl */ `
const float LONG = 6., WIDE = .085;
vec4 board(vec2 p) {
  p = mat2(.70711, .70711, -.70711, .70711) * p / WIDE;
  vec2 c = floor(p);
  float k = mod(c.x - c.y, LONG * 2.), m = floor((c.x - c.y) / (LONG * 2.));
  return k < LONG
    ? vec4(k + fract(p.x), fract(p.y), c.y, m * 2.)
    : vec4(LONG * 2. - 1. - k + fract(p.y), fract(p.x), c.x + .37, m * 2. + 1.);
}
`;

/** Long boards, laid side by side, away from the visitor. */
const PLANKS = /* glsl */ `
const float LONG = 13., WIDE = .19;
vec4 board(vec2 p) {
  p = p.yx / WIDE;
  float row = floor(p.y), x = p.x + chance(vec2(row, 3.)) * LONG;
  return vec4(mod(x, LONG), fract(p.y), row, floor(x / LONG));
}
`;

/** A varnished floor for running around on: narrow strips, long and short ones. */
const STRIPS = PLANKS.replace('LONG = 13., WIDE = .19', 'LONG = 21., WIDE = .068');

/** Narrow boards side by side, with a round edge next to every groove. `s` is how far across them, in metres. */
const boarded = (wide: number) => /* glsl */ `
const float BOARD = ${wide.toFixed(4)};
vec3 boards(float s, float apart, out float which) {
  float c = s / BOARD, at = fract(c) * BOARD;
  which = chance(vec2(floor(c), 7.));
  float groove = calm(min(at, BOARD - at), .0024, apart), bead = calm(abs(at - .0085), .0036, apart), hollow = calm(abs(at - .0145), .0014, apart);
  return vec3(mix(.84 + .3 * which, .98, clamp(apart / BOARD, 0., 1.)) * (1. - .66 * groove) * (1. + .1 * bead) * (1. - .3 * hollow));
}
`;

/** Bricks, laid so that every joint sits on the middle of the brick below. */
const BRICKS = /* glsl */ `
vec3 brick(vec2 p, float apart) {
  const vec2 SIZE = vec2(.232, .074);
  vec2 c = p / SIZE;
  c.x += .5 * mod(floor(c.y), 2.);
  vec2 at = fract(c) * SIZE, rim = min(at, SIZE - at);
  float which = chance(floor(c)), joint = max(calm(rim.x, .0055, apart), calm(rim.y, .0055, apart));
  float far = clamp(apart / .06, 0., 1.);
  vec3 clay = mix(mix(vec3(.72, .66, .62), vec3(1.2, 1.14, 1.08), which), vec3(.95, .9, .86), far);
  // The odd one out has been in the fire for too long.
  clay *= mix(1., .55, step(.93, which) * (1. - far));
  clay *= 1. - .3 * calm(abs(at.y - .0085), .004, apart);
  return mix(clay, vec3(1.7, 2.15, 2.5), joint * .55);
}
`;

/** Old books: raised bands with gold on them, and a label. `vBook` is a seed, a hue for the label, how much gold, and the height in metres. */
const BINDING = /* glsl */ `
vec3 bound(vec3 leather, vec3 face, vec4 book, vec2 at, out float gold) {
  float up = at.y * book.w, fw = max(fwidth(up), 1e-5);
  vec3 c = leather;
  gold = 0.;
  if (face.z > .4) {
    float n = 4. + floor(book.x * 2.99), part = book.w * .8 / n;
    float s = (up - book.w * .1) / part, near = abs(s - floor(s + .5)) * part;
    float inside = step(-.02, s) * step(s, n + .02);
    float rib = step(.4, book.z);
    // A raised band catches the light on top, and has its own shadow underneath.
    float over = (s - floor(s + .5)) * part;
    c *= 1. + rib * inside * (.22 * calm(abs(over - .0014), .0014, fw) - .3 * calm(abs(over + .003), .0014, fw));
    c *= 1. - .4 * pow(abs(at.x) * 2., 4.);
    float lines = calm(abs(near - .0068), .0007, fw) * inside * step(.7, book.z);
    float slot = n - 2., label = step(.46, fract(book.x * 7.7)) * calm(abs(s - slot - .5) * part, part * .5 - .005, fw);
    vec3 paint = book.y < .34 ? vec3(.11, .018, .014) : book.y < .55 ? vec3(.02, .035, .024) : vec3(.03, .021, .016);
    c = mix(c, paint, label * .85);
    float edge = calm(abs(abs(s - slot - .5) * part - part * .5 + .009), .0009, fw) * step(.46, fract(book.x * 7.7));
    gold = clamp(max(lines, edge) + calm(abs(up - book.w * .035), .0014, fw) * step(.75, book.z), 0., 1.) * smoothstep(.48, .4, abs(at.x));
    c = mix(c, vec3(.62, .38, .11), gold * .85);
  } else if (abs(face.y) > .5) c = vec3(.52, .41, .26) * (.75 + .25 * step(.06, .5 - abs(at.x)));
  return c;
}
`;

/** Records on a shelf, seen from the side: one thin spine after the other, and no two of them quite alike. `s` is how far along the shelf, in metres, and `up` goes from 0 to 1. */
const SPINES = /* glsl */ `
vec3 spines(vec3 card, float s, float up, float apart) {
  const float THICK = .0044;
  // Whoever filled the shelf put a few of the same kind next to each other.
  float lot = s / .047, l = floor(lot + .8 * sin(lot * 2.3) * .5);
  s /= THICK;
  float k = floor(s), low = k + .6 * (chance(vec2(k, 5.)) - .5), high = k + 1. + .6 * (chance(vec2(k + 1., 5.)) - .5);
  if (s < low) { k -= 1.; high = low; low = k + .6 * (chance(vec2(k, 5.)) - .5); }
  else if (s > high) { k += 1.; low = high; high = k + 1. + .6 * (chance(vec2(k + 1., 5.)) - .5); }
  float near = 1. - clamp(apart / THICK * .55, 0., 1.);
  float a = chance(vec2(l, 3.)), b = chance(vec2(k, 9.)), pick = b > .74 ? chance(vec2(k, 13.)) : a;
  vec3 kind = pick < .5 ? card : pick < .68 ? card * vec3(1.5, 1.72, 2.1) : pick < .8 ? card * vec3(.42, .36, .3)
    : pick < .87 ? vec3(.12, .021, .018) : pick < .93 ? vec3(.025, .05, .058) : vec3(.3, .16, .035);
  // From further away they melt into bundles, and then into brown.
  float few = mix(1., .7 + .6 * chance(vec2(floor(k / 3.), 31.)), 1. - clamp(apart / THICK * .22, 0., 1.));
  vec3 lots = a < .5 ? card : a < .68 ? card * vec3(1.24, 1.32, 1.46) : a < .8 ? card * vec3(.66, .6, .54) : card * vec3(.82, .7, .62);
  vec3 c = mix(lots * few * .9, kind * (.78 + .44 * chance(vec2(k, 2.))), near);
  float gap = min(s - low, high - s) * THICK;
  c *= 1. - .62 * calm(gap, .0005, apart);
  // A name on some of them, too small to read.
  float text = step(.42, chance(vec2(k, 21.))) * step(.1, up) * step(up, .1 + .16 * chance(vec2(k, 22.))) * step(.35, chance(vec2(floor(up * 150.), k)));
  return mix(c, dot(c, vec3(.4)) > .1 ? c * .3 : c * 3. + .1, text * calm(abs(s - (low + high) * .5) * THICK, .0008, apart) * near * .8);
}
`;

/** How much light is left next to somebody: every arm and leg is a rod with round ends, and keeps some of it away. */
const shaded = (rods: number) => /* glsl */ `
uniform vec4 uShade[${rods * 2 + 1}];
float open(vec3 p, vec3 n) {
  // All of them are inside one big ball.
  vec3 far = p - uShade[${rods * 2}].xyz;
  if (dot(far, far) > uShade[${rods * 2}].w * uShade[${rods * 2}].w) return 1.;
  float left = 1.;
  for (int i = 0; i < ${rods}; i++) {
    vec4 a = uShade[i * 2], b = uShade[i * 2 + 1];
    if (a.w <= 0.) continue;
    vec3 ba = b.xyz - a.xyz, pa = p - a.xyz;
    vec3 v = ba * clamp(dot(pa, ba) / max(1e-6, dot(ba, ba)), 0., 1.) - pa;
    float d = max(length(v), 1e-4), k = min(1., a.w / d);
    // A ball hides as much as the square of its size, and a long rod as much as its size.
    left *= 1. - .92 * max(0., dot(n, v) / d) * k * mix(k, 1., b.w / (b.w + 2. * d));
  }
  // Several of them together hide more than this, and it thins out towards the edge of the ball.
  return mix(pow(left, 1.7), 1., smoothstep(.72, 1., length(far) / uShade[${rods * 2}].w));
}
`;

export interface Made {
  /** One skin for all of it. Without it, every corner has brought its own. */
  skin?: Skin | SkinName;
  /** A colour on top of that, or instead of it. */
  colour?: THREE.ColorRepresentation;
  map?: THREE.Texture;
  /**
   * Where it gets its light from. The sides of boxes read the sheet, `corners` have a point of their
   * own each, and of many small things each `copy` has one. Things that move know the light where they are.
   */
  lit?: 'sheet' | 'corners' | 'copy' | 'books' | Around | Probe;
  /** A floor of short boards laid herringbone, of long ones, or of narrow strips. */
  parquet?: 'herringbone' | 'planks' | 'strips';
  /** Boards side by side, this wide in metres. They run along the grain. Only for what brings its own skins. */
  boards?: number;
  /** Somebody who moves around in front of it: two ends of a rod each time, with how thick and how long it is, and at last the middle and the size of all of it. */
  shade?: { value: THREE.Vector4[] };
  /** A wall of bricks. */
  bricks?: boolean;
  /** A shelf full of records, along x. Whatever faces another way is the front of the first one. */
  spines?: boolean;
  /** Books nobody has written yet: every copy has a `book`, see BINDING. */
  bound?: boolean;
  /** Books with a colour of their own. Each copy has an `ink`: how strong that is, from old paper, 0, to 1. */
  ink?: boolean;
  /** Each copy has a `tile`, its own part of the picture. */
  tiles?: boolean;
  /** Lit by itself, for lampshades and letters. */
  emissive?: THREE.ColorRepresentation;
  more?: THREE.MeshLambertMaterialParameters;
}

const PAPER = 'vec3(.62, .5, .33)';

/** What three.js does with lights, except that nobody looks for a shadow where the sun does not get to in the first place. */
const LIGHTS = `float reached = sunAt(vWorld);
${THREE.ShaderChunk.lights_fragment_begin.replaceAll('( directLight.visible && receiveShadow )', '( reached > 0. && receiveShadow )')}`;

/** The material of one room: `air` is the light in it, and `made` makes things out of whatever you like. */
/** Makes a material out of whatever you like. */
export type Make = (options?: Made) => THREE.MeshLambertMaterial;

export function materials(name: string, plan: Plan, openings: Opening[], even: readonly number[]): { air: Air; made: Make } {
  const air = airOf(even, plan);
  const glsl = lightIn(openings, plan.walls);
  const row = plan.row;
  const high = plan.high;

  function made({ skin: whole, colour: c, map, lit = 'sheet', parquet, bricks, spines, boards, shade, bound, ink, tiles, emissive, more }: Made = {}): THREE.MeshLambertMaterial {
    const one = whole ? skinOf(whole) : null;
    const probe = Array.isArray(lit) ? new Probe(lit) : lit instanceof Probe ? lit : null;
    const spot = lit === 'corners' || lit === 'copy';
    // Things in more than one skin carry it in their corners.
    const own = !one && !map && c === undefined && !bound && !parquet;
    const material = new THREE.MeshLambertMaterial({ color: c ?? one?.colour ?? '#ffffff', map: map ?? null, dithering: true, ...more });
    if (emissive !== undefined) material.emissive.set(emissive);
    const kind = one ?? (own ? null : { grain: 'leather', depth: map || c !== undefined ? 0.06 : 0.3, gloss: 0.06, metal: false });
    const extra = {
      ...(probe && { uProbe: probe }),
      ...(kind && { uSkin: { value: new THREE.Vector4(GRAINS.indexOf(kind.grain as 'leather'), kind.depth, kind.gloss, kind.metal ? 1 : 0) } }),
      ...(shade && { uShade: shade }),
    };
    const rods = shade ? (shade.value.length - 1) / 2 : 0;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, air, extra);
      const from = lit === 'books' ? 'attribute vec4 sheet;' : spot ? 'attribute float point;' : probe ? '' : 'attribute vec2 sheet;\nattribute float cave;';
      const passed = `varying vec3 vWorld;
varying vec2 vGrain;
varying float vCave;
${probe ? '' : spot ? 'varying vec3 vA, vB;' : 'varying vec2 vSheet;'}
${own ? 'varying vec3 vTint;\nvarying vec4 vSkin;' : ''}
${ink ? 'varying float vInk;' : ''}
${spines ? 'varying vec2 vShelf;' : ''}
${bound ? 'varying vec4 vBook;\nvarying vec2 vAt;\nvarying vec3 vFace;' : ''}`;
      const grain = own ? 'attribute vec3 tint;\nattribute vec4 skin;\nattribute vec2 grain;' : '';
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
${from}
${grain}
${ink ? 'attribute float ink;' : ''}
${tiles ? 'attribute vec4 tile;' : ''}
${bound ? 'attribute vec4 book;' : ''}
${spot ? 'uniform sampler2D uSheet;' : ''}
${passed}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>${tiles ? '\nvMapUv = tile.xy + tile.zw * uv;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
vec4 worldly = vec4(transformed, 1.);
#ifdef USE_INSTANCING
  worldly = instanceMatrix * worldly;
#endif
vWorld = (modelMatrix * worldly).xyz;
vCave = 1.;
${own ? 'vTint = tint; vSkin = skin; vGrain = grain;' : 'vGrain = abs(normal.y) > .5 ? position.xz : abs(normal.x) > .5 ? position.yz : position.yx;'}
${spot ? `ivec2 lies = ivec2(int(point + .5) % ${SHEET}, ${row} + int(point + .5) / ${SHEET});
vA = texelFetch(uSheet, lies, 0).rgb;
vB = texelFetch(uSheet, lies + ivec2(0, ${high}), 0).rgb;` : ''}
${lit === 'copy' ? 'vCave = .72 + .28 * dot(normalize(normal), vec3(0., .3, .95));' : ''}
${lit === 'sheet' ? 'vSheet = sheet; vCave = cave;' : ''}
${lit === 'books' ? `vSheet = sheet.xy + sheet.zw * vec2(position.x + .5, position.y);
// Light comes from the front, so the round of a spine is darker to the sides, and so is all that is behind it.
vCave = normal.z > .5 ? 1. - (1. - normal.z) * 1.9 - normal.x * .07 : (normal.y > .5 ? .8 : .55) * (.35 + .65 * (position.z + 1.));` : ''}
${ink ? 'vInk = ink;' : ''}
${spines ? 'vShelf = vec2(normal.x, float((gl_VertexID & 3) > 1));' : ''}
${bound ? 'vBook = book; vAt = position.xy; vFace = normal; vGrain = vec2(position.y * book.w + book.x * 9., position.x * .05 + book.y * 7.);' : ''}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
${glsl}
${passed.replace(/^varying vec3 vWorld;\n/, '')}
${kind ? 'uniform vec4 uSkin;' : ''}
${probe ? 'uniform vec3 uProbe[12];' : ''}
${CALM}${parquet === 'planks' ? PLANKS : parquet === 'strips' ? STRIPS : parquet ? PARQUET : ''}${bricks ? BRICKS : ''}${spines ? SPINES : ''}${boards ? boarded(boards) : ''}${shade ? shaded(rods) : ''}${bound ? BINDING : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec4 made = ${kind ? 'uSkin' : 'vSkin'};
${own ? 'diffuseColor.rgb = vTint;' : ''}
${bound ? `float gilt;
diffuseColor.rgb = bound(vColor.rgb, vFace, vBook, vAt, gilt);` : ''}
${parquet ? `vec4 plank = board(vWorld.xz);
float apart = fwidth(vWorld.x) + fwidth(vWorld.z);
float which = chance(plank.zw), blur = clamp(apart / (WIDE * .9), 0., 1.);
vec4 wood = texture2D(uGrain, (plank.xy * WIDE + vec2(which * 37., which * 91.)) / vec2(1.6, .8), log2(1. + apart * 500.) * .2 - .5);
diffuseColor.rgb *= mix(.72 + .5 * which, .97, blur);
vec2 rim = min(plank.xy, vec2(LONG, 1.) - plank.xy) * WIDE;
diffuseColor.rgb *= 1. - .55 * max(calm(rim.x, .0011, apart * .5), calm(rim.y, .0011, apart * .5));`
  : boards ? `float board;
diffuseColor.rgb *= boards(vGrain.y * ${CUT[1].toFixed(2)}, fwidth(vWorld.x) + fwidth(vWorld.y) + fwidth(vWorld.z), board);
vec4 wood = textureGrad(uGrain, vGrain + vec2(board * 7., board * 3.), dFdx(vGrain), dFdy(vGrain));`
  : 'vec4 wood = texture2D(uGrain, vGrain);'}
${spines ? 'if (abs(vShelf.x) < .5) diffuseColor.rgb = spines(diffuseColor.rgb, vWorld.x, vShelf.y, fwidth(vWorld.x) + fwidth(vWorld.y) * .2);' : ''}
${bricks ? 'diffuseColor.rgb *= brick(vGrain.yx, fwidth(vWorld.x) + fwidth(vWorld.y) + fwidth(vWorld.z));' : ''}
float line = made.x < .5 ? wood.r : made.x < 1.5 ? wood.g : made.x < 2.5 ? wood.b : wood.a;
// Dark grain is not only darker but also redder.
diffuseColor.rgb *= pow(vec3(max(.05, 1. + (line - .5) * 1.7 * made.y)), vec3(.92, 1.05, 1.2));
${ink ? `diffuseColor.rgb = mix(${PAPER}, diffuseColor.rgb, vInk);` : ''}
vec3 shine = mix(vec3(.04), diffuseColor.rgb, made.w);
diffuseColor.rgb *= 1. - made.w * .86;`)
        .replace('#include <lights_fragment_begin>', LIGHTS)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
vec3 facing = inverseTransformDirection(normal, viewMatrix);
${probe ? `vec3 share = facing * facing;
int ix = facing.x < 0. ? 0 : 2, iy = facing.y < 0. ? 4 : 6, iz = facing.z < 0. ? 8 : 10;
// Probes are kept as they are, so this undoes what \`colours\` is about to do to them.
vec3 settled = vec3(0.);
{
  vec3 a = share.x * uProbe[ix] + share.y * uProbe[iy] + share.z * uProbe[iz];
  vec3 b = share.x * uProbe[ix + 1] + share.y * uProbe[iy + 1] + share.z * uProbe[iz + 1];
  settled = uLight[0] * a.r + uLight[1] * a.g + uLight[2] * a.b + uLight[3] * b.r + uLight[4] * b.g + uLight[5] * b.b;
}` : spot ? '// At the very edge of something, what lies between two corners can end up below nothing.\nvec3 settled = colours(max(vA, 0.), max(vB, 0.));' : 'vec3 settled = colours(texture2D(uSheet, vSheet).rgb, texture2D(uSheet, vSheet + vec2(0., .5)).rgb);'}
settled = (settled + fromPatch(vWorld, facing)) * vCave;
${shade ? 'settled *= open(vWorld, facing);' : ''}
reflectedLight.directDiffuse *= reached;
reflectedLight.indirectDiffuse += diffuseColor.rgb * settled;
${bound ? 'made.z = mix(made.z * .7, .7, gilt); shine = mix(shine, vec3(.62, .38, .11), gilt);' : ''}
if (made.z > .01) {
  vec3 look = normalize(vWorld - cameraPosition);
  float edge = pow(1. - clamp(-dot(look, facing), 0., 1.), 5.);
  vec3 r = reflect(look, facing);
  // Dark corners have nothing to mirror.
  float seen = clamp(dot(settled, vec3(.6)) * 2.2, .0, 1.);
  float rough = 1. - made.z * (made.w > .5 ? .72 : ${parquet ? '.78' : '.62'}) * (.86 + .28 * line);
  reflectedLight.indirectDiffuse += mirrored(vWorld, r, rough) * (shine + (1. - shine) * edge * made.z) * mix(seen, 1., made.w * .3) * mix(made.z, 1., made.w);
}`);
    };
    material.customProgramCacheKey = () => `made ${name} ${probe ? 'probe' : lit} ${[own, parquet, boards && `b${boards}`, rods && `s${rods}`, bricks, spines, bound, ink, tiles].map((v) => (v === true ? 1 : typeof v === 'string' ? v : v ? 1 : 0)).join('')}`;
    return material;
  }

  return { air, made };
}

/** The layer of what the mirror sees. In there, anything small would only be a few spots. */
export const LARGE = 1;

/** A small mirror ball in the middle of the room. */
export class Mirror {
  private target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private camera = new THREE.CubeCamera(0.1, 60, this.target);

  constructor(private air: Air, x: number, y: number, z: number) {
    this.camera.position.set(x, y, z);
    this.camera.layers.set(LARGE);
    air.uEye.value.set(x, y, z);
  }

  /** Looks around. Nothing may be polished while it does, or it would have to see itself. */
  look(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.air.uRoom.value = null;
    exposed(renderer, MIRROR, () => this.camera.update(renderer, scene));
    this.air.uRoom.value = this.target.texture;
  }
}

