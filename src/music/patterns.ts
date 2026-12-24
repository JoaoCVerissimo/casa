import * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';

/** Everything in the music room that is printed, woven or drawn. */

type Draw = CanvasRenderingContext2D;

/** How large one repeat of the wallpaper is, in metres. */
export const REPEAT = [0.56, 0.84] as const;

/**
 * Damask, old gold on petrol, the way it has been woven for some hundred years. Whoever looks closely
 * sees what it is made of: the holes in the belly of a violin, two by two, and a lyre between them.
 */
export function damask(): THREE.CanvasTexture {
  const [W, H] = [512, 768];
  const map = lettering(W, H, (g) => {
    const [ground, leaves, lyre, shadow] = ['#344844', '#576048', '#70694a', '#2c3e3a'];
    g.fillStyle = ground;
    g.fillRect(0, 0, W, H);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const ink = (c: string) => (g.fillStyle = g.strokeStyle = c);
    const line = (wide: number, draw: () => void) => {
      g.lineWidth = wide;
      g.beginPath();
      draw();
      g.stroke();
    };
    const dot = (x: number, y: number, r: number) => {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    };
    /** Draws something, and the same in a mirror. */
    const both = (draw: () => void) => {
      for (const s of [1, -1]) {
        g.save();
        g.scale(s, 1);
        draw();
        g.restore();
      }
    };
    const leaf = (x: number, y: number, long: number, turn: number, fat = 0.34) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(long * 0.3, -long * fat, long * 0.75, -long * fat * 0.7, long, 0);
      g.bezierCurveTo(long * 0.7, long * fat * 0.5, long * 0.3, long * fat * 0.7, 0, 0);
      g.fill();
      g.restore();
    };
    const motif = () => {
      // Two of those holes make a frame that swings in, out and in again.
      ink(leaves);
      both(() => {
        for (const wide of [17]) line(wide, () => {
          g.moveTo(34, -262);
          g.bezierCurveTo(92, -238, 150, -150, 142, -40);
          g.bezierCurveTo(136, 60, 76, 118, 58, 206);
        });
        g.beginPath();
        g.moveTo(133, -100);
        g.bezierCurveTo(176, -60, 172, 30, 128, 74);
        g.bezierCurveTo(146, 20, 148, -40, 133, -100);
        g.fill();
        dot(38, -250, 24);
        dot(66, 200, 24);
        for (const [x, y] of [[120, -8], [160, -14]] as const) line(6, () => {
          g.moveTo(x, y - 9);
          g.lineTo(x + 14, y + 9);
        });
        for (const [x, y, long, turn] of [[92, -206, 62, -0.5], [128, -160, 60, -0.1], [120, 96, 62, 0.35], [92, 150, 62, 0.75], [150, 40, 46, 0.2]] as const) leaf(x, y, long, turn);
      });
      ink(shadow);
      both(() => {
        dot(38, -250, 10);
        dot(66, 200, 10);
      });
      // The lyre.
      ink(lyre);
      both(() => {
        line(12, () => {
          g.moveTo(14, 98);
          g.bezierCurveTo(74, 84, 84, 20, 54, -34);
          g.bezierCurveTo(38, -66, 44, -104, 76, -112);
        });
        dot(72, -106, 12);
        leaf(20, 104, 48, 0.5);
        leaf(10, -168, 44, -0.9);
      });
      line(9, () => {
        g.moveTo(-50, -72);
        g.lineTo(50, -72);
      });
      for (const x of [-21, -7, 7, 21]) line(3.4, () => {
        g.moveTo(x, -70);
        g.lineTo(x * 0.8, 86);
      });
      dot(0, 100, 17);
      leaf(0, -124, 66, -Math.PI / 2, 0.3);
      leaf(0, 130, 52, Math.PI / 2, 0.36);
    };
    // One in the middle, and a quarter of the next in every corner.
    for (const [x, y] of [[W / 2, H / 2], [0, 0], [W, 0], [0, H], [W, H]] as const) {
      g.save();
      g.translate(x, y);
      g.scale(0.94, 0.94);
      motif();
      g.restore();
    }
    // Threads.
    for (let y = 0; y < H; y += 3) {
      g.fillStyle = `rgb(0 0 0 / ${y % 2 ? 0.05 : 0.015})`;
      g.fillRect(0, y, W, 1.5);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / REPEAT[0], 1 / REPEAT[1]);
  return map;
}

/**
 * A round rug, in rings. It has a wide field with many thin lines, a medallion in the middle, and right
 * in the middle of that a hole, or what would be one if this was a record.
 */
export function rug(): THREE.CanvasTexture {
  const N = 2048;
  const [navy, petrol, cream, rust, gold, night, rose] = ['#1b2a3a', '#24484d', '#dfcda4', '#8a3a24', '#b98a45', '#111b27', '#b3664a'];
  return lettering(N, N, (g) => {
    const R = N / 2;
    const random = dice(78);
    g.fillStyle = cream;
    g.fillRect(0, 0, N, N);
    g.translate(R, R);
    const disc = (r: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, r * R, 0, 7);
      g.fill();
    };
    /** Something every so often, all the way around, `r` from the middle. `up` points outwards. */
    const around = (r: number, many: number, draw: (i: number) => void, shift = 0) => {
      for (let i = 0; i < many; i++) {
        g.save();
        g.rotate(((i + shift) / many) * Math.PI * 2);
        g.translate(0, -r * R);
        draw(i);
        g.restore();
      }
    };
    const leaf = (x: number, y: number, long: number, turn: number, c: string, fat = 0.32) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(long * 0.5, -long * fat, long, 0);
      g.quadraticCurveTo(long * 0.5, long * fat, 0, 0);
      g.fill();
      g.restore();
    };
    const flower = (x: number, y: number, r: number, petals: string, heart: string, n = 8, turn = 0) => {
      g.fillStyle = petals;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * Math.PI * 2;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.44, r * 0.25, a, 0, 7);
        g.fill();
      }
      g.fillStyle = heart;
      g.beginPath();
      g.arc(x, y, r * 0.28, 0, 7);
      g.fill();
    };
    // The fringe, and a border between two guards.
    g.strokeStyle = 'rgb(90 60 30 / .55)';
    g.lineWidth = 3;
    around(1, 420, () => {
      g.beginPath();
      g.moveTo(0, 2);
      g.lineTo((random() - 0.5) * 5, 26);
      g.stroke();
    });
    disc(0.975, night);
    disc(0.965, gold);
    disc(0.957, navy);
    around(0.934, 96, (i) => flower(0, 0, 17, i % 2 ? cream : rose, gold, 4, Math.PI / 4));
    disc(0.912, gold);
    disc(0.905, rust);
    around(0.835, 32, (i) => {
      const k = i % 2;
      for (const s of [-1, 1]) {
        leaf(s * 46, 6, 62, s > 0 ? -0.35 : Math.PI + 0.35, petrol);
        leaf(s * 46, 6, 54, s > 0 ? 0.5 : Math.PI - 0.5, gold);
        leaf(s * 26, 34, 40, s > 0 ? 0.95 : Math.PI - 0.95, cream, 0.24);
      }
      flower(0, 0, k ? 56 : 46, k ? cream : rose, k ? navy : gold, 8, 0.4);
      if (k) flower(0, 0, 30, navy, gold, 6);
    });
    disc(0.765, gold);
    disc(0.758, cream);
    disc(0.736, navy);
    // The field: rings, some wide and some narrow, with a small thing on every other one.
    let r = 0.728;
    for (let i = 0; r > 0.385; i++) {
      const wide = [0.03, 0.007, 0.019, 0.007][i % 4]!;
      disc(r, [petrol, gold, navy, night][i % 4]!);
      if (i % 4 === 0) {
        const many = Math.round((r * R * Math.PI * 2) / 58);
        around(r - wide / 2, many, (k) => (k % 2 ? leaf(-21, 0, 42, 0, cream, 0.3) : flower(0, 0, 13, rose, cream, 4)), i % 8 ? 0.5 : 0);
      } else if (i % 4 === 2) {
        const many = Math.round((r * R * Math.PI * 2) / 26);
        around(r - wide / 2, many, () => {
          g.fillStyle = 'rgb(223 205 164 / .72)';
          g.fillRect(-4, -4, 8, 8);
        });
      }
      r -= wide;
    }
    // What would be the label.
    disc(0.383, gold);
    disc(0.375, cream);
    disc(0.366, rust);
    around(0.31, 16, (i) => {
      leaf(0, 30, 84, -Math.PI / 2, i % 2 ? gold : cream, 0.3);
      leaf(0, 24, 56, -Math.PI / 2, i % 2 ? rust : navy, 0.26);
    });
    around(0.262, 16, () => flower(0, 0, 19, cream, navy, 6), 0.5);
    disc(0.205, gold);
    disc(0.199, navy);
    flower(0, 0, 0.17 * R, cream, rust, 12);
    flower(0, 0, 0.1 * R, gold, navy, 8);
    disc(0.018, night);
    // Wool: rows of knots, and no two batches of dye that are quite the same.
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let y = 0; y < N; y += 4) {
      g.fillStyle = `rgb(${random() < 0.5 ? '0 0 0' : '255 235 200'} / ${(random() * 0.07).toFixed(3)})`;
      g.fillRect(0, y, N, 4);
    }
    for (let x = 0; x < N; x += 4) {
      g.fillStyle = `rgb(20 5 0 / ${(random() * 0.06).toFixed(3)})`;
      g.fillRect(x, 0, 2, N);
    }
  });
}

