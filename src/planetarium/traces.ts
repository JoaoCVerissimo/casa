import * as THREE from 'three';
import { Shared } from '../casa/shared';

/**
 * Lines and dots of light: stars, the figures people see in them, the way of a planet, and of everything we have sent
 * there. They are as wide as they are, in pixels, no matter how far away. A dot is a line that ends where it begins.
 */

const TEXT = {
  vertexShader: /* glsl */ `
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
/** How large the window is, in dots. */
uniform vec2 uWindow;
/** How many dots a line gets for each pixel of its width, and how far from its ends it stops, in dots. */
uniform float uWide, uGap;
in vec2 position;
/** Where it begins and ends, and at what time something was there. */
in vec4 from, to, paint;
in float wide;
out vec4 vPaint;
/** How far along and how far off, and how long and how wide it is, in dots. Then where that is in the room, and when. */
out vec4 vAt;
out vec4 vWorld;
out float vNear;
void main() {
  vec4 a = modelMatrix * vec4(from.xyz, 1.), b = modelMatrix * vec4(to.xyz, 1.);
  vec3 one = (viewMatrix * a).xyz, two = (viewMatrix * b).xyz;
  // Whatever is behind the visitor does not get drawn, but the rest of the line does.
  const float NEAR = -.11;
  vec2 ends = vec2(0., 1.);
  if (one.z > NEAR) ends.x = (NEAR - one.z) / min(-1e-6, two.z - one.z);
  if (two.z > NEAR) ends.y = 1. - (NEAR - two.z) / min(-1e-6, one.z - two.z);
  float share = position.x < 0. ? ends.x : ends.y;
  vec4 p = projectionMatrix * vec4(mix(one, two, ends.x), 1.), q = projectionMatrix * vec4(mix(one, two, ends.y), 1.);
  vec2 s = p.xy / p.w * uWindow * .5, e = q.xy / q.w * uWindow * .5, way = e - s;
  float far = length(way);
  way = far > 1e-3 ? way / far : vec2(1., 0.);
  float half_ = abs(wide) * uWide * .5, reach = half_ + 1.;
  vec4 here = position.x < 0. ? p : q;
  here.xy += (way * position.x + vec2(-way.y, way.x) * position.y) * reach / (uWindow * .5) * here.w;
  bool lost = one.z > NEAR && two.z > NEAR || far > 0. && far < uGap * 2.;
  gl_Position = lost ? vec4(2., 2., 2., 1.) : here;
  vPaint = paint;
  // Everything else is measured on the screen, and not in the room. This undoes what the graphics card does to it.
  vNear = here.w;
  // A line that goes on in the next one has no round end. Otherwise both of them would cover the same dots.
  vAt = vec4(position.x < 0. ? -reach : far + reach, position.y * reach, far, wide < 0. ? -half_ : half_) * here.w;
  vWorld = vec4(mix(a.xyz, b.xyz, share), mix(from.w, to.w, share)) * here.w;
}`,
  fragmentShader: /* glsl */ `
precision highp float;
uniform float uGap, uNow, uLater, uClear, uSoft;
/** After how long a line has faded, and for how long it goes on after now. */
uniform vec2 uAge;
/** Where it stops: with a radius, at the edge of something round. With a negative one, at a horizon. */
uniform vec4 uCut;
in vec4 vPaint, vAt, vWorld;
in float vNear;
layout(location = 0) out vec4 made;
void main() {
  vec4 at = vAt / vNear, there = vWorld / vNear;
  bool cut = at.w < 0.;
  at.w = abs(at.w);
  if (cut && (at.x < 0. || at.x >= at.z)) discard;
  float past = max(uGap - at.x, at.x - at.z + uGap), d = cut ? abs(at.y) : length(vec2(max(0., past), at.y));
  // Something thinner than a dot is as wide as one, but not as bright.
  float a = clamp(max(at.w, .5) + .5 - d, 0., 1.) * min(1., at.w * 2.);
  // A glow has no edge: it gets weaker from the middle on.
  if (uSoft > 0.) a *= pow(1. - min(1., d / at.w), uSoft);
  if (uCut.w > 0.) a *= 1. - smoothstep(uCut.w * .96, uCut.w, length(there.xz - uCut.xz));
  else if (uCut.w < 0.) a *= smoothstep(uCut.y, uCut.y - uCut.w, there.y);
  if (there.w > uNow) a *= uLater * (1. - smoothstep(uAge.y * .7, uAge.y, there.w - uNow));
  else if (uAge.x < 1e8) a *= mix(.16, 1., exp(-(uNow - there.w) / uAge.x));
  a *= vPaint.a * (uClear < 0. ? 1. : uClear);
  if (a < .003) discard;
  made = vec4(vPaint.rgb * a, a);
}`,
};

