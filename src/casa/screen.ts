import * as THREE from 'three';

/**
 * A screen cannot show the light of a room the way it is, so colours have to be squeezed a little in the end.
 * three.js writes that last step into every shader that draws into the window, and leaves it out for pictures that are
 * drawn for later, like the one in the mirror. Then everything that shows up in both needs two shaders, and somebody
 * has to wait for all of them. Here, there is one of each: it looks at the exposure while it runs.
 */

/** Exposures that are none. The mirror keeps the light as it is, and what is printed on paper already looks the way it should. */
export const [MIRROR, PRINT] = [0, -1] as const;

/** For materials that are not in the light of the room, wherever they are, like the picture on a television. */
export const plain = { PLAIN: '' };

const { ShaderChunk } = THREE;
ShaderChunk.colorspace_pars_fragment += /* glsl */ `
${ShaderChunk.tonemapping_pars_fragment}
vec4 onScreen(vec4 c) {
  if (toneMappingExposure == 0.) return c;
#ifndef PLAIN
  if (toneMappingExposure > 0.) c.rgb = NeutralToneMapping(c.rgb);
#endif
  return sRGBTransferOETF(c);
}
`;
ShaderChunk.colorspace_fragment = 'gl_FragColor = onScreen(gl_FragColor);';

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