/** Two notes, and what they draw when each of them moves a pen. The Victorians had a machine for that, the harmonograph. */
export const INTERVALS = [
  { name: 'The octave', low: 1, high: 2, ink: '#24484d' },
  { name: 'The fifth', low: 2, high: 3, ink: '#8a2f22' },
  { name: 'The third', low: 4, high: 5, ink: '#8a5a17' },
] as const;

export function harmonograph({ name, low, high, ink }: (typeof INTERVALS)[number]): THREE.CanvasTexture {
  const [W, H] = [688, 928];
  return lettering(W, H, (g) => {
    const paper = g.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H / 2, H * 0.72);
    paper.addColorStop(0, '#efe3c6');
    paper.addColorStop(1, '#d9c59b');
    g.fillStyle = paper;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgb(70 45 20 / .5)';
    g.lineWidth = 2;
    g.strokeRect(38, 38, W - 76, H - 76);
    g.save();
    g.translate(W / 2, H * 0.44);
    g.strokeStyle = ink;
    g.lineWidth = 1.25;
    g.globalAlpha = 0.72;
    g.beginPath();
    const [size, turns] = [W * 0.385, 34];
    const steps = 9000;
    for (let i = 0; i <= steps; i++) {
      // Both of them slow down, and one of them is a little off. That is what makes it more than a line.
      const t = (i / steps) * turns * Math.PI * 2;
      const fade = Math.exp(-t * 0.0068);
      const x = Math.sin(low * t + 0.5) * 0.72 * fade + Math.sin(high * t * 1.0011) * 0.28 * fade;
      const y = Math.sin(high * t + 0.9) * 0.68 * fade + Math.cos(low * t * 0.9992) * 0.32 * fade;
      if (i) g.lineTo(x * size, y * size * 1.12);
      else g.moveTo(x * size, y * size * 1.12);
    }
    g.stroke();
    g.restore();
    g.fillStyle = '#3a2413';
    g.textAlign = 'center';
    g.font = '500 44px "EB Garamond Variable", Garamond, serif';
    g.fillText(name, W / 2, H - 116);
    g.font = 'italic 400 31px "EB Garamond Variable", Garamond, serif';
    g.fillText(`${high} : ${low}`, W / 2, H - 72);
  });
}

