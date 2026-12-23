import { person } from '../../data/profile';
import { dated } from '../../lib/written';
import { glyph, HIGH, WIDE } from './rom';
import { HEIGHT, WIDTH } from './sheet';

/**
 * What is on when nothing is on: a test card, "mira técnica" to anyone who grew up with it.
 * `squash` is how wide a dot is for its height, so that the circle comes out round on the glass.
 */
export function testCard(squash: number, now: Date): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const cx = WIDTH / 2;
  const cy = HEIGHT / 2;

  g.fillStyle = '#6c6a78';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = '#c9c7d2';
  const step = HEIGHT / 14;
  for (let i = -7; i <= 7; i++) g.fillRect(0, cy + i * step - 1, WIDTH, 2);
  for (let i = -12; i <= 12; i++) g.fillRect(cx + (i * step) / squash - 1, 0, 2, HEIGHT);

  const radius = HEIGHT * 0.43;
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, radius / squash, radius, 0, 0, Math.PI * 2);
  g.clip();
  const band = (from: number, to: number, colours: string[]) => {
    const top = cy + from * radius;
    const wide = (radius * 2) / squash / colours.length;
    colours.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(cx - radius / squash + i * wide, top, wide + 1, (to - from) * radius + 1);
    });
  };
  band(-1, -0.72, ['#f4f4ff']);
  band(-0.72, -0.44, ['#0a0910']);
  band(-0.44, 0.02, ['#ffe82e', '#30e6f6', '#26e856', '#ff42d6', '#ff3430', '#263eec']);
  // Finer and finer lines, to see where the set gives up.
  band(0.02, 0.3, ['#0a0910']);
  g.fillStyle = '#f4f4ff';
  let x = cx - radius / squash;
  for (const [pitch, count] of [[16, 5], [10, 8], [6, 13], [4, 20], [2, 40]] as const) {
    for (let i = 0; i < count; i++, x += pitch) g.fillRect(x, cy + 0.02 * radius, pitch / 2, 0.28 * radius);
  }
  band(0.3, 0.54, ['#0a0910', '#35343d', '#61606b', '#908f9b', '#c2c1cc', '#f4f4ff']);
  band(0.54, 0.8, ['#0a0910']);
  band(0.8, 1, ['#ff3430']);
  g.restore();

  const write = (text: string, y: number, size: number, colour: string) => {
    g.fillStyle = colour;
    const wide = [...text].length * WIDE * size;
    [...text].forEach((ch, i) => {
      glyph(ch).forEach((dot, k) => {
        if (dot) g.fillRect(cx - wide / 2 + (i * WIDE + (k % WIDE)) * size, y + Math.floor(k / WIDE) * size, size, size);
      });
    });
  };
  write(person.name.toUpperCase(), cy - 0.58 * radius - HIGH / 2, 1, '#f4f4ff');
  write(dated(now, { hour: '2-digit', minute: '2-digit', second: '2-digit' }), cy + 0.67 * radius - HIGH / 2, 1, '#f4f4ff');
  return g.getImageData(0, 0, WIDTH, HEIGHT).data;
}
