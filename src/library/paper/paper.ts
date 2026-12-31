import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { Picture, Spring, type Gadget } from '../../casa/gadget';
import type { Place } from '../../casa/room';
import { solid } from '../../casa/shadow';
import { lettering } from '../../casa/shell';
import type { Stage } from '../../casa/stage';
import { toolPlace } from '../../casa/tool';
import { PAPER } from '../plan';
import { made, probe } from '../stuff';
import { listen, pickUp, putDown } from './desk';
import type { Edition } from './edition';
import { H, print, STRIP, W } from './print';

/** Half a page, how thick a few of them are together, and how far the corner that everybody touches has come up. In metres. */
const [WIDE, LONG, THICK, CURL] = [0.3, (0.3 * H) / W / 2, 0.0042, 0.009];

/** Where on the picture something is. The strip below the page has the edges of the sheets in its upper half, and nothing in its lower one. */
const at = (s: number, y: number): [number, number] => [s, 1 - y / (H + STRIP)];
const [EDGE, BARE] = [H + 10, H + STRIP - 6];

/** One half of the page with the ones below it, lying flat. The fold is at z = 0, and `way` is where it goes from there: -1 to the back, 1 to the front. */
function half(way: 1 | -1): THREE.BufferGeometry {
  const [across, along] = [20, 16];
  const [point, uv, index]: [number[], number[], number[]] = [[], [], []];
  /** How far a spot has come up: a bit everywhere, because paper is never flat, and more at the outer corner. */
  const up = (s: number, u: number) => 0.0012 * Math.sin(s * 9 + u * 4) * u + CURL * Math.max(0, (s + u - 1.55) / 0.45) ** 2 + 0.0022 * Math.sin(Math.PI * Math.min(1, u * 2.2)) * (1 - u);
  const sheet = (top: boolean) => {
    const from = point.length / 3;
    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= across; i++) {
        const [s, u] = [i / across, j / along];
        point.push((s - 0.5) * WIDE, (top ? THICK : 0) + up(s, u) * (top ? 1 : 0.7), way * u * LONG);
        uv.push(...at(s, top ? H / 2 + way * u * (H / 2) : BARE));
        if (i === across || j === along) continue;
        const [a, b, c, d] = [0, 1, across + 1, across + 2].map((k) => from + j * (across + 1) + i + k) as [number, number, number, number];
        // Whatever is on top looks up, and the back of it looks down.
        index.push(...(top === (way === 1) ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
  };
  sheet(true);
  sheet(false);
  /** The edges: along both sides, and at the end. */
  const edge = (many: number, on: (t: number) => [s: number, u: number], out: boolean) => {
    const from = point.length / 3;
    for (let i = 0; i <= many; i++) {
      const [s, u] = on(i / many);
      for (const top of [0, 1]) {
        point.push((s - 0.5) * WIDE, top * THICK + up(s, u) * (top ? 1 : 0.7), way * u * LONG);
        uv.push(...at(i / many, EDGE + (top ? -6 : 6)));
      }
      if (i === many) continue;
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => from + i * 2 + k) as [number, number, number, number];
      index.push(...(out === (way === 1) ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  };
  edge(along, (t) => [0, t], true);
  edge(along, (t) => [1, t], false);
  edge(across, (t) => [t, 1], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(point, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The felt is darker around it. One of these is as large as the page and as much again as the shadow is soft. */
const SOFT = 0.03;
function shadow(): THREE.Mesh {
  const n = 128;
  const map = lettering(n, n, (g) => {
    // Only the shadow of something that lies far out of the picture.
    g.shadowColor = 'rgb(0 0 0 / 0.62)';
    g.shadowBlur = n * 0.085;
    g.shadowOffsetX = n * 2;
    g.fillRect(n * 0.1 - n * 2, n * 0.1, n * 0.8, n * 0.8);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), made({ map, lit: probe('lamp'), colour: '#000000', more: { transparent: true, depthWrite: false } }));
}

function folded(now: number): Gadget<Edition> {
  const picture = new Picture(W, H + STRIP, (g) => print(g, now, null));
  const skin = made({ map: picture.map, colour: '#f4eee2', lit: probe('lamp') });
  const group = new THREE.Group();
  /** Everything turns around the fold, which is where the page bends. */
  const fold = new THREE.Group();
  const lower = new THREE.Group();
  const back = new THREE.CylinderGeometry(THICK, THICK, WIDE, 14, 1, true).rotateZ(Math.PI / 2);
  const spots = back.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < spots.count; i++) spots.setXY(i, ...at(0.5, BARE));
  lower.add(solid(new THREE.Mesh(half(1), skin)));
  fold.add(solid(new THREE.Mesh(half(-1), skin)), solid(new THREE.Mesh(back, skin)), lower);
  const dark = shadow();
  group.add(dark, fold);

  const open = new Spring(26, 9.2);
  const lift = new Spring(90, 14);
  const lay = () => {
    const share = Math.min(1, Math.max(0, open.at));
    // The lower half comes out from under the upper one. As long as it hangs down, somebody has to hold the paper up.
    const [hangs, leans] = [Math.PI * (1 - share), 0.85 * Math.sin(Math.PI * share)];
    lower.rotation.x = hangs;
    fold.rotation.x = leans + lift.at;
    fold.position.y = LONG * Math.max(0, Math.sin(Math.min(Math.PI, hangs + leans))) + THICK * (1 - share) + 0.0004;
    // From where the page ends at the back to where it ends in front. The higher it is, the softer that gets.
    const [behind, before] = [-LONG * Math.cos(leans), Math.max(0, LONG * Math.cos(hangs + leans))];
    dark.scale.set(WIDE + SOFT * 2, 1, before - behind + SOFT * 2);
    dark.position.set(0, 0.0006, (behind + before) / 2);
  };
  lay();
  let near = false;
  return {
    group,
    look: { at: [0, 0.004, 0], wide: 0.33, high: 0.45, nod: 1.12 },
    reach: (on) => void (lift.goal = on && !near ? 0.05 : 0),
    hear: (edition) => picture.draw((g) => print(g, edition.now, edition)),
    update(_, dt, share) {
      near = share > 0.45;
      open.goal = Number(near);
      if (near) lift.goal = 0;
      const moves = [open.step(dt), lift.step(dt)].some(Boolean);
      if (moves) lay();
      return moves;
    },
  };
}

/** The morning paper, folded on the table. Whoever comes closer unfolds it. */
export const paper = (casa: Casa, stage: Stage): Place =>
  toolPlace<Edition>(casa, stage, {
    id: 'paper',
    root: casa.root.querySelector<HTMLElement>('[data-paper]')!,
    spot: { at: [PAPER.x, PAPER.y, PAPER.z], turn: PAPER.turn, size: [0.32, 0.04, 0.42] },
    gadget: folded(casa.now()),
    listen: (hear) => listen('paper', hear),
    pickUp: () => void pickUp('paper'),
    putDown: () => putDown('paper'),
  });