/** The keys of a piano, seven white ones and five black ones at a time, from the lowest A to the highest C. */
export function keys(): THREE.CanvasTexture {
  const [W, H] = [2048, 224];
  return lettering(W, H, (g) => {
    g.fillStyle = '#e9dfc6';
    g.fillRect(0, 0, W, H);
    const many = 52;
    const w = W / many;
    g.fillStyle = 'rgb(60 40 20 / .62)';
    for (let i = 0; i <= many; i++) g.fillRect(i * w - 1.3, 0, 2.6, H);
    for (let i = 0; i < many - 1; i++) {
      // The first one is an A. After a B and an E there is no black one.
      const note = 'ABCDEFG'[i % 7]!;
      if (note === 'B' || note === 'E') continue;
      const x = (i + 1) * w;
      g.fillStyle = 'rgb(40 24 12 / .35)';
      g.fillRect(x - w * 0.24, 0, w * 0.62, H * 0.64);
      g.fillStyle = '#17110f';
      g.fillRect(x - w * 0.29, 0, w * 0.58, H * 0.61);
      g.fillStyle = '#463b35';
      g.fillRect(x - w * 0.2, 0, w * 0.4, H * 0.54);
      g.fillStyle = '#2a2220';
      g.fillRect(x - w * 0.2, H * 0.03, w * 0.4, H * 0.49);
    }
  });
}

