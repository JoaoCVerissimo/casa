import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, cushion, ring, rod, turned } from '../../casa/shapes';
import { bump, ease, enamel, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { landscape } from '../landscape';
import { made, probe } from '../stuff';
import { reel } from './convert';

/** Pictures for the film on the table, where in it somebody is, from 0 to 1, or the word to cut it. */
export type CutNews = { strip?: { it: CanvasImageSource; w: number; h: number }; sound?: boolean; turn?: number; cut?: boolean };

const FILM = enamel('#2a1d16', 0.6);
const BLADE = enamel('#7a2519', 0.7);
/** The part of the film that lies on the table, in metres, and how much it leans towards whoever works there. */
const [LONG, DEEP, LEAN] = [0.21, 0.046, 0.5];
const REEL = 0.078;
const SIDE = 0.176;
/** How often the reels turn from one end of a film to the other. */
const TURNS = 5;

/** A strip of film, with holes along both edges. */
function film(g: CanvasRenderingContext2D, w: number, h: number, pictures: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void): void {
  g.fillStyle = '#1d130c';
  g.fillRect(0, 0, w, h);
  const edge = h * 0.17;
  g.fillStyle = '#e9d8b2';
  for (let x = h * 0.05; x < w; x += h * 0.13) for (const y of [edge * 0.25, h - edge * 0.75]) g.fillRect(x, y, h * 0.066, edge * 0.5);
  pictures(g, 0, edge, w, h - edge * 2);
}
/** The same tree all the way along, for as long as nobody has brought a film. */
const trees = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  const one = document.createElement('canvas');
  [one.width, one.height] = [160, 120];
  landscape(one.getContext('2d', { willReadFrequently: true })!, 160, 120);
  const wide = (h * 4) / 3;
  for (let at = x; at < x + w; at += wide + h * 0.06) g.drawImage(one, at, y, wide, h);
};

