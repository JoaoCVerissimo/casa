import * as THREE from 'three';
import { Shaders } from './shaders';

/**
 * Wood, leather and plaster, drawn by the graphics card when the page opens, so nobody has to
 * download them. One picture with a kind of grain in each channel: quarter-sawn wood, plain-sawn
 * wood with its arches, leather, and the uneven tone of anything old.
 */

/** Metres of material in the picture, along the grain and across it. */
export const CUT = [1.6, 0.8] as const;

const vertex = `
void main() { gl_Position = vec4(position.xy, 0., 1.); }`;

const fragment = `
precision highp float;
precision highp int;
layout(location = 0) out vec4 made;
uniform vec2 uSize;

float dice(ivec2 p) {
  uvec2 q = 1103515245U * ((uvec2(p) >> 1U) ^ uvec2(p).yx);
  uint n = 1103515245U * (q.x ^ (q.y >> 3U));
  return float(n) * (1. / float(0xffffffffU));
}
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(dice(i), dice(i + ivec2(1, 0)), f.x), mix(dice(i + ivec2(0, 1)), dice(i + ivec2(1, 1)), f.x), f.y);
}
float clouds(vec2 p) {
  float sum = 0., much = .5;
  for (int i = 0; i < 5; i++) { sum += much * noise(p); p = p * 2.03 + 17.3; much *= .5; }
  return sum / .97;
}
/** A year in the life of a tree: it darkens slowly, and then winter comes. */
float year(float r) {
  float f = fract(r);
  return smoothstep(0., .72, f) * (1. - smoothstep(.86, 1., f));
}
/** Short dark lines, which is what the pores of a hardwood look like once it is cut. */
float pores(vec2 m) {
  float a = noise(vec2(m.x * 26., m.y * 900.)) * noise(vec2(m.x * 70. + 9., m.y * 620. + 40.));
  return smoothstep(.34, .72, a);
}
float cells(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 o = ivec2(x, y);
    vec2 d = vec2(o) + vec2(dice(i + o), dice(i + o + ivec2(71, 113))) - f;
    float l = dot(d, d);
    if (l < a) { b = a; a = l; } else if (l < b) b = l;
  }
  return sqrt(b) - sqrt(a);
}

void main() {
  vec2 m = gl_FragCoord.xy / uSize * vec2(${CUT[0].toFixed(2)}, ${CUT[1].toFixed(2)}) + 3.;

  // Quarter-sawn: straight lines that wander a little.
  float w = m.y + .010 * (clouds(vec2(m.x * 1.1, m.y * 5.)) - .5) + .0022 * (noise(vec2(m.x * 7., m.y * 30.)) - .5);
  float lines = .42 * noise(vec2(m.x * .7, w * 330.)) + .34 * noise(vec2(m.x * .5 + 5., w * 130.)) + .24 * noise(vec2(m.x * .4, w * 34.));
  float straight = .5 + (lines - .5) * 1.5 - .22 * pores(m) + .16 * (clouds(vec2(m.x * 1.6, m.y * 3.)) - .5);

  // Plain-sawn: the same years, cut so that they show up as arches.
  vec2 c = m - vec2(3., 3.4);
  float bend = c.y * c.y * 30. - c.x * .75 + .34 * (clouds(vec2(m.x * 1.4, m.y * 4.)) - .5) + .03 * noise(vec2(m.x * 9., m.y * 60.));
  float figured = .72 - .5 * year(bend * 8.) + .22 * (noise(vec2(m.x * 1.2, m.y * 210.)) - .5) - .2 * pores(m + 7.) + .2 * (clouds(m * 2.3) - .5);

  // Leather: small cells with creases between them, and wear.
  float hide = smoothstep(.0, .32, cells(m * 420.));
  float leather = .36 + .3 * hide + .3 * (clouds(m * 9.) - .5) + .25 * (clouds(m * 55.) - .5) + .12;

  float mottled = .5 + .8 * (clouds(m * 5.) - .5) + .3 * (clouds(m * 60.) - .5);
  made = clamp(vec4(straight, figured, leather, mottled), 0., 1.);
}`;

/** One picture for the whole house, as every room has the same wood in it. */
export class Grain {
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private target: THREE.WebGLRenderTarget;
  private drawn = false;

  constructor(private renderer: THREE.WebGLRenderer, size: number) {
    this.target = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      // Every other copy is the mirror image, the way cabinetmakers lay veneer. So there are no seams.
      wrapS: THREE.MirroredRepeatWrapping,
      wrapT: THREE.MirroredRepeatWrapping,
    });
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const all = new THREE.Mesh(shape, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: `in vec3 position;${vertex}`,
      fragmentShader: fragment,
      uniforms: { uSize: { value: new THREE.Vector2(size, size) } },
      depthTest: false,
      depthWrite: false,
    }));
    all.frustumCulled = false;
    this.scene.add(all);
  }

  /** Has its shader built. */
  async begin(): Promise<void> {
    if (!this.drawn) await new Shaders(this.renderer, this.scene, this.camera).send();
  }

  /** Draws it, unless that has been done. `again` is for when the graphics card has forgotten everything. */
  draw(again = false): THREE.Texture {
    const { renderer, target } = this;
    if (!this.drawn || again) {
      target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
      renderer.setRenderTarget(before);
      this.drawn = true;
    }
    return target.texture;
  }
}
