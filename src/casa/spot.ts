import * as THREE from 'three';

/** How much there is of something, from the middle (0) to the edge (1). In between, it goes evenly from one to the next. */
export type Stops = readonly (readonly [at: number, much: number])[];

/**
 * A white spot that gets thinner towards its edge, pixel by pixel. A canvas could draw it in three lines, but it keeps
 * its colours mixed with how much there is of them, and Safari adds a grain of noise to each colour on its own. Where
 * there is almost nothing left, that comes out as red and green dots around every lamp.
 */
export function fading(size: number, stops: Stops): Uint8Array {
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = Math.min(1, Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2));
      const k = Math.max(1, stops.findIndex(([to]) => at <= to));
      const [[from, a], [to, b]] = [stops[k - 1]!, stops[k]!];
      pixels[(y * size + x) * 4 + 3] = Math.round(255 * (a + ((b - a) * (at - from)) / (to - from)));
    }
  return pixels;
}

/** The same as something to put on a wall. */
export function spot(size: number, stops: Stops): THREE.DataTexture {
  const map = new THREE.DataTexture(fading(size, stops), size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}
