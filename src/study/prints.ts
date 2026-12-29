import type * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';

/** What hangs on the wall in the study. */

/** An engraving of an aqueduct on two rows of arches, like the one that has brought water to the convent in Tomar since 1614. */
export function aqueduct(wide: number, high: number): THREE.CanvasTexture {
  const W = 1200;
  const H = Math.round((W * high) / wide);
  return lettering(W, H, (g) => {
    const random = dice(1614);
    const [x0, y0, x1, y1] = [70, 62, W - 70, H - 118];
    g.fillStyle = '#e9dcbd';
    g.fillRect(0, 0, W, H);
    const ink = (a: number) => (g.strokeStyle = g.fillStyle = `rgb(58 40 26 / ${a})`);
    const line = (ax: number, ay: number, bx: number, by: number, wide: number) => {
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    };
    g.save();
    g.beginPath();
    g.rect(x0, y0, x1 - x0, y1 - y0);
    g.clip();
    // The sky is only lines, closer to each other further up. Where there are none, there are clouds.
    for (let y = y0; y < y0 + 300; y += 5 + (y - y0) * 0.032) {
      ink(0.42 - (y - y0) * 0.0009);
      for (let x = x0 - random() * 80; x < x1; ) {
        const long = 60 + random() * 260;
        const cloud = Math.sin(x * 0.011 + y * 0.03) + Math.sin(x * 0.0043 - y * 0.021);
        if (cloud < 0.55) line(x, y, x + long, y + (random() - 0.5) * 1.4, 1.1);
        x += long + 8 + random() * 30;
      }
    }
    // Hills far away.
    const hill = (x: number, base: number, k: number) => base + Math.sin(x * 0.0051 * k + k) * 20 + Math.sin(x * 0.013 + k * 2) * 8;
    for (const [base, k, a] of [[y1 - 236, 1, 0.3], [y1 - 196, 1.6, 0.42]] as const) {
      g.fillStyle = '#e4d6b5';
      g.beginPath();
      g.moveTo(x0, y1);
      for (let x = x0; x <= x1; x += 8) g.lineTo(x, hill(x, base, k));
      g.lineTo(x1, y1);
      g.fill();
      ink(a);
      for (let x = x0; x < x1; x += 6) {
        const y = hill(x, base, k);
        line(x, y, x + 13, y + 20 + random() * 26, 0.9);
      }
    }
    // The ground goes down into a valley, and the arches with it.
    const ground = (x: number) => y1 - 74 + 44 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI) ** 1.4;
    const top = y0 + 128;
    const middle = top + 158;
    const [pitch, pier] = [104, 26];
    const arch = (cx: number, spring: number, foot: number, half: number, pointed: boolean) => {
      const path = () => {
        g.beginPath();
        g.moveTo(cx - half, foot);
        g.lineTo(cx - half, spring);
        if (pointed) {
          g.quadraticCurveTo(cx - half, spring - half * 0.95, cx, spring - half * 1.3);
          g.quadraticCurveTo(cx + half, spring - half * 0.95, cx + half, spring);
        } else g.arc(cx, spring, half, Math.PI, 0);
        g.lineTo(cx + half, foot);
      };
      // What there is to see through it, and the shadow on the inside of the pier.
      path();
      g.fillStyle = '#e6d8b8';
      g.fill();
      g.save();
      path();
      g.clip();
      ink(0.72);
      for (let y = spring - half * 1.3; y < foot; y += 4.4) line(cx - half, y, cx - half + 11 + random() * 3, y + 3, 1.5);
      ink(0.24);
      for (let x = cx - half; x < cx + half; x += 7) line(x, hill(x, y1 - 196, 1.6), x + 10, hill(x, y1 - 196, 1.6) + 26, 0.9);
      g.restore();
      ink(0.9);
      g.lineWidth = 2.3;
      path();
      g.stroke();
      // The stones around it.
      ink(0.5);
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * (1 + i / 12);
        const r = pointed ? half * (1 + 0.26 * Math.abs(Math.sin(a)) ** 3) : half;
        line(cx + Math.cos(a) * r, spring + Math.sin(a) * r, cx + Math.cos(a) * (r + 9), spring + Math.sin(a) * (r + 9), 1.1);
      }
    };
    g.fillStyle = '#ddcda8';
    g.fillRect(x0 - 5, top, x1 - x0 + 10, middle - top + 400);
    // Rows of stone.
    ink(0.26);
    for (let y = top + 24; y < y1; y += 11) {
      line(x0, y, x1, y, 0.8);
      for (let x = x0 + ((y * 7) % 23); x < x1; x += 19 + random() * 12) line(x, y, x, y + 11, 0.8);
    }
    for (let i = 0; x0 + (i - 0.5) * pitch < x1 + pitch; i++) {
      const cx = x0 + 22 + i * pitch;
      arch(cx, top + 78, middle - 10, (pitch - pier) / 2, false);
      arch(cx, middle + 62, y1 + 20, (pitch - pier) / 2 - 3, true);
    }
    // The channel for the water on top, and a ledge between the two rows.
    for (const [y, h] of [[top - 13, 24], [middle - 11, 15]] as const) {
      g.fillStyle = '#dccba4';
      g.fillRect(x0 - 5, y, x1 - x0 + 10, h);
      ink(0.9);
      line(x0, y, x1, y, 2.4);
      line(x0, y + h, x1, y + h, 1.8);
      ink(0.42);
      for (let x = x0; x < x1; x += 5) line(x, y + h, x - 5, y + h + 8, 1);
    }
    // Grass in front of it, a few bushes, and somebody with a donkey, to show how large it is.
    g.fillStyle = '#e1d2ad';
    g.beginPath();
    g.moveTo(x0, y1 + 5);
    for (let x = x0; x <= x1; x += 8) g.lineTo(x, ground(x) + Math.sin(x * 0.09) * 2);
    g.lineTo(x1, y1 + 5);
    g.fill();
    for (let i = 0; i < 1500; i++) {
      const x = x0 + random() * (x1 - x0);
      const y = ground(x) + random() ** 0.7 * (y1 - ground(x));
      ink(0.3 + random() * 0.4);
      line(x, y, x + (random() - 0.3) * 7, y - 3 - random() * 6, 1);
    }
    for (const [x, r] of [[178, 22], [212, 14], [905, 26], [948, 17], [1052, 21]] as const) {
      const y = ground(x) + 6;
      for (let i = 0; i < 90; i++) {
        const [a, d] = [random() * Math.PI, r * random() ** 0.5];
        ink(0.4 + 0.5 * (d / r) * Math.max(0, Math.cos(a)));
        line(x + Math.cos(a) * d, y - Math.sin(a) * d * 0.95, x + Math.cos(a) * d + 4, y - Math.sin(a) * d * 0.95 + 4, 1.5);
      }
    }
    {
      const [x, y] = [560, ground(560) + 24];
      ink(0.92);
      g.beginPath();
      g.ellipse(x + 34, y - 21, 14, 7, 0, 0, 7);
      g.ellipse(x + 17, y - 30, 7, 3.6, 0.5, 0, 7);
      g.fill();
      for (const dx of [24, 28, 41, 45]) line(x + dx, y - 18, x + dx, y, 2.2);
      line(x + 16, y - 33, x + 14, y - 41, 2);
      line(x + 24, y - 24, x + 20, y - 30, 6);
      g.beginPath();
      g.arc(x, y - 38, 3.6, 0, 7);
      g.fill();
      line(x, y - 34, x, y - 15, 7);
      line(x - 1, y - 16, x - 4, y, 2.6);
      line(x + 1, y - 16, x + 5, y, 2.6);
      line(x + 2, y - 29, x + 11, y - 27, 1.8);
      line(x - 6, y - 41, x + 6, y - 41, 2);
    }
    g.restore();
    ink(0.9);
    g.lineWidth = 2;
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.lineWidth = 0.9;
    g.strokeRect(x0 - 7, y0 - 7, x1 - x0 + 14, y1 - y0 + 14);
    // The edge a copper plate leaves in the paper.
    ink(0.16);
    g.strokeRect(34, 30, W - 68, H - 58);
    ink(0.92);
    g.textAlign = 'center';
    g.font = 'italic 400 35px "EB Garamond Variable", Garamond, serif';
    g.fillText('Aqueduto dos Pegões, Tomar', W / 2, y1 + 54);
  });
}
