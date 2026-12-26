import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, cushion, ring, rod, turned } from '../../casa/shapes';
import { lettering } from '../../casa/shell';
import type { Skin } from '../../casa/skins';
import { ease, enamel, GOLD, Run, Spring, type Gadget } from '../../casa/gadget';
import { TUBES } from '../plan';
import { made, probe } from '../stuff';

/** A capsule goes up the one tube, or comes down the other. */
export type PostNews = { go: 'send' | 'come' };

const FELT: Skin = { colour: '#8f2f25', grain: 'leather', depth: 0.3, gloss: 0 };
const { r: R, apart, top: TOP } = TUBES;
/** Where the open part of the tubes begins and ends, and where the one on the right lets go of what it brings. */
const [OPEN, SHUT, OUT] = [0.44, 0.78, 0.33];
const LONG = 0.15;

function capsule(): Parts {
  const it = new Parts();
  it.add(new THREE.CylinderGeometry(0.029, 0.029, LONG - 0.04, 28), 'brass');
  for (const s of [-1, 1]) it.add(cushion(0.066, 0.02, 0.066, 0.0099, 5).translate(0, s * (LONG / 2 - 0.014), 0), FELT).add(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 24).translate(0, s * (LONG / 2 - 0.002), 0), 'brass');
  for (const y of [-0.03, 0.03]) it.add(ring(0.029, 0.0022, 30, 8).rotateX(Math.PI / 2).translate(0, y, 0), GOLD);
  return it;
}

