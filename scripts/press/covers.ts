import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { dice } from '../../src/lib/dice.ts';

/** Covers for the records in here, printed the way it was done when there were only a few colours to choose from. */

const SIZE = 1200;
const find = createRequire(import.meta.url).resolve;
const font = (name: string, file: string, weights: string, more = '') =>
  `@font-face{font-family:${name};font-weight:${weights};${more}src:url(data:font/woff2;base64,${readFileSync(find(`@fontsource-variable/${file}.woff2`)).toString('base64')})}`;

/** Takes a picture of it. A little unevenness in the ink makes paper out of it. */
export async function print(svg: string, path: string): Promise<void> {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  const fonts = [font('Besley', 'besley/files/besley-latin-wght-normal', '400 900'), font('Garamond', 'eb-garamond/files/eb-garamond-latin-wght-normal', '400 800'), font('Garamond', 'eb-garamond/files/eb-garamond-latin-wght-italic', '400 800', 'font-style:italic;'), font('Archivo', 'archivo/files/archivo-latin-standard-normal', '100 900', 'font-stretch:62% 125%;')];
  await page.setContent(`<style>${fonts.join('')}*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
<defs>
<filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .5 .5 0 0 -.38"/></filter>
<filter id="ink" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4"/></filter>
</defs>${svg}
<rect width="${SIZE}" height="${SIZE}" filter="url(#paper)" opacity=".16" style="mix-blend-mode:overlay"/></svg>`);
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ type: 'png' });
  await browser.close();
  await sharp(png).webp({ quality: 88 }).toFile(path);
}

