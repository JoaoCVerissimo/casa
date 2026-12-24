import * as THREE from 'three';
import { SCREEN } from '../../casa/screen';
import { Shared } from '../../casa/shared';
import { linear } from '../../casa/skins';
import { onRest, REST, SHADES } from '../plan';
import { air, probe } from '../stuff';
import { type Format, HIGH } from './format';
import { open, type Side } from './open';

/** The open book as the room sees it: its cover, all those pages, the shadow below it, and a leaf on its way from one side to the other. */

/** How thick the boards are, how high the pages lie, and how far the boards stick out. */
const [BOARD, BLOCK, RIM] = [0.0035, 0.016, 0.007];
/** How far the edges of all the other pages can be seen on both sides, if there are none, and if all of them are there. */
const [FEW, MANY] = [0.0045, 0.0085];
/** White paper next to a lamp is too bright to read. Eyes get used to that, so here nothing gets brighter than this. */
const WHITE = 0.86;
/** Where the lower edge of the book is on its rest. */
export const FOOT = 0.034;
/** Its pages are that far above the wood. */
export const TOP = BLOCK;

const TEXT = {
  vertexShader: /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform int uWhat;
uniform vec2 uPage;
uniform float uThrough, uShare;
in vec3 position, normal;
in vec2 uv;
in float part, flare;
out vec3 vAt, vFace;
out vec2 vUv;
out float vPart;
const float PI = 3.14159265, AHEAD = .24;
// The same sums as in bend.ts.
vec4 leaf(float s, float t) {
  float share = clamp(uShare + (.5 - t) * .07 * sin(uShare * PI), 0., 1.);
  float a = PI * smoothstep(0., 1., (share - AHEAD) / (1. - AHEAD)), k = PI * smoothstep(0., 1., share / (1. - AHEAD)) - a, end = a + k * s;
  vec2 at = abs(k * s) < 1e-3 ? s * vec2(cos(end), sin(end)) : vec2(sin(end) - sin(a), cos(a) - cos(end)) / k;
  return vec4(at, cos(end), sin(end));
}
void main() {
  vec3 p = position;
  vFace = normal;
  if (uWhat == 2) {
    vec4 it = leaf(uv.x, uv.y);
    vec3 up = vec3(leaf(uv.x, uv.y + .02).xy - leaf(uv.x, uv.y - .02).xy, 0.) * uPage.x;
    p = vec3(it.x * uPage.x, uv.y * uPage.y, ${BLOCK} + it.y * uPage.x);
    vFace = normalize(cross(vec3(it.z, 0., it.w), vec3(up.x, .04 * uPage.y, up.y)));
  }
  p.x += sign(flare) * mix(${FEW}, ${MANY}, flare < 0. ? uThrough : 1. - uThrough) * abs(flare);
  vAt = p;
  vUv = uv;
  vPart = part;
  gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.));
  // A leaf that lies flat lies exactly where the page below it is, but it is the one that can be seen.
  if (uWhat == 2) gl_Position.z -= 1.5e-4 * gl_Position.w;
}`,
  fragmentShader: /* glsl */ `
