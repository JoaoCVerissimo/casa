import start from '@ffmpeg/core';
import wasm from '@ffmpeg/core/wasm?url';
import { oldPlan, readLog, readNotes, type FilmFacts, type FilmNotes, type Goal, type How } from './film';
import { KINDS, type KindName } from './kind';
import { wholes } from './moments';
import { part } from '../../lib/part';
import { Plainly } from '../../lib/plainly';
import { report, serve } from '../../lib/serve';

/**
 * ffmpeg, for the formats browsers have forgotten, or never knew. It is a program of its own, under the GPL:
 * https://github.com/ffmpegwasm/ffmpeg.wasm. Twelve megabytes, only sent for when nothing else can do it.
 */
let code: Promise<string>;

/** Runs ffmpeg once, with a file nobody has to copy. It gets a fresh one every time, because it leaves things lying around. */
async function run(file: Blob, before: string[], after: string[], out: string | null, seconds = 0): Promise<{ log: string; made: Uint8Array<ArrayBuffer> | null }> {
  // This is how it wants to be told where its program is: behind the address of its own script.
  const it = await start({ mainScriptUrlOrBlob: `#${btoa(JSON.stringify({ wasmURL: await code }))}` });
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
  async poster(file: Blob, seconds: number, at = Math.min(1, seconds / 10)): Promise<Blob | null> {
    try {
      // Not as a JPEG: half the time, this ffmpeg never finishes writing one, and then everybody behind it waits forever.
      const { made } = await run(file, ['-ss', String(at)], ['-frames:v', '1', '-vf', "scale='min(640,iw*sar)':-2,setsar=1", '-c:v', 'png', '-update', '1'], '/out.png');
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
  /** The whole film as a row of small pictures, or the whole sound as a wave. */
  async strip(file: Blob, { seconds, width }: FilmFacts, many: number): Promise<Blob | null> {
    try {
      const { made } = width
        ? await run(file, ['-skip_frame', 'nokey'], ['-an', '-vf', `fps=${many / seconds},scale=-2:120,setsar=1,tpad=stop=${many}:stop_mode=clone,tile=${many}x1`, '-frames:v', '1', '-c:v', 'png', '-update', '1'], '/out.png')
        : await run(file, [], ['-filter_complex', 'aformat=channel_layouts=mono,showwavespic=s=1200x120:colors=#6b4327', '-frames:v', '1', '-c:v', 'png', '-update', '1'], '/out.png');
      return made && new Blob([made], { type: 'image/png' });
    } catch {
      return null;
    }
  },
  /** Where the picture really begins, if it should begin `at` some moment and nothing gets saved again. */
  async begins(file: Blob, at: number): Promise<number> {
    // Old films can go on for a long time without a whole picture. Most do not, so it begins with a short look.
    for (const back of [15, 90, Infinity]) {
      const since = Math.max(0, at - back);
      const { log } = await run(file, ['-skip_frame', 'nokey', '-ss', String(since)], ['-t', String(at - since + 0.04), '-an', '-vf', 'showinfo', '-f', 'null', '-'], null);
      const all = wholes(log, since).filter((t) => t <= at + 0.02);
      if (all.length) return Math.min(at, all.at(-1)!);
      if (!since) break;
    }
    return 0;
  },
  /** The part between two moments, bit by bit. */
  async cut(file: Blob, kind: KindName, [from, to]: readonly [number, number]): Promise<Blob> {
    const long = to - from;
    const make = async (back: number) => {
      const since = Math.max(0, from - back);
      const { made } = await run(file, ['-fflags', '+genpts', '-ss', String(since)], [...(back ? ['-ss', String(Math.max(0, from - since - 0.02))] : []), '-t', String(long), '-map', '0:v?', '-map', '0:a?', '-c', 'copy', '-avoid_negative_ts', 'make_zero'], `/out.${KINDS[kind].ends[0]}`, long);
      const blob = new Blob([made!], { type: KINDS[kind].mime });
      return { blob, off: Math.abs((readLog((await run(blob, [], [], null)).log)?.seconds ?? Infinity) - long) };
    };
    // It jumps to where the part begins. Some films only know roughly where that is, and then it begins too soon.
    // Reading on from a little earlier helps those, and spoils others. So it is worth a look which one it is.
    const first = await make(0);
    if (first.off < 0.5) return first.blob;
    const second = await make(5);
    return second.off < first.off ? second.blob : first.blob;
  },
};
export type OldJobs = typeof jobs;

// It wants to fetch its program by itself, every time. So it gets told that this one is already here.
code = part(wasm, 'The program that reads old films').then((b) => URL.createObjectURL(new Blob([b], { type: 'application/wasm' })));
serve(jobs, code);
