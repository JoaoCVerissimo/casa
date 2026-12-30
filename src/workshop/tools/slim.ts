import type { PDFDocumentProxy } from 'pdfjs-dist';
import { carry, type Desk, type Hand } from '../desk';
import { choice, field, fill, h, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { keep } from '../../casa/keep';
import type { Opens } from '../../lib/mozilla';
import { bytes, many } from '../../lib/numbers';
import { Plainly, told } from '../../lib/plainly';
import { bar } from '../kit/bar';
import { safe, saved } from '../kit/files';
import { look, stem } from '../kit/kind';
import { askPassword } from '../kit/password';
import { blobOf, draw } from '../kit/picture';
import { archived, DIETS, slim, touched, type DietId, type Painter } from '../kit/slim';
import { tidy } from '../kit/tidy';
import type { SlimNews } from '../things/slim';

/** What each of them means, before anybody has tried it. */
const MEANS: Record<DietId, string> = {
  none: 'Not a single dot changes. The file gets packed better, and what nobody sees stays behind.',
  print: 'Pictures keep up to 220 dots for every inch of the page. That is enough for paper.',
  screen: 'Pictures keep up to 150 dots for every inch of the page. On a screen you will hardly notice, on good paper you might.',
  small: 'Pictures keep up to 96 dots for every inch of the page. You will see that when you look closely.',
};

/** Phones only have canvases up to a certain size. A larger one stays empty, and nobody says so. */
function there(canvas: HTMLCanvasElement): HTMLCanvasElement {
  if (canvas.getContext('2d')!.getImageData(0, 0, 1, 1).data[3] !== 255) throw new Error('This picture is too large for a canvas.');
  return canvas;
}
const painter: Painter<HTMLCanvasElement> = {
  async open(jpeg, w, h) {
    const it = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' });
    const canvas = there(draw(it, w, h));
    it.close();
    return canvas;
  },
  async from(rgba, wide, w, h) {
    const it = await createImageBitmap(new ImageData(rgba, wide), { colorSpaceConversion: 'none' });
    const canvas = there(draw(it, w, h));
    it.close();
    return canvas;
  },
  rgba: (it) => it.getContext('2d')!.getImageData(0, 0, it.width, it.height).data,
  jpeg: async (it, quality) => new Uint8Array(await (await blobOf(it, 'image/jpeg', quality / 100)).arrayBuffer()),
};

/** How far two pictures of the same page are apart, from 0 to 255. */
function apart(a: HTMLCanvasElement, b: HTMLCanvasElement): number {
  if (a.width !== b.width || a.height !== b.height) return 255;
  const [x, y] = [painter.rgba(a), painter.rgba(b)];
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += Math.abs(x[i]! - y[i]!);
  return sum / ((x.length * 3) / 4);
}

/** The middle of where two pictures of the same page differ the most. */
function busiest(a: HTMLCanvasElement, b: HTMLCanvasElement): [x: number, y: number] {
  const [x, y, wide, each] = [painter.rgba(a), painter.rgba(b), a.width, 120];
  const across = Math.ceil(wide / each);
  const sums = new Float64Array(across * Math.ceil(a.height / each));
  // Every third dot is enough to know that.
  for (let i = 0; i < x.length; i += 12) sums[Math.floor(i / 4 / wide / each) * across + Math.floor(((i / 4) % wide) / each)]! += Math.abs(x[i]! - y[i]!) + Math.abs(x[i + 1]! - y[i + 1]!);
  const most = sums.indexOf(Math.max(...sums));
  return [((most % across) + 0.5) * each, (Math.floor(most / across) + 0.5) * each];
}

interface Paper {
  name: string;
  data: Uint8Array;
  doc: PDFDocumentProxy;
  /** Whoever wants to change it needs a password, or it has one already. */
  locked: boolean;
  sealed: boolean;
}

export function mount({ body, tell }: Desk<SlimNews>): Hand {
  const my = keep('slim', { diet: 'screen' as DietId });
  let paper: Paper | null = null;
  let forever = false;
  let named = false;
  let working = false;
  let opens: Promise<Opens> | null = null;

  const accept = '.pdf,application/pdf';
  const zone = drop('Choose a PDF', { accept, many: false, take });
  const another = drop('Another one', { accept, many: false, take });
  another.className = 'drop slim';
  const note = h('div', { 'aria-live': 'polite' });
  const weighs = h('p');
  const diet = choice<DietId>('How much its pictures may lose', [['none', 'Nothing'], ['print', 'A little'], ['screen', 'Some'], ['small', 'A lot']], my.diet, (v) => {
    my.diet = v;
    ready();
  }, true);
  const says = h('p', { 'aria-live': 'polite' });
  const name = h('input', { autocomplete: 'off', spellcheck: false, oninput: () => (named = !!name.value.trim()) });
  const go = h('button', { type: 'submit', class: 'key large' }, 'Make it smaller');
  const progress = bar();
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const next = h('div', { class: 'row next' }, another);
  const table = h('div', { class: 'stack' }, weighs, diet.el, h('form', { class: 'stack', onsubmit: (e: SubmitEvent) => (e.preventDefault(), void make()) }, says, h('div', { class: 'row naming' }, field('Name', name), go)));
  const work = h('div', { class: 'stack', hidden: true }, table, progress.el, out, next);

  function ready(): void {
    if (!paper) return;
    fill(out);
    if (!named) name.value = `${stem(paper.name)} small`;
    fill(says, [
      MEANS[diet.value], diet.value !== 'none' && ' Words and drawings stay as sharp as they are.',
      paper.locked && ' The password, or whatever protects the file, gets lost, because I have to write it anew.',
      paper.sealed && ' There is a digital signature in it. That only counts for the file as it was, so it will not count any more.',
      forever && ' The file says that it is made for an archive (PDF/A). What comes out may not count as that.',
    ]);
  }

  function take(files: File[]): void {
    const file = files.find((f) => !f.type.startsWith('image/')) ?? files[0];
    if (file && !working) void bring(file);
  }
  async function bring(file: File): Promise<void> {
    fill(note, 'Opening it…');
    try {
      const kind = await look(file);
      if (kind.sort === 'picture') return fill(note, h('p', null, `${file.name} is a picture. `, carry('convert', [file], 'Another tool makes those smaller.')));
      if (kind.id !== 'pdf') throw new Plainly(`${file.name} is not a PDF.`);
      const data = new Uint8Array(await file.arrayBuffer());
      const open = await (opens ??= import('../../lib/mozilla').then((m) => m.mozilla()).catch(() => {
        opens = null;
        throw new Plainly('The program that reads PDFs did not arrive. Are you online?');
      }));
      const opened = await open(data).then((doc) => ({ doc, password: undefined }), (e: Error) => {
        if (e.name === 'PasswordException') return unlock(file, (password) => open(data, password));
        throw new Plainly(`${file.name} is damaged, or it is something else.`);
      });
      const { doc } = opened;
      const { info } = (await doc.getMetadata().catch(() => ({ info: {} }))) as { info: { IsSignaturesPresent?: boolean; EncryptFilterName?: string | null } };
      void paper?.doc.loadingTask.destroy();
      paper = { name: file.name, data, doc, locked: !!(opened.password || info.EncryptFilterName), sealed: !!info.IsSignaturesPresent };
      forever = false;
      named = false;
      fill(note);
      fill(weighs, h('strong', null, file.name), ` weighs ${bytes(data.length)}, with ${many(doc.numPages, 'page')}.`);
      zone.hidden = true;
      work.hidden = false;
      tell({ weigh: data.length });
      ready();
    } catch (e) {
      fill(note, h('p', { class: 'problem' }, told(e)));
    }
  }

  /** Asks for the password until it is right. */
  const unlock = (file: File, open: (password: string) => Promise<PDFDocumentProxy>) =>
    new Promise<{ doc: PDFDocumentProxy; password: string }>((done) => {
      const wrong = h('p', { class: 'problem', role: 'status' });
      const ask = askPassword((password) => {
        ask.go.disabled = true;
        open(password).then((doc) => done({ doc, password }), () => {
          ask.go.disabled = false;
          fill(wrong, 'That is not the password.');
          ask.input.select();
        });
      });
      fill(note, h('div', { class: 'stack' }, h('p', null, `${file.name} is locked.`), ask.el, wrong));
      ask.input.focus();
    });

  /** The same page twice, for whoever wants to see what has changed. */
  async function compare(before: PDFDocumentProxy, after: PDFDocumentProxy, page: number): Promise<{ el: HTMLElement; start(): void }> {
    const { painted } = await import('../../lib/mozilla');
    const [was, is] = [await painted(before, page + 1, 1500), await painted(after, page + 1, 1500)];
    for (const [canvas, when] of [[was, 'before'], [is, 'after']] as const) {
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Page ${page + 1} ${when}`);
    }
    was.hidden = true;
    const which = choice<'before' | 'after'>(`Page ${page + 1}, to look at closely`, [['before', 'Before'], ['after', 'After']], 'after', (v) => {
      was.hidden = v !== 'before';
      is.hidden = v !== 'after';
    }, true);
    const view = h('div', { class: 'slope close', tabIndex: 0, role: 'group', 'aria-label': 'The page' }, was, is);
    const [x, y] = busiest(was, is);
    return { el: h('div', { class: 'stack tight' }, which.el, view), start: () => view.scrollTo(x - view.clientWidth / 2, y - view.clientHeight / 2) };
  }

  async function make(): Promise<void> {
    if (!paper || working) return;
    const { doc, data } = paper;
    working = true;
    go.disabled = table.inert = next.inert = true;
    fill(out);
    progress.go('Reading it…');
    try {
      const { pdf } = await tidy(data, doc);
      forever = await archived(pdf);
      progress.go(DIETS[diet.value] ? 'Making its pictures smaller…' : 'Packing it better…');
      const { data: made, pictures, smaller, changed } = await slim(pdf, DIETS[diet.value], painter, progress.at);
      progress.go('Comparing it with the old one…');
      const { painted } = await import('../../lib/mozilla');
      const check = await (await opens!)(made).catch(() => null);
      if (check?.numPages !== doc.numPages) throw new Plainly('Something went wrong: I cannot read what came out.');
      const all = touched(pdf, changed);
      // A few of them, from the first to the last.
      const some = all.length ? [...new Set([all[0]!, all[all.length >> 1]!, all.at(-1)!])] : [0];
      for (const page of some) if (apart(await painted(doc, page + 1, 260), await painted(check, page + 1, 260)) > 14) throw new Plainly('What came out does not look like what went in, so I would rather not give it to you. "Nothing" may still work.');
      if (made.length > data.length * 0.98) {
        fill(out, h('p', null, 'It is as small as I can make it that way already.', diet.value !== 'small' && pictures > 0 && ' If its pictures may lose more, it could still get smaller.'));
      } else {
        const less = Math.round((1 - made.length / data.length) * 100);
        const lost: Kid = pictures ? ` ${smaller ? `${smaller === pictures ? (pictures === 1 ? 'Its picture is' : `All ${pictures} pictures are`) : `${smaller} of ${many(pictures, 'picture')} ${smaller === 1 ? 'is' : 'are'}`} smaller now.` : 'Its pictures are the same as before.'}` : '';
        tell({ weigh: made.length });
        const both = smaller ? await compare(doc, check, some[0]!) : null;
        fill(out, saved(new Blob([made], { type: 'application/pdf' }), `${safe(name.value, 'Small')}.pdf`, `it was ${bytes(data.length)}`), h('p', null, `${less} % less.`, lost), both?.el);
        both?.start();
      }
      void check.loadingTask.destroy();
    } catch (e) {
      fill(out, h('p', { class: 'problem' }, told(e)));
    }
    working = false;
    go.disabled = table.inert = next.inert = false;
    progress.stop();
  }

  fill(body, zone, note, work);
  return { take };
}
