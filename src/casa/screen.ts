import * as THREE from 'three';

/**
 * A screen cannot show the light of a room the way it is, so colours have to be squeezed a little in the end.
 * three.js writes that last step into every shader that draws into the window, and leaves it out for pictures that are
 * drawn for later, like the one in the mirror. Then everything that shows up in both needs two shaders, and somebody
 * has to wait for all of them. Here, there is one of each: it looks at the exposure while it runs.
 */

/** Exposures that are none. The mirror keeps the light as it is, and what is printed on paper already looks the way it should. */
export const [MIRROR, PRINT] = [0, -1] as const;

/** The last step. `light` says whether something is in the light of the room, or only paint, like the picture on a television. */
export const SCREEN = /* glsl */ `
uniform float toneMappingExposure;
vec3 onScreen(vec3 c, bool light) {
  if (toneMappingExposure == 0.) return c;
  if (light && toneMappingExposure > 0.) {
    // Khronos' neutral tone mapping: colours stay what they are, and only the brightest ones give way.
    const float START = .76;
    c *= toneMappingExposure;
    float low = min(c.r, min(c.g, c.b));
    c -= low < .08 ? low - 6.25 * low * low : .04;
    float peak = max(c.r, max(c.g, c.b));
    if (peak >= START) {
      float room = 1. - START, now = 1. - room * room / (peak + room - START);
      c = mix(c * now / peak, vec3(now), 1. - 1. / (.15 * (peak - now) + 1.));
    }
  }
  return mix(pow(c, vec3(.41666)) * 1.055 - .055, c * 12.92, vec3(lessThanEqual(c, vec3(.0031308))));
}
`;

/** For shaders that three.js puts together, and that are only paint. */
export const plain = { PLAIN: '' };

// Not `const { ShaderChunk } = THREE`: whoever takes three.js apart like that has all of it sent to every visitor.
const ShaderChunk = THREE.ShaderChunk;
ShaderChunk.colorspace_pars_fragment += SCREEN;
ShaderChunk.colorspace_fragment = `
#ifdef PLAIN
  gl_FragColor.rgb = onScreen(gl_FragColor.rgb, false);
#else
  gl_FragColor.rgb = onScreen(gl_FragColor.rgb, true);
#endif`;

/** Has a renderer leave the last step to the shaders. */
export function untouched(renderer: THREE.WebGLRenderer): THREE.WebGLRenderer {
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  return renderer;
}

/** Draws something with another exposure, and leaves everything the way it was. */
export function exposed(renderer: THREE.WebGLRenderer, exposure: number, draw: () => void): void {
  const before = renderer.toneMappingExposure;
  renderer.toneMappingExposure = exposure;
  draw();
  renderer.toneMappingExposure = before;
}