precision highp float;
precision highp int;
uniform int uWhat;
uniform vec2 uPage;
uniform float uClear, uShare, uLift, uBase;
uniform vec3 uLight, uLamp, uCloth;
/** Around the text on the right page: towards the spine, outside, above and below. And how far its lines are from each other. */
uniform vec4 uMargins;
uniform float uLine;
/** What is on the left, on the right, and on both sides of the leaf: 0 is nothing, 1 is a picture of it, 2 is something like lines, 3 is a picture that is white wherever nothing is printed. */
uniform ivec4 uInk;
uniform sampler2D uLeft, uRight, uFront, uBack;
in vec3 vAt, vFace;
in vec2 vUv;
in float vPart;
layout(location = 0) out vec4 made;
${SCREEN}
const float PI = 3.14159265, AHEAD = .24;
const vec3 PAPER = vec3(.905, .796, .598);
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
/** The lamp next to it: how much of its light gets here, compared with the middle of the book. */
float lamp(vec3 face) {
  vec3 to = uLamp - vAt;
  float d = dot(to, to);
  float v = max(0., dot(face, to)) / (d * sqrt(d)) * uBase;
  // Near the lamp it is brighter, but not so bright that nobody could read there.
  return v / (1. + .42 * max(0., v - 1.));
}
/** Something like a page full of words, for whoever stands too far away to read them. */
vec4 lines(vec2 uv, bool left) {
  vec2 p = uv * uPage;
  vec4 m = left ? uMargins.yxzw : uMargins;
  float n = floor((uPage.y - m.z - p.y) / uLine), y = fract((uPage.y - m.z - p.y) / uLine);
  if (p.x < m.x || p.x > uPage.x - m.y || p.y < m.w || p.y > uPage.y - m.z) return vec4(0.);
  float end = hash(vec2(n, left ? 3. : 8.));
  if (end > .86 && p.x > m.x + (uPage.x - m.x - m.y) * (.3 + 2. * (end - .86))) return vec4(0.);
  if (hash(vec2(n - 1., left ? 3. : 8.)) > .86 && p.x < m.x + uLine) return vec4(0.);
  // Words are a little darker or lighter, and from here their letters are only a grey line with a rough edge.
  float at = p.x / uLine, words = smoothstep(.2, .34, noise(vec2(at * 1.6, n * 7. + (left ? 0. : 90.)))), rough = noise(vec2(at * 9., n * 3.));
  float a = (.34 + .16 * rough) * words * smoothstep(.2 + .1 * rough, .42, y) * smoothstep(.76, .6, y);
  return vec4(vec3(.16, .1, .055) * a, a);
}
vec4 ink(int kind, sampler2D it, vec2 uv, bool left) {
  return kind == 1 ? texture(it, uv) : kind == 2 ? lines(uv, left) : kind == 3 ? vec4(texture(it, uv).rgb, -1.) : vec4(0.);
}
/** What a page still sees next to a standing leaf: how much of the sky, and how much of the lamp. */
vec2 seen(vec2 p) {
  if (uShare < 0.) return vec2(1.);
  float a = PI * smoothstep(0., 1., (uShare - AHEAD) / (1. - AHEAD)), k = PI * smoothstep(0., 1., uShare / (1. - AHEAD)) - a;
  vec2 it = vec2(1.);
  float lamp = atan(uLamp.z, uLamp.x - p.x);
  for (int i = 1; i < 5; i++) {
    float s = float(i) / 4., end = a + k * s;
    vec2 at = abs(k * s) < 1e-3 ? s * vec2(cos(end), sin(end)) : vec2(sin(end) - sin(a), cos(a) - cos(end)) / k;
    vec2 to = at * uPage.x - vec2(p.x, -.004);
    float c = to.x / length(to), up = atan(to.y, to.x);
    // The leaf begins at the spine, so everything between that and its edge is behind it.
    it = min(it, p.x > 0. ? vec2(.5 - .5 * c, smoothstep(.2, -.18, lamp - up)) : vec2(.5 + .5 * c, smoothstep(-.18, .2, lamp - up)));
  }
  // Once it lies flat, there is nothing left of all that.
  return mix(vec2(1.), it, smoothstep(0., .07, min(uShare, 1. - uShare)));
}
void main() {
  if (uWhat == 0) {
    // What the book keeps from the wood below it.
    vec2 half_ = vec2(uPage.x + ${(MANY + 0.004).toFixed(4)}, uPage.y * .5 + ${RIM}), d = abs(vAt.xy - vec2(0., uPage.y * .5)) - half_;
    float far = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
    made = vec4(.05, .02, .005, .72 * exp(-max(0., far) / .011) * uClear);
    return;
  }
  vec3 face = normalize(vFace);
  bool turned = uWhat == 2 && !gl_FrontFacing;
  if (turned) face = -face;
  float x = uWhat == 2 ? vUv.x * uPage.x : abs(vAt.x);
  vec3 paint;
  vec4 on = vec4(0.);
  float shade = 1.;
  if (uWhat == 2 || vPart > 2.5) {
    paint = PAPER * (1. + .035 * (noise(vAt.xy * 900.) - .5) + .03 * (noise(vAt.yx * 60.) - .5));
    // Pages go down where they are bound.
    shade *= 1. - .5 * exp(-x / .0042) - .17 * exp(-x / .017);
    shade *= 1. + .035 * smoothstep(.012, .03, x) * smoothstep(.07, .035, x);
    if (uWhat == 2) {
      on = turned ? ink(uInk.w, uBack, vec2(1. - vUv.x, vUv.y), true) : ink(uInk.z, uFront, vUv, false);
      // Against the light one can see what is on the other side.
      float behind = lamp(-face) * .4 * smoothstep(0., .25, sin(uShare * PI));
      vec4 other = turned ? ink(uInk.z, uFront, vUv, false) : ink(uInk.w, uBack, vec2(1. - vUv.x, vUv.y), true);
      shade *= .6 + .4 * lamp(face) + behind * (1. - .5 * (other.a < 0. ? 1. - other.g : other.a));
    } else {
      bool left = vAt.x < 0.;
      on = left ? ink(uInk.x, uLeft, vec2(1. + vAt.x / uPage.x, vAt.y / uPage.y), true) : ink(uInk.y, uRight, vec2(vAt.x / uPage.x, vAt.y / uPage.y), false);
      vec2 free = seen(vAt.xy);
      shade *= .6 * mix(.3, 1., smoothstep(0., .8, free.x)) + .4 * lamp(face) * mix(.35, 1., free.y);
    }
  } else if (vPart > 1.5) {
    // The edges of all the others.
    float many = abs(face.y) > .5 ? vAt.z * 2600. : (abs(vAt.x) - uPage.x) * 2300.;
    float wide = fwidth(many);
    paint = PAPER * mix(.8, mix(.62, .92, smoothstep(.25, .75, abs(fract(many) - .5) * 2.)), clamp(1.4 - wide, 0., 1.));
    shade *= .55 + .3 * lamp(vec3(0., 0., 1.));
    if (abs(face.y) < .5) shade *= smoothstep(-.4, 1., (vAt.z - ${BOARD}) / ${(BLOCK - BOARD).toFixed(4)});
  } else {
    paint = uCloth * (.86 + .28 * noise(vAt.xy * vec2(2400., 1100.)) * noise(vAt.xy * vec2(1100., 2400.)) * 2.);
    shade *= .5 + .5 * lamp(face);
  }
  vec3 screen = onScreen(paint * uLight * shade, true);
  // Photographs lie on the paper like a film. That is how a page shows them as well.
  if (on.a < 0.) made = vec4(screen * on.rgb, 1.);
  // Ink is as dark as the letters of the page itself, because those take over once the leaf lies flat.
  else made = vec4(screen * (1. - on.a) + on.rgb * min(1., .4 + .6 * shade), 1.);
}`,
};

type Uniforms = Record<string, THREE.IUniform>;
class Leafy extends Shared {
  constructor(all: Uniforms, what: number, more: THREE.MaterialParameters = {}) {
    super(TEXT, { ...all, uWhat: { value: what } }, more);
  }
}

/** Flat pieces: four corners, where they face, what they are made of, and whether they give way when the book gets thicker. */
type Quad = { corners: [x: number, y: number, z: number, flare?: number][]; face: [number, number, number]; part: 1 | 2 | 3 };
function shape(quads: Quad[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const all = quads.flatMap(({ corners, face, part }) => corners.map(([x, y, z, flare = 0]) => ({ p: [x, y, z], face, part, flare })));
  g.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap((c) => c.p), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(all.flatMap((c) => c.face), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(all.length * 2), 2));
  g.setAttribute('part', new THREE.Float32BufferAttribute(all.map((c) => c.part), 1));
  g.setAttribute('flare', new THREE.Float32BufferAttribute(all.map((c) => c.flare), 1));
  g.setIndex(quads.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)));
  return g;
}

/** Everything but the leaf, for pages that are so wide. */
function bound(w: number, h: number): THREE.BufferGeometry {
  const [a, b] = [-w, w];
  const [l, r] = [-(w + MANY + 0.004), w + MANY + 0.004];
  const [low, high] = [-RIM, h + RIM];
  return shape([
    { part: 3, face: [0, 0, 1], corners: [[a, 0, BLOCK], [b, 0, BLOCK], [b, h, BLOCK], [a, h, BLOCK]] },
    { part: 2, face: [0.6, 0, 0.8], corners: [[b, 0, BLOCK], [b, 0, BOARD, 1], [b, h, BOARD, 1], [b, h, BLOCK]] },
    { part: 2, face: [-0.6, 0, 0.8], corners: [[a, 0, BOARD, -1], [a, 0, BLOCK], [a, h, BLOCK], [a, h, BOARD, -1]] },
    { part: 2, face: [0, -1, 0], corners: [[a, 0, BOARD, -1], [b, 0, BOARD, 1], [b, 0, BLOCK], [a, 0, BLOCK]] },
    { part: 2, face: [0, 1, 0], corners: [[b, h, BOARD, 1], [a, h, BOARD, -1], [a, h, BLOCK], [b, h, BLOCK]] },
    { part: 1, face: [0, 0, 1], corners: [[l, low, BOARD], [r, low, BOARD], [r, high, BOARD], [l, high, BOARD]] },
    { part: 1, face: [0, -1, 0], corners: [[l, low, 0], [r, low, 0], [r, low, BOARD], [l, low, BOARD]] },
    { part: 1, face: [0, 1, 0], corners: [[r, high, 0], [l, high, 0], [l, high, BOARD], [r, high, BOARD]] },
    { part: 1, face: [1, 0, 0], corners: [[r, low, 0], [r, high, 0], [r, high, BOARD], [r, low, BOARD]] },
    { part: 1, face: [-1, 0, 0], corners: [[l, high, 0], [l, low, 0], [l, low, BOARD], [l, high, BOARD]] },
  ]);
}

export class Leaves {
  readonly group = new THREE.Group();
  /** Where something changes while a leaf is in the air. */
  readonly air: THREE.Box3;
  /** The book itself. */
  readonly box = new THREE.Box3();
  private uniforms = {
    uPage: { value: new THREE.Vector2(0.2, HIGH) },
    uThrough: { value: 0.3 },
    uShare: { value: -1 },
    uBase: { value: 1 },
    uLight: { value: new THREE.Color() },
    uLamp: { value: new THREE.Vector3() },
    uCloth: { value: new THREE.Color() },
    uMargins: { value: new THREE.Vector4() },
    uLine: { value: 0.008 },
    uInk: { value: [2, 2, 0, 0] },
    uLeft: { value: null as THREE.Texture | null },
    uRight: { value: null as THREE.Texture | null },
    uFront: { value: null as THREE.Texture | null },
    uBack: { value: null as THREE.Texture | null },
  };
  private body: THREE.Mesh;
  private shade: THREE.Mesh;
  private leaf: THREE.Mesh;
  private printed = new WeakMap<HTMLCanvasElement, THREE.CanvasTexture>();
  private nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  private was = '';

  constructor(private renderer: THREE.WebGLRenderer, small: boolean) {
    const { group, uniforms: u } = this;
    group.position.set(...onRest(0, FOOT, 0));
    group.rotation.x = REST.lean - Math.PI / 2;
    group.updateMatrixWorld();
    this.nothing.needsUpdate = true;
    for (const it of [u.uLeft, u.uRight, u.uFront, u.uBack]) it.value = this.nothing;
    this.body = new THREE.Mesh(bound(0.2, HIGH), new Leafy(u, 1));
    const flat = new THREE.PlaneGeometry(1, 1, 1, 1);
    this.shade = new THREE.Mesh(this.full(flat), new Leafy(u, 0, { transparent: true, depthWrite: false }));
    this.leaf = new THREE.Mesh(this.full(new THREE.PlaneGeometry(1, 1, small ? 20 : 34, small ? 6 : 10)), new Leafy(u, 2, { side: THREE.DoubleSide }));
    this.leaf.visible = false;
    for (const it of [this.shade, this.body, this.leaf]) {
      it.frustumCulled = false;
      group.add(it);
    }
    // The lamp on the table, seen from the book.
    const [lamp] = SHADES;
    group.worldToLocal(u.uLamp.value.set(...lamp!.at).setY(lamp!.at[1] - 0.03));
    const to = u.uLamp.value.clone().sub(new THREE.Vector3(0, HIGH / 2, BLOCK));
    u.uBase.value = to.length() ** 3 / to.z;
    this.air = new THREE.Box3();
    this.fit(open.format);
    this.cloth('#6e2f2a');
  }
  /** Everything that is drawn with this shader has all of these, so that one shader is enough. */
  private full(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const many = g.attributes.position!.count;
    for (const name of ['part', 'flare']) g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(many), 1));
    return g;
  }

  /** Pages of another size. */
  fit(f: Format): void {
    const { uniforms: u } = this;
    const k = 1 / f.scale;
    const w = f.wide * k;
    u.uPage.value.set(w, HIGH);
    u.uMargins.value.set(f.inner * k, f.outer * k, f.above * k, HIGH - (f.above + f.tall) * k);
    u.uLine.value = f.line * k;
    this.body.geometry.dispose();
    this.body.geometry = bound(w, HIGH);
    this.shade.scale.set((w + 0.1) * 2, HIGH + 0.14, 1);
    this.shade.position.set(0, HIGH / 2, 0.0008);
    // It gets moved around by the shader, which looks at the corners before they are.
    this.shade.geometry.dispose();
    this.shade.geometry = this.full(new THREE.PlaneGeometry((w + 0.1) * 2, HIGH + 0.14).translate(0, HIGH / 2, 0.0008));
    this.shade.scale.setScalar(1);
    this.shade.position.setScalar(0);
    const around = (up: number, more: number) => new THREE.Box3(new THREE.Vector3(-w - more, -more, 0), new THREE.Vector3(w + more, HIGH + more, up)).applyMatrix4(this.group.matrixWorld);
    this.box.copy(around(BLOCK, 0.01));
    this.air.copy(around(w * 1.03 + BLOCK, 0.03));
    this.was = '';
  }

  cloth(colour: string): void {
    this.uniforms.uCloth.value.setRGB(...linear(colour));
    this.was = '';
  }

  /** The time of day has changed. */
  settle(): void {
    const around = probe('book');
    const light = air.uLight.value;
    const { uLight } = this.uniforms;
    const it = uLight.value.setRGB(0, 0, 0);
    // It leans back, so it gets a part of what comes from above, and a part of what comes from the room.
    for (const [side, share] of [[3, Math.cos(REST.lean) ** 2], [5, Math.sin(REST.lean) ** 2]] as const) around[side]!.forEach((v, i) => it.add(light[i]!.clone().multiplyScalar(v * share)));
    // Lamps are yellow, and eyes know that. They still see paper.
    const grey = it.r * 0.3 + it.g * 0.59 + it.b * 0.11;
    it.lerp(new THREE.Color(grey, grey, grey), 0.45);
    it.multiplyScalar(WHITE / Math.max(it.r, it.g, it.b));
    this.was = '';
  }

  private texture(it: HTMLCanvasElement): THREE.CanvasTexture {
    let map = this.printed.get(it);
    if (!map) {
      map = new THREE.CanvasTexture(it);
      map.colorSpace = THREE.NoColorSpace;
      map.premultiplyAlpha = true;
      map.anisotropy = 8;
      this.printed.set(it, map);
    }
    return map;
  }
  /** Another picture has been painted there, so the graphics card needs it. */
  send(it: HTMLCanvasElement): void {
    const map = this.texture(it);
    const { width, height } = (map.userData as { size?: { width: number; height: number } }).size ?? it;
    // It has been cut to that size once and for all.
    if (width !== it.width || height !== it.height) map.dispose();
    (map.userData as { size?: object }).size = { width: it.width, height: it.height };
    map.needsUpdate = true;
    this.renderer.initTexture(map);
  }

  /** Looks at what is open. True if it has to be drawn again. */
  set(): boolean {
    const { uniforms: u } = this;
    const { faces, leaf, through, there } = open;
    const bare = there && leaf === null;
    const show = (it: Side, slot: THREE.IUniform<THREE.Texture | null>): number => {
      if (bare || it === 'blank') return 0;
      if (it === 'lines') return 2;
      slot.value = this.texture(it);
      return it.dataset.white ? 3 : 1;
    };
    const ink = [show(faces.left, u.uLeft), show(faces.right, u.uRight), show(faces.front, u.uFront), show(faces.back, u.uBack)];
    const now = `${ink} ${leaf} ${through.toFixed(3)} ${[u.uLeft, u.uRight, u.uFront, u.uBack].map((s) => `${s.value?.id}.${s.value?.version}`)}`;
    if (now === this.was) return false;
    this.was = now;
    u.uInk.value = ink;
    u.uThrough.value = through;
    u.uShare.value = leaf ?? -1;
    this.leaf.visible = leaf !== null;
    // three.js only looks at numbers again that it has been told about.
    for (const it of [this.body, this.leaf]) (it.material as Shared).uniformsNeedUpdate = true;
    return true;
  }
}
