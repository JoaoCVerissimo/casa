import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, bent, rod, sawn, turned } from '../../casa/shapes';
import { Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** What is on the light box. `fresh` is for another picture, and not only another layer of the same one. */
export type XrayNews = { picture: { it: CanvasImageSource; w: number; h: number }; fresh?: boolean };

/** The case, from outside. */
const [W, H, D] = [0.96, 0.72, 0.11];
const EDGE = 0.052;
/** The film, and where it hangs. */
const [FW, FH] = [0.64, 0.48];
const TOP = H - EDGE - 0.034;

/** Milk glass with two bulbs behind it. */
function milk(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#c9ad7c';
  g.fillRect(0, 0, w, h);
  for (const x of [0.29, 0.71]) {
    const glow = g.createRadialGradient(w * x, h * 0.5, 0, w * x, h * 0.5, w * 0.46);
    glow.addColorStop(0, 'rgb(255 250 236 / .95)');
    glow.addColorStop(0.45, 'rgb(255 240 208 / .62)');
    glow.addColorStop(1, 'rgb(255 226 170 / 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }
}

/** An X-ray of a book that is shut. It is hollow, and there is a key in it. */
function book(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#0b1318';
  g.fillRect(0, 0, w, h);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(w * 0.5, h * 0.52);
  g.rotate(-0.09);
  const u = h / 100;
  const part = (x: number, y: number, a: number, b: number, light: number, soft = 1.2) => {
    g.shadowColor = g.fillStyle = `rgb(${light * 0.86} ${light * 0.98} ${light})`;
    g.shadowBlur = soft * u;
    g.beginPath();
    g.roundRect(x * u, y * u, a * u, b * u, 1.2 * u);
    g.fill();
  };
  // Two boards, the back with its bands, and the pages in between.
  part(-31, -39, 62, 78, 34);
  part(-33, -40.5, 65, 81, 20);
  part(-33, -40.5, 5, 81, 34);
  for (const y of [-29, -14, 1, 16, 30]) part(-33.6, y, 6, 2.2, 46);
  g.shadowBlur = 0;
  g.strokeStyle = 'rgb(200 225 235 / .07)';
  g.lineWidth = 0.25 * u;
  for (let i = 0; i < 34; i++) {
    g.beginPath();
    g.moveTo((28.6 + (i % 3) * 0.6) * u, (-38 + i * 2.25) * u);
    g.lineTo((30.5 + (i % 4) * 0.4) * u, (-37.6 + i * 2.25) * u);
    g.stroke();
  }
  // Somebody has cut a hole into the pages.
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgb(14 24 30 / .66)';
  g.shadowColor = 'rgb(190 220 232 / .5)';
  g.shadowBlur = 1.6 * u;
  g.beginPath();
  g.roundRect(-17 * u, -27 * u, 36 * u, 54 * u, 1.6 * u);
  g.fill();
  // Metal lets nothing through.
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = g.fillStyle = 'rgb(214 236 244)';
  g.shadowColor = 'rgb(180 215 230 / .9)';
  g.shadowBlur = 1.4 * u;
  g.lineCap = 'round';
  g.translate(1.5 * u, 0);
  g.rotate(0.42);
  g.lineWidth = 3.1 * u;
  g.beginPath();
  g.ellipse(0, -14 * u, 6.2 * u, 5 * u, 0, 0, 7);
  g.stroke();
  g.beginPath();
  g.moveTo(0, -8 * u);
  g.lineTo(0, 19 * u);
  g.stroke();
  g.fillRect(-2.6 * u, -7.4 * u, 5.2 * u, 2.2 * u);
  g.fillRect(0, 12.5 * u, 6.4 * u, 2.7 * u);
  g.fillRect(0, 16.9 * u, 8.2 * u, 2.7 * u);
  g.restore();
  // A letter made of lead says which side is which.
  g.fillStyle = 'rgb(214 236 244 / .92)';
  g.font = `600 ${h * 0.085}px "EB Garamond Variable", Georgia, serif`;
  g.fillText('R', w * 0.9, h * 0.13);
}

/** A light box like the ones doctors had on the wall: walnut, milk glass, and a film that hangs from two clips. */
export function xray(): Gadget<XrayNews> {
  const group = new THREE.Group();
  const lit = probe('xray');
  const skin = made({ lit });
  const [w, front] = [W / 2, D / 2];
  const still = new Parts();
  still.box([-w, 0, -front], [w, H, front - 0.034], 'walnut');
  // The frame, and a thin line of brass where the glass begins.
  for (const [a, b] of [[[-w - 0.008, H - EDGE], [w + 0.008, H + 0.008]], [[-w - 0.008, -0.008], [w + 0.008, EDGE]], [[-w - 0.008, EDGE], [-w + EDGE, H - EDGE]], [[w - EDGE, EDGE], [w + 0.008, H - EDGE]]] as const) still.box([a[0], a[1], front - 0.05], [b[0], b[1], front], 'walnut');
  const [l, r, low, high] = [-w + EDGE, w - EDGE, EDGE, H - EDGE];
  for (const [a, b] of [[[l, high - 0.006], [r, high]], [[l, low], [r, low + 0.006]], [[l, low], [l + 0.006, high]], [[r - 0.006, low], [r, high]]] as const) still.box([a[0], a[1], front - 0.022], [b[0], b[1], front - 0.006], 'brass');
  // Corners.
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const at = [sx * (w + 0.009), sy > 0 ? H + 0.009 : -0.009] as const;
      const shape = sawn([[0, 0], [sx * -0.085, 0], [sx * -0.012, sy * -0.012], [0, sy * -0.085]].map(([x, y]) => [x!, y!]), 0.004);
      still.add(shape.translate(at[0], at[1], front + 0.001), 'brass').add(ball(0.0045, 10, 6).translate(at[0] - sx * 0.018, at[1] - sy * 0.018, front + 0.004), 'steel');
    }
  // The rail, and what holds the film.
  still.add(rod([l + 0.004, TOP + 0.016, front - 0.004], [r - 0.004, TOP + 0.016, front - 0.004], 0.0055, 12), 'brass');
  for (const x of [-0.21, 0.21]) {
    still.box([x - 0.026, TOP - 0.022, front - 0.006], [x + 0.026, TOP + 0.026, front - 0.001], 'brass').add(rod([x - 0.03, TOP + 0.016, front + 0.003], [x + 0.03, TOP + 0.016, front + 0.003], 0.0085, 12), 'steel');
    still.add(turned([[0.0, 0], [0.006, 0.001], [0.007, 0.008], [0, 0.01]], 12).rotateX(Math.PI / 2).translate(x, TOP - 0.01, front - 0.001), 'steel');
  }
  // It hangs from two rings.
  for (const x of [-0.25, 0.25]) still.add(new THREE.TorusGeometry(0.02, 0.0035, 8, 28).translate(x, H + 0.022, -front + 0.014), 'brass');
  // Its cord goes down behind the bench.
  still.add(bent([[w - 0.13, 0.01, -0.03], [w - 0.13, -0.08, -0.034], [w - 0.1, -0.24, -0.05], [w - 0.12, -0.4, -0.085], [w - 0.12, -0.5, -0.09]], 0.0045, 40, 7), 'oxblood');
  still.add(turned([[0.02, 0], [0.021, 0.003], [0.016, 0.006], [0, 0.007]], 24).rotateX(Math.PI / 2).translate(w - 0.13, EDGE / 2 - 0.004, front), 'brass');
  group.add(still.mesh(skin));

  const lever = new Parts().add(rod([0, 0, 0], [0, 0, 0.02], 0.0036, 10), 'brass').add(ball(0.0062, 12, 8).translate(0, 0, 0.022), 'brass').mesh(skin);
  lever.position.set(w - 0.13, EDGE / 2 - 0.004, front + 0.005);
  group.add(lever);

  const paint = new Picture(512, 370, milk);
  const glass = made({ map: paint.map, mapped: 'both', emissive: '#000', lit });
  group.add(new THREE.Mesh(new THREE.PlaneGeometry(r - l, high - low).translate((l + r) / 2, (low + high) / 2, front - 0.018), glass));

  const picture = new Picture(1240, 930, book);
  const film = made({ map: picture.map, mapped: 'both', emissive: '#000', lit });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH).translate(0, -FH / 2, 0), film);
  sheet.position.set(0, TOP, front - 0.0085);
  group.add(sheet);

  const level = new Spring(70, 17);
  const swing = new Spring(60, 5);
  const change = new Run(0.72);
  let next: XrayNews['picture'] | null = null;
  let reached = false;
  const shine = (on: number) => {
    glass.emissive.setRGB(1, 0.9, 0.72).multiplyScalar(0.3 + 0.85 * on);
    film.emissive.setRGB(1, 0.96, 0.88).multiplyScalar(0.34 + 0.9 * on);
    lever.rotation.x = 0.55 - 1.1 * Math.min(1, on);
  };
  shine(0);
  return {
    group,
    look: { at: [0, H / 2, front], wide: 1.06, high: 0.84, turn: -0.5, nod: 0.02 },
    reach: (on) => void (reached = on),
    hear({ picture: p, fresh }) {
      if (fresh) {
        next = p;
        change.start();
      } else if (next) next = p;
      else picture.show(p.it, p.w, p.h, '#0b1318');
    },
    update(seconds, dt, near) {
      level.goal = reached || near > 0.02 ? 1 : 0;
      const changing = change.step(dt);
      // The light goes out, the film changes, and old bulbs need a moment to come back.
      const t = changing ? change.at : 1;
      if (next && t > 0.14) {
        picture.show(next.it, next.w, next.h, '#0b1318');
        next = null;
        swing.at = 0.16;
      }
      const flicker = t < 0.2 ? -0.32 : t < 0.32 ? 0.5 : t < 0.42 ? -0.1 : t < 0.62 ? 0.95 : t < 0.68 ? 0.55 : 1;
      const [moving, swinging] = [level.step(dt), swing.step(dt)];
      sheet.rotation.x = -Math.abs(swing.at);
      shine(changing ? flicker * Math.max(0.6, level.at) : level.at);
      return moving || swinging || changing || !!next;
    },
  };
}
