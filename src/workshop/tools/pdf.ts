import type { Desk, Hand } from '../desk';
import { choice, field, fill, h, key, tick, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { facts, HALF } from '../kit/facts';
import { safe, saved } from '../kit/files';
import { keep } from '../../casa/keep';
import { stem } from '../kit/kind';
import { bytes, many } from '../../lib/numbers';
import { layout, printJpeg, writePdf, type Page, type Paper, type Print } from '../kit/pdf';
import { blobOf, close, draw, open, PICTURES, raw, type Opened } from '../kit/picture';
import { told } from '../../lib/plainly';
import { magick, own } from '../kit/workers';
import type { PdfNews } from '../things/pdf';

interface Item {
  it: Opened;
  /** The picture the way the file will hold it: as it is, and small. */
  exact?: Promise<Print>;
  small?: Promise<Print>;
}

const MARGINS = { none: 0, small: 10, large: 25 };
/** A smaller file has pictures of so many pixels, which is enough to print them on A4. */
const ENOUGH = 2000;

async function exactly({ it }: Item): Promise<Print> {
  const { file, kind } = it;
  const data = await raw(file, kind);
  if (kind.id === 'jpeg') {
    const print = printJpeg(data.bytes, file);
    if (print) return print;
  }
  if (kind.id === 'png') {
    const print = await own.do('printPng', [data.bytes]);
    if (print) return print;
  }
  if (kind.id === 'svg') {
    // A drawing has no pixels of its own. This many are sharp at any size a page has.
    const s = 4000 / Math.max(it.width, it.height);
    const drawn = await blobOf(draw(it.el, it.width * s, it.height * s), 'image/png');
    return (await own.do('printPng', [new Uint8Array(await drawn.arrayBuffer())]))!;
  }
  const plain = await magick.do('pixels', [data]);
  return own.do('printPixels', [plain.data, plain.width, plain.height, plain.profile]);
}

async function smaller(item: Item): Promise<Print> {
  const { el, width, height } = item.it;
  const s = Math.min(1, ENOUGH / Math.max(width, height));
  const file = await blobOf(draw(el, width * s, height * s, '#fff'), 'image/jpeg', 0.82);
  const small = printJpeg(new Uint8Array(await file.arrayBuffer()), file)!;
  const exact = await (item.exact ??= exactly(item));
  // Some are small already. Then there is no reason to lose anything.
  return small.size < exact.size ? small : exact;
}

export function mount({ body, tell }: Desk<PdfNews>): Hand {
  const my = keep('pdf', { size: 'picture' as Paper['size'], margin: 'none' as keyof typeof MARGINS, together: true, small: false });
  const items: Item[] = [];
  let named = false;

  const zone = drop('Choose pictures', { accept: PICTURES, take });
  const more = drop('Add more', { accept: PICTURES, take });
  more.className = 'drop slim';
  const again = key('Start over', () => {
    for (const { it } of items.splice(0)) close(it);
    named = false;
    show();
  }, true);
  const next = h('div', { class: 'row next' }, more, again);
  const strip = h('ol', { class: 'strip' });
  const pages = h('div', { class: 'pages' });
  const size = choice('Page', [['picture', 'Like the picture'], ['a4', 'A4'], ['letter', 'Letter']], my.size, (v) => ((my.size = v), show()), true);
  const margin = choice('Margin', [['none', 'None'], ['small', 'Small'], ['large', 'Large']], my.margin, (v) => ((my.margin = v), show()), true);
  const together = choice('Pictures', [['one', 'All on one page'], ['each', 'One page each']], my.together ? 'one' : 'each', (v) => ((my.together = v === 'one'), show()), true);
  const small = tick('Make the file smaller', my.small, (on) => ((my.small = on), weigh()));
  const weight = h('p', { class: 'source', 'aria-live': 'polite' });
  const name = h('input', { autocomplete: 'off', spellcheck: false, oninput: () => (named = !!name.value.trim()) });
  const go = h('button', { type: 'submit', class: 'key large' }, 'Press');
  const out = h('div', { 'aria-live': 'polite' });
  const work = h('form', { class: 'stack', onsubmit: (e: SubmitEvent) => (e.preventDefault(), void press()) },
    pages, strip, h('div', { class: 'row' }, size.el, margin.el, together.el), h('div', null, small.el, weight),
    h('div', { class: 'row yours' }, field('Name', name), go),
  );
  const note = h('p', { 'aria-live': 'polite' });

  const paper = (): Paper => ({ size: my.size, margin: MARGINS[my.margin], together: items.length > 1 && my.together });
  const plan = (): Page[] => layout(items.map(({ it }) => ({ w: it.width, h: it.height })), paper());
  const prints = () => Promise.all(items.map((item) => (my.small ? (item.small ??= smaller(item)) : (item.exact ??= exactly(item)))));

  async function take(files: File[]): Promise<void> {
    fill(note);
    const wrong: Kid[] = [];
    for (const file of files) {
      try {
        const it = await open(file, (why) => fill(note, why));
        items.push({ it });
        if (facts(new Uint8Array(await file.arrayBuffer()), it.kind).cut) wrong.push(h('span', { class: 'problem' }, `${file.name}: ${HALF} `));
        tell({ picture: { it: it.el, w: it.el.naturalWidth || it.width, h: it.el.naturalHeight || it.height } });
      } catch (e) {
        const why = told(e);
        wrong.push(h('span', { class: 'problem' }, why.includes(file.name) ? why : `${file.name}: ${why}`, ' '));
      }
      show();
    }
    fill(note, wrong);
  }

  /** Moves a picture from one place to another. */
  function move(from: number, to: number): void {
    if (to < 0 || to >= items.length) return;
    items.splice(to, 0, ...items.splice(from, 1));
    show();
    strip.children[to]?.querySelector<HTMLElement>(to > from ? '.later:enabled, .sooner' : '.sooner:enabled, .later')?.focus();
  }

  function show(): void {
    const n = items.length;
    zone.hidden = n > 0;
    work.hidden = next.hidden = !n;
    fill(out);
    if (!n) return;
    together.el.hidden = strip.hidden = n < 2;
    if (!named) name.value = stem(items[0]!.it.file.name);
    const all = plan();
    fill(pages,
      all.slice(0, 6).map(({ w, h: high, items: on }) =>
        h('div', { class: 'page', style: `--wide:${w / high};` },
          on.map(({ i, x, y, w: iw, h: ih }) => h('img', { src: items[i]!.it.url, alt: items[i]!.it.file.name, style: `left:${(x / w) * 100}%;top:${(y / high) * 100}%;width:${(iw / w) * 100}%;height:${(ih / high) * 100}%` })))),
      all.length > 6 && h('p', { class: 'source' }, `and ${many(all.length - 6, 'more page')}`),
    );
    fill(strip, n > 1 && items.map(({ it }, i) => {
      const small = (text: string, label: string, what: string, act: () => void, off = false) => h('button', { type: 'button', class: what, 'aria-label': `${label}: ${it.file.name}`, title: label, disabled: off, onclick: act }, text);
      return h('li', null, h('img', { src: it.url, alt: it.file.name, title: it.file.name }), h('div', null,
        small('←', 'Sooner', 'sooner', () => move(i, i - 1), i === 0),
        small('×', 'Take it out', 'away', () => {
          close(items.splice(i, 1)[0]!.it);
          show();
        }),
        small('→', 'Later', 'later', () => move(i, i + 1), i === n - 1)));
    }));
    weigh();
  }

  let asked = 0;
  function weigh(): void {
    const mine = ++asked;
    fill(weight, 'Weighing…');
    prints().then((all) => {
      if (mine !== asked) return;
      const total = all.reduce((sum, p) => sum + p.size + (p.mask?.data.length ?? 0), 0);
      fill(weight, `About ${bytes(total)}. ${my.small ? 'The pictures get saved again for that, which loses a little.' : 'The pictures go in exactly as they are.'} When and where they were taken stays behind.`);
    }, (e) => mine === asked && fill(weight, h('span', { class: 'problem' }, told(e))));
  }

  async function press(): Promise<void> {
    go.disabled = true;
    fill(out);
    try {
      const all = await prints();
      const file = writePdf(plan(), all);
      const count = plan().length;
      // The press has to come down first.
      if (tell({ press: true })) await new Promise((r) => setTimeout(r, 850));
      fill(out, saved(file, `${safe(name.value, 'Picture')}.pdf`, many(count, 'page')));
    } catch (e) {
      fill(out, h('p', { class: 'problem' }, told(e)));
    }
    go.disabled = false;
  }

  fill(body, zone, work, out, next, note);
  show();
  return { take };
}
