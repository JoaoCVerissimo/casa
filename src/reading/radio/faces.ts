import * as THREE from 'three';
import { lettering } from '../../casa/shell';
import { dice } from '../../lib/dice';

/** Brown cloth with a thread of gold in it, a little dusty, and in the shadow of the wood around it. */
export function cloth(small: boolean): THREE.CanvasTexture {
  const N = small ? 384 : 640;
  return lettering(N, N, (g) => {
    const random = dice(93);
    g.fillStyle = '#8a6a3e';
    g.fillRect(0, 0, N, N);
    const step = N / 160;
    for (let j = 0; j < 160; j++)
      for (let i = 0; i < 160; i++) {
        // A diamond every so often, because every radio had one.
        const [u, v] = [Math.abs((i % 20) - 10), Math.abs((j % 20) - 10)];
        const ring = u + v;
        const v0 = (i + j) % 2 ? 1 : 0.72;
        const [r, gr, b] = ring === 9 || ring === 10 ? [206, 164, 92] : ring < 3 ? [92, 54, 30] : [150, 114, 66];
        const k = v0 * (0.86 + random() * 0.24);
        g.fillStyle = `rgb(${r * k} ${gr * k} ${b * k})`;
        g.fillRect(i * step, j * step, step + 0.5, step + 0.5);
      }
    const shade = g.createRadialGradient(N / 2, N * 0.62, N * 0.12, N / 2, N * 0.6, N * 0.62);
    shade.addColorStop(0, 'rgb(20 10 4 / .1)');
    shade.addColorStop(1, 'rgb(20 10 4 / .72)');
    g.fillStyle = shade;
    g.fillRect(0, 0, N, N);
  });
}
