import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Plainly } from '../../lib/plainly';
import { read, Ref, sheets, write, type Pdf, type Thing } from './objects';
import { writePdf } from './pdf';

/**
 * Opens a PDF for writing in it. If it is locked, or if there is a mistake in it, PDF.js writes down a tidy one
 * first, with the same pages. That one has no password any more.
 */
export async function tidy(data: Uint8Array, doc: PDFDocumentProxy): Promise<{ pdf: Pdf; anew: boolean }> {
  try {
    const pdf = await read(data);
    if (sheets(pdf).length === doc.numPages) return { pdf, anew: false };
  } catch {
    // Then the other way.
  }
  // It only takes the lock off when pages from two files come together. So it gets a blank one from me, at the end.
  const blank = new Uint8Array(await writePdf([{ w: 72, h: 72, items: [] }], []).arrayBuffer());
  const pages = Array.from({ length: doc.numPages }, (_, i) => i);
  const made = await doc.extractPages([{ document: null, includePages: pages, pageIndices: pages }, { document: blank, includePages: [0], pageIndices: [doc.numPages] }]);
  if (!made?.length) throw new Plainly('I cannot write in this PDF. It may be damaged.');
  const pdf = await read(made);
  const last = sheets(pdf)[doc.numPages];
  if (!last) throw new Plainly('I cannot write in this PDF. It may be damaged.');
  return { pdf: await read(await write(pdf, without(pdf, last.ref.n))), anew: true };
}

/** What changes when this page goes: the branch it hangs on, and the numbers on all the ones below that. */
function without(pdf: Pdf, page: number): Map<number, Thing> {
  const swap = new Map<number, Thing>();
  /** How many pages are left on it, or null if the page was not there. */
  const walk = (ref: Ref): number | null => {
    const node = pdf.dict(ref);
    const kids = pdf.list(node?.get('/Kids'));
    if (!node || !kids) return ref.n === page ? 0 : null;
    for (const kid of kids) {
      const left = kid instanceof Ref ? walk(kid) : null;
      if (left === null) continue;
      const count = Number(pdf.get(node.get('/Count'))) - 1;
      swap.set(ref.n, new Map(node).set('/Kids', left ? kids : kids.filter((k) => k !== kid)).set('/Count', count));
      return count;
    }
    return null;
  };
  const root = pdf.dict(pdf.trailer.get('/Root'))?.get('/Pages');
  if (root instanceof Ref) walk(root);
  return swap;
}
