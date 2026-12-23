import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, cushion, inward, ring, rod, turned } from '../../casa/shapes';
import { lettering } from '../../casa/shell';
import { ease, enamel, GOLD, Run, Spring, type Gadget } from '../gadget';
import { made, probe } from '../stuff';

/** Something gets locked in, or taken out, or the password was wrong. */
export type LockNews = { go: 'lock' | 'unlock' | 'no' };

const PAINT = enamel('#315546', 0.6);
const [W, H, D] = [0.33, 0.42, 0.26];
const Y = 0.52;

/** A safe with a dial. Whoever designed the first of these had the same idea as the people who made the encryption. */
export function lock(): Gadget<LockNews> {
  const group = new THREE.Group();
  const lit = probe('lock');
  const skin = made({ lit });
  const still = new Parts();
  // A plinth on wheels, and a hollow box of iron.
  still.add(cushion(W * 2 + 0.05, 0.07, D * 2 + 0.05, 0.012).translate(0, 0.085, 0), PAINT);
  for (const x of [-W + 0.04, W - 0.04]) for (const z of [-D + 0.04, D - 0.04]) still.add(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 20).rotateZ(Math.PI / 2).translate(x, 0.028, z), 'brass');
  const t = 0.05;
  still.box([-W, Y - H, -D], [-W + t, Y + H - 0.002, D], PAINT).box([W - t, Y - H, -D], [W, Y + H - 0.002, D], PAINT).box([-W, Y - H, -D], [W, Y - H + t, D], PAINT).box([-W, Y + H - t, -D], [W, Y + H, D], PAINT).box([-W, Y - H, -D], [W, Y + H, -D + t], PAINT);
  still.add(cushion(W * 2 + 0.03, 0.03, D * 2 + 0.03, 0.01).translate(0, Y + H + 0.012, 0), PAINT);
  // Inside: a shelf, some papers, and what people keep in a safe.
  still.add(inward(new THREE.BoxGeometry(W * 2 - t * 2 - 0.002, H * 2 - t * 2 - 0.002, D * 2 - t - 0.002)).translate(0, Y, t / 2 - 0.001), { colour: '#7c2a24', grain: 'leather', depth: 0.2, gloss: 0 });
  still.box([-W + t, Y + 0.02, -D + t], [W - t, Y + 0.035, D - 0.07], 'panel');
  for (let i = 0; i < 5; i++) still.add(new THREE.BoxGeometry(0.1, 0.032, 0.05).translate(-0.16 + (i % 3) * 0.106 + (i > 2 ? 0.05 : 0), Y - H + t + 0.017 + (i > 2 ? 0.033 : 0), 0.02), GOLD);
  still.add(new THREE.BoxGeometry(0.17, 0.05, 0.22).translate(0.12, Y + 0.061, 0), 'paper').add(new THREE.BoxGeometry(0.16, 0.03, 0.2).rotateY(0.1).translate(0.12, Y + 0.101, 0), 'green').add(new THREE.BoxGeometry(0.13, 0.12, 0.13).translate(-0.14, Y + 0.095, -0.02), 'oxblood');
  group.add(still.mesh(skin));

  // The door hangs on the right.
  const door = new THREE.Group();
  door.position.set(W - 0.01, Y, D);
  const d = new Parts();
  const [w, h] = [W - 0.012, H - 0.012];
  const mid = -W + 0.01;
  d.add(cushion(w * 2, h * 2, 0.05, 0.012).translate(mid, 0, 0.022), PAINT);
  d.box([mid - w + 0.055, -h + 0.055, -0.045], [mid + w - 0.055, h - 0.055, 0], 'steel');
  for (const y of [-0.26, 0, 0.26]) d.add(rod([mid - w + 0.03, y, -0.022], [mid - w + 0.075, y, -0.022], 0.013, 16), 'steel');
  for (const y of [-0.28, 0.28]) d.add(new THREE.CylinderGeometry(0.017, 0.017, 0.12, 20).translate(0.004, y, 0.03), 'brass').add(ball(0.017, 14, 10).translate(0.004, y + 0.06, 0.03), 'brass').add(ball(0.017, 14, 10).translate(0.004, y - 0.06, 0.03), 'brass');
  door.add(d.mesh(skin));
  const lines = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 - 0.03, h * 2 - 0.03).translate(mid, 0, 0.0475), made({
    lit, more: { transparent: true, depthWrite: false },
    map: lettering(1024, 1312, (g) => {
      // Gold lines around the edge, with a curl in every corner.
      g.strokeStyle = '#d6a648';
      g.lineCap = 'round';
      for (const [inset, wide] of [[34, 9], [56, 3]] as const) {
        g.lineWidth = wide;
        g.beginPath();
        const [a, b, c, e, r] = [inset, inset, 1024 - inset, 1312 - inset, 90];
        g.moveTo(a + r, b);
        g.lineTo(c - r, b);
        g.quadraticCurveTo(c - r, b + r, c, b + r);
        g.lineTo(c, e - r);
        g.quadraticCurveTo(c - r, e - r, c - r, e);
        g.lineTo(a + r, e);
        g.quadraticCurveTo(a + r, e - r, a, e - r);
        g.lineTo(a, b + r);
        g.quadraticCurveTo(a + r, b + r, a + r, b);
        g.stroke();
      }
      g.fillStyle = '#d6a648';
      for (const [x, y] of [[82, 82], [942, 82], [82, 1230], [942, 1230]] as const) {
        g.beginPath();
        g.arc(x, y, 13, 0, 7);
        g.fill();
      }
    }),
  }));
  door.add(lines);

  // The dial, with a hundred lines on it.
  const dial = new THREE.Group();
  dial.position.set(mid, 0.12, 0.047);
  dial.add(new Parts().add(turned([[0.074, 0], [0.076, 0.008], [0.07, 0.012], [0.04, 0.014], [0.036, 0.03], [0.03, 0.036], [0, 0.037]], 44).rotateX(Math.PI / 2), 'brass').mesh(skin));
  dial.add(new THREE.Mesh(new THREE.RingGeometry(0.041, 0.07, 64).translate(0, 0, 0.0145), made({
    lit,
    map: lettering(1024, 1024, (g) => {
      g.fillStyle = '#17120e';
      g.fillRect(0, 0, 1024, 1024);
      g.translate(512, 512);
      g.fillStyle = '#efdcae';
      g.textAlign = 'center';
      g.font = '600 74px "EB Garamond Variable", Garamond, serif';
      for (let i = 0; i < 100; i++) {
        g.save();
        g.rotate((i / 100) * Math.PI * 2);
        g.fillRect(-2.5, -500, 5, i % 10 ? (i % 5 ? 34 : 54) : 66);
        if (i % 10 === 0) g.fillText(String(i), 0, -356);
        g.restore();
      }
    }),
  })));
  door.add(dial);
  door.add(new Parts().add(new THREE.ConeGeometry(0.009, 0.022, 3).rotateZ(Math.PI).translate(mid, 0.212, 0.052), 'brass').mesh(skin));
  // And the wheel that pulls the bolts back.
  const wheel = new THREE.Group();
  wheel.position.set(mid, -0.13, 0.047);
  const hub = new Parts().add(turned([[0.03, 0], [0.03, 0.01], [0.016, 0.014], [0.014, 0.036], [0.024, 0.04], [0.022, 0.054], [0, 0.056]], 28).rotateX(Math.PI / 2), 'brass').add(ring(0.082, 0.007, 48, 12).translate(0, 0, 0.046), 'brass');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    hub.add(rod([Math.cos(a) * 0.015, Math.sin(a) * 0.015, 0.046], [Math.cos(a) * 0.104, Math.sin(a) * 0.104, 0.046], 0.0055, 12), 'brass').add(ball(0.0105, 14, 10).translate(Math.cos(a) * 0.108, Math.sin(a) * 0.108, 0.046), 'brass');
  }
  wheel.add(hub.mesh(skin));
  door.add(wheel);
  group.add(door);

  const swing = new Spring(16, 6.4);
  const run = new Run(2.6);
  let go: LockNews['go'] = 'lock';
  let ticks = 0;
  const spin = new Spring(40, 8);
  const it: Gadget<LockNews> = {
    group,
    look: { at: [0, Y + 0.01, D], wide: 0.86, high: 0.98, nod: 0.06, turn: -0.06 },
    reach(on) {
      spin.goal += on ? 0.9 : -0.9;
    },
    hear(news) {
      go = news.go;
      run.start();
    },
    update(_, dt) {
      const running = run.step(dt);
      if (running) {
        const t = run.at;
        if (go === 'no') {
          // The wheel does not give.
          wheel.rotation.z = Math.sin(t * 60) * 0.06 * Math.max(0, 1 - t * 2.4);
        } else if (go === 'unlock') {
          ticks = t < 0.24 ? ease(t / 0.24) * 3.1 : t < 0.4 ? 3.1 - ease((t - 0.24) / 0.16) * 1.9 : 1.2;
          wheel.rotation.z = -ease(Math.min(1, Math.max(0, (t - 0.38) / 0.16))) * 2.2;
          swing.goal = t > 0.5 ? 1.5 : 0;
        } else {
          swing.goal = 0;
          wheel.rotation.z = -2.2 + ease(Math.min(1, Math.max(0, (t - 0.42) / 0.16))) * 2.2;
          ticks = t > 0.56 ? 1.2 + ease((t - 0.56) / 0.44) * 4 : 1.2;
        }
      }
      const moving = [swing.step(dt), spin.step(dt)].some(Boolean);
      dial.rotation.z = spin.at + ticks;
      if (moving) {
        door.rotation.y = swing.at;
        it.stir?.();
      }
      return running || moving;
    },
  };
  // When something gets locked in, the door has to be open first.
  const hear = it.hear!;
  it.hear = (news) => {
    if (news.go === 'lock') swing.at = Math.max(swing.at, 1.1);
    hear(news);
  };
  return it;
}
