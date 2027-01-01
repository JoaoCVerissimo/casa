import type { PDFDocumentProxy } from 'pdfjs-dist';
import { type Block, textOf } from './blocks.ts';
import { chaptered, headings, joined, type Mark, type Text } from './chapters.ts';
import { Shut } from './epub.ts';
import { called, covers, figures, shapesOn } from './figures.ts';
import { tidy } from './markup.ts';
import { bodyOf, lettersOn, printed, type Sheet } from './print.ts';

/** What a PDF needs to get opened. In a browser that comes from Mozilla, and is only sent for when somebody has a PDF. */
export type Reader = (data: Uint8Array) => Promise<PDFDocumentProxy>;

interface Entry {
  title: string;
  dest: string | unknown[] | null;
  items: Entry[];
}

/** Where a line of its table of contents leads: a page, and how far up on it. */
async function leads(doc: PDFDocumentProxy, dest: Entry['dest']): Promise<[sheet: number, y?: number] | null> {
  const to = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
  if (!to?.length) return null;
  const [page, how, , y] = to as [{ num: number; gen: number } | number, { name?: string }?, number?, number?];
  const sheet = typeof page === 'number' ? page : await doc.getPageIndex(page);
  const top = how?.name === 'XYZ' ? y : how?.name === 'FitH' || how?.name === 'FitBH' ? (to[2] as number) : undefined;
  return [sheet, typeof top === 'number' ? top : undefined];
}

/** Opens a PDF. `report` says how far that is, from 0 to 1. */
export async function pdf(data: Uint8Array, name: string, open: Reader, report: (share: number) => void = () => {}): Promise<Text> {
  const doc = await open(data).catch((e: Error) => {
    throw new Shut(e.name === 'PasswordException' ? 'This PDF has a password. Open it with that once, and save it without.' : 'This PDF is damaged, or it is something else.');
  });
  const { info } = (await doc.getMetadata().catch(() => ({ info: {} }))) as { info: { Title?: string; Author?: string; Language?: string } };
  // Many programs only write down what the file was called when it was still something else.
  const said = tidy(info.Title ?? '');
  const title = said && !/\.(?:docx?|indd|qxd|pdf|rtf|odt|tex|pages)$|^(?:about:|file:|https?:|untitled|microsoft word|layout|document\d*$)/i.test(said) ? said : name;
  const about = { title, author: tidy(info.Author ?? ''), lang: /^[a-z]{2}(?:-[A-Z]{2})?$/.test(info.Language ?? '') ? info.Language! : '' };

  const sheets: Sheet[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { items } = await page.getTextContent();
    const [left, bottom, right, top] = page.view as [number, number, number, number];
    sheets.push({ wide: right - left, high: top - bottom, ink: items.flatMap((it) => ('str' in it && it.str ? [{ text: it.str, x: it.transform[4] - left, y: it.transform[5] - bottom, wide: it.width, size: Math.hypot(it.transform[2], it.transform[3]) || it.height, font: it.fontName }] : [])) });
    page.cleanup();
    if (n % 8 === 0) report((n / doc.numPages) * 0.6);
  }

  // Somebody has put pages on a scanner. Those are pictures, and all one can do is to look at them.
  if (lettersOn(sheets) < 30) {
    const blocks = sheets.map((_, i): Block => ({ kind: 'picture', runs: [], src: String(i + 1), alt: `Page ${i + 1}` }));
    const marks: Mark[] = Array.from({ length: Math.ceil(blocks.length / 20) }, (_, i) => ({ title: `Pages ${i * 20 + 1} to ${Math.min(blocks.length, i * 20 + 20)}`, at: i * 20, level: 1 }));
    return { ...about, ...chaptered({ blocks, places: new Map() }, marks), scanned: true };
  }

  // Where the pictures are. What is written on them is a part of them, and not of the text.
  const body = bodyOf(sheets.flatMap((s) => s.ink));
  for (const [i, sheet] of sheets.entries()) {
    const page = await doc.getPage(i + 1);
    const found = figures(await shapesOn(page).catch(() => []), sheet.ink, sheet, body);
    page.cleanup();
    sheet.pictures = found.map((it) => ({ ...it, src: called(i + 1, it) }));
    sheet.ink = sheet.ink.filter((it) => !found.some((box) => covers(box, it)));
    if (i % 8 === 0) report(0.6 + (i / sheets.length) * 0.4);
  }
  // The badge of a publisher is on every page, and nobody needs it that often.
  const spots = new Map<string, number>();
  const spot = (p: { x: number; y: number }) => `${Math.round(p.x / 6)} ${Math.round(p.y / 6)}`;
  for (const p of sheets.flatMap((s) => s.pictures!)) spots.set(spot(p), (spots.get(spot(p)) ?? 0) + 1);
  for (const sheet of sheets) sheet.pictures = sheet.pictures!.filter((p) => p.wide * p.high > sheet.wide * sheet.high * 0.25 || spots.get(spot(p))! < Math.max(3, sheets.length * 0.2));

  const strip = printed(sheets);
  const marks: Mark[] = [];
  const walk = async (all: Entry[], level: number) => {
    for (const it of all) {
      const to = await leads(doc, it.dest).catch(() => null);
      if (to) {
        const at = strip.lies(...to);
        // Some programs lose a space here and there, and the page still has it.
        const there = strip.blocks[at]?.kind === 'h' ? tidy(textOf(strip.blocks[at]).replace(/\n/g, ' ')) : '';
        marks.push({ title: there.replace(/\s/g, '') === it.title.replace(/\s/g, '') ? there : tidy(it.title), at, level });
      }
      if (it.items.length) await walk(it.items, level + 1);
    }
  };
  await walk((await doc.getOutline().catch(() => null)) as Entry[] | null ?? [], 1);
  // A single line that leads to the first page is not a table of contents.
  const found = marks.filter((m) => m.title).length > 1 ? joined(marks) : headings(strip.blocks);
  return { ...about, ...chaptered(strip, found) };
}
