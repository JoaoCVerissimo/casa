import type { PDFDocumentProxy } from 'pdfjs-dist';
import { part } from './part';

/** Pictures inside a PDF can be packed in ways that no browser knows. The parts that unpack them are only sent for when there is one. */
const UNPACKS: Record<string, () => Promise<{ default: string }>> = {
  'jbig2.wasm': () => import('pdfjs-dist/wasm/jbig2.wasm?url'),
  'openjpeg.wasm': () => import('pdfjs-dist/wasm/openjpeg.wasm?url'),
  'qcms_bg.wasm': () => import('pdfjs-dist/wasm/qcms_bg.wasm?url'),
};

class Parts {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const where = UNPACKS[filename];
    if (!where) throw new Error(`Nobody has ${filename}`);
    return part((await where()).default, 'The part that unpacks this picture');
  }
}

/** Opens a PDF. If it is locked and that is not the password, it fails with a `PasswordException`. */
export type Opens = (data: Uint8Array, password?: string) => Promise<PDFDocumentProxy>;

/** Mozilla's own reader, the one that is in Firefox. Half a megabyte on its way here, sent for when somebody brings a PDF. */
export async function mozilla(): Promise<Opens> {
  const [{ getDocument, GlobalWorkerOptions }, { default: worker }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  GlobalWorkerOptions.workerSrc = worker;
  // It takes the bytes away from whoever hands them over.
  return (data, password) => getDocument({ data: data.slice(), password, BinaryDataFactory: Parts, wasmUrl: './', useWorkerFetch: false, useSystemFonts: true, verbosity: 0 }).promise;
}

/** A page the way it looks. */
export async function painted(doc: PDFDocumentProxy, n: number, wide: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(n);
  const viewport = page.getViewport({ scale: Math.min(4, wide / page.getViewport({ scale: 1 }).width) });
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(viewport.width), height: Math.round(viewport.height) });
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return canvas;
}

const packed = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));

/** The same as a picture, for books that are only pictures of pages. */
export async function drawn(doc: PDFDocumentProxy, n: number, wide: number): Promise<Blob | null> {
  const canvas = await painted(doc, n, wide);
  const picture = await packed(canvas, 'image/jpeg');
  canvas.width = canvas.height = 0;
  return picture;
}

/** Only a part of a page: a picture that is on it. In points, from its bottom left. */
export async function cutOut(doc: PDFDocumentProxy, n: number, { x, y, wide, high }: { x: number; y: number; wide: number; high: number }, pixels: number): Promise<Blob | null> {
  const page = await doc.getPage(n);
  const [left, low] = page.view as [number, number];
  const edges = (scale: number) => {
    const view = page.getViewport({ scale });
    const [[a, b], [c, d]] = [view.convertToViewportPoint(left + x, low + y), view.convertToViewportPoint(left + x + wide, low + y + high)] as [[number, number], [number, number]];
    return [Math.min(a, c), Math.min(b, d), Math.abs(a - c), Math.abs(b - d)] as const;
  };
  // More than 300 to an inch is more than anybody can see.
  const scale = Math.min(300 / 72, pixels / edges(1)[2]);
  const [at, down, across, tall] = edges(scale);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(across), height: Math.ceil(tall) });
  await page.render({ canvas, viewport: page.getViewport({ scale, offsetX: -at, offsetY: -down }) }).promise;
  page.cleanup();
  // A drawing is smaller, and sharper, without any loss. A photograph is not.
  const [photo, drawing] = [await packed(canvas, 'image/jpeg'), await packed(canvas, 'image/png')];
  canvas.width = canvas.height = 0;
  return drawing && photo && drawing.size < photo.size * 1.3 ? drawing : photo;
}
