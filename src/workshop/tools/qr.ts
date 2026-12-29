import type { Desk, Hand } from '../desk';
import { calm, choice, copier, field, fill, h, key, svg, tick } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { keep } from '../../casa/keep';
import { told } from '../../lib/plainly';
import { safe, saved } from '../kit/files';
import { blobOf, close, draw, open, PICTURES } from '../kit/picture';
import { about, drawing, FRAME, path, pixels, reads, squares, wifi, type Guard, type Squares } from '../kit/qr';
import type { QrNews } from '../things/qr';

type Way = 'make' | 'read';
type What = 'text' | 'wifi';
/** How large the picture is, at least, in pixels. Every square gets the same number of them. */
const ENOUGH = 1200;
/** A photo is looked at in these sizes, one after the other. Most of them are found in the first one, and that is quick. */
const SIZES = [1600, 4000, 700];

const out = { target: '_blank', rel: 'noopener noreferrer' };
const once = <T>(all: T[]): T[] => [...new Set(all)];

/** Some browsers know a code when they see one. They find several in one picture, and now and then one that nobody else does. */
async function others(it: ImageBitmapSource): Promise<string[]> {
  const { BarcodeDetector } = globalThis as { BarcodeDetector?: { new (options: { formats: string[] }): { detect(it: ImageBitmapSource): Promise<{ rawValue: string }[]> }; getSupportedFormats(): Promise<string[]> } };
  try {
    if (!(await BarcodeDetector?.getSupportedFormats())?.includes('qr_code')) return [];
    return (await new BarcodeDetector!({ formats: ['qr_code'] }).detect(it)).map((found) => found.rawValue).filter(Boolean);
  } catch {
    return [];
  }
}