/** The end of a tube post, the way it used to be in every bank and every large shop. Air does the work. */
export function post(): Gadget<PostNews> {
  const group = new THREE.Group();
  const lit = probe('post');
  const skin = made({ lit });
  const still = new Parts();
  // A board on the wall that holds all of it, and a sill on the bench.
  still.add(cushion(0.5, 0.72, 0.024, 0.006).translate(0, 0.39, -0.105), 'walnut').add(cushion(0.46, 0.68, 0.012, 0.004).translate(0, 0.39, -0.09), 'panel').add(cushion(0.54, 0.03, 0.05, 0.008).translate(0, 0.762, -0.095), 'walnut', 0);
  still.add(cushion(0.52, 0.026, 0.3, 0.007).translate(0, 0.013, 0.01), 'walnut', 0);
  for (const [i, x] of [-apart, apart].entries()) {
    // Solid at the top. In the middle there are only bars, so that one can see what goes by.
    still.add(rod([x, SHUT, 0], [x, TOP, 0], R, 28), 'brass');
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 6) * Math.PI * 2;
      still.add(rod([x + Math.cos(a) * (R - 0.004), OPEN, Math.sin(a) * (R - 0.004)], [x + Math.cos(a) * (R - 0.004), SHUT, Math.sin(a) * (R - 0.004)], 0.0034, 8), 'brass');
    }
    for (const y of [OPEN, (OPEN + SHUT) / 2, SHUT, TOP - 0.06]) still.add(turned([[R - 0.004, -0.013], [R + 0.007, -0.013], [R + 0.01, -0.006], [R + 0.01, 0.006], [R + 0.007, 0.013], [R - 0.004, 0.013]], 32).translate(x, y, 0), GOLD);
    const mouth = i ? OUT : 0.27;
    still.add(turned([[R + 0.026, mouth], [R + 0.028, mouth + 0.004], [R + 0.012, mouth + 0.03], [R, mouth + 0.06], [R, OPEN]], 34).translate(x, 0, 0), 'brass');
    still.add(turned([[R + 0.026, mouth], [R + 0.008, mouth + 0.03], [R - 0.005, mouth + 0.06], [R - 0.005, OPEN]], 34).translate(x, 0, 0), 'dark');
    for (const y of [0.4, 0.8 + 0.12]) still.add(cushion(0.03, 0.022, 0.07, 0.004).translate(x, y, -0.062), 'iron');
  }
  // Left: a cradle for the one that is about to leave. Right: a tray with something soft in it.
  still.add(turned([[0.044, 0.026], [0.046, 0.034], [0.03, 0.04], [0.028, 0.056], [0.036, 0.062], [0.036, 0.07], [0, 0.068]], 30).translate(-apart, 0, 0), 'brass');
  for (const s of [-1, 1]) still.box([apart + s * 0.09 - 0.006, 0.026, -0.07], [apart + s * 0.09 + 0.006, 0.09, 0.12], 'walnut').box([apart - 0.09, 0.026, 0.025 + s * 0.095 - 0.006], [apart + 0.09, 0.09, 0.025 + s * 0.095 + 0.006], 'walnut');
  still.add(cushion(0.166, 0.03, 0.176, 0.012).translate(apart, 0.04, 0.025), FELT);
  // Two more wait next to it, one of them lying down.
  for (const [x, y, z, turn, lies] of [[-0.012, LONG / 2 + 0.001, -0.03, 0, 0], [-0.142, 0.033, 0.112, 0.14, Math.PI / 2]] as const) {
    const it = capsule().mesh(skin);
    it.rotation.set(0, turn, lies);
    it.position.set(x, 0.026 + y, z);
    group.add(it);
  }
  // How much air there is. The needle jumps whenever some of it is needed.
  still.add(turned([[0.058, 0], [0.06, 0.008], [0.056, 0.02], [0.05, 0.024], [0.049, 0.016]], 44).rotateX(Math.PI / 2).translate(0, 0.6, -0.084), 'brass').add(rod([0, 0.545, -0.074], [0, 0.44, -0.074], 0.008, 12), 'brass').add(rod([-apart, 0.44, -0.074], [apart, 0.44, -0.074], 0.008, 12), 'brass');
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.05, 48).translate(0, 0.6, -0.0675), made({
    lit,
    map: lettering(512, 512, (g) => {
      g.fillStyle = '#f1e6ca';
      g.fillRect(0, 0, 512, 512);
      g.translate(256, 256);
      g.fillStyle = '#241910';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '600 54px "EB Garamond Variable", Garamond, serif';
      for (let i = 0; i <= 30; i++) {
        const a = ((i / 30) * 1.5 + 0.75) * Math.PI;
        g.save();
        g.rotate(a);
        g.fillRect(i % 5 ? 212 : 196, -3, i % 5 ? 18 : 34, i % 5 ? 4 : 7);
        g.restore();
        if (i % 10 === 0) g.fillText(String(i / 5), Math.cos(a) * 156, Math.sin(a) * 156);
      }
      g.font = '500 40px "EB Garamond Variable", Garamond, serif';
      g.fillText('AIR', 0, 116);
    }),
  }));
  group.add(face);
  const needle = new THREE.Group();
  needle.position.set(0, 0.6, -0.0655);
  needle.add(new Parts().add(sawnNeedle(), 'dark').add(ball(0.005, 12, 8), 'brass').mesh(skin));
  group.add(needle);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.05).translate(0, 0.704, -0.0835), made({
    lit, more: { transparent: true, depthWrite: false },
    map: lettering(1024, 170, (g) => {
      g.fillStyle = '#e2b659';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '600 112px "EB Garamond Variable", Garamond, serif';
      g.letterSpacing = '26px';
      g.fillText('TUBE POST', 525, 88);
    }),
  }));
  group.add(plate);
  // Enamel signs, so that nobody puts anything into the wrong one.
  for (const x of [-apart, apart]) still.add(cushion(0.082, 0.034, 0.006, 0.002).translate(x, 0.225, -0.081), enamel(x < 0 ? '#2f5546' : '#7b2a20'));
  const signs = new THREE.Mesh(new THREE.PlaneGeometry(apart * 2 + 0.08, 0.03).translate(0, 0.225, -0.0772), made({
    lit, more: { transparent: true, depthWrite: false },
    map: lettering(1088, 96, (g) => {
      g.fillStyle = '#f3e7c8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '600 74px "EB Garamond Variable", Garamond, serif';
      g.letterSpacing = '7px';
      g.fillText('OUT', 131, 50);
      g.fillText('IN', 963, 50);
    }),
  }));
  group.add(signs);
  group.add(still.mesh(skin));

  const flying = capsule().mesh(skin);
  const HOME = 0.07 + LONG / 2;
  const LIES = 0.055 + LONG / 2;
  flying.position.set(-apart, HOME, 0);
  group.add(flying);

  const run = new Run(1.7);
  const air = new Spring(60, 5);
  let go: PostNews['go'] = 'send';
  return {
    group,
    look: { at: [0, 0.46, 0], wide: 0.72, high: 0.98, nod: 0.08 },
    reach(on) {
      air.goal = on ? 0.5 : 0;
    },
    hear(news) {
      go = news.go;
      run.start();
      flying.visible = true;
      air.speed += 14;
    },
    update(_, dt) {
      const running = run.step(dt);
      const breathing = air.step(dt);
      needle.rotation.z = -(air.at - 1) * 1.1;
      if (running) {
        const t = run.at;
        if (go === 'send') {
          // The air lifts it slowly, until it is in. From there on it is fast.
          const up = t < 0.4 ? ease(t / 0.4) * 0.16 : 0.16 + ((t - 0.4) / 0.3) ** 2 * (TOP - HOME);
          flying.position.set(-apart, HOME + up, 0);
          flying.rotation.set(0, t * 5, 0);
          // Another one takes its place.
          flying.visible = flying.position.y < TOP - LONG;
        } else {
          const down = t < 0.45 ? 1 - (t / 0.45) ** 2 : Math.abs(Math.cos(((t - 0.45) / 0.55) * Math.PI * 2.5)) * (1 - (t - 0.45) / 0.55) ** 2 * 0.06;
          flying.position.set(apart, LIES + down * (TOP - LIES), 0.015);
          flying.rotation.set(t > 0.45 ? 0.16 * ease((t - 0.45) / 0.55) : 0, t * 3, 0);
          flying.visible = flying.position.y < TOP - LONG;
        }
      } else if (go === 'send' && !flying.visible) {
        flying.position.set(-apart, HOME, 0);
        flying.visible = true;
      }
      return running || breathing;
    },
  };
}

const sawnNeedle = (): THREE.BufferGeometry => new THREE.ConeGeometry(0.0032, 0.042, 8).scale(1, 1, 0.4).translate(0, 0.017, 0);
