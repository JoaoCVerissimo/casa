import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, rod } from '../../casa/shapes';
import { bump, ease, GOLD, Picture, Run, Spring, type Gadget } from '../gadget';
import { made, probe } from '../stuff';

/** The picture on the easel, and whether something goes into it or comes out. */
export type HideNews = { picture?: { it: CanvasImageSource; w: number; h: number }; go?: 'in' | 'out' };

const [W, H] = [0.62, 0.465];
const EDGE = 0.062;
const Y = 1.16;

/** A painting on an easel. The frame swings open like a door, and behind it there is room for a few papers. */
export function hide(): Gadget<HideNews> {
  const group = new THREE.Group();
  const lit = probe('hide');
  const skin = made({ lit });
  const still = new Parts();
  // Two legs in front, one behind, and a shelf for the picture to stand on.
  for (const s of [-1, 1]) still.add(rod([s * 0.34, 0, 0.1], [s * 0.07, 1.82, -0.1], 0.021, 8, 0.017), 'bench');
  still.add(rod([0, 0, -0.44], [0, 1.74, -0.11], 0.02, 8, 0.016), 'bench');
  still.box([-0.035, 0.42, -0.02], [0.035, 1.86, 0.004], 'bench', 1).box([-0.3, 0.44, 0.03], [0.3, 0.48, 0.055], 'bench').box([-0.12, 1.76, -0.115], [0.12, 1.79, -0.07], 'bench');
  const low = Y - H / 2 - EDGE;
  still.box([-0.4, low - 0.032, 0.0], [0.4, low, 0.11], 'bench').box([-0.4, low - 0.032, 0.1], [0.4, low + 0.018, 0.112], 'bench').box([-0.06, Y + H / 2 + EDGE, -0.005], [0.06, Y + H / 2 + EDGE + 0.05, 0.075], 'bench');
  still.add(ball(0.013, 12, 8).translate(0, Y + H / 2 + EDGE + 0.025, 0.08), 'brass').add(ball(0.013, 12, 8).translate(0, low - 0.016, 0.12), 'brass');
  // The box behind the painting.
  const [w, h] = [W / 2 + 0.018, H / 2 + 0.018];
  still.box([-w, Y - h, 0.0], [w, Y + h, 0.008], 'dark').box([-w, Y - h, 0.008], [-w + 0.014, Y + h, 0.066], 'walnut').box([w - 0.014, Y - h, 0.008], [w, Y + h, 0.066], 'walnut').box([-w, Y - h, 0.008], [w, Y - h + 0.014, 0.066], 'walnut').box([-w, Y + h - 0.014, 0.008], [w, Y + h, 0.066], 'walnut');
  still.box([-0.01, Y - h, 0.008], [0.002, Y + h, 0.06], 'walnut').box([0.002, Y - 0.01, 0.008], [w, Y + 0.002, 0.06], 'walnut');
  // Letters, a roll, a small box: someone has used it before.
  still.add(new THREE.BoxGeometry(0.17, 0.12, 0.004).rotateZ(0.1).translate(-0.16, Y - 0.142, 0.02), 'paper').add(new THREE.BoxGeometry(0.15, 0.1, 0.004).rotateZ(-0.12).translate(-0.19, Y - 0.15, 0.03), { colour: '#d9c08e', grain: 'mottled', depth: 0.1, gloss: 0 });
  still.add(new THREE.CylinderGeometry(0.017, 0.017, 0.2, 18).rotateZ(1.45).translate(0.15, Y + 0.025, 0.034), 'paper').add(new THREE.CylinderGeometry(0.0178, 0.0178, 0.014, 18).rotateZ(1.45).translate(0.15, Y + 0.025, 0.034), 'oxblood');
  still.box([0.06, Y - 0.218, 0.01], [0.19, Y - 0.14, 0.05], 'green').box([0.06, Y - 0.182, 0.0502], [0.19, Y - 0.177, 0.0515], GOLD);
  group.add(still.mesh(skin));

  // The painting in its frame, hinged on the left.
  const door = new THREE.Group();
  door.position.set(-W / 2 - EDGE, Y, 0.068);
  const frame = new Parts();
  // Four pieces with mitred ends, each in three steps.
  const steps: [out: number, thick: number, deep: number][] = [[EDGE, 0.024, 0.03], [EDGE * 0.62, 0.03, 0.036], [0.014, 0.026, 0.03]];
  for (const [i, [out, , front]] of steps.entries()) {
    const inner = i === 2 ? 0 : steps[i + 1]![0];
    const shape = new THREE.Shape([[-W / 2 - out, -H / 2 - out], [W / 2 + out, -H / 2 - out], [W / 2 + out, H / 2 + out], [-W / 2 - out, H / 2 + out]].map(([x, y]) => new THREE.Vector2(x, y)));
    shape.holes.push(new THREE.Path([[-W / 2 - inner, -H / 2 - inner], [-W / 2 - inner, H / 2 + inner], [W / 2 + inner, H / 2 + inner], [W / 2 + inner, -H / 2 - inner]].map(([x, y]) => new THREE.Vector2(x, y))));
    frame.add(new THREE.ExtrudeGeometry(shape, { depth: front - 0.006, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelOffset: -0.005, bevelSegments: 2 }).translate(W / 2 + EDGE, 0, 0.004), i === 1 ? { ...GOLD, colour: '#c8973c', gloss: 0.72 } : GOLD);
  }
  // Leaves in the corners.
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const a of [-0.7, 0, 0.7]) frame.add(ball(0.02, 12, 8).scale(1, 0.42, 0.42).rotateZ(Math.atan2(sy, sx) + a).translate(W / 2 + EDGE + sx * (W / 2 + 0.03 - Math.abs(a) * 0.012), sy * (H / 2 + 0.03 - Math.abs(a) * 0.012), 0.037), GOLD);
  frame.box([EDGE - 0.004, -H / 2 - 0.004, 0], [W + EDGE + 0.004, H / 2 + 0.004, 0.012], 'crate');
  door.add(frame.mesh(skin));
  const picture = new Picture(1240, 930);
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(W / 2 + EDGE, 0, 0.0125), made({ map: picture.map, lit }));
  canvas.receiveShadow = true;
  door.add(canvas);
  group.add(door);

  // The sheet that goes in, or comes out.
  const sheet = new Parts().box([-0.1, -0.07, -0.0015], [0.1, 0.07, 0.0015], 'paper').box([-0.07, 0.03, 0.0016], [0.07, 0.036, 0.0018], 'dark').box([-0.07, 0.01, 0.0016], [0.05, 0.016, 0.0018], 'dark').box([-0.07, -0.01, 0.0016], [0.06, -0.004, 0.0018], 'dark').mesh(skin);
  sheet.visible = false;
  group.add(sheet);

  const open = new Spring(26, 7);
  const run = new Run(2.4);
  let way: 'in' | 'out' = 'in';
  const it: Gadget<HideNews> = {
    group,
    look: { at: [0, Y - 0.01, 0.06], wide: 0.86, high: 0.7, nod: 0.02 },
    reach: (on) => (open.goal = on ? 0.42 : 0),
    hear({ picture: p, go }) {
      if (p) picture.show(p.it, p.w, p.h, '#2a1b11');
      if (go) {
        way = go;
        run.start();
      }
    },
    update(_, dt) {
      const running = run.step(dt);
      if (running) open.goal = run.at < 0.62 ? 1.35 : 0;
      const moving = open.step(dt);
      if (moving) {
        door.rotation.y = -open.at;
        it.stir?.();
      }
      sheet.visible = running && run.at > 0.1 && run.at < 0.66;
      if (sheet.visible) {
        const t = ease(Math.min(1, Math.max(0, (run.at - 0.14) / 0.42)));
        const inside = way === 'in' ? t : 1 - t;
        sheet.position.set(0.12, Y - 0.05 - (1 - inside) * 0.34 + bump(inside, 0, 1) * 0.05, 0.04 + (1 - inside) * 0.34);
        sheet.rotation.set(-(1 - inside) * 0.7, 0, 0);
      }
      return running || moving;
    },
  };
  // A door that hangs on the left opens towards the visitor.
  door.rotation.y = 0;
  return it;
}