export function mount({ body, tell }: Desk<QrNews>): Hand {
  // What somebody writes is not kept. It may be the password of their Wi-Fi.
  const my = keep('qr', { guard: 'medium' as Guard, what: 'text' as What });
  let code: Squares | null = null;

  const way = choice<Way>('What to do', [['make', 'Make one'], ['read', 'Read one']], 'make', () => show());

  /* Making one -------------------------------------------------------------------------------- */

  const later = calm(120, () => write());
  const text = h('textarea', { rows: 3, autocomplete: 'off', spellcheck: false, oninput: later });
  const plain = { autocomplete: 'off' as const, spellcheck: false, autocapitalize: 'off', oninput: later };
  const name = h('input', plain);
  // Somebody has to see what they are typing here. Whoever scans it sees it as well.
  const password = h('input', plain);
  const hidden = tick('It does not show up in the list of networks', false, () => write());
  const what = choice<What>('What is in it', [['text', 'A link or some words'], ['wifi', 'A Wi-Fi']], my.what, (v) => {
    my.what = v;
    show();
    write();
  }, true);
  const words = field('A link or some words', text);
  const net = h('div', { class: 'stack tight' }, h('div', { class: 'row two' }, field('Its name', name), field('Its password', password, 'Empty if there is none.')), hidden.el);
  const guard = choice<Guard>('How much of it may get lost', [['low', '7 %'], ['medium', '15 %'], ['quartile', '25 %'], ['high', '30 %']], my.guard, (v) => {
    my.guard = v;
    write();
  }, true);
  const paper = h('div', { class: 'squares' });
  const note = h('p', { class: 'source', 'aria-live': 'polite' });
  const files = h('div', { 'aria-live': 'polite' });
  const png = key('Save the picture', () => void save('png'));
  const copy = key('Copy the picture', () => void copyIt(), true);
  copy.hidden = typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write;
  const keys = h('div', { class: 'row chips' }, png, key('As a drawing (SVG)', () => void save('svg'), true), copy);
  const make = h('div', { class: 'stack' }, what.el, words, net, guard.el, paper, note, keys, files,
    h('p', { class: 'source' }, 'What you write is in the squares themselves. So a code like this works forever, it does not lead through anybody’s server, and nobody counts who looks at it. More that may get lost means more squares, for a code that hangs outside or gets a picture put on it.'));

  const said = () => (my.what === 'wifi' ? name.value && wifi({ name: name.value, password: password.value, hidden: hidden.box.checked }) : text.value.trim());

  function write(): void {
    const it = said();
    fill(files);
    code = it ? squares(it, my.guard) : null;
    // Whoever makes one looks at it first, the way a phone does.
    const wrong = code && reads(pixels(code, 3)) !== it;
    if (wrong) code = null;
    paper.hidden = keys.hidden = !code;
    if (code) {
      const n = code.length + FRAME * 2;
      fill(paper, svg('svg', { viewBox: `0 0 ${n} ${n}`, role: 'img', 'aria-label': 'The code', 'shape-rendering': 'crispEdges' }, svg('path', { d: path(code) })));
      fill(note, `${code.length} by ${code.length} squares. The fewer there are, the smaller it can be printed. `, my.what === 'wifi' && password.value && 'Whoever can see the code can read the password.');
      tell({ code });
    } else fill(note, wrong ? h('span', { class: 'problem' }, 'I can’t read this one myself, so nobody else should have to try. Another way of writing it may help.') : it ? h('span', { class: 'problem' }, 'That is too much for one code. A shorter text fits, or one that may lose less.') : null);
  }

  const called = () => {
    if (my.what === 'wifi') return `Wi-Fi ${name.value}`;
    const it = about(text.value.trim());
    return `QR code ${it.kind === 'link' ? it.host : text.value.trim().slice(0, 30)}`;
  };
  function picture(): Promise<Blob> {
    const { width, height, data } = pixels(code!, Math.ceil(ENOUGH / (code!.length + FRAME * 2)));
    const canvas = h('canvas', { width, height });
    canvas.getContext('2d')!.putImageData(new ImageData(data, width, height), 0, 0);
    return blobOf(canvas, 'image/png');
  }
  async function save(as: 'png' | 'svg'): Promise<void> {
    if (!code) return;
    const file = as === 'png' ? await picture() : new Blob([drawing(code)], { type: 'image/svg+xml' });
    tell({ stamp: true });
    fill(files, saved(file, `${safe(called(), 'QR code')}.${as}`));
  }
  async function copyIt(): Promise<void> {
    try {
      // Safari wants to hear about it right away, and gets the picture later.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture() })]);
      tell({ stamp: true });
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Not allowed';
    }
    setTimeout(() => (copy.textContent = 'Copy the picture'), 1600);
  }

  /* Reading one ------------------------------------------------------------------------------- */

  const zone = drop('Choose a picture', { accept: PICTURES, many: false, take: (f) => void take(f), more: 'A photo or a screenshot with a code in it. On a phone, you can take one right away.' });
  const doing = h('p', { 'aria-live': 'polite' });
  const found = h('div', { class: 'stack', 'aria-live': 'polite' });
  const read = h('div', { class: 'stack' }, zone, doing, found, h('p', { class: 'source' }, 'I only say what is in it. Nothing opens by itself, so you can look at where a link leads before you go there.'));

  let round = 0;
  async function take([file]: File[]): Promise<void> {
    if (!file) return;
    const mine = ++round;
    way.value = 'read';
    show();
    fill(found);
    fill(doing, 'Having a look…');
    try {
      const it = await open(file, (why) => mine === round && fill(doing, why));
      const all: string[] = [];
      const large = Math.max(it.width, it.height);
      for (const size of once(SIZES.map((s) => Math.min(s, large)))) {
        const canvas = draw(it.el, (it.width * size) / large, (it.height * size) / large, '#fff');
        const one = reads(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height));
        all.push(...(one === null ? [] : [one]), ...(await others(canvas)));
        if (all.length) break;
      }
      close(it);
      if (mine !== round) return;
      fill(doing);
      fill(found, once(all).map(tellOf), !all.length && h('p', { class: 'problem' }, `There is no QR code in ${file.name}, or I can’t see it. It helps if all of it is in the picture, with a little white around it, and if it is not too small.`));
    } catch (e) {
      if (mine !== round) return;
      fill(doing);
      fill(found, h('p', { class: 'problem' }, told(e)));
    }
  }

  function tellOf(all: string): HTMLElement {
    const it = about(all);
    const line = (what: string, value: string) => h('div', { class: 'row says' }, h('p', null, h('small', null, what), h('strong', null, value)), copier(() => value));
    if (it.kind === 'wifi') return h('div', { class: 'stack read' }, line('A Wi-Fi called', it.name), it.password ? line('The password', it.password) : h('p', null, 'It has no password.'));
    if (it.kind === 'link') return h('div', { class: 'stack read' }, h('p', null, h('small', null, 'A link to'), h('strong', null, it.host)), h('pre', { tabIndex: 0 }, all), h('div', { class: 'row chips' }, h('a', { class: 'key', href: it.to, ...out }, 'Go there'), copier(() => all)));
    return h('div', { class: 'stack read' }, h('pre', { tabIndex: 0 }, all || 'It is empty.'), h('div', { class: 'row chips' }, copier(() => all)));
  }

  function show(): void {
    make.hidden = way.value !== 'make';
    read.hidden = !make.hidden;
    words.hidden = my.what !== 'text';
    net.hidden = !words.hidden;
  }
  fill(body, way.el, make, read);
  show();
  write();
  return { take: (f) => void take(f) };
}
