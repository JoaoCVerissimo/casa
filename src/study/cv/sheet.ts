import * as THREE from 'three';
import { Picture, Spring, type Gadget } from '../../casa/gadget';
import { solid } from '../../casa/shadow';
import { person } from '../../data/profile';
import { PAD } from '../plan';
import { made, probe } from '../stuff';
import { month, paper, span, studies, work } from './facts';

/** A4. */
const [WIDE, HIGH] = [0.21, 0.297];
const [W, H] = [1050, 1485];
/** How far a corner of it comes up for somebody who reaches for it. */
const LIFT = 0.05;

/** The first page, as far as anybody can read it from above the desk. */
function first(g: CanvasRenderingContext2D, w: number, h: number): void {
  const face = (weight: number, size: number, slant = '') => (g.font = `${slant} ${weight} ${size}px "EB Garamond Variable", Garamond, serif`);
  const left = 92;
  const right = w - left;
  g.fillStyle = '#f4ead2';
  g.fillRect(0, 0, w, h);
  g.fillStyle = g.strokeStyle = '#23160d';
  face(500, 82);
  g.fillText(person.name, left, 158);
  let size = 36;
  do face(400, size--, 'italic');
  while (g.measureText(person.role).width > right - left);
  g.fillText(person.role, left, 210);
  let y = 292;
  const head = (text: string) => {
    face(500, 42);
    g.fillText(text, left, y);
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(left, y + 16);
    g.lineTo(right, y + 16);
    g.stroke();
    y += 66;
  };
  const line = (what: string, when: string, facts: readonly string[], slant = '') => {
    face(400, 26);
    const date = g.measureText(when).width;
    g.fillText(when, right - date, y);
    let px = 31;
    do face(500, px--, slant);
    while (g.measureText(what).width > right - left - date - 24);
    g.fillText(what, left, y);
    y += 35;
    face(400, 26);
    for (const fact of facts) {
      g.fillText(`•  ${fact}`, left + 12, y);
      y += 32;
    }
    y += 12;
  };
  head('Experience');
  for (const at of work) {
    line(at.org, at.when, []);
    for (const r of at.roles) line(r.role, span(r.from, r.to), r.facts, 'italic');
    y += 8;
  }
  head('Education');
  line(studies.org, span(studies.from, studies.to), [`${studies.role}, ${studies.facts[0]!.toLowerCase()}`]);
  if (y < h - 200) {
    head('Published');
    line(paper.place, month(paper.from), [paper.facts[1]!]);
  }
}

/** The CV on the desk: one sheet, with the next one below it. A corner of it comes up when somebody reaches for it. */
export function sheet(): Gadget {
  const group = new THREE.Group();
  const lit = probe('paper');
  const flat = () => new THREE.PlaneGeometry(WIDE, HIGH, 12, 16).rotateX(-Math.PI / 2);
  const under = solid(new THREE.Mesh(flat(), made({ colour: '#e6dabe', lit })));
  under.position.set(0.004, 0.0006, 0.005);
  under.rotation.y = -0.035;
  const g = flat();
  const page = solid(new THREE.Mesh(g, made({ map: new Picture(W, H, first).map, colour: '#ffffff', lit, more: { side: THREE.DoubleSide } })));
  page.position.y = 0.0014;
  group.add(under, page);

  const at = g.attributes.position!;
  const from = Float32Array.from(at.array);
  const up = new Spring(90, 13);
  const bend = () => {
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [from[i * 3]!, from[i * 3 + 2]!];
      // How far towards the corner on the lower right, where a thumb would be.
      const t = Math.max(0, (x / WIDE + z / HIGH - 0.12) / 0.88);
      at.setXYZ(i, x - up.at * 0.32 * t * t, up.at * t * t, z - up.at * 0.5 * t * t);
    }
    at.needsUpdate = true;
    g.computeVertexNormals();
  };
  return {
    group,
    look: { at: [0, 0, 0], wide: 0.34, high: 0.34, nod: 1.02 },
    reach: (on) => void (up.goal = on ? LIFT : 0),
    update(_, dt) {
      const moves = up.step(dt);
      if (moves) bend();
      return moves;
    },
  };
}
