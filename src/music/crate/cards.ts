import { lettersFor } from '../../casa/dom';
import { dice } from '../../lib/dice';
import type { Album } from '../records';

/** What is not a cover, but stands in the crate all the same. */

type Draw = CanvasRenderingContext2D;
/** What is printed on a sleeve. */
export type About = Pick<Album, 'title' | 'artist' | 'year'>;
const FONT = '"EB Garamond Variable", Georgia, serif';

/** Has the letters ready, which may not be the ones a room needs anyway. */
export const letters = (text: string): Promise<unknown> => Promise.all(['500 40px', 'italic 500 40px'].map((style) => lettersFor(`${style} "EB Garamond Variable"`, text)));

/** Card that has been handled for a while. */
function worn(g: Draw, size: number, colour: string, seed: number): void {
  const random = dice(seed);
  g.fillStyle = colour;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 50; i++) {
    const [x, y, r] = [random() * size, random() * size, size * (0.05 + random() * 0.2)];
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `rgb(${random() < 0.6 ? '120 84 40' : '255 250 235'} / .06)`);
    spot.addColorStop(1, 'rgb(0 0 0 / 0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, size, size);
  }
  g.strokeStyle = 'rgb(90 60 28 / .28)';
  g.lineWidth = size * 0.01;
  g.strokeRect(0, 0, size, size);
}

/** Writes one line, and smaller if it does not fit otherwise. */
function line(g: Draw, text: string, x: number, y: number, size: number, wide: number, style = '500'): void {
  g.font = `${style} ${size}px ${FONT}`;
  const long = g.measureText(text).width;
  if (long > wide) g.font = `${style} ${(size * wide) / long}px ${FONT}`;
  g.fillText(text, x, y);
}

/** Splits a title into two lines that are about as long as each other, if it is long enough for that. */
export function halves(title: string): string[] {
  const words = title.split(' ');
  if (title.length < 15 || words.length < 2) return [title];
  let best = [title];
  for (let i = 1; i < words.length; i++) {
    const both = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    if (best.length < 2 || Math.max(...both.map((l) => l.length)) < Math.max(...best.map((l) => l.length))) best = both;
  }
  return best;
}

/** A plain white sleeve with a hole in the middle. The label behind it is white as well. */
export function white(g: Draw, size: number): void {
  worn(g, size, '#ece2cc', 7);
  g.scale(size / 1000, size / 1000);
  // Somebody has put a record into it, and it has left its mark.
  g.strokeStyle = 'rgb(150 118 72 / .3)';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(500, 503, 472, 0.4, 5.6);
  g.stroke();
  g.fillStyle = '#17120f';
  g.beginPath();
  g.arc(500, 500, 190, 0, 7);
  g.fill();
  g.fillStyle = '#f6eedd';
  g.beginPath();
  g.arc(500, 506, 168, 0, 7);
  g.fill();
  g.fillStyle = '#17120f';
  g.beginPath();
  g.arc(500, 506, 12, 0, 7);
  g.fill();
  g.strokeStyle = 'rgb(60 40 20 / .5)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(500, 500, 191, 0, 7);
  g.stroke();
  g.fillStyle = '#33302b';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  line(g, 'your own', 500, 430, 58, 260, 'italic 500');
  g.fillStyle = 'rgb(52 40 28 / .92)';
  line(g, 'White Label', 500, 128, 92, 860, 'italic 500');
  line(g, 'for whatever you bring along', 500, 208, 46, 860, 'italic 500');
}

/** The sleeve of a record that came without a picture. */
function plain(g: Draw, size: number, { title, artist, year }: About): void {
  worn(g, size, '#ece2cc', 11);
  g.scale(size / 1000, size / 1000);
  g.fillStyle = '#2b211a';
  g.textBaseline = 'alphabetic';
  const both = halves(title);
  both.forEach((text, i) => line(g, text, 80, 200 + i * 128, 132, 840));
  line(g, [artist, year].filter(Boolean).join(', '), 84, 200 + both.length * 128 - 44, 52, 836, 'italic 500');
  g.strokeStyle = 'rgb(43 33 26 / .8)';
  g.lineWidth = 3;
  for (let r = 210; r > 72; r -= 17) {
    g.beginPath();
    g.arc(710, 700, r, 0, 7);
    g.stroke();
  }
  g.beginPath();
  g.arc(710, 700, 9, 0, 7);
  g.fill();
}

/** The same, as a picture. */
export async function sleeve(about: About, size = 1000): Promise<HTMLCanvasElement> {
  await letters(about.title + about.artist);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  plain(canvas.getContext('2d')!, size, about);
  return canvas;
}

/** A card like the ones in a library. It keeps the place of a record that somebody has taken out. */
export function taken(g: Draw, size: number, { title, artist }: Album, day: Date): void {
  worn(g, size, '#eadbb4', 23);
  g.scale(size / 1000, size / 1000);
  g.strokeStyle = 'rgb(70 96 122 / .34)';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let y = 520; y < 960; y += 74) {
    g.moveTo(60, y);
    g.lineTo(940, y);
  }
  g.stroke();
  g.strokeStyle = 'rgb(168 52 40 / .55)';
  g.lineWidth = 3;
  g.beginPath();
  for (const x of [610, 618]) {
    g.moveTo(x, 446);
    g.lineTo(x, 942);
  }
  g.moveTo(60, 446);
  g.lineTo(940, 446);
  g.stroke();
  g.fillStyle = '#33271b';
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.letterSpacing = '7px';
  line(g, 'THE RECORDS', 64, 104, 34, 860, '600');
  g.letterSpacing = '0px';
  const both = halves(title);
  both.forEach((text, i) => line(g, text, 60, 212 + i * 88, 94, 880));
  line(g, artist, 62, 212 + both.length * 88 - 22, 46, 880, 'italic 500');
  line(g, 'where it is', 64, 424, 34, 400, 'italic 500');
  line(g, 'since', 640, 424, 34, 280, 'italic 500');
  line(g, 'on the record player', 72, 505, 54, 520, 'italic 500');
  // A stamp is never quite straight.
  g.save();
  g.translate(778, 494);
  g.rotate(-0.045);
  g.textAlign = 'center';
  g.fillStyle = 'rgb(150 40 34 / .82)';
  g.letterSpacing = '3px';
  line(g, day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase(), 0, 0, 42, 290, '700');
  g.restore();
}
