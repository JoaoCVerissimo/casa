/**
 * Takes a postcard of every hall, at several times of the day: it is what somebody sees while the
 * room itself is still being built. They end up in `src/casa/postcards`, and `src/casa/Postcard.astro`
 * shows the one that fits.
 *
 * Run `pnpm postcards` after changing what a room looks like, or `pnpm postcards workshop` for only one
 * of them. It needs Chrome, and `pnpm dev` running somewhere else, or it starts that by itself.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { MOMENTS } from '../src/casa/moments.ts';
import type { Casa } from '../src/casa/casa.ts';
import type { Frame } from '../src/casa/postcard.ts';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const out = `${src}casa/postcards/`;
const FRAMES = `${out}frames.json`;
/** Windows the pictures have to be large enough for, and how many pixels wide they are. Whoever looks at one for a second does not count them. */
const KINDS = {
  wide: { pixels: 1600, windows: [[1024, 768], [1440, 900], [1920, 950], [2560, 1080], [844, 390]] },
  tall: { pixels: 800, windows: [[390, 844], [360, 780], [390, 664], [768, 1024], [320, 568]] },
} as const;

const base = process.env.BASE ?? 'http://localhost:4321';
const there = () => fetch(base).then((r) => r.ok, () => false);
// If an agent asks, Astro has the site run in the background, and it would still be there afterwards. With this, it stays with whoever started it.
const own = (await there()) ? null : spawn('npx', ['astro', 'dev', '--ignore-lock'], { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'ignore', detached: true });
for (let i = 0; !(await there()); i++) {
  if (i > 60) throw new Error(`Nobody answers at ${base}`);
  await new Promise((go) => setTimeout(go, 500));
}

const all = readdirSync(src).filter((name) => name !== 'casa' && existsSync(`${src}${name}/room.ts`));
const rooms = process.argv[2] ? [process.argv[2]] : all;
mkdirSync(out, { recursive: true });
const frames = existsSync(FRAMES) ? (JSON.parse(readFileSync(FRAMES, 'utf8')) as Record<string, unknown>) : {};
const round = (it: object) => Object.fromEntries(Object.entries(it).map(([k, v]) => [k, Math.round(v * 1e5) / 1e5]));

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await (await browser.newContext({ deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
page.on('pageerror', (e) => {
  throw e;
});
/** They only get written down at the end. The dev site starts over as soon as there is a new file, and that would be the end of this page. */
const done = new Map<string, Buffer>();
for (const name of rooms) {
  const id = name === 'library' ? '' : name;
  // From somewhere else, so that nothing in there has moved yet.
  await page.goto(`${base}/${id ? '' : 'workshop/'}?at=2026-03-21T13:00`);
  await page.waitForSelector('.casa.ready', { state: 'attached' });
  const entry: Record<string, object> = {};
  for (const [kind, { pixels, windows }] of Object.entries(KINDS)) {
    const frame: Frame = { side: 0, up: 0, down: 0 };
    for (const [width, height] of windows) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      const { frame: f, stand } = await page.evaluate(async (id) => {
        const { seen } = (await import(/* @vite-ignore */ '/src/casa/postcard.ts' as string)) as typeof import('../src/casa/postcard.ts');
        return seen((window as unknown as { casa: Casa }).casa, id);
      }, id);
      for (const k of ['side', 'up', 'down'] as const) frame[k] = Math.max(frame[k], f[k]);
      entry.stand = round({ up: stand.up, down: stand.down, wide: stand.least ? stand.far / stand.least : 99 });
    }
    entry[kind] = round(frame);
    for (const [i, degrees] of MOMENTS.entries()) {
      const url = await page.evaluate(async ([id, degrees, frame, wide]) => {
        const { take } = (await import(/* @vite-ignore */ '/src/casa/postcard.ts' as string)) as typeof import('../src/casa/postcard.ts');
        return take((window as unknown as { casa: Casa }).casa, id, degrees, frame, wide);
      }, [id, degrees, frame, pixels * 2] as const);
      const picture = await sharp(Buffer.from(url.split(',')[1]!, 'base64')).resize({ width: pixels, kernel: 'lanczos3' }).avif({ quality: 36, effort: 6 }).toBuffer();
      done.set(`${name}-${kind}-${i}.avif`, picture);
      console.log(`${name}, ${kind}, sun at ${degrees}°: ${Math.round(picture.length / 1024)} KB`);
    }
  }
  frames[name] = entry;
}
await browser.close();
for (const [file, picture] of done) writeFileSync(`${out}${file}`, picture);
writeFileSync(FRAMES, `${JSON.stringify(frames, null, 2)}\n`);
if (own) process.kill(-own.pid!);