const rect = (x: number, y: number, w: number, h: number, fill: string, more = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" ${more}/>`;
const text = (t: string, x: number, y: number, css: string, fill: string, more = '') => `<text x="${x}" y="${y}" fill="${fill}" style="${css}" ${more}>${t}</text>`;

/** A cat that sits and looks at something, seen from behind. Its feet are at 0, 0, and it is one high. */
export const cat = (x: number, y: number, high: number, fill: string, way: 1 | -1 = 1) =>
  `<g transform="translate(${x} ${y}) scale(${(high * way) / 100} ${high / 100})" fill="${fill}"><path d="M-24 0C-32-14-28-38-15-52c4-5 5-8 4-13-3-4-4-9-3-14l-1-18 11 9c4-1 8-1 12 0l11-9-1 19c1 6-1 12-6 16 1 5 4 8 8 13C32-34 32-12 25 0Z"/><path d="M20-3c16 2 26-5 25-17-1-8 8-9 9-1C56-3 40 6 20 4Z"/></g>`;

/* Quiet, Please ------------------------------------------------------------------------------------ */

/** A keyboard the wrong way up. Its black keys are houses, it is late, and only one window still has light in it. */
export function quietPlease(): string {
  const [paper, key, dark, moon, light] = ['#e2cb98', '#f3e7c9', '#241712', '#b5432a', '#f2a73a'];
  const wide = SIZE / 7;
  const top = 560;
  let it = rect(0, 0, SIZE, SIZE, paper);
  it += `<circle cx="968" cy="262" r="112" fill="${moon}" filter="url(#ink)"/>`;
  for (let i = 0; i < 7; i++) it += `<path d="M${i * wide + 4} ${SIZE}V${top + 14}q0-14 14-14H${(i + 1) * wide - 18}q14 0 14 14V${SIZE}Z" fill="${key}" filter="url(#ink)"/>`;
  const random = dice(3);
  for (const [n, i] of [1, 2, 4, 5, 6].entries()) {
    const [w, x, y] = [104, i * wide - 52, 770];
    it += `<path d="M${x} ${SIZE}V${y + 10}q0-10 10-10H${x + w - 10}q10 0 10 10V${SIZE}Z" fill="${dark}" filter="url(#ink)"/>`;
    for (let row = 0; row < 5; row++) for (let k = 0; k < 2; k++) {
      const lit = n === 3 && row === 1 && k === 1;
      it += rect(x + 24 + k * 34, y + 46 + row * 74, 22, 34, lit ? light : random() < 0.75 ? '#3c2820' : dark);
    }
  }
  it += cat(4 * wide + 6, 771, 78, dark);
  const small = "font:600 23px Garamond;letter-spacing:.22em";
  it += text('STEREO', 64, 86, small, dark) + text('33⅓', SIZE - 64, 86, small, dark, 'text-anchor="end"');
  it += rect(64, 104, SIZE - 128, 3, dark);
  it += text('Quiet,', 56, 284, 'font:800 204px Besley;letter-spacing:-.035em', dark) + text('please.', 56, 462, 'font:800 204px Besley;letter-spacing:-.035em', dark);
  it += text('Satie and Bach on a piano with felt in it', 176, 522, 'font:italic 500 39px Garamond', dark);
  return it;
}

/* House Music -------------------------------------------------------------------------------------- */

/** A house at night. Whoever reads its windows from left to right can play along. */
export function houseMusic(): string {
  const [sky, wall, roof, shut, lit, line] = ['#e9b04a', '#b4452a', '#3b1712', '#7d2a1b', '#ffe6a6', '#8f3220'];
  const rows = [
    [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  ];
  const [left, wide, top] = [86, SIZE - 172, 430];
  let it = rect(0, 0, SIZE, SIZE, sky);
  it += rect(0, 1128, SIZE, 72, roof);
  // Two chimneys, and one of them has something to say.
  for (const x of [262, 868]) it += rect(x, 296, 74, 110, roof) + rect(x - 8, 286, 90, 18, roof);
  it += `<g transform="translate(884 206) rotate(8)" fill="${roof}"><ellipse cx="10" cy="62" rx="11" ry="8.5" transform="rotate(-20 10 62)"/><ellipse cx="50" cy="52" rx="11" ry="8.5" transform="rotate(-20 50 52)"/><path d="M17 60L16 14l44-13 .6 50h-5l0-34-34 10 .5 34Z"/></g>`;
  it += `<path d="M${left - 34} ${top}L${left + 52} 362H${left + wide - 52}L${left + wide + 34} ${top}Z" fill="${roof}" filter="url(#ink)"/>`;
  it += rect(left, top, wide, 700, wall);
  it += rect(left - 14, top, wide + 28, 14, line);
  const step = wide / 16.9;
  rows.forEach((row, r) => {
    const y = top + 48 + r * 118;
    row.forEach((on, i) => {
      const x = left + step * (0.45 + i + Math.floor(i / 4) * 0.0) + (step - 38) / 2 + (Math.floor(i / 4) - 1.5) * 12;
      it += rect(x - 4, y + 72, 46, 7, line) + rect(x, y, 38, 72, on ? lit : shut);
      it += on ? rect(x + 17.5, y, 3, 72, '#d99a45') + rect(x, y + 32, 38, 3, '#d99a45') : rect(x + 17.5, y, 3, 72, wall) + rect(x, y + 32, 38, 3, wall);
    });
  });
  it += rect(left, 936, wide, 10, line);
  // The front door, and next to it the bell.
  it += rect(536, 962, 128, 166, roof) + `<path d="M548 1128V1018a52 52 0 0 1 104 0V1128Z" fill="${lit}"/>` + rect(598, 966, 4, 162, '#d99a45');
  it += rect(516, 1114, 168, 14, line);
  it += `<circle cx="704" cy="1040" r="7" fill="${lit}"/><g fill="none" stroke="${lit}" stroke-width="5" stroke-linecap="round"><path d="M722 1022a26 26 0 0 1 0 36"/><path d="M738 1008a46 46 0 0 1 0 64"/></g>`;
  for (const x of [166, 334, 822, 990]) it += rect(x, 976, 96, 108, shut) + rect(x - 6, 1084, 108, 9, line) + rect(x + 46, 976, 4, 108, wall) + rect(x, 1024, 96, 4, wall);
  it += cat(1040, 1128, 60, '#1d0c09', -1);
  it += text('HOUSE MUSIC', SIZE / 2, 190, "font:900 151px Archivo;font-stretch:112%;letter-spacing:-.035em", roof, `text-anchor="middle" textLength="${wide}" lengthAdjust="spacingAndGlyphs"`);
  it += text('45', SIZE / 2, 262, 'font:800 40px Archivo;letter-spacing:.02em', roof, 'text-anchor="middle"') + text('made of nothing but a house', SIZE / 2, 312, 'font:500 27px Archivo;letter-spacing:.02em', roof, 'text-anchor="middle"');
  return it;
}

/* Weather for Reading ------------------------------------------------------------------------------ */

/** Somebody has put an open book over their head, and it does the job. */
export function weatherForReading(): string {
  const [sky, drop, cover, page, glow, dark] = ['#33454d', '#9fb3b3', '#8c2f22', '#efe2c2', '#e8a94a', '#141b1f'];
  const random = dice(12);
  const [ridge, eaves, half] = [500, 815, 440];
  let it = rect(0, 0, SIZE, SIZE, sky);
  let rain = '';
  for (let i = 0; i < 520; i++) {
    const [x, y, long] = [random() * (SIZE + 300) - 50, random() * 1120 - 40, 24 + random() ** 2 * 86];
    // Nothing falls where the book is, or underneath it.
    const under = (px: number, py: number) => py > ridge - 26 + (Math.abs(px - 600) / half) * (eaves - ridge) && Math.abs(px - 600) < half + 26;
    const [ex, ey] = [x - long * 0.2, y + long];
    if (under(x, y) || under(ex, ey) || (x > 150 && ex < 700 && ey > 352 && y < 408)) continue;
    rain += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke-width="${(1.4 + random() * 2.2).toFixed(1)}" opacity="${(0.25 + random() * 0.6).toFixed(2)}"/>`;
  }
  it += `<g stroke="${drop}" stroke-linecap="round">${rain}</g>`;
  it += rect(0, 1066, SIZE, 134, dark);
  // The light under it.
  it += `<path d="M600 ${ridge + 60}L${600 - half + 70} 1066H${600 + half - 70}Z" fill="${glow}"/>`;
  it += `<path d="M600 ${ridge + 150}L${600 - half + 190} 1066H${600 + half - 190}Z" fill="#f3c777"/>`;
  // Pages, and around them the cover.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const [d, less] = [22 + k * 8, k * 5];
      it += `<path d="M600 ${ridge + d}L${600 + s * (half - 26 - less)} ${eaves + d - 14 - less * 0.7}" fill="none" stroke="${k % 2 ? '#d8c69c' : page}" stroke-width="9" stroke-linecap="round"/>`;
    }
    it += `<path d="M600 ${ridge - 16}L${600 + s * half} ${eaves}L${600 + s * (half - 6)} ${eaves + 19}L600 ${ridge + 16}Z" fill="${cover}"/>`;
  }
  it += `<circle cx="600" cy="${ridge + 2}" r="19" fill="${cover}"/>`;
  // Somebody's chair, a lamp, and a cat that has nothing to read.
  it += `<g fill="${dark}"><path d="M498 1066v-128q0-54 50-54h34q46 0 46 54v44h46q28 0 28 28v56Z"/><rect x="520" y="1056" width="14" height="24"/><rect x="668" y="1056" width="14" height="24"/>`;
  it += `<rect x="762" y="858" width="7" height="208"/><path d="M736 868l14-54h31l14 54Z"/><rect x="738" y="1058" width="55" height="10"/></g>`;
  it += `<path d="M590 944l44-16 42 18-3 44-40-16-44 12Z" fill="${page}"/><path d="M634 928l-1 46" stroke="${dark}" stroke-width="3"/>`;
  it += cat(420, 1066, 74, dark, -1);
  it += text('Weather', 72, 178, 'font:italic 500 168px Garamond;letter-spacing:-.02em', page) + text('for Reading', 72, 322, 'font:italic 500 168px Garamond;letter-spacing:-.02em', page);
  it += text('Side one, rain. Side two, a fire.', 176, 394, 'font:500 38px Garamond;letter-spacing:.01em', '#b9c8c5');
  return it;
}
