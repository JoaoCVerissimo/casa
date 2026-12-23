import { CHANNELS, SHEET } from './plan';
import { SCREEN } from './screen';
import { SHADOW } from './shadow';
import { COPIES, type Text } from './shared';
import { CUT } from './skins';

/**
 * How everything in a room is lit, as the graphics card sees it. There is one text for all of it, in three versions:
 * `plain` for nearly everything, `pattern` for floors, bricks, and whatever else gets drawn board by board, and `bound`
 * for the old books, of which there are thousands. `material.ts` picks one, and hands over the numbers.
 */
export type Kind = 'plain' | 'pattern' | 'bound';

/** Boards and books have no picture on them and only one side, and they stay where they are. So they can do without a few things. */
const SIMPLE = /* glsl */ `
#if defined(PATTERN) || defined(BOUND)
#define SIMPLE
#endif`;

/** Where something gets its light from, see `Made.lit`. */
export const LIT = { sheet: 0, corners: 1, copy: 2, probe: 3, books: 4 } as const;
/** What gets drawn board by board, see `Made`. */
export const PATTERNS = { herringbone: 0, planks: 1, boards: 2, bricks: 3, spines: 4 } as const;
/** How many different openings a room can have, and how many rods whoever keeps the light away can be made of. */
export const [HOLES, RODS] = [4, 21];

const names = (all: Record<string, number>) => `const int ${Object.entries(all).map(([name, n]) => `${name.toUpperCase()} = ${n}`).join(', ')};`;

/** Something that nothing else in the house does: a bit more for both halves of the shader. Whoever uses it shares a shader with everybody else who uses the same one. */
export interface Also {
  /** What the first half hands over to the second, like `vec2 vAcross`. */
  passed?: string[];
  /** Numbers for the first half, and what it does with them. It has `position`, `normal`, `uv`, and `p`, which is where all of that is in the room. */
  wants?: string;
  vertex?: string;
  /** Numbers for the second half, functions, and whatever else has to come first. */
  helps?: string;
  /** May change `paint`, before anything shines on it. */
  painted?: string;
  /** May change `soft`, which is what comes back from the light of the room, and `hard`, which is the sun. */
  lit?: string;
}

