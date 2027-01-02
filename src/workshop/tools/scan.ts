import type { PDFDocumentProxy } from 'pdfjs-dist';
import { calm, choice, copier, field, fill, h, key } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { keep } from '../../casa/keep';
import type { Opens } from '../../lib/mozilla';
import { many } from '../../lib/numbers';
import { Plainly, told } from '../../lib/plainly';
import { halt, read, readAll, seems, surprise, type Tongue, TONGUES, USUAL } from '../../lib/scan/scan';
import { type Doubt, kept, type Read, written } from '../../lib/scan/words';
import { languageOf } from '../../reading/text/language';
import { carry, type Desk, type Hand } from '../desk';
import { bar } from '../kit/bar';
import { saved } from '../kit/files';
import { look, stem } from '../kit/kind';
import { askPassword } from '../kit/password';
import { open } from '../kit/picture';
import type { ScanNews } from '../things/scan';

/** How many dots across a page of a PDF gets drawn with: some 300 to an inch. */
const WIDE = 2400;
/** What a browser lets me draw on, on a phone as well. */
const LARGE = 4000;

/** Where a page comes from, and what was on it. */
interface Page {
  name: string;
  draw(): Promise<ImageBitmap>;
  quarters: number;
  it?: Read;
  /** What it looks like once it is straight. */
  picture?: string;
  /** Nobody has read it. That is what went wrong. */
  why?: string;
  text: string;
  doubts: Doubt[];
  /** Somebody has corrected it, so it stays the way it is. */
  mine: boolean;
}

