import * as THREE from 'three';
import { enamel, type Gadget, Spring } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { lettering } from '../../casa/shell';
import { moved, turned } from '../../casa/shapes';
import type { News } from '../desk';
import { made, probe } from '../stuff';

/** An egg timer in the shape of an egg. Its upper half turns back to nought together with the next timer on the sheet, and it trembles when that rings. */

const R = 0.05;
/** An egg, from its foot up. The upper half begins at 0.52. */
const outline = (from: number, to: number, steps = 18): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps;
    const a = Math.PI * (1 - t);
    return [Math.sin(a) * R * (1 - 0.16 * Math.cos(Math.PI - a)), 0.008 + (1 - Math.cos(Math.PI - a)) * R * 1.27];
  });
const SEAM = 0.47;

/** The numbers around the middle, every five minutes, and a small line for each of them. */
const scale = (): THREE.CanvasTexture => lettering(2048, 128, (g) => {
  g.fillStyle = '#e5d5ae';
  g.fillRect(0, 0, 2048, 128);
  g.fillStyle = '#2a1a10';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 62px "EB Garamond Variable", Garamond, serif';
  for (let m = 0; m < 60; m++) {
    const x = ((m + 0.5) / 60) * 2048;
    g.fillRect(x - (m % 5 ? 1.5 : 3), 90, m % 5 ? 3 : 6, m % 5 ? 24 : 38);
    if (m % 5 === 0) g.fillText(String(m), x, 48);
  }
});

export function egg(): Gadget<News['timers']> {
  const lit = probe('egg');
  const all = made({ lit });
  const CREAM = enamel('#d8c08c', 0.7);
  const group = new THREE.Group();
  const shake = new THREE.Group();
  const low = new Parts();
  low.add(turned([[0, 0], [0.027, 0], [0.03, 0.003], [0.026, 0.008], [0.0228, 0.018], [0.021, 0.0184]], 30), 'brass');
  low.add(turned(outline(0.1, SEAM), 44), CREAM);
  const [edge, up] = outline(SEAM, SEAM, 1)[0]!;
  // Where to read it.
  low.add(moved(turned([[0.0036, -0.002], [0.0034, 0.0016], [0, 0.0026]], 12).rotateX(Math.PI / 2), [0, up - 0.006, edge - 0.001]), { colour: '#8c2f20', grain: 'mottled', depth: 0.1, gloss: 0.6 });
  const high = new THREE.Group();
  const shell = new Parts();
  shell.add(turned([[edge + 0.0012, up], [edge + 0.0016, up + 0.001], [edge + 0.0016, up + 0.0022]], 44), 'brass');
  const band = outline(SEAM, 0.58, 4);
  shell.add(turned(outline(0.58, 1, 14), 44), CREAM);
  const round = new THREE.Mesh(new THREE.CylinderGeometry(band.at(-1)![0] + 0.0004, edge + 0.0008, band.at(-1)![1] - up, 60, 1, true).translate(0, (band.at(-1)![1] + up) / 2, 0), made({ map: scale(), lit, skin: { colour: '#ffffff', grain: 'mottled', depth: 0.03, gloss: 0.5 } }));
  high.add(shell.mesh(all), round);
  shake.add(low.mesh(all), high);
  group.add(shake);

  const turn = new Spring(60, 13);
  /** Nought is at the back of a cylinder, and somebody looks at its front. */
  const facing = (minutes: number) => -((minutes + 0.5) / 60) * Math.PI * 2 + Math.PI * 2;
  let rings = false;
  let time = 0;
  high.rotation.y = facing(0);
  return {
    group,
    look: { at: [0, 0.062, 0], wide: 0.24, high: 0.2, nod: 0.26 },
    reach: (on) => void (turn.speed += on ? 1.6 : 0),
    hear({ left, rings: now }) {
      turn.goal = Math.min(59.9, left ?? 0);
      rings = now;
    },
    update(_, dt) {
      const moves = turn.step(Math.min(dt, 0.05));
      high.rotation.y = facing(turn.at);
      time = rings ? time + dt : 0;
      // It rings for as long as an old one would, and then it only waits.
      const loud = rings && time < 4;
      shake.rotation.z = loud ? Math.sin(time * 92) * 0.022 : 0;
      shake.position.x = loud ? Math.sin(time * 71) * 0.0012 : 0;
      return moves || loud;
    },
  };
}