/** How they go on top of what is there: they add to it, the brighter one of both wins, or they cover it. */
const WAYS = {
  add: { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation },
  most: { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.MaxEquation },
  over: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation },
} as const;

/** Numbers for all lines in one lot. */
const knobs = () => ({
  uWindow: { value: new THREE.Vector2(1, 1) },
  uWide: { value: 1 },
  uGap: { value: 0 },
  uNow: { value: Infinity },
  uLater: { value: 1 },
  uSoft: { value: 0 },
  uAge: { value: new THREE.Vector2(1e9, 1e9) },
  // Nothing gets cut off unless somebody says so. A new Vector4 has a 1 at its end.
  uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
});

const SQUARE = [-1, -1, 1, -1, 1, 1, -1, 1];
const view = new THREE.Vector4();

export type Rgba = readonly [r: number, g: number, b: number, a?: number];

/** A lot of them, drawn in one go. */
export class Traces {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, Shared>;
  readonly knobs = knobs();
  /** How much wider they are than somebody said. */
  thick = 1;
  /** How far from both ends of a line there is nothing, in pixels. */
  gap = 0;
  private from: THREE.InstancedBufferAttribute;
  private to: THREE.InstancedBufferAttribute;
  private paint: THREE.InstancedBufferAttribute;
  private wide: THREE.InstancedBufferAttribute;

  constructor(readonly most: number, way: keyof typeof WAYS = 'most', more: THREE.MaterialParameters = {}) {
    const g = new THREE.InstancedBufferGeometry();
    this.mesh = new THREE.Mesh(g, new Shared(TEXT, this.knobs, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, ...WAYS[way], ...more }));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SQUARE), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const list = (name: string, values: Float32Array | Uint8Array, size: number, whole = false) => {
      const it = new THREE.InstancedBufferAttribute(values, size, whole);
      g.setAttribute(name, it);
      return it;
    };
    this.from = list('from', new Float32Array(most * 4), 4);
    this.to = list('to', new Float32Array(most * 4), 4);
    this.paint = list('paint', new Uint8Array(most * 4), 4, true);
    this.wide = list('wide', new Float32Array(most), 1);
    g.instanceCount = 0;
    // Nobody could work it out from a square.
    g.boundingSphere = new THREE.Sphere();
    this.mesh.frustumCulled = false;
    this.mesh.onBeforeRender = (renderer) => {
      renderer.getCurrentViewport(view);
      const dots = renderer.getPixelRatio();
      this.knobs.uWindow.value.set(view.z, view.w);
      this.knobs.uWide.value = dots * this.thick;
      this.knobs.uGap.value = dots * this.gap;
      this.mesh.material.uniformsNeedUpdate = true;
    };
  }

  get many(): number {
    return this.mesh.geometry.instanceCount;
  }
  /** Forgets everything from there on. */
  set many(n: number) {
    this.mesh.geometry.instanceCount = n;
  }

  /** Adds one. The last number of each end says when something was there. Gives back which one it is. */
  add(from: ArrayLike<number>, to: ArrayLike<number>, paint: Rgba, wide: number): number {
    const i = this.many;
    if (i >= this.most) throw new Error(`There is only room for ${this.most} of them.`);
    this.many = i + 1;
    this.move(i, from, to);
    this.tint(i, paint);
    this.wide.array[i] = wide;
    this.wide.needsUpdate = true;
    return i;
  }

  /** Takes one to somewhere else. */
  move(i: number, from: ArrayLike<number>, to: ArrayLike<number> = from): void {
    for (let k = 0; k < 4; k++) {
      this.from.array[i * 4 + k] = from[k] ?? 0;
      this.to.array[i * 4 + k] = to[k] ?? 0;
    }
    this.from.needsUpdate = this.to.needsUpdate = true;
  }

  /** Gives one another colour. */
  tint(i: number, [r, g, b, a = 1]: Rgba): void {
    this.paint.array.set([r, g, b, a].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), i * 4);
    this.paint.needsUpdate = true;
  }

  /** A line through many points, one after the other. `size` is how many numbers there are to each of them. */
  line(points: ArrayLike<number>, size: 3 | 4, paint: Rgba, wide: number): void {
    const at = (i: number) => Array.from({ length: size }, (_, k) => points[i * size + k]!);
    for (let i = 0; i + 1 < points.length / size; i++) this.add(at(i), at(i + 1), paint, -wide);
  }
}
