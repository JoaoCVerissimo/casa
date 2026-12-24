import type * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';
import { FLESH, MUSCLES, pointOn, solve, type Muscle, type Part } from './coach/body';
import { axes, draw, INKS } from './coach/ink';
import { arm, foot, pose, two } from './coach/moves/base';
import { CHART } from './plan';
import { MUSCLE_NAMES } from './training/exercises';

/** Which muscles are shown from where, from the top down. */
const FRONT: readonly Muscle[] = ['shoulders', 'chest', 'biceps', 'core', 'sides', 'forearms', 'quads'];
const BEHIND: readonly Muscle[] = ['rear', 'triceps', 'back', 'lower', 'glutes', 'hamstrings', 'calves'];

/** Arms close to the body, so that there is room for the names. */
const TALL = solve(pose({ arms: two(arm(9, 84, 62, 6)), legs: two(foot(0.12, 0.12, 0, 14)) }));

/** An old chart of the muscles, the way they used to hang in every gym and every school. */
export function anatomy(): THREE.CanvasTexture {
  const W = 1100;
  const H = Math.round((W * CHART.high) / CHART.wide);
  return lettering(W, H, (g) => {
    const old = g.createRadialGradient(W / 2, H * 0.45, W * 0.1, W / 2, H / 2, H * 0.72);
    for (const [at, c] of [[0, '#f2e4c2'], [0.65, '#e8d5a9'], [1, '#c5a469']] as const) old.addColorStop(at, c);
    g.fillStyle = old;
    g.fillRect(0, 0, W, H);
    const random = dice(31);
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [random() * W, random() * H, 6 + random() ** 3 * 90];
      const spot = g.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, `rgb(128 84 32 / ${0.03 + random() * 0.05})`);
      spot.addColorStop(1, 'rgb(128 84 32 / 0)');
      g.fillStyle = spot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // It was folded once.
    for (const y of [H / 3, (H * 2) / 3]) {
      g.fillStyle = 'rgb(110 74 30 / .16)';
      g.fillRect(0, y, W, 2);
      g.fillStyle = 'rgb(255 246 220 / .3)';
      g.fillRect(0, y + 2, W, 2);
    }
    g.strokeStyle = '#6b4526';
    for (const [d, w] of [[34, 5], [46, 2]] as const) {
      g.lineWidth = w;
      g.strokeRect(d, d, W - d * 2, H - d * 2);
    }
    g.fillStyle = '#2b1a10';
    g.textAlign = 'center';
    g.font = '520 104px "Besley Variable", serif';
    g.letterSpacing = '4px';
    g.fillText('THE MUSCLES', W / 2, 176);
    g.letterSpacing = '0px';
    g.font = 'italic 400 46px "EB Garamond Variable", serif';
    g.fillText('those that can be seen, and what they are called', W / 2, 238);

    const scale = 600;
    const floor = H - 130;
    for (const [turn, x, names] of [[0, W * 0.355, FRONT], [180, W * 0.645, BEHIND]] as const) {
      const look = { turn, nod: 0, scale, x, y: floor };
      draw(g, TALL, look, Object.fromEntries(MUSCLES.map((m) => [m, names.includes(m) ? 1 : 0.3])), [], { ...INKS, far: INKS.body, help: '#7c5038', paper: '#ecdab0' });
      const [right, up] = axes(look);
      // Each name with a thin line to where it is.
      const out = turn ? 1 : -1;
      const ends = names.map((name) => {
        const [part, from, to] = FLESH[name][0]!;
        // From behind, its right is on the right.
        const s = turn ? -1 : -1;
        const on = (part in TALL ? part : `${part}${s > 0 ? 'L' : 'R'}`) as Part;
        const p = pointOn(TALL[on], ((from[0] + to[0]) / 2) * s, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
        return { name, x: x + (p.x * right[0] + p.y * right[1] + p.z * right[2]) * scale, y: floor - (p.x * up[0] + p.y * up[1] + p.z * up[2]) * scale };
      });
      ends.sort((a, b) => a.y - b.y);
      g.font = '400 38px "EB Garamond Variable", serif';
      g.lineWidth = 2;
      let last = 0;
      for (const { name, x: ex, y: ey } of ends) {
        const ly = Math.max(ey - 6, last + 46);
        last = ly;
        const lx = turn ? W - 72 : 72;
        g.textAlign = turn ? 'right' : 'left';
        const text = MUSCLE_NAMES[name];
        g.fillStyle = '#2b1a10';
        g.fillText(text, lx, ly + 12);
        // It starts next to the word, and ends in a dot.
        g.strokeStyle = 'rgb(43 26 16 / .75)';
        g.beginPath();
        g.moveTo(lx - out * (g.measureText(text).width + 12), ly);
        g.lineTo(ex, ey);
        g.stroke();
        g.beginPath();
        g.arc(ex, ey, 5, 0, 7);
        g.fill();
      }
    }
  });
}
