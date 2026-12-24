import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, ring, rod, sawn, turned } from '../../casa/shapes';
import { bump, ease, enamel, GOLD, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { landscape } from '../landscape';
import { made, probe } from '../stuff';

/** A picture to lie in the press, or the word to press it. */
export type PdfNews = { picture?: { it: CanvasImageSource; w: number; h: number }; press?: boolean };

const IRON = enamel('#7a2519', 0.7);

/** A press for books and letters: cast iron, painted red, with a brass handle. */
export function pdf(): Gadget<PdfNews> {
  const group = new THREE.Group();
  const lit = probe('pdf');
  const skin = made({ lit });
  const still = new Parts();
  for (const x of [-0.19, 0.19]) for (const z of [-0.13, 0.13]) still.add(turned([[0.022, 0], [0.026, 0.01], [0.018, 0.024]], 14).translate(x, 0, z), IRON);
  still.box([-0.22, 0.02, -0.155], [0.22, 0.042, 0.155], IRON).box([-0.205, 0.042, -0.14], [0.205, 0.056, 0.14], IRON);
  still.box([-0.206, 0.0425, -0.141], [0.206, 0.046, 0.141], GOLD);
  // The arch: two posts and a bridge in one piece, with a nut in the middle for the screw.
  const arch: [number, number][] = [[-0.215, 0.05], [-0.215, 0.09], [-0.2, 0.12], [-0.196, 0.28], [-0.186, 0.33], [-0.15, 0.366], [-0.09, 0.384], [-0.045, 0.41], [0.045, 0.41], [0.09, 0.384], [0.15, 0.366], [0.186, 0.33], [0.196, 0.28], [0.2, 0.12], [0.215, 0.09], [0.215, 0.05], [0.165, 0.05], [0.164, 0.1], [0.163, 0.27], [0.152, 0.306], [0.12, 0.328], [0.05, 0.342], [-0.05, 0.342], [-0.12, 0.328], [-0.152, 0.306], [-0.163, 0.27], [-0.164, 0.1], [-0.165, 0.05]];
  still.add(sawn(arch, 0.052, 0.006), IRON);
  still.add(turned([[0.042, 0.335], [0.05, 0.345], [0.046, 0.4], [0.034, 0.418], [0.026, 0.42]], 28), IRON).add(ring(0.047, 0.003, 36, 8).rotateX(Math.PI / 2).translate(0, 0.348, 0), GOLD);
  // A little gold paint, as they had it.
  for (const s of [-1, 1]) {
    still.add(sawn([[0, 0], [0.012, 0.03], [0, 0.06], [-0.012, 0.03]], 0.002).translate(s * 0.181, 0.17, 0.0272), GOLD);
    still.add(ring(0.01, 0.0018, 20, 6).translate(s * 0.181, 0.255, 0.027), GOLD);
    still.add(ring(0.018, 0.002, 26, 6).translate(s * 0.115, 0.349, 0.027), GOLD);
  }
  group.add(still.mesh(skin));

  // The plate that comes down, with the screw and the handle that push it.
  const plate = new THREE.Group();
  plate.add(new Parts().box([-0.15, 0, -0.115], [0.15, 0.022, 0.115], IRON).box([-0.13, 0.022, -0.095], [0.13, 0.03, 0.095], IRON).add(turned([[0.044, 0.03], [0.04, 0.046], [0.022, 0.052]], 26), IRON).box([-0.1505, 0.008, -0.1155], [0.1505, 0.012, 0.1155], GOLD).mesh(skin));
  group.add(plate);
  const screw = new THREE.Group();
  const s = new Parts();
  s.add(turned([[0.0165, 0.04], [0.0165, 0.4]], 24), 'steel');
  for (let i = 0; i < 30; i++) s.add(ring(0.0165, 0.0021, 24, 5).rotateX(Math.PI / 2 + 0.05).translate(0, 0.06 + i * 0.0112, 0), 'steel');
  s.add(turned([[0.024, 0.392], [0.03, 0.4], [0.03, 0.424], [0.018, 0.434], [0.014, 0.452], [0, 0.456]], 24), 'brass');
  s.add(rod([-0.175, 0.413, 0], [0.175, 0.413, 0], 0.0095, 14, 0.0095), 'brass').add(ball(0.03, 24, 16).translate(-0.185, 0.413, 0), 'brass').add(ball(0.03, 24, 16).translate(0.185, 0.413, 0), 'brass');
  screw.add(s.mesh(skin));
  group.add(screw);

  // The picture, on a stack of paper.
  const picture = new Picture(1024, 768, landscape);
  const paper = new Parts().box([-0.135, 0.056, -0.1], [0.135, 0.072, 0.1], 'paper').box([-0.13, 0.072, -0.098], [0.136, 0.0745, 0.1], 'green').mesh(skin);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.176).rotateX(-Math.PI / 2).translate(0, 0.0752, 0.008), made({ map: picture.map, lit }));
  top.receiveShadow = true;
  group.add(paper, top);

  const lift = new Spring(40, 9);
  const run = new Run(1.9);
  const set = (down: number) => {
    const y = 0.0755 + (1 - down) * 0.115;
    plate.position.y = y;
    screw.position.y = y;
    screw.rotation.y = 0.5 + down * Math.PI * 2.6;
  };
  lift.goal = lift.at = 0.18;
  set(lift.at);
  return {
    group,
    look: { at: [0, 0.25, 0], wide: 0.5, high: 0.56, nod: 0.2 },
    reach: (on) => (lift.goal = on ? 0.42 : 0.18),
    hear({ picture: p, press }) {
      if (p) {
        picture.show(p.it, p.w, p.h);
        lift.goal = 0;
      }
      if (press) run.start();
    },
    update(_, dt) {
      const running = run.step(dt);
      const moving = lift.step(dt);
      const hold = run.at < 0.4 ? ease(run.at / 0.4) : run.at < 0.55 ? 1 + bump(run.at, 0.4, 0.55) * 0.012 : 1 - ease((run.at - 0.55) / 0.45);
      if (running || moving) set(running ? Math.max(lift.at * (1 - hold), hold) : lift.at);
      return running || moving;
    },
  };
}
