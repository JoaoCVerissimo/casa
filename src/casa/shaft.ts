import * as THREE from 'three';
import type { Vec } from './plan';

/** A hole the sun shines through. In a roof `wide` goes along x and `high` along z, and in a wall to the west or the east `wide` goes along z. */
interface Hole {
  at: Vec;
  wide: number;
  high: number;
  /** For windows: where the wall across from them is. */
  until?: number;
}

/** Sunlight you can see, because there is dust in the air. For every pixel it works out how far you look through the light. */
export class Shaft {
  readonly mesh: THREE.Mesh;
  private way = { value: new THREE.Vector3(0, -1, 0) };
  private slope = { value: new THREE.Vector2() };
  private ends = { value: new THREE.Vector2() };
  private colour = { value: new THREE.Color(0, 0, 0) };

  constructor(private hole: Hole) {
    const { at, wide, high, until } = hole;
    const roof = until === undefined;
    // Straight through the hole, and the two ways across it.
    const [through, across] = roof ? ['y', 'xz'] : ['x', 'zy'];
    const material = new THREE.ShaderMaterial({
      uniforms: { uWay: this.way, uSlope: this.slope, uEnds: this.ends, uColour: this.colour, uAt: { value: new THREE.Vector3(...at) }, uHalf: { value: new THREE.Vector2(wide / 2, high / 2) } },
      vertexShader: `
uniform vec3 uWay;
varying vec3 vWorld;
void main() {
  vec3 p = vec3(0.);
  p.${across} = position.xz;
  vWorld = (modelMatrix * vec4(p + uWay * position.y, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`,
      fragmentShader: `
uniform vec3 uColour, uAt;
uniform vec2 uSlope, uHalf, uEnds;
varying vec3 vWorld;
void main() {
  vec3 d = normalize(vWorld - cameraPosition);
  // Pushed straight again, the light is a plain box.
  vec2 q = cameraPosition.${across} - uAt.${across} - uSlope * (cameraPosition.${through} - uAt.${through}), v = d.${across} - uSlope * d.${through};
  v += step(abs(v), vec2(1e-5)) * 1e-5;
  vec2 a = (-uHalf - q) / v, b = (uHalf - q) / v;
  vec2 low = min(a, b), high = max(a, b);
  float s = abs(d.${through}) < 1e-5 ? 1e-5 : d.${through}, c = (uEnds.x - cameraPosition.${through}) / s, e = (uEnds.y - cameraPosition.${through}) / s;
  float from = max(max(low.x, low.y), max(min(c, e), 0.)), until = min(min(high.x, high.y), max(c, e));
  ${roof ? '' : 'if (d.y < -1e-5) until = min(until, -cameraPosition.y / d.y);'}
  float through = max(0., until - from), mid = cameraPosition.${through} + d.${through} * (from + until) * .5;
  // It is brightest where it comes in.
  gl_FragColor = vec4(uColour * (1. - exp(-through * .42)) * (.5 + .5 * (mid - uEnds.y) / (uEnds.x - uEnds.y)), 1.);
}`,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      // Its far end lies right on the floor, or on a wall. The light always goes on top of that.
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });
    const box = new THREE.BoxGeometry(wide, 1, high).translate(0, 0.5, 0);
    // The same box a second time, inside out. Asking for the back of things instead would take another shader.
    const sides = [...box.index!.array];
    box.setIndex([...sides, ...[...sides].reverse()]);
    this.mesh = new THREE.Mesh(box, material);
    this.mesh.frustumCulled = false;
    this.mesh.position.set(...at);
    // From outside the near side of it is drawn, so that the light lies on whatever is in it. From inside, all there is is the far side.
    this.mesh.onBeforeRender = (_renderer, _scene, camera) => {
      const { x, y, z } = camera.position;
      const [t, s, r] = roof ? [y, x, z] : [x, z, y];
      const [from, to] = [this.ends.value.x, this.ends.value.y];
      const off = t - (roof ? at[1] : at[0]);
      const inside = (t - from) * (t - to) < 0 && Math.abs(s - (roof ? at[0] : at[2]) - this.slope.value.x * off) < wide / 2 && Math.abs(r - (roof ? at[2] : at[1]) - this.slope.value.y * off) < high / 2;
      // Pushing it over can turn it inside out.
      box.setDrawRange((!roof && this.way.value.x > 0) === inside ? sides.length : 0, sides.length);
    };
  }

  /** `sun` points to where the sun is. */
  set(sun: THREE.Vector3, colour: readonly [number, number, number]): void {
    const { at, high, until } = this.hole;
    const speed = until === undefined ? sun.y : sun.x * Math.sign(at[0] - until);
    this.mesh.visible = sun.y > 0.05 && speed > 0.05 && Math.max(...colour) > 0.01;
    if (!this.mesh.visible) return;
    const far = Math.min(until === undefined ? at[1] / speed : Math.min(Math.abs(at[0] - until) / speed, (at[1] + high / 2) / sun.y), 14);
    this.way.value.copy(sun).multiplyScalar(-far);
    if (until === undefined) {
      this.slope.value.set(sun.x, sun.z).divideScalar(sun.y);
      this.ends.value.set(at[1], 0);
    } else {
      this.slope.value.set(sun.z, sun.y).divideScalar(sun.x);
      this.ends.value.set(at[0], at[0] - sun.x * far);
    }
    this.colour.value.setRGB(...colour).multiplyScalar(0.05);
  }
}
