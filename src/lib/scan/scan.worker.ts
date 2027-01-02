import eng from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';
import por from '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz?url';
import start, { type Tesseract } from 'tesseract.js-core/tesseract-core-simd-lstm.js';
import wasm from 'tesseract.js-core/tesseract-core-simd-lstm.wasm?url';
import { part } from '../part';
import { Plainly } from '../plainly';
import { report, serve } from '../serve';
import { calmed, evened, type Grey, grey, slant, turned } from './light';
import type { Tongue } from './scan';
import { type Answer, type Read, understood } from './words';

/**
 * Reads pages. This is Tesseract, made into a program for browsers, and it comes from the house itself, together with what
 * it knows about a language. No picture leaves this computer.
 */
const KNOWS: Record<string, string> = { eng, por };

/** Tesseract learned to read from pages with 300 dots to an inch. Much more than this only takes longer. */
const MOST = 3200;
/** Below that, something is wrong with the whole page, and not with a few words. */
const UNSURE = 62;

let program: Promise<Tesseract> | undefined;
let reader: { tongue: string; api: InstanceType<Tesseract['TessBaseAPI']> } | undefined;
/** Which part of the work is being done, so that the share goes on from there: it may have to read twice. */
let [from, long] = [0, 1];

const knows = new Set<string>();
async function ready(tongue: Tongue): Promise<{ it: Tesseract; api: NonNullable<typeof reader>['api'] }> {
  const loading = (program ??= part(wasm, 'The part that reads').then((wasmBinary) => start({ wasmBinary, TesseractProgress: (percent) => report(from + (percent / 100) * long), print: () => {}, printErr: () => {} })));
  // Both at once, because neither needs the other.
  const words = Promise.all(tongue.split('+').filter((t) => !knows.has(t)).map(async (t) => [t, await part(KNOWS[t]!, 'What it knows about this language')] as const));
  const it = await loading.catch((e: unknown) => {
    program = undefined;
    throw e instanceof Plainly ? e : new Plainly('The part that reads does not run in this browser. It may be too old for that.');
  });
  for (const [t, data] of await words) {
    it.FS.writeFile(`./${t}.traineddata`, data);
    knows.add(t);
  }
  if (reader?.tongue !== tongue) {
    reader?.api.End();
    reader = undefined;
    const api = new it.TessBaseAPI();
    if (api.Init(null, tongue, 1)) throw new Error('Tesseract does not start.');
    // It finds out by itself where the columns are.
    api.SetVariable('tessedit_pageseg_mode', '3');
    api.SetVariable('user_defined_dpi', '300');
    reader = { tongue, api };
  }
  return { it, api: reader.api };
}

function look({ it, api }: Awaited<ReturnType<typeof ready>>, page: Grey, degrees: number): Read {
  const head = new TextEncoder().encode(`P5\n${page.wide} ${page.high}\n255\n`);
  const file = new Uint8Array(head.length + page.dots.length);
  file.set(head);
  file.set(page.dots, head.length);
  it.FS.writeFile('/input', file);
  try {
    if (api.SetImageFile(1, 0)) throw new Error('Tesseract does not take this picture.');
    api.Recognize(null);
    return understood(JSON.parse(api.GetJSONText(0)) as Answer, page, degrees);
  } finally {
    api.Clear();
    it.FS.unlink('/input');
  }
}

const canvasOf = (wide: number, high: number) => {
  const canvas = new OffscreenCanvas(wide, high);
  return { canvas, pen: canvas.getContext('2d', { willReadFrequently: true })! };
};
/** For people to look at, next to the words. */
async function shown(page: Grey): Promise<Blob> {
  const { canvas, pen } = canvasOf(page.wide, page.high);
  const all = pen.createImageData(page.wide, page.high);
  for (let i = 0, j = 0; i < page.dots.length; i++, j += 4) {
    // On paper that is not quite white.
    const value = page.dots[i]!;
    all.data[j] = 30 + value * 0.87;
    all.data[j + 1] = 24 + value * 0.86;
    all.data[j + 2] = 16 + value * 0.83;
    all.data[j + 3] = 255;
  }
  pen.putImageData(all, 0, 0);
  const small = Math.min(1, 1500 / page.wide);
  const { canvas: out, pen: it } = canvasOf(Math.round(page.wide * small), Math.round(page.high * small));
  it.imageSmoothingQuality = 'high';
  it.drawImage(canvas, 0, 0, out.width, out.height);
  canvas.width = canvas.height = 0;
  return out.convertToBlob({ type: 'image/jpeg', quality: 0.75 });
}

const jobs = {
  /**
   * Reads one page. `quarters` is how often somebody has turned it by hand, and then it stays that way. With `picture`, what
   * the page looks like after it got straightened comes along.
   */
  async page(picture: ImageBitmap, tongue: Tongue, quarters: number, wants: boolean): Promise<Read & { picture?: Blob }> {
    const scale = Math.min(1, MOST / Math.max(picture.width, picture.height));
    const [w, h] = [Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale))];
    const { canvas, pen } = canvasOf(w, h);
    pen.drawImage(picture, 0, 0, w, h);
    picture.close();
    const clean = evened(calmed(grey(pen.getImageData(0, 0, w, h).data, w, h)));
    canvas.width = canvas.height = 0;
    const lean = slant(clean) + (quarters * Math.PI) / 2;
    let page = turned(clean, lean);
    const degrees = (lean * 180) / Math.PI;

    try {
      const it = await ready(tongue);
      [from, long] = [0, 1];
      let read = look(it, page, degrees);
      // Upside down, a line is as straight as before. Only whoever tries to read it finds out.
      if (!quarters && read.sure < UNSURE && (read.lost || read.paragraphs.length)) {
        report(from = 0.5);
        long = 0.5;
        const other = turned(page, Math.PI);
        const again = look(it, other, degrees + 180);
        if (again.sure > read.sure + 8) [read, page] = [again, other];
      }
      return wants ? { ...read, picture: await shown(page) } : read;
    } catch (e) {
      // Whatever it has stumbled over is still in its memory. The next page gets a new one.
      if (!(e instanceof Plainly)) {
        program = reader = undefined;
        knows.clear();
      }
      throw e;
    }
  },
};

export type ScanJobs = typeof jobs;
serve(jobs);
