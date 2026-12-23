import * as THREE from 'three';
import type { Vec } from './plan';

/**
 * Sunlight you can see, because there is dust in the air, under a square hole in the roof. For every
 * pixel it works out how far you look through the light, so it is right from any side, even from inside.
 */
export class Shaft {
  readonly mesh: THREE.Mesh;
  private to = { value: new THREE.Vector3(0, -1, 0) };
  private slope = { value: new THREE.Vector2() };
  private colour = { value: new THREE.Color(0, 0, 0) };

  constructor(private at: Vec, wide: number, deep: number) {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTo: this.to, uSlope: this.slope, uColour: this.colour, uAt: { value: new THREE.Vector3(...at) }, uHalf: { value: new THREE.Vector2(wide / 2, deep / 2) } },
      vertexShader: `
uniform vec3 uTo;
varying vec3 vWorld;
void main() {
  vWorld = (modelMatrix * vec4(vec3(position.x, 0., position.z) + uTo * position.y, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`,
      fragmentShader: `
uniform vec3 uColour, uAt;
uniform vec2 uSlope, uHalf;
varying vec3 vWorld;
void main() {
  vec3 d = normalize(vWorld - cameraPosition);
  // Pushed upright again, the light is a plain box.
  vec2 q = cameraPosition.xz - uAt.xz - uSlope * (cameraPosition.y - uAt.y), v = d.xz - uSlope * d.y;
  v += step(abs(v), vec2(1e-5)) * 1e-5;
  vec2 a = (-uHalf - q) / v, b = (uHalf - q) / v;
  vec2 low = min(a, b), high = max(a, b);
  float y = abs(d.y) < 1e-5 ? 1e-5 : d.y, c = -cameraPosition.y / y, e = (uAt.y - cameraPosition.y) / y;
  float from = max(max(low.x, low.y), max(min(c, e), 0.)), until = min(min(high.x, high.y), max(c, e));
  float through = max(0., until - from), mid = cameraPosition.y + d.y * (from + until) * .5;
  gl_FragColor = vec4(uColour * (1. - exp(-through * .42)) * (.5 + .5 * mid / uAt.y), 1.);
}`,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
    });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, 1, deep).translate(0, 0.5, 0), material);
    this.mesh.frustumCulled = false;
    this.mesh.position.set(...at);
  }

  /** `sun` points to where the sun is. */
  set(sun: THREE.Vector3, colour: readonly [number, number, number]): void {
    this.mesh.visible = sun.y > 0.05 && Math.max(...colour) > 0.01;
    const far = Math.min(this.at[1] / Math.max(0.05, sun.y), 14);
    this.to.value.copy(sun).multiplyScalar(-far);
    this.slope.value.set(sun.x, sun.z).divideScalar(Math.max(0.05, sun.y));
    this.colour.value.setRGB(...colour).multiplyScalar(0.05);
  }
}