const vertex = ({ passed = [], wants = '', vertex: more = '' }: Also) => /* glsl */ `
precision highp float;
precision highp int;
${SIMPLE}
uniform mat4 modelMatrix, modelViewMatrix, viewMatrix, projectionMatrix;
uniform mat3 normalMatrix, uTurn;
uniform sampler2D uSheet;
// The row of the sheet where the single points begin, and how far down their second half is.
uniform ivec2 uRow;
uniform int uLit, uOwn;
uniform vec3 uColour;
uniform vec4 uSkin;
uniform bool uTiled;
in vec3 position, normal;
in vec4 sheet;
${COPIES}
out vec3 vWorld, vFace, vTint;
out vec4 vA;
// No corner can bring more than sixteen lists of numbers. And there are half a million corners in the old books, so they only hand over what they need.
#ifdef BOUND
in vec4 book;
const vec3 tint = vec3(1.);
out vec4 vBook, vAt;
#else
in vec3 tint;
in vec4 skin, tile;
in vec2 uv, grain;
in float cave, point, ink;
out vec4 vSkin, vB;
out vec2 vPlace;
#endif
#ifndef SIMPLE
out vec2 vMap;
#endif
#ifdef PATTERN
out vec2 vShelf;
#endif
${passed.map((it) => `out ${it};`).join('\n')}
${wants}
${names(LIT)}

/** Every book on a shelf has its own part of the sheet. Light comes from the front, so the round of a spine is darker to the sides, and so is all that is behind it. */
vec4 shelved(vec4 it) {
  it.xy += sheet.zw * vec2(position.x + .5, position.y);
  it.w = normal.z > .5 ? 1. - (1. - normal.z) * 1.9 - normal.x * .07 : (normal.y > .5 ? .8 : .55) * (.35 + .65 * (position.z + 1.));
  return it;
}

void main() {
  vec4 p = vec4(position, 1.);
  vec3 n = normal;
  vTint = uOwn > 0 ? tint : uColour;
  if (uMany > 0) {
    mat3 turn = mat3(instanceMatrix);
    p = instanceMatrix * p;
    n = turn * (n / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2])));
    if (uMany > 1 && uOwn < 2) vTint *= instanceColor;
  }
  gl_Position = projectionMatrix * (modelViewMatrix * p);
  p = modelMatrix * p;
  vWorld = p.xyz;
  vFace = normalize((vec4(normalMatrix * n, 0.) * viewMatrix).xyz);

  // Its light: where to find it in the sheet, or the light itself, and how much of it gets here.
  vA = vec4(sheet.xy, 0., 1.);
#ifdef BOUND
  vBook = book;
  vAt = vec4(position.xy, normal.yz);
  vA = shelved(vA);
#else
  // Things in more than one skin carry it in their corners.
  vSkin = uOwn > 1 ? skin : uSkin;
  vPlace = uOwn > 1 ? grain : abs(normal.y) > .5 ? position.xz : abs(normal.x) > .5 ? position.yz : position.yx;
  vB = vec4(0., 0., 0., ink);
  if (uLit == SHEET) vA.w = cave;
  else if (uLit == BOOKS) vA = shelved(vA);
  else if (uLit != PROBE) {
    int i = int(point + .5);
    ivec2 lies = ivec2(i % ${SHEET}, uRow.x + i / ${SHEET});
    vA.rgb = texelFetch(uSheet, lies, 0).rgb;
    vB.rgb = texelFetch(uSheet, lies + ivec2(0, uRow.y), 0).rgb;
    if (uLit == COPY) vA.w = .72 + .28 * dot(normalize(normal), vec3(0., .3, .95));
  }
#endif
#ifndef SIMPLE
  vMap = uTiled ? tile.xy + tile.zw * uv : (uTurn * vec3(uv, 1.)).xy;
#endif
#ifdef PATTERN
  vShelf = vec2(normal.x, float((gl_VertexID & 3) > 1));
#endif
  ${more}
}`;

/** The sun, what it leaves behind, and what is polished. */
const LIGHT = /* glsl */ `
/** 1 where the sun comes in, 0 where it does not, soft in between. */
float sunAt(vec3 p) {
  float most = 0.;
  for (int i = 0; i < uHoles; i++) {
    // Where the light would have come through the plane the opening is in, and how far away that is.
    vec3 q = (uHole[i] * vec4(p, 1.)).xyz;
    vec4 size = uSize[i];
    // In a row of windows, only the nearest one matters.
    if (size.z > 0.) q.x -= size.z * clamp(floor(q.x / size.z + .5), -size.w, size.w);
    float outside = size.y < 0. ? length(q.xy) - size.x : max(abs(q.x) - size.x, abs(q.y) - size.y), soft = .015 + q.z * .011;
    if (q.z > 0.) most = max(most, 1. - smoothstep(-soft, soft, outside));
  }
  return most;
}

/** What the sunlit patch gives back to the rest of the room. */
vec3 fromPatch(vec3 p, vec3 n) {
  vec3 v = uPatch - p;
  float d = dot(v, v);
  v /= sqrt(d);
  return uPatchGlow * (.12 + max(0., dot(n, v)) * (.25 + .75 * max(0., -dot(v, uPatchFace)))) * uArea / (3.1416 * d + uArea);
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

/** How much light is left next to somebody: every arm and leg is a rod with round ends, and keeps some of it away. */
float open(vec3 p, vec3 n) {
  // All of them are inside one big ball.
  vec4 ball = uShade[uRods * 2];
  vec3 far = p - ball.xyz;
  if (dot(far, far) > ball.w * ball.w) return 1.;
  float left = 1.;
  for (int i = 0; i < uRods; i++) {
    vec4 a = uShade[i * 2], b = uShade[i * 2 + 1];
    if (a.w <= 0.) continue;
    vec3 ba = b.xyz - a.xyz, pa = p - a.xyz;
    vec3 v = ba * clamp(dot(pa, ba) / max(1e-6, dot(ba, ba)), 0., 1.) - pa;
    float d = max(length(v), 1e-4), k = min(1., a.w / d);
    // A ball hides as much as the square of its size, and a long rod as much as its size.
    left *= 1. - .92 * max(0., dot(n, v) / d) * k * mix(k, 1., b.w / (b.w + 2. * d));
  }
  // Several of them together hide more than this, and it thins out towards the edge of the ball.
  return mix(pow(left, 1.7), 1., smoothstep(.72, 1., length(far) / ball.w));
}

/** Thin lines and small spots stay calm from far away: they fade into what they average out to. */
float calm(float d, float half_, float wide) { return clamp((half_ - d) / wide + .5, 0., 1.) * min(1., half_ * 2. / wide); }
float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/** Everything that gets drawn board by board. */
const PATTERN = /* glsl */ `
uniform int uPattern;
/** How long and how wide a board is. For floors, the length is counted in widths. */
uniform vec2 uBoard;
in vec2 vShelf;
${names(PATTERNS)}