/** Two pages of music. They are the first bars of a prelude in C that Bach wrote down in 1722. */
export function score(page: 0 | 1): THREE.CanvasTexture {
  /** The five notes of every half bar, counted in steps from the C below the one in the middle. */
  const bars = [
    [7, 9, 11, 14, 16], [7, 8, 12, 15, 17], [6, 8, 11, 15, 17], [7, 9, 11, 14, 16],
    [7, 9, 12, 16, 19], [7, 8, 10, 12, 15], [6, 8, 11, 15, 18], [6, 7, 9, 11, 14],
  ];
  const [W, H] = [400, 480];
  return lettering(W, H, (g) => {
    g.fillStyle = '#ece0c4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = g.strokeStyle = '#33241a';
    if (!page) {
      g.textAlign = 'center';
      g.font = '500 25px "EB Garamond Variable", Garamond, serif';
      g.fillText('Praeludium I', W / 2, 42);
    }
    for (let row = 0; row < 4; row++) {
      const top = 70 + row * 100;
      const gap = 6;
      g.lineWidth = 0.9;
      for (const y of [top, top + 48]) for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.moveTo(26, y + k * gap);
        g.lineTo(W - 26, y + k * gap);
        g.stroke();
      }
      for (const x of [26, W / 2 + 10, W - 26]) {
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x, top + 48 + gap * 4);
        g.stroke();
      }
      for (let bar = 0; bar < 2; bar++) {
        const five = bars[(page * 4 + row * 2 + bar) % bars.length]!;
        for (let half = 0; half < 2; half++) {
          const x0 = 26 + (bar ? W / 2 - 16 : 0) + 20 + half * (W / 4 - 18);
          five.forEach((step, i) => {
            // The two lowest are for the left hand.
            const y = i < 2 ? top + 48 - (step - 5) * (gap / 2) : top + gap * 5 - (step - 7) * (gap / 2);
            const x = x0 + i * 13;
            g.beginPath();
            g.ellipse(x, y, 3.5, 2.6, -0.35, 0, 7);
            g.fill();
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(x + 3, y);
            g.lineTo(x + 3, y - 19);
            g.stroke();
          });
        }
      }
    }
  });
}

/** What light looks like through pleated cloth with a bulb behind it. */
export function pleats(): THREE.CanvasTexture {
  return lettering(512, 128, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 128);
    for (const [at, c] of [[0, '#8d8d8d'], [0.16, '#c4c4c4'], [0.52, '#ffffff'], [0.8, '#e2e2e2'], [0.93, '#a9a9a9'], [1, '#7a7a7a']] as const) glow.addColorStop(at, c);
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 8) {
      g.fillStyle = 'rgb(0 0 0 / .16)';
      g.fillRect(x, 0, 3, 128);
      g.fillStyle = 'rgb(255 255 255 / .1)';
      g.fillRect(x + 4, 0, 2, 128);
    }
    // The rims, where the cloth is sewn around a wire.
    g.fillStyle = 'rgb(0 0 0 / .38)';
    g.fillRect(0, 0, 512, 6);
    g.fillRect(0, 122, 512, 6);
  });
}

/** Brown card, with the ring a record has pressed into it over the years. `n` picks how old it is. */
export function kraft(g: Draw, x: number, y: number, size: number, n: number): void {
  const random = dice(400 + n * 7);
  g.save();
  g.beginPath();
  g.rect(x, y, size, size);
  g.clip();
  g.translate(x, y);
  g.fillStyle = ['#b08a5c', '#a88155', '#b7946a'][n % 3]!;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const [a, b, r] = [random() * size, random() * size, size * (0.04 + random() * 0.2)];
    const spot = g.createRadialGradient(a, b, 0, a, b, r);
    spot.addColorStop(0, `rgb(${random() < 0.5 ? '60 34 12' : '225 190 140'} / .07)`);
    spot.addColorStop(1, 'rgb(0 0 0 / 0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, size, size);
  }
  g.strokeStyle = `rgb(238 212 168 / ${0.16 + (n % 4) * 0.07})`;
  for (const [r, wide] of [[0.474, 0.013], [0.166, 0.007]] as const) {
    g.lineWidth = size * wide;
    g.beginPath();
    g.arc(size / 2 + (random() - 0.5) * size * 0.01, size / 2, size * r, random() * 6, random() * 6 + 5);
    g.stroke();
  }
  g.strokeStyle = 'rgb(60 34 12 / .3)';
  g.lineWidth = size * 0.012;
  g.strokeRect(0, 0, size, size);
  g.restore();
}