export function mount({ body, tell }: Desk<ScanNews>): Hand {
  const my = keep('scan', { tongue: USUAL, flows: true });
  let pages: Page[] = [];
  let at = 0;
  /** Changes with everything that is begun, so that old answers can be told from new ones. */
  let turn = 0;
  let opens: Promise<Opens> | null = null;
  let docs: PDFDocumentProxy[] = [];
  let doubt = -1;
  let called = 'page';

  const accept = 'image/*,.pdf,application/pdf,.heic,.heif,.tif,.tiff';
  const more = 'Photographs, scans, and PDFs that are only pictures. Crooked and dark ones work as well.';
  const zone = drop('Choose pictures or a PDF', { accept, many: true, take, more });
  const another = drop('Something else', { accept, many: true, take });
  another.className = 'drop slim';
  const tongue = choice<Tongue>('It is written in', TONGUES, my.tongue, (v) => {
    my.tongue = v;
    again.hidden = !pages.some((p) => p.it || p.why);
  }, true);
  const again = key('Read it again', () => void readThem(), true);
  again.hidden = true;
  const note = h('div', { 'aria-live': 'polite' });
  /** If it is in another language than somebody thought. */
  const other = h('div', { class: 'row', 'aria-live': 'polite' });
  const progress = bar();
  const busy = h('div', { class: 'row busy', hidden: true }, progress.el, key('Stop', () => stop(), true));

  /* One page ------------------------------------------------------------------------------------ */

  const picture = h('img', { alt: '' });
  const frame = h('div', { class: 'here', 'aria-hidden': 'true', hidden: true });
  const marks = h('div', { class: 'unsure' });
  const view = h('div', { class: 'slope original', tabIndex: 0, role: 'group', 'aria-label': 'The page, after I have straightened it' }, h('div', { class: 'leaf' }, picture, marks, frame));
  const words = h('textarea', { spellcheck: false, rows: 14 });
  const sure = h('p', { class: 'sure', 'aria-live': 'polite' });
  const next = key('Show me the next one', () => show(doubt + 1), true);
  const turns = key('Turn it', () => void turned(), true);
  turns.title = 'If I got it wrong which side is up';
  const back = h('button', { type: 'button', class: 'key quiet', 'aria-label': 'The page before', onclick: () => go(at - 1) }, '‹');
  const on = h('button', { type: 'button', class: 'key quiet', 'aria-label': 'The next page', onclick: () => go(at + 1) }, '›');
  const where = h('p', { class: 'where', 'aria-live': 'polite' });
  const turning = h('div', { class: 'row turning' }, back, where, on);
  const lines = choice<'flow' | 'stay'>('Its lines', [['flow', 'Flow', 'Paragraphs, and broken words are whole again'], ['stay', 'Stay', 'As they are on the page: for poems, receipts and lists']], my.flows ? 'flow' : 'stay', (v) => {
    my.flows = v === 'flow';
    for (const p of pages) if (!p.mine) put(p);
    draw();
  }, true);

  const all = () => pages.map((p) => p.text.trim()).filter(Boolean).join('\n\n');
  const copy = copier(all, 'Copy all of it');
  const file = () => new File([all()], `${called}.txt`, { type: 'text/plain' });
  const keeps = key('Save as a text', () => fill(out, saved(new Blob([all()], { type: 'text/plain;charset=utf-8' }), `${called}.txt`)));
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const on2 = h('p', { class: 'aside' });
  const result = h('div', { class: 'stack', hidden: true },
    turning,
    h('div', { class: 'halves' },
      h('div', { class: 'stack tight' }, view, h('div', { class: 'row chips' }, turns)),
      h('div', { class: 'stack tight' }, field('What I read', words), h('div', { class: 'row doubts' }, sure, next)),
    ),
    lines.el,
    h('div', { class: 'row' }, keeps, copy),
    out, on2);
  const end = h('div', { class: 'row next', hidden: true }, another);

  /** The page as a text, the way it was read. */
  const put = (p: Page) => {
    if (p.it) ({ text: p.text, doubts: p.doubts } = written(p.it, my.flows));
  };

  /** A word nobody is sure of: marks it in the text, and where it is on the page. */
  function show(n: number): void {
    const p = pages[at];
    if (!p?.doubts.length) return;
    doubt = n % p.doubts.length;
    const { at: from, word } = p.doubts[doubt]!;
    words.focus({ preventScroll: true });
    words.setSelectionRange(from, from + word.text.length);
    // Browsers scroll to what somebody writes, and not to what somebody else has marked.
    words.scrollTop = (words.scrollHeight * from) / Math.max(1, p.text.length) - words.clientHeight / 2;
    lies(frame, word, p.it!);
    frame.hidden = false;
    view.scrollTo({ top: frame.offsetTop - view.clientHeight / 2, left: frame.offsetLeft - view.clientWidth / 2 });
    says();
  }
  const lies = (el: HTMLElement, { x, y, wide, high }: Doubt['word'], it: Read) => {
    const [a, b] = [it.wide / 100, it.high / 100];
    Object.assign(el.style, { left: `${x / a}%`, top: `${y / b}%`, width: `${wide / a}%`, height: `${high / b}%` });
  };
  function says(): void {
    const p = pages[at];
    if (!p) return;
    // Whoever has corrected something should hear beforehand that it gets lost.
    turns.textContent = p.mine ? 'Turn it, without my corrections' : 'Turn it';
    again.textContent = pages.some((one) => one.mine) ? 'Read it again, without my corrections' : 'Read it again';
    const n = p.doubts.length;
    next.hidden = !n;
    next.textContent = doubt < 0 ? 'Show me the first one' : 'Show me the next one';
    const lost = p.it?.lost ? ` ${p.it.lost === 1 ? 'One line' : `${p.it.lost} lines`} made no sense to me, and I left ${p.it.lost === 1 ? 'it' : 'them'} out.` : '';
    fill(sure, p.why ? h('span', { class: 'problem' }, p.why)
      : !p.it ? 'I have not read this page.'
      : !p.it.paragraphs.length ? `I found no words on this page.${lost}`
      : n ? `I am not sure of ${many(n, 'word')} here.${doubt >= 0 ? ` This is number ${doubt + 1}.` : ''}${lost}`
      : `${p.it.sure < 90 ? 'Have a look at it all the same. ' : ''}I am quite sure of every word here. That does not mean that I am right.${lost}`);
  }
  function unsure(): void {
    const p = pages[at];
    fill(marks, p?.it ? p.doubts.map((d, n) => {
      const it = h('button', { type: 'button', tabIndex: -1, 'aria-label': `“${d.word.text}”, which I am not sure of`, onclick: () => show(n) });
      lies(it, d.word, p.it!);
      return it;
    }) : null);
  }
  function draw(): void {
    const p = pages[at];
    result.hidden = !p;
    if (!p) return;
    doubt = -1;
    frame.hidden = true;
    turning.hidden = pages.length < 2;
    fill(where, `${p.name}, ${at + 1} of ${pages.length}`);
    back.disabled = !at;
    on.disabled = at === pages.length - 1;
    picture.hidden = !p.picture;
    if (p.picture) picture.src = p.picture;
    picture.alt = p.picture ? `What is on ${p.name}` : '';
    words.value = p.text;
    words.disabled = !p.it;
    turns.disabled = !busy.hidden;
    unsure();
    says();
    const some = !!all();
    keeps.disabled = copy.disabled = !some;
    fill(on2, some && [carry('post', [file()], 'Send it to another device'), '. Is it a whole book? ', h('a', { href: `${document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/'}reading/bindery/` }, 'The bindery'), ' makes an e-book out of a scanned PDF.']);
  }
  function go(to: number): void {
    if (!pages[to]) return;
    at = to;
    view.scrollTo(0, 0);
    draw();
  }
  words.oninput = () => {
    const p = pages[at]!;
    p.doubts = kept(p.doubts, p.text, words.value);
    p.text = words.value;
    p.mine = true;
    // The language was right, then.
    fill(other);
    doubt = -1;
    frame.hidden = true;
    unsure();
    says();
    later();
  };
  /** What gets sent on has to be the newest one, but not with every letter. */
  const later = () => {
    stopLater?.();
    stopLater = calm(300, () => {
      keeps.disabled = copy.disabled = !all();
    });
  };
  let stopLater: (() => void) | undefined;

  /* All of them --------------------------------------------------------------------------------- */

  const working = (is: string | false) => {
    busy.hidden = !is;
    if (is) progress.go(is);
    else progress.stop();
    turns.disabled = tongueShut(!!is);
  };
  const tongueShut = (shut: boolean) => (tongue.el.inert = again.disabled = shut);

  function gone(): void {
    for (const p of pages) if (p.picture) URL.revokeObjectURL(p.picture);
    for (const d of docs) void d.loadingTask.destroy();
    [pages, docs, at] = [[], [], 0];
  }
  function stop(): void {
    turn++;
    halt();
    working(false);
    tell({ share: null });
    if (pages.length) draw();
    const left = pages.filter((p) => !p.it && !p.why).length;
    fill(note, pages.length ? h('p', null, `Stopped. ${left ? `${many(left, 'page')} ${left === 1 ? 'is' : 'are'} not read.` : ''}`) : null);
    again.hidden = !pages.length;
    zone.hidden = !!pages.length;
    end.hidden = !pages.length;
  }

  function take(files: File[]): void {
    if (files.length) void bring(files);
  }
  async function bring(files: File[]): Promise<void> {
    if (!busy.hidden) stop();
    const mine = ++turn;
    gone();
    fill(out);
    fill(note);
    fill(other);
    result.hidden = true;
    working('Opening it…');
    const wrong: string[] = [];
    const found: Page[] = [];
    const mineDocs: PDFDocumentProxy[] = [];
    for (const f of files) {
      try {
        const kind = await look(f);
        const fresh = { quarters: 0, text: '', doubts: [], mine: false };
        if (kind.id === 'pdf') {
          const doc = await opened(f, () => mine === turn);
          mineDocs.push(doc);
          for (let n = 1; n <= doc.numPages; n++) found.push({ ...fresh, name: files.length > 1 ? `${f.name}, page ${n}` : `Page ${n}`, draw: async () => {
            const { painted } = await import('../../lib/mozilla');
            const canvas = await painted(doc, n, WIDE);
            const it = await createImageBitmap(canvas);
            canvas.width = canvas.height = 0;
            return it;
          } });
        } else if (kind.sort === 'picture') {
          found.push({ ...fresh, name: f.name, draw: async () => {
            const it = await open(f, (why) => mine === turn && progress.go(why));
            try {
              // An `img` knows which side is up, and a photo only has a note that says so.
              const scale = Math.min(1, LARGE / Math.max(it.width, it.height));
              const canvas = h('canvas', { width: Math.max(1, Math.round(it.width * scale)), height: Math.max(1, Math.round(it.height * scale)) });
              canvas.getContext('2d')!.drawImage(it.el, 0, 0, canvas.width, canvas.height);
              const bitmap = await createImageBitmap(canvas);
              canvas.width = canvas.height = 0;
              return bitmap;
            } finally {
              URL.revokeObjectURL(it.url);
            }
          } });
        } else wrong.push(`${f.name} is neither a picture nor a PDF.`);
      } catch (e) {
        wrong.push(told(e));
      }
      if (mine !== turn) return mineDocs.forEach((d) => void d.loadingTask.destroy());
    }
    docs = mineDocs;
    pages = found;
    called = stem(files[0]!.name);
    if (!found.length) {
      working(false);
      zone.hidden = false;
      end.hidden = true;
      return fill(note, wrong.map((w) => h('p', { class: 'problem' }, w)));
    }
    zone.hidden = true;
    end.hidden = false;
    fill(note, wrong.map((w) => h('p', { class: 'problem' }, w)), await (docs.length ? speaks(docs[0]!) : false));
    await readThem();
  }
  /** Most PDFs have letters in them, and then nobody has to guess. */
  async function speaks(doc: PDFDocumentProxy): Promise<HTMLElement | false> {
    let letters = 0;
    for (let n = 1; n <= Math.min(3, doc.numPages); n++) for (const it of (await (await doc.getPage(n)).getTextContent()).items) letters += 'str' in it ? it.str.trim().length : 0;
    return letters > 200 && h('p', { class: 'aside' }, 'There are real letters in this PDF. You can mark and copy them in any program that opens it, and they will be more exact than what I read from its pictures.');
  }
  async function opened(f: File, still: () => boolean): Promise<PDFDocumentProxy> {
    const data = new Uint8Array(await f.arrayBuffer());
    const opener = await (opens ??= import('../../lib/mozilla').then((m) => m.mozilla()).catch(() => {
      opens = null;
      throw new Plainly('The program that reads PDFs did not arrive. Are you online?');
    }));
    return opener(data).catch((e: Error) => {
      if (e.name !== 'PasswordException') throw new Plainly(`${f.name} is damaged, or it is something else.`);
      return new Promise<PDFDocumentProxy>((done, failed) => {
        const says = h('p', { class: 'problem', role: 'status' });
        const ask = askPassword((password) => {
          ask.go.disabled = true;
          if (!still()) return failed(new Plainly('Stopped.'));
          opener(data, password).then((doc) => {
            fill(note);
            done(doc);
          }, () => {
            ask.go.disabled = false;
            fill(says, 'That is not the password.');
            ask.input.select();
          });
        });
        fill(note, h('div', { class: 'stack' }, h('p', null, `${f.name} is locked.`), ask.el, says));
        ask.input.focus();
      });
    });
  }

  /** Something has come back for a page. */
  function arrived(p: Page, it: Read & { picture?: Blob }): void {
    if (p.picture) URL.revokeObjectURL(p.picture);
    const { picture, ...rest } = it;
    Object.assign(p, { it: rest, mine: false, why: undefined, picture: picture && URL.createObjectURL(picture) });
    put(p);
  }

  async function readThem(): Promise<void> {
    const mine = ++turn;
    const goes = () => mine === turn;
    again.hidden = true;
    fill(other);
    // Whoever reads it again in another language wants all of it anew.
    for (const p of pages) Object.assign(p, { it: undefined, why: undefined, text: '', doubts: [], mine: false, quarters: 0 });
    at = 0;
    const says = (n: number) => (pages.length > 1 ? `Reading page ${n + 1} of ${pages.length}` : 'Reading it');
    working(says(0));
    tell({ share: 0 });
    draw();
    try {
      await readAll(pages.length, (n) => pages[n]!.draw().catch((e: unknown) => {
        // One bad page is no reason to give up on all the others.
        pages[n]!.why = told(e);
        return blank();
      }), my.tongue, (n, it) => {
        const p = pages[n]!;
        if (p.why) Object.assign(p, { it: undefined });
        else arrived(p, it);
        // The first page with something on it knows. Nobody should have to wait for two hundred of them to find out.
        if (!other.hasChildNodes()) tells(p.text);
        if (n + 1 < pages.length) progress.go(says(n + 1));
        // Whoever corrects a page does not want it to change under their hands.
        if (n === at) draw();
      }, { picture: true, goes, report: (share) => {
        if (!goes()) return;
        progress.at(share);
        tell({ share });
      } });
    } catch (e) {
      if (goes()) fill(note, h('p', { class: 'problem' }, told(e)));
    }
    if (!goes()) return;
    working(false);
    tell({ share: 1 });
    again.hidden = pages.every((p) => p.it);
    if (document.activeElement !== words) draw();
    else keeps.disabled = copy.disabled = !all();
  }
  function tells(text: string): void {
    const it = surprise(languageOf(text) || seems(text), my.tongue);
    if (!it) return;
    const { says, better } = it;
    fill(other, h('p', null, says), better && key(`Read it as ${TONGUES.find(([t]) => t === better)![1]}`, () => {
      my.tongue = better;
      tongue.value = better;
      halt();
      void readThem();
    }, true));
  }
  const blank = () => createImageBitmap(new ImageData(new Uint8ClampedArray(4 * 64 * 64).fill(255), 64, 64));

  /** A quarter of a turn, and then it has to be read anew. */
  async function turned(): Promise<void> {
    const p = pages[at];
    if (!p || !busy.hidden) return;
    const mine = ++turn;
    p.quarters = (p.quarters + 1) % 4;
    working('Reading it once more');
    try {
      const it = await read(await p.draw(), my.tongue, { quarters: p.quarters, picture: true, report: (share) => mine === turn && progress.at(share) });
      if (mine !== turn) return;
      arrived(p, it);
    } catch (e) {
      if (mine !== turn) return;
      fill(note, h('p', { class: 'problem' }, told(e)));
    }
    working(false);
    draw();
  }

  body.append(h('div', { class: 'stack scan' }, zone, h('div', { class: 'row language' }, tongue.el, again), note, other, busy, result, end));

  return { take };
}