/** A small table to cut films on: a reel at both ends, and a blade in the middle. */
export function cut(): Gadget<CutNews> {
  const group = new THREE.Group();
  const lit = probe('cut');
  const skin = made({ lit });
  const still = new Parts();
  for (const x of [-0.225, 0.225]) for (const z of [-0.07, 0.07]) still.add(new THREE.CylinderGeometry(0.011, 0.013, 0.012, 14).translate(x, 0.006, z), 'iron');
  still.add(cushion(0.5, 0.022, 0.19, 0.006, 2).translate(0, 0.023, 0), 'walnut');
  // Where the film lies: a plate that leans forward, on a block.
  const plate = new THREE.Matrix4().makeRotationX(LEAN).setPosition(0, 0.062, 0.012);
  still.add(new THREE.BoxGeometry(LONG * 0.62, 0.03, 0.05).translate(0, 0.045, -0.004), 'iron');
  still.add(cushion(LONG, 0.009, DEEP + 0.016, 0.003, 2).translate(0, -0.0056, 0).applyMatrix4(plate), 'steel');
  for (const z of [-1, 1]) still.add(new THREE.BoxGeometry(LONG, 0.004, 0.004).translate(0, 0.0005, z * (DEEP / 2 + 0.004)).applyMatrix4(plate), 'brass');
  // A post for either reel, with a roller below it.
  for (const s of [-1, 1]) {
    still.add(rod([s * SIDE, 0.03, -0.045], [s * SIDE, 0.155, -0.045], 0.008, 12, 0.006), 'brass').add(turned([[0.024, 0.034], [0.025, 0.038], [0.012, 0.046], [0.008, 0.056]], 20).translate(s * SIDE, 0, -0.045), 'brass');
    still.add(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 14).rotateX(Math.PI / 2).translate(s * SIDE, 0.145, -0.024), 'steel');
    still.add(new THREE.CylinderGeometry(0.007, 0.007, DEEP * 0.7, 16).rotateX(Math.PI / 2).translate(s * (LONG / 2 + 0.008), 0.056, 0.01), 'steel');
  }
  group.add(still.mesh(skin));

  // The film itself, with something on it.
  const picture = new Picture(1024, 224, (g, w, h) => film(g, w, h, trees));
  const lying = new THREE.Mesh(new THREE.PlaneGeometry(LONG, DEEP).rotateX(-Math.PI / 2).applyMatrix4(plate), made({ map: picture.map, lit }));
  lying.receiveShadow = true;
  group.add(lying);

  // From the reels down to the plate.
  const loose = new Parts();
  for (const s of [-1, 1]) {
    const [a, b] = [new THREE.Vector2(s * (SIDE - 0.05), 0.118), new THREE.Vector2(s * (LONG / 2 - 0.004), 0.062)];
    loose.add(new THREE.BoxGeometry(a.distanceTo(b), 0.001, 0.018).rotateZ(Math.atan2(b.y - a.y, b.x - a.x)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, -0.008), FILM);
  }
  group.add(loose.mesh(skin));

  const reels = [-1, 1].map((s) => {
    const it = new THREE.Group();
    it.position.set(s * SIDE, 0.145, -0.012);
    const full = s < 0 ? 0.06 : 0.042;
    it.add(new Parts()
      .add(reel(REEL).translate(0, 0, -0.011), 'steel').add(reel(REEL).rotateZ(0.3).translate(0, 0, 0.0085), 'steel')
      .add(new THREE.CylinderGeometry(full, full, 0.018, 40).rotateX(Math.PI / 2), FILM)
      .add(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 18).rotateX(Math.PI / 2).translate(0, 0, 0.002), 'brass')
      // A crank to wind it with.
      .add(rod([0, 0, 0.016], [0.034, 0.012, 0.018], 0.0032, 8), 'brass').add(turned([[0.004, 0], [0.007, 0.004], [0.006, 0.02], [0, 0.023]], 14).rotateX(Math.PI / 2).translate(0.034, 0.012, 0.017), 'oxblood')
      .mesh(skin));
    group.add(it);
    return it;
  });

  // The blade, on a hinge behind the plate.
  const arm = new THREE.Group();
  arm.position.set(0, 0.092, -0.044);
  arm.add(new Parts()
    .add(new THREE.CylinderGeometry(0.008, 0.008, 0.042, 18).rotateZ(Math.PI / 2), 'brass')
    .add(cushion(0.022, 0.014, 0.105, 0.005, 2).translate(0, 0, 0.05), BLADE)
    .box([-0.0012, -0.028, 0.026], [0.0012, -0.004, 0.088], 'steel')
    .add(rod([0, 0, 0.1], [0, 0.004, 0.122], 0.005, 12), 'brass').add(ball(0.0125, 20, 14).translate(0, 0.005, 0.13), 'oxblood').add(ring(0.0088, 0.0016, 20, 6).translate(0, 0.004, 0.119), 'brass')
    .mesh(skin));
  const hinge = new Parts();
  for (const s of [-1, 1]) hinge.box([s * 0.017 - 0.004, 0.03, -0.054], [s * 0.017 + 0.004, 0.1, -0.034], 'iron');
  group.add(arm, hinge.mesh(skin));

  const up = new Spring(70, 8);
  const wind = new Spring(16, 7.4);
  const run = new Run(0.95);
  up.goal = up.at = 0.42;
  const set = (down: number) => (arm.rotation.x = -up.at * (1 - down) + (LEAN - 0.06) * down);
  set(0);
  return {
    group,
    look: { at: [0, 0.095, 0.01], wide: 0.56, high: 0.3, nod: 0.36 },
    reach: (on) => (up.goal = on ? 0.72 : 0.42),
    hear(news) {
      if (news.strip) {
        const { it, w, h } = news.strip;
        // Around the middle of it, because all of it would be too small to recognise.
        const part = Math.min(w, ((LONG / DEEP) * h) / 0.66);
        picture.draw((g, wide, high) => film(g, wide, high, (g, x, y, a, b) => g.drawImage(it, (w - part) / 2, 0, part, h, x, y, a, b)));
      }
      if (news.turn !== undefined) wind.goal = -news.turn * TURNS * Math.PI * 2;
      if (news.cut) run.start();
    },
    update(_, dt) {
      const running = run.step(dt);
      const moving = [up.step(dt), wind.step(dt)].some(Boolean);
      set(!running ? 0 : run.at < 0.42 ? ease(run.at / 0.42) : 1 - ease((run.at - 0.42) / 0.58) + bump(run.at, 0.42, 0.6) * 0.03);
      for (const r of reels) r.rotation.z = wind.at;
      return running || moving;
    },
  };
}
