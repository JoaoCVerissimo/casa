import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, cushion, ring, rod, sawn, turned } from '../../casa/shapes';
import { bump, ease, enamel, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { STAPLER } from '../plan';
import { made, probe } from '../stuff';

/** The first page of what somebody has brought, or the word to staple it. */
export type PagesNews = { page?: { it: CanvasImageSource; w: number; h: number }; staple?: boolean };

const GREEN = enamel('#1f4a35', 0.72);
/** The pile, in metres: smaller than real paper, or there would be no room for it. */
const [WIDE, LONG, HIGH] = [0.178, 0.25, 0.013];

/** A letter that nobody has written yet. */
function letter(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f6eedb';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgb(60 42 24 / 0.72)';
  g.fillRect(w * 0.13, h * 0.12, w * 0.42, h * 0.022);
  g.fillStyle = 'rgb(60 42 24 / 0.34)';
  for (let y = 0.2, i = 0; y < 0.86; y += 0.031, i++) if (i % 7 !== 6) g.fillRect(w * 0.13, h * y, w * (i % 7 === 5 ? 0.38 : 0.72 + ((i * 37) % 5) * 0.006), h * 0.009);
}

/** An old stapler, over the corner of a pile of paper. */
export function pages(): Gadget<PagesNews> {
  const group = new THREE.Group();
  const lit = probe('pages');
  const skin = made({ lit });

  const pile = new THREE.Group();
  pile.rotation.y = -0.07;
  const paper = new Parts();
  // A few of them stick out a little.
  for (let i = 0; i < 5; i++) paper.add(new THREE.BoxGeometry(WIDE, HIGH / 5 - 0.0002, LONG).rotateY(Math.sin(i * 5.1) * 0.011).translate(Math.sin(i * 2.3) * 0.0012, (HIGH / 5) * (i + 0.5), Math.cos(i * 3.7) * 0.0014), 'paper');
  pile.add(paper.mesh(skin));
  const picture = new Picture(724, 1024, letter);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(WIDE - 0.002, LONG - 0.002).rotateX(-Math.PI / 2).translate(0, HIGH + 0.0006, 0), made({ map: picture.map, lit }));
  top.receiveShadow = true;
  pile.add(top);
  group.add(pile);

  // The stapler looks at the far left corner of the pile. Its nose is where x is 0, and its tail is behind that.
  const stapler = new THREE.Group();
  stapler.position.set(STAPLER.x, 0, STAPLER.z);
  stapler.rotation.y = STAPLER.turn;
  const still = new Parts();
  still.add(cushion(0.2, 0.011, 0.05, 0.004, 2).translate(-0.09, 0.0065, 0), GREEN).add(turned([[0.029, 0], [0.03, 0.004], [0.026, 0.0112]], 28).translate(0, 0.0005, 0), GREEN);
  for (const s of [-1, 1]) still.add(sawn([[-0.028, 0], [0.022, 0], [0.012, 0.034], [0, 0.046], [-0.014, 0.04]], 0.004, 0.0008).translate(-0.152, 0.011, s * 0.02), GREEN);
  still.add(rod([-0.152, 0.044, -0.026], [-0.152, 0.044, 0.026], 0.0048, 14), 'brass');
  still.add(ring(0.026, 0.0011, 34, 6).rotateX(Math.PI / 2).translate(0, 0.0095, 0), 'brass');
  stapler.add(still.mesh(skin));

  const arm = new THREE.Group();
  arm.position.set(-0.152, 0.044, 0);
  arm.add(new Parts()
    // Where the staples are, and the lid above them.
    .box([-0.008, -0.011, -0.0085], [0.17, 0.0015, 0.0085], 'steel')
    .add(sawn([[-0.016, -0.004], [0.128, -0.002], [0.134, 0.012], [0.09, 0.022], [0.02, 0.018], [-0.012, 0.01]], 0.027, 0.003), GREEN)
    .box([0.012, 0.0045, 0.0136], [0.112, 0.0062, 0.0146], 'brass')
    // The head, with a knob that the hand comes down on.
    .add(turned([[0.0125, -0.013], [0.0145, -0.011], [0.0145, 0.02], [0.017, 0.023], [0.017, 0.028], [0.0105, 0.032], [0.0068, 0.036], [0.0068, 0.056]], 26).translate(0.152, 0, 0), GREEN)
    .add(ring(0.0165, 0.0016, 28, 7).rotateX(Math.PI / 2).translate(0.152, 0.0255, 0), 'brass')
    .add(turned([[0.0068, 0.05], [0.019, 0.054], [0.0235, 0.061], [0.021, 0.0695], [0.011, 0.0735], [0, 0.0742]], 28).translate(0.152, 0, 0), 'brass')
    .add(ball(0.0036, 10, 8).translate(0.02, 0.0205, 0), 'brass')
    .mesh(skin));
  stapler.add(arm);
  group.add(stapler);

  // What it leaves behind.
  const staple = new Parts().add(rod([-0.006, 0, 0], [0.006, 0, 0], 0.0006, 6), 'steel').mesh(skin);
  staple.position.set(STAPLER.x, HIGH + 0.0012, STAPLER.z);
  staple.rotation.y = 0.85;
  staple.visible = false;
  group.add(staple);

  const open = new Spring(60, 9);
  const run = new Run(0.85);
  open.goal = open.at = 0.13;
  const set = (down: number) => (arm.rotation.z = open.at * (1 - down) - 0.022 * down);
  set(0);
  return {
    group,
    look: { at: [-0.07, 0.04, -0.01], wide: 0.4, high: 0.27, nod: 0.62 },
    reach: (on) => (open.goal = on ? 0.2 : 0.13),
    hear(news) {
      if (news.page) {
        picture.show(news.page.it, news.page.w, news.page.h, '#fffdf8');
        staple.visible = false;
      }
      if (news.staple) run.start();
    },
    update(_, dt) {
      const running = run.step(dt);
      const moving = open.step(dt);
      if (running && run.at > 0.4) staple.visible = true;
      set(!running ? 0 : run.at < 0.36 ? ease(run.at / 0.36) : run.at < 0.5 ? 1 : 1 - ease((run.at - 0.5) / 0.5) + bump(run.at, 0.36, 0.5) * 0.02);
      return running || moving;
    },
  };
}
