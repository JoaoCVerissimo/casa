import start from '@ffmpeg/core';
import wasm from '@ffmpeg/core/wasm?url';
import { oldPlan, readLog, readNotes, type FilmFacts, type FilmNotes, type Goal, type How } from './film';
import { KINDS, type KindName } from './kind';
import { part } from '../../lib/part';
import { Plainly } from '../../lib/plainly';
import { report, serve } from '../../lib/serve';

/**
 * ffmpeg, for the formats browsers have forgotten, or never knew. It is a program of its own, under the GPL:
 * https://github.com/ffmpegwasm/ffmpeg.wasm. Ten megabytes, only sent for when nothing else can do it.
 */
let code: Promise<WebAssembly.Module>;

/** Runs ffmpeg once, with a file nobody has to copy. It gets a fresh one every time, because it leaves things lying around. */
async function run(file: Blob, before: string[], after: string[], out: string | null, seconds = 0): Promise<{ log: string; made: Uint8Array<ArrayBuffer> | null }> {
  const module = await code;
  const it = await start({
    instantiateWasm(imports, done) {
      void WebAssembly.instantiate(module, imports).then(done);
      return {};
    },
  });
  const log: string[] = [];
  it.setLogger(({ message }) => {
    log.push(message);
    const at = /time=(\d+):(\d\d):(\d\d\.\d+)/.exec(message);
    if (at && seconds) report(Math.min(1, (+at[1]! * 3600 + +at[2]! * 60 + +at[3]!) / seconds));
  });
  it.FS.mkdir('/in');
  it.FS.mount(it.FS.filesystems.WORKERFS, { files: [new File([file], 'film')] }, '/in');
  const failed = it.exec('-hide_banner', ...before, '-i', '/in/film', ...after, ...(out ? [out] : []));
  if (!out) return { log: log.join('\n'), made: null };
  if (failed) {
    console.error(log.join('\n'));
    throw new Plainly('That did not work. The file may be damaged, or something in it is too unusual.');
  }
  return { log: log.join('\n'), made: it.FS.readFile(out).slice() };
}

const jobs = {
  lookAt: async (file: Blob): Promise<FilmFacts | null> => readLog((await run(file, [], [], null)).log),
  notes: async (file: Blob): Promise<FilmNotes | null> => readNotes((await run(file, [], [], null)).log),
  async poster(file: Blob, seconds: number): Promise<Blob | null> {
    try {
      // Not as a JPEG: half the time, this ffmpeg never finishes writing one, and then everybody behind it waits forever.
      const { made } = await run(file, ['-ss', String(Math.min(1, seconds / 10))], ['-frames:v', '1', '-vf', "scale='min(640,iw*sar)':-2,setsar=1", '-c:v', 'png', '-update', '1'], '/out.png');
      return made && new Blob([made], { type: 'image/png' });
    } catch {
      return null;
    }
  },
  async make(file: Blob, facts: FilmFacts, goal: Goal, how: How, most?: number): Promise<Blob> {
    const { args } = oldPlan(facts, goal, how, most);
    // Old files often leave out when each picture is due.
    const { made } = await run(file, ['-fflags', '+genpts'], args, `/out.${KINDS[goal].ends[0]}`, facts.seconds);
    return new Blob([made!], { type: goal === 'm4a' ? 'audio/mp4' : KINDS[goal].mime });
  },
  /** The same picture and the same sound, in a new box that says nothing. */
  async clean(file: Blob, kind: KindName, seconds: number): Promise<Blob> {
    const { made } = await run(file, ['-fflags', '+genpts'], ['-map', '0:v?', '-map', '0:a?', '-c', 'copy', '-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact'], `/out.${KINDS[kind].ends[0]}`, seconds);
    return new Blob([made!], { type: KINDS[kind].mime });
  },
};
export type OldJobs = typeof jobs;

code = part(wasm, 'The program that reads old films').then((b) => WebAssembly.compile(b));
serve(jobs, code);