/** Parquet: short boards, laid herringbone. Gives back which board it is, and where on it. */
vec4 herringbone(vec2 p) {
  float LONG = uBoard.x;
  p = mat2(.70711, .70711, -.70711, .70711) * p / uBoard.y;
  vec2 c = floor(p);
  float k = mod(c.x - c.y, LONG * 2.), m = floor((c.x - c.y) / (LONG * 2.));
  return k < LONG
    ? vec4(k + fract(p.x), fract(p.y), c.y, m * 2.)
    : vec4(LONG * 2. - 1. - k + fract(p.y), fract(p.x), c.x + .37, m * 2. + 1.);
}

/** Long boards, laid side by side, away from the visitor. */
vec4 planks(vec2 p) {
  p = p.yx / uBoard.y;
  float row = floor(p.y), x = p.x + chance(vec2(row, 3.)) * uBoard.x;
  return vec4(mod(x, uBoard.x), fract(p.y), row, floor(x / uBoard.x));
}

/** A floor of either kind, and the wood it is made of. */
vec4 floored(inout vec3 paint) {
  vec4 plank = uPattern == HERRINGBONE ? herringbone(vWorld.xz) : planks(vWorld.xz);
  float wide = uBoard.y, apart = fwidth(vWorld.x) + fwidth(vWorld.z);
  float which = chance(plank.zw), blur = clamp(apart / (wide * .9), 0., 1.);
  vec4 wood = texture(uGrain, (plank.xy * wide + vec2(which * 37., which * 91.)) / vec2(${CUT[0].toFixed(1)}, ${CUT[1].toFixed(1)}), log2(1. + apart * 500.) * .2 - .5);
  paint *= mix(.72 + .5 * which, .97, blur);
  vec2 rim = min(plank.xy, vec2(uBoard.x, 1.) - plank.xy) * wide;
  paint *= 1. - .55 * max(calm(rim.x, .0011, apart * .5), calm(rim.y, .0011, apart * .5));
  return wood;
}

/** Narrow boards side by side, with a round edge next to every groove. They run along the grain. */
vec4 boarded(inout vec3 paint, float apart) {
  float wide = uBoard.y, c = vPlace.y * ${CUT[1].toFixed(2)} / wide, at = fract(c) * wide, which = chance(vec2(floor(c), 7.));
  float groove = calm(min(at, wide - at), .0024, apart), bead = calm(abs(at - .0085), .0036, apart), hollow = calm(abs(at - .0145), .0014, apart);
  paint *= mix(.84 + .3 * which, .98, clamp(apart / wide, 0., 1.)) * (1. - .66 * groove) * (1. + .1 * bead) * (1. - .3 * hollow);
  return textureGrad(uGrain, vPlace + vec2(which * 7., which * 3.), dFdx(vPlace), dFdy(vPlace));
}

/** Bricks, laid so that every joint sits on the middle of the brick below. */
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

/** Records on a shelf, seen from the side: one thin spine after the other, and no two of them quite alike. s is how far along the shelf, in metres, and up goes from 0 to 1. */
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

