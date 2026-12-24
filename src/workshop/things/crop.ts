import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, rod, sawn, turned } from '../../casa/shapes';
import { bump, ease, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { landscape } from '../landscape';
import { made, probe } from '../stuff';

/** A picture to lie on the board, or the word to cut it. */
export type CropNews = { picture?: { it: CanvasImageSource; w: number; h: number }; cut?: boolean };

const [W, D] = [0.29, 0.21];

/** A paper guillotine: a board with a grid, and an arm that comes down. */
export function crop(): Gadget<CropNews> {
  const group = new THREE.Group();
  const lit = probe('crop');
  const skin = made({ lit });
  const still = new Parts();
  still.box([-W, 0.012, -D], [W, 0.04, D], 'bench', 0);
  for (const x of [-W + 0.04, W - 0.04]) for (const z of [-D + 0.04, D - 0.04]) still.add(turned([[0.014, 0], [0.016, 0.005], [0.012, 0.014]], 12).translate(x, 0, z), 'iron');
  // Rulers along the back and the left, and the steel edge the blade runs against.
  still.box([-W + 0.006, 0.04, -D + 0.004], [W - 0.05, 0.05, -D + 0.026], 'brass').box([W - 0.052, 0.04, -D + 0.004], [W - 0.046, 0.0445, D], 'steel');
  still.add(turned([[0.026, 0], [0.026, 0.012], [0.018, 0.016]], 20).translate(W - 0.028, 0.04, -D + 0.03), 'iron');
  for (const z of [-0.012, 0.012]) still.add(sawn([[-0.018, 0], [0.018, 0], [0.013, 0.05], [-0.013, 0.05]], 0.006).rotateY(Math.PI / 2).translate(W - 0.028 + z, 0.052, -D + 0.03), 'iron');
  still.add(new THREE.CylinderGeometry(0.007, 0.007, 0.046, 14).rotateZ(Math.PI / 2).translate(W - 0.028, 0.086, -D + 0.03), 'brass');
  group.add(still.mesh(skin));

  // The cutting mat.
  const mat = new Picture(1400, 1080, (g, w, h) => {
    g.fillStyle = '#35513f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgb(240 226 190 / .55)';
    g.fillStyle = 'rgb(240 226 190 / .85)';
    g.font = '600 26px "EB Garamond Variable", Garamond, serif';
    for (let i = 0; i <= 25; i++) {
      const x = 40 + i * 52.8;
      g.lineWidth = i % 5 ? 1.4 : 3.4;
      g.beginPath();
      g.moveTo(x, 40);
      g.lineTo(x, h - 40);
      g.stroke();
      if (i % 5 === 0) g.fillText(String(i), x + 6, 34);
    }
    for (let i = 0; i <= 19; i++) {
      const y = 40 + i * 52.8;
      g.lineWidth = i % 5 ? 1.4 : 3.4;
      g.beginPath();
      g.moveTo(40, y);
      g.lineTo(w - 40, y);
      g.stroke();
    }
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.07, D * 2 - 0.045).rotateX(-Math.PI / 2).translate(-0.024, 0.0405, 0.012), made({ map: mat.map, lit }));
  const picture = new Picture(1024, 768, landscape);
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.225).rotateX(-Math.PI / 2).rotateY(0.0).translate(0.03, 0.0414, 0.0), made({ map: picture.map, lit }));
  board.receiveShadow = photo.receiveShadow = true;
  group.add(board, photo);

  const arm = new THREE.Group();
  arm.position.set(W - 0.0445, 0.086, -D + 0.03);
  const a = new Parts();
  const long = D * 2 - 0.0;
  a.add(sawn([[-0.02, 0.012], [0.05, 0.016], [long - 0.06, 0.012], [long + 0.0, 0.006], [long + 0.0, -0.008], [long - 0.05, -0.044], [0.12, -0.058], [0.02, -0.03], [-0.02, -0.012]], 0.0045).rotateY(-Math.PI / 2), 'steel', 2);
  a.box([0.002, -0.002, -0.02], [0.015, 0.018, long - 0.02], 'iron');
  a.add(rod([0.009, 0.008, long - 0.03], [0.009, 0.008, long + 0.02], 0.007, 10), 'brass');
  a.add(turned([[0.011, 0], [0.017, 0.016], [0.0145, 0.05], [0.0175, 0.085], [0.012, 0.1], [0, 0.104]], 20).rotateX(Math.PI / 2).translate(0.009, 0.008, long + 0.015), 'oxblood');
  a.add(ball(0.012, 14, 10).translate(0.004, 0, 0), 'brass');
  arm.add(a.mesh(skin));
  group.add(arm);

  const lift = new Spring(70, 9);
  const run = new Run(0.75);
  lift.goal = lift.at = 0.44;
  const set = (t: number) => (arm.rotation.x = -t);
  set(lift.at);
  return {
    group,
    look: { at: [0, 0.09, 0], wide: 0.68, high: 0.44, nod: 0.62 },
    reach: (on) => (lift.goal = on ? 0.62 : 0.44),
    hear({ picture: p, cut }) {
      if (p) picture.show(p.it, p.w, p.h);
      if (cut) run.start();
    },
    update(_, dt) {
      const running = run.step(dt);
      const moving = lift.step(dt);
      if (running || moving) {
        const t = run.at;
        const down = running ? (t < 0.32 ? ease(t / 0.32) : t < 0.5 ? 1 - bump(t, 0.32, 0.5) * 0.05 : 1 - ease((t - 0.5) / 0.5)) : 0;
        set(lift.at * (1 - down) - down * 0.02);
      }
      return running || moving;
    },
  };
}
