import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decibels, loudness, peak, RATE, type Stereo } from './press/sound.ts';

/**
 * Makes the records that are made of nothing but code. `pnpm press` does all of them, `pnpm press quiet-please`
 * only that one, and `pnpm press quiet-please cover` only its cover. Everybody else's records are simply files
 * in a folder, and never come near this. It needs ffmpeg on the computer, to turn the sound into an mp3, and
 * Chrome, to print the covers.
 */

interface Piece {
  file: string;
  title: string;
  press(): Stereo;
  /** Thousands of bits a second. */
  rate?: number;
}

const RECORDS = ['quiet-please', 'house-music', 'weather-for-reading'];
/** What the cover of each is called in `press/covers.ts`. */
const nameOf = (id: string) => id.replace(/-(.)/g, (_, c: string) => c.toUpperCase()) as 'quietPlease' | 'houseMusic' | 'weatherForReading';
const folder = (id: string) => fileURLToPath(new URL(`../src/music/records/${id}`, import.meta.url));
const [which, only, out] = process.argv.slice(2);

/** Turns the sound into a file. */
async function write(path: string, [left, right]: Stereo, rate: number, tags: Record<string, string>): Promise<void> {
  const all = new Float32Array(left.length * 2);
  for (let i = 0; i < left.length; i++) [all[i * 2], all[i * 2 + 1]] = [left[i]!, right[i]!];
  const say = Object.entries(tags).flatMap(([k, v]) => ['-metadata', `${k}=${v}`]);
  const it = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${rate}k`, ...say, path], { stdio: ['pipe', 'inherit', 'inherit'] });
  it.stdin.end(Buffer.from(all.buffer));
  const code = await new Promise((done) => it.on('close', done));
  if (code) throw new Error(`ffmpeg gave up on ${path}`);
}

/** One piece. */
async function press(id: string, side: number, i: number): Promise<void> {
  const { sides } = (await import(`./press/${id}.ts`)) as { sides: Piece[][] };
  const { file, title, press, rate = 160 } = sides[side]![i]!;
  const began = performance.now();
  const it = press();
  const to = out ?? folder(id);
  mkdirSync(to, { recursive: true });
  const written = JSON.parse(readFileSync(join(folder(id), 'record.json'), 'utf8')) as { title: string; artist: string; year: string; sides: { file: string; seconds: number }[][] };
  await write(join(to, file), it, rate, { title, artist: written.artist, album: written.title, date: written.year });
  const seconds = it[0].length / RATE;
  const said = written.sides.flat().find((t) => t.file === file);
  console.log(`${id}, ${title}: ${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')} (${seconds.toFixed(1)} s${said && Math.abs(said.seconds - seconds) > 0.3 ? `, but record.json says ${said.seconds}` : ''}), ${loudness(it).toFixed(1)} LUFS, peak ${decibels(peak(it)).toFixed(1)} dB, ${(statSync(join(to, file)).size / 1e6).toFixed(1)} MB, took ${((performance.now() - began) / 1000).toFixed(0)} s`);
  if (!out && said) {
    said.seconds = Math.round(seconds * 10) / 10;
    writeFileSync(join(folder(id), 'record.json'), `${JSON.stringify(written, null, 2)}\n`);
  }
}

if (only === 'cover') {
  const covers = await import('./press/covers.ts');
  await covers.print(covers[nameOf(which!)](), join(out ?? folder(which!), 'cover.webp'));
  console.log(`${which}, the cover`);
} else if (only) {
  const [side, i] = only.split('.').map(Number) as [number, number];
  await press(which!, side, i);
} else {
  // Every piece gets a process of its own, so they do not have to wait for each other. Two at a time, because they need a lot of room.
  const jobs: string[][] = [];
  for (const id of which ? [which] : RECORDS) {
    const { sides } = (await import(`./press/${id}.ts`)) as { sides: Piece[][] };
    sides.forEach((side, k) => side.forEach((_, i) => jobs.push([id, `${k}.${i}`])));
    jobs.push([id, 'cover']);
  }
  const run = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const it = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', fileURLToPath(import.meta.url), ...job], { stdio: 'inherit' });
      if (await new Promise((done) => it.on('close', done))) process.exitCode = 1;
    }
  };
  await Promise.all([run(), run()]);
}