/** Old books: raised bands with gold on them, and a label. `face` is how far it looks up and to the front, and `book` is a seed, a hue for the label, how much gold, and the height in metres. */
const BOUND = /* glsl */ `
uniform vec4 uSkin;
in vec4 vBook, vAt;
vec3 bound(vec3 leather, vec2 face, vec4 book, vec2 at, out float gold) {
  float up = at.y * book.w, fw = max(fwidth(up), 1e-5);
  vec3 c = leather;
  gold = 0.;
  if (face.y > .4) {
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
  } else if (abs(face.x) > .5) c = vec3(.52, .41, .26) * (.75 + .25 * step(.06, .5 - abs(at.x)));
  return c;
}
`;

const fragment = ({ passed = [], helps = '', painted = '', lit = '' }: Also) => /* glsl */ `
precision highp float;
precision highp int;
${SIMPLE}
uniform vec3 cameraPosition;
uniform bool receiveShadow;
uniform sampler2D uSheet, uGrain, uMap;
uniform samplerCube uRoom;
uniform vec3 uEye, uLow, uHigh, uSun, uSunlight, uPatch, uPatchFace, uPatchGlow, uGlow;
uniform vec3 uLight[${CHANNELS}], uProbe[12];
uniform float uEven[${CHANNELS}], uArea, uClear;
uniform mat4 uHole[${HOLES}];
uniform vec4 uSize[${HOLES}], uShade[${RODS * 2 + 1}];
uniform int uHoles, uRods, uLit, uMapped;
uniform bool uInked, uBoth;
in vec3 vWorld, vFace, vTint;
in vec4 vA;
#ifndef BOUND
in vec4 vSkin, vB;
in vec2 vPlace;
#endif
#ifndef SIMPLE
in vec2 vMap;
#endif
${passed.map((it) => `in ${it};`).join('\n')}
layout(location = 0) out vec4 made;
${names(LIT)}
${SCREEN}
${SHADOW}
${LIGHT}
#ifdef PATTERN
${PATTERN}
#endif
#ifdef BOUND
${BOUND}
#endif
${helps}

void main() {
  vec3 face = normalize(vFace), facing = face;
#ifndef SIMPLE
  if (uBoth && !gl_FrontFacing) facing = -face;
#endif

  // What it is made of. The skin is which grain it has, how much of that shows, how polished it is, and whether it is metal.
  vec3 paint = vTint, glow = uGlow;
  float clear = 1.;
#ifdef BOUND
  vec4 skin = uSkin;
  float gilt;
  paint = bound(paint, vAt.zw, vBook, vAt.xy, gilt);
#else
  vec4 skin = vSkin;
#endif
#ifndef SIMPLE
  if (uMapped > 0) {
    vec4 it = texture(uMap, vMap);
    if (uMapped != 2) { paint *= it.rgb; clear = it.a; }
    if (uMapped != 1) glow *= it.rgb;
  }
#endif
  ${painted}
#if defined(BOUND)
  vec4 wood = texture(uGrain, vec2(vAt.y * vBook.w + vBook.x * 9., vAt.x * .05 + vBook.y * 7.));
#elif defined(PATTERN)
  vec4 wood;
  vec3 far = fwidth(vWorld);
  if (uPattern == BOARDS) wood = boarded(paint, far.x + far.y + far.z);
  else if (uPattern == BRICKS || uPattern == SPINES) {
    wood = texture(uGrain, vPlace);
    if (uPattern == BRICKS) paint *= brick(vPlace.yx, far.x + far.y + far.z);
    else if (abs(vShelf.x) < .5) paint = spines(paint, vWorld.x, vShelf.y, far.x + far.y * .2);
  } else wood = floored(paint);
#else
  vec4 wood = texture(uGrain, vPlace);
#endif
  float line = skin.x < .5 ? wood.r : skin.x < 1.5 ? wood.g : skin.x < 2.5 ? wood.b : wood.a;
  // Dark grain is not only darker but also redder.
  paint *= pow(vec3(max(.05, 1. + (line - .5) * 1.7 * skin.y)), vec3(.92, 1.05, 1.2));
#ifndef SIMPLE
  // A colour that is not all there leaves old paper behind.
  if (uInked) paint = mix(vec3(.62, .5, .33), paint, vB.w);
#endif
  vec3 shine = mix(vec3(.04), paint, skin.w);
  paint *= 1. - skin.w * .86;

  // The light that was measured beforehand.
  vec3 settled;
#ifndef SIMPLE
  if (uLit == PROBE) {
    vec3 share = facing * facing;
    int ix = facing.x < 0. ? 0 : 2, iy = facing.y < 0. ? 4 : 6, iz = facing.z < 0. ? 8 : 10;
    // Probes are kept as they are, so nothing has to be undone here.
    vec3 a = share.x * uProbe[ix] + share.y * uProbe[iy] + share.z * uProbe[iz];
    vec3 b = share.x * uProbe[ix + 1] + share.y * uProbe[iy + 1] + share.z * uProbe[iz + 1];
    settled = uLight[0] * a.r + uLight[1] * a.g + uLight[2] * a.b + uLight[3] * b.r + uLight[4] * b.g + uLight[5] * b.b;
  } else
#endif
#ifndef BOUND
  // At the very edge of something, what lies between two corners can end up below nothing.
  if (uLit == CORNERS || uLit == COPY) settled = colours(max(vA.rgb, 0.), max(vB.rgb, 0.));
  else
#endif
  settled = colours(textureLod(uSheet, vA.xy, 0.).rgb, textureLod(uSheet, vA.xy + vec2(0., .5), 0.).rgb);
  settled = (settled + fromPatch(vWorld, facing)) * vA.w;
#ifndef BOUND
  if (uRods > 0) settled *= open(vWorld, facing);
#endif
  vec3 soft = paint * settled, hard = vec3(0.);

  // The sun. Nobody looks for it on the far side of something, or for a shadow where it does not get to in the first place.
  float lean = dot(facing, uSun), reached = lean > 0. ? sunAt(vWorld) : 0.;
  if (reached > 0.) hard = paint * uSunlight * lean * reached * (receiveShadow ? shadow(vWorld, face) : 1.) / 3.14159265;

#ifdef BOUND
  skin.z = mix(skin.z * .7, .7, gilt);
  shine = mix(shine, vec3(.62, .38, .11), gilt);
#endif
  if (skin.z > .01) {
    vec3 look = normalize(vWorld - cameraPosition);
    float edge = pow(1. - clamp(-dot(look, facing), 0., 1.), 5.);
    // Dark corners have nothing to mirror.
    float seen = clamp(dot(settled, vec3(.6)) * 2.2, 0., 1.);
    float most = .62;
#ifdef PATTERN
    if (uPattern <= PLANKS) most = .78;
#endif
    float rough = 1. - skin.z * (skin.w > .5 ? .72 : most) * (.86 + .28 * line);
    soft += mirrored(vWorld, reflect(look, facing), rough) * (shine + (1. - shine) * edge * skin.z) * mix(seen, 1., skin.w * .3) * mix(skin.z, 1., skin.w);
  }
  ${lit}

  made = vec4(onScreen(soft + hard + glow, true), 1.);
#ifndef SIMPLE
  if (uClear >= 0.) made.a = clear * uClear;
#endif
  // A hair lighter here and darker there, so that nobody sees steps in a wall.
  float grid = fract(sin(mod(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)), 3.141592653589793)) * 43758.5453);
  made.rgb += mix(vec3(.5, -.5, .5), vec3(-.5, .5, -.5), grid) / 255.;
}`;

const [vertexShader, fragmentShader] = [vertex({}), fragment({})];

/** The shader for one kind of thing. Almost everybody gets the same one. */
export function textOf(kind: Kind, also?: Also): Text & { defines: Record<string, string> } {
  return {
    ...(also ? { vertexShader: vertex(also), fragmentShader: fragment(also) } : { vertexShader, fragmentShader }),
    defines: kind === 'plain' ? {} : { [kind.toUpperCase()]: '' },
  };
}
