import type { PDFDocumentProxy, PageViewport, RenderTask } from 'pdfjs-dist';
import { carry, type Desk, type Hand } from '../desk';
import { calm, calmly, choice, field, fill, h, key, svg, tick, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { keep } from '../../casa/keep';
import type { Opens } from '../../lib/mozilla';
import { many } from '../../lib/numbers';
import { Plainly, told } from '../../lib/plainly';
import { bar } from '../kit/bar';
import { places } from '../kit/binder';
import { at, Form, type Box, type Dotted } from '../kit/fields';
import { safe, saved } from '../kit/files';
import { look, stem } from '../kit/kind';
import { ordinary, press, type Colour, type Look, type Mark } from '../kit/onto';
import { askPassword } from '../kit/password';
import { CROSS, drawing, lift, path, Pen, TICK, type Bit, type Drawing, type Ink } from '../kit/pen';
import { close, draw, open as openPicture, PICTURES } from '../kit/picture';
import { tidy } from '../kit/tidy';
import type { SignNews } from '../things/sign';

type Name = 'black' | 'blue';
const INKS: Record<Name, { css: string; colour: Colour }> = { black: { css: '#17130f', colour: [0.09, 0.075, 0.06] }, blue: { css: '#1c3a8f', colour: [0.11, 0.227, 0.56] } };

/** What somebody signs with: lines, or ink from a photo. */
type Signature = ({ sort: 'drawing' } & Drawing) | ({ sort: 'ink' } & Ink);
/** Something on the page that was not there before. */
interface Put extends Box {
  it: Signature | { sort: 'words'; text: string; size: number };
  what: 'Signature' | 'Text' | 'Tick' | 'Cross';
  /** The first page is 0. Null is all of them. */
  page: number | null;
  ink: Name;
  el: HTMLElement;
  /** Shows what has changed. */
  fit(): void;
}
/** A file on the slope. */
interface Paper {
  name: string;
  data: Uint8Array;
  password?: string;
  doc: PDFDocumentProxy;
  form: Form;
  /** Whoever wants to change it needs a password, or it has one already. */
  locked: boolean;
  /** Somebody has signed it with a certificate. */
  sealed: boolean;
  /** It wants to work something out. */
  sums: boolean;
}

/** The letters every PDF program has. The ones on most computers are as wide. */
const LETTERS = 'Helvetica, Arial, "Liberation Sans", sans-serif';
const LEAD = 1.2;
/** How many pixels a point gets when letters have to go in as a picture. */
const SHARP = 5;
const pen2d = () => document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;

/** Where the letters stand in a line, and how wide the longest one is. */
function measure(text: string, size: number): { w: number; h: number; base: number; lines: string[] } {
  const g = pen2d();
  g.font = `100px ${LETTERS}`;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText('x');
  const lines = text.split('\n');
  return { w: (Math.max(...lines.map((line) => g.measureText(line).width)) / 100) * size, h: lines.length * LEAD * size, base: ((LEAD * 100 - up - down) / 2 + up) * (size / 100), lines };
}

/** Words as ink, for letters that not every program has, and for a signature that somebody has typed. */
function inked(text: string, size: number, font: string, many: number): Ink {
  const g = pen2d();
  const lead = size * LEAD * many;
  g.font = `${size * many}px ${font}`;
  const lines = text.split('\n');
  const sizes = lines.map((line) => g.measureText(line));
  // Letters like an f reach over their edge.
  const over = font === LETTERS ? 0 : size * many * 0.3;
  const { canvas } = g;
  canvas.width = Math.ceil(Math.max(1, ...sizes.map((s) => s.width)) + 2 * over);
  canvas.height = Math.ceil(lead * lines.length);
  g.font = `${size * many}px ${font}`;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText('x');
  lines.forEach((line, i) => g.fillText(line, over, i * lead + (lead - up - down) / 2 + up));
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
  return { w: canvas.width, h: canvas.height, mask: Uint8Array.from({ length: canvas.width * canvas.height }, (_, i) => data[i * 4 + 3]!) };
}

/** What it looks like on the screen. */
function shown(it: Signature, ink: Name): Element {
  if (it.sort === 'drawing') return svg('svg', { viewBox: `0 0 ${it.w} ${it.h}`, preserveAspectRatio: 'none', 'aria-hidden': 'true', fill: 'none', stroke: INKS[ink].css, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, it.strokes.map(({ wide, lines }) => svg('path', { d: path(lines), 'stroke-width': wide })));
  const canvas = h('canvas', { width: it.w, height: it.h, 'aria-hidden': 'true' });
  const g = canvas.getContext('2d')!;
  const picture = g.createImageData(it.w, it.h);
  const [r, green, b] = INKS[ink].colour.map((c) => Math.round(c * 255)) as [number, number, number];
  it.mask.forEach((v, i) => picture.data.set([r, green, b, v], i * 4));
  g.putImageData(picture, 0, 0);
  return canvas;
}

/** What is kept of a signature, if somebody wants that. Letters take less room than numbers. */
interface Kept {
  it: ({ sort: 'drawing' } & Drawing) | { sort: 'ink'; w: number; h: number; mask: string } | null;
}
const pack = (it: Signature): Kept['it'] => {
  if (it.sort === 'drawing') return it;
  let text = '';
  for (const v of it.mask) text += String.fromCharCode(v);
  return { ...it, mask: btoa(text) };
};
const unpack = (it: Kept['it']): Signature | null => (it?.sort === 'ink' ? { ...it, mask: Uint8Array.from(atob(it.mask), (c) => c.charCodeAt(0)) } : it);

export function mount({ body, tell }: Desk<SignNews>): Hand {
  const my = keep('sign', { ink: 'black' as Name });
  const kept = keep<Kept>('signature', { it: null });
  let paper: Paper | null = null;
  let puts: Put[] = [];
  let chosen: Put | null = null;
  let page = 0;
  let zoom = 1;
  let view: PageViewport | null = null;
  let named = false;
  let working = false;
  let signature: Signature | null = null;
  try {
    signature = unpack(kept.it);
  } catch {
    // Somebody else has written there.
  }
  /** Where the next signature goes, if somebody has pressed on a dotted line. */
  let line: Dotted | null = null;
  let opens: Promise<Opens> | null = null;

  const accept = '.pdf,application/pdf';
  const zone = drop('Choose a PDF', { accept, many: false, take });
  const another = drop('Another one', { accept, many: false, take });
  another.className = 'drop slim';
  const note = h('div', { 'aria-live': 'polite' });

  /* The page ---------------------------------------------------------------------------------- */

  let canvas = h('canvas', { 'aria-hidden': 'true' });
  const blanks = h('div', { class: 'blanks' });
  const things = h('div', { class: 'marks' });
  const sheet = h('div', { class: 'leaf', onpointerdown: (e: PointerEvent) => {
    if (!(e.target as Element).closest('.mark')) choose(null);
  }, ondblclick: (e: MouseEvent) => {
    if ((e.target as Element).closest('.mark, .blank')) return;
    const { left, top } = sheet.getBoundingClientRect();
    text('', { x: (e.clientX - left) / one(), y: (e.clientY - top) / one() - 8 });
  } }, canvas, blanks, things);
  const stage = h('div', { class: 'slope', role: 'group', 'aria-label': 'The page' }, sheet);
  const one = () => sheet.clientWidth / (view?.width ?? 1);

  const turn = (by: number) => void show(page + by);
  const sooner = key('←', () => turn(-1), true);
  const later = key('→', () => turn(1), true);
  sooner.ariaLabel = 'The page before';
  later.ariaLabel = 'The next page';
  const where = h('input', { inputMode: 'numeric', autocomplete: 'off', 'aria-label': 'Page', size: 3, onfocus: () => where.select(), onchange: () => {
    const to = paper && places(where.value, paper.doc.numPages)?.[0];
    void show(to ? to - 1 : page);
  } });
  const of = h('span');
  const pager = h('div', { class: 'row pager' }, sooner, where, of, later);
  const less = key('−', () => size(zoom / 1.4), true);
  const more = key('+', () => size(zoom * 1.4), true);
  less.ariaLabel = 'Zoom out';
  more.ariaLabel = 'Zoom in';
  const size = (to: number) => {
    zoom = Math.min(4, Math.max(1, to));
    lay();
    print();
  };

  /** How large the page is on the screen. */
  function lay(): void {
    if (!view) return;
    const wide = Math.max(200, stage.clientWidth - 2) * zoom;
    sheet.style.width = `${wide}px`;
    sheet.style.aspectRatio = `${view.width} / ${view.height}`;
    sheet.style.setProperty('--one', `${wide / view.width}px`);
    less.disabled = zoom <= 1;
    more.disabled = zoom >= 4;
  }

  let printing: RenderTask | null = null;
  let turns = 0;
  const print = calm(60, () => void printed());
  /** Draws the page as sharp as this screen can show it. */
  async function printed(): Promise<void> {
    if (!paper || !view) return;
    const mine = ++turns;
    printing?.cancel();
    const from = await paper.doc.getPage(page + 1);
    if (mine !== turns) return;
    // Phones do not like it when a picture has more than sixteen million pixels.
    const scale = Math.min(one() * devicePixelRatio, Math.sqrt(16e6 / (view.width * view.height)));
    const viewport = from.getViewport({ scale });
    const next = h('canvas', { width: Math.round(viewport.width), height: Math.round(viewport.height), 'aria-hidden': 'true' });
    // Two means: without the fields, because there are real ones on top of it.
    printing = from.render({ canvas: next, viewport, annotationMode: 2 });
    try {
      await printing.promise;
    } catch {
      return;
    }
    if (mine !== turns) return;
    canvas.replaceWith(next);
    canvas.width = canvas.height = 0;
    canvas = next;
    if (!page && zoom === 1) tell({ page: { it: canvas, w: canvas.width, h: canvas.height } });
  }

  async function show(to: number): Promise<void> {
    if (!paper) return;
    const { doc, form } = paper;
    page = Math.min(doc.numPages - 1, Math.max(0, to));
    where.value = String(page + 1);
    fill(of, `of ${doc.numPages}`);
    sooner.disabled = !page;
    later.disabled = page === doc.numPages - 1;
    choose(null);
    const it = await doc.getPage(page + 1);
    view = it.getViewport({ scale: 1 });
    lay();
    const { fields, dotted } = await form.on(it, view);
    if (paper?.doc !== doc || it.pageNumber !== page + 1) return;
    lines = dotted.map((d) => ({ box: d.box, el: h('button', { type: 'button', class: 'dotted', style: at(d.box), 'aria-label': `Sign here: ${d.label}`, onclick: () => sign(d) }, h('span', null, 'Sign here')) }));
    fill(blanks, fields, lines.map((l) => l.el));
    marks();
    print();
  }
  const here = () => puts.filter((p) => p.page === null || p.page === page);
  const marks = () => {
    const all = here().map((p) => p.el);
    for (const el of [...things.children]) if (!all.includes(el as HTMLElement)) el.remove();
    // The ones that are there stay where they are: somebody may be writing on one of them.
    all.forEach((el, i) => things.children[i] !== el && things.insertBefore(el, things.children[i] ?? null));
    signed();
  };
  /** Where somebody has signed, nobody has to be asked any more. */
  let lines: { box: Box; el: HTMLElement }[] = [];
  const signed = () => {
    for (const { box, el } of lines) el.classList.toggle('done', here().some((p) => p.what === 'Signature' && p.x < box.x + box.w && p.x + p.w > box.x && p.y < box.y + box.h && p.y + p.h > box.y));
  };

  /* What somebody puts on it ------------------------------------------------------------------ */

  function choose(it: Put | null): void {
    chosen = it;
    for (const p of puts) p.el.classList.toggle('chosen', p === it);
    options.hidden = !it;
    hint.hidden = !!it;
    if (!it) return;
    ink.value = it.ink;
    every.box.checked = it.page === null;
    every.el.hidden = !paper || paper.doc.numPages < 2;
  }

  /** The middle of what somebody sees of the page right now. */
  const middle = () => {
    const [at, on] = [stage.getBoundingClientRect(), sheet.getBoundingClientRect()];
    const [top, bottom] = [Math.max(at.top, 60), Math.min(at.bottom, on.bottom, innerHeight)];
    return { x: (at.left + stage.clientWidth / 2 - on.left) / one(), y: ((bottom - top > 60 ? (top + bottom) / 2 : at.top + Math.min(at.height, on.height) / 2) - on.top) / one() };
  };
  const inside = (p: Put) => {
    if (!view) return;
    p.x = Math.min(view.width - p.w / 2, Math.max(-p.w / 2, p.x));
    p.y = Math.min(view.height - p.h / 2, Math.max(-p.h / 2, p.y));
  };

  function grow(p: Put, by: number): void {
    const [w, high] = [p.w, p.h];
    if (p.it.sort === 'words') p.it.size = Math.min(96, Math.max(5, p.it.size * by));
    else {
      by = Math.min(Math.max(by, 6 / Math.min(p.w, p.h)), (view?.width ?? 600) / p.w);
      p.w *= by;
      p.h *= by;
      // It grows out of its middle.
      p.x -= (p.w - w) / 2;
      p.y -= (p.h - high) / 2;
    }
    p.fit();
  }

  function put(it: Put['it'], what: Put['what'], box: Partial<Box>): Put {
    const grip = h('button', { type: 'button', class: 'hold', 'aria-label': `Move it: ${what.toLowerCase()}` });
    const corner = h('button', { type: 'button', class: 'corner', 'aria-label': `Make it larger or smaller: ${what.toLowerCase()}` });
    const p: Put = { it, what, page, ink: my.ink, x: 0, y: 0, w: 0, h: 0, ...box, el: h('div', { class: 'mark', role: 'group', 'aria-label': what }), fit() {
      if (p.it.sort === 'words') {
        const { w, h: high } = measure(p.it.text || ' ', p.it.size);
        [p.w, p.h] = [Math.max(w + p.it.size * 0.4, p.it.size * 2), high];
        writing!.style.fontSize = `calc(${p.it.size} * var(--one))`;
        writing!.style.color = INKS[p.ink].css;
      } else picture.replaceChildren(shown(p.it, p.ink));
      inside(p);
      p.el.setAttribute('style', at(p));
    } };
    const picture = h('div', { class: 'picture' });
    const writing = it.sort !== 'words' ? null : h('textarea', { value: it.text, rows: 1, wrap: 'off', spellcheck: false, autocomplete: 'off', 'aria-label': 'Text on the page', oninput: () => {
      it.text = writing!.value;
      p.fit();
      ready();
    } });
    p.el.append(writing ?? picture, grip, corner);
    const place = () => {
      inside(p);
      p.el.setAttribute('style', at(p));
      signed();
    };
    p.el.addEventListener('focusin', () => chosen !== p && choose(p));
    p.el.addEventListener('pointerdown', (e) => {
      choose(p);
      if (e.button || e.target === writing) return;
      e.preventDefault();
      (e.target === corner ? corner : grip).focus({ preventScroll: true });
      const [sx, sy, { x, y, w, h: high }] = [e.clientX, e.clientY, p];
      const from = p.it.sort === 'words' ? p.it.size : 0;
      const sizing = e.target === corner;
      p.el.setPointerCapture(e.pointerId);
      const on = (e: PointerEvent) => {
        const [dx, dy] = [(e.clientX - sx) / one(), (e.clientY - sy) / one()];
        if (!sizing) [p.x, p.y] = [x + dx, y + dy];
        else {
          const by = Math.max(0.05, Math.max((w + dx) / w, (high + dy) / high));
          if (p.it.sort === 'words') {
            p.it.size = Math.min(96, Math.max(5, from * by));
            return p.fit();
          }
          const least = Math.max(by, 6 / Math.min(w, high));
          [p.w, p.h] = [w * least, high * least];
        }
        place();
      };
      const off = () => {
        p.el.removeEventListener('pointermove', on);
        p.el.removeEventListener('pointerup', off);
        p.el.removeEventListener('pointercancel', off);
      };
      p.el.addEventListener('pointermove', on);
      p.el.addEventListener('pointerup', off);
      p.el.addEventListener('pointercancel', off);
    });
    p.el.addEventListener('keydown', (e) => {
      if (e.target === writing) return;
      if (e.key === 'Delete' || e.key === 'Backspace') return e.preventDefault(), remove(p);
      const by = e.shiftKey ? 10 : 1;
      const way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
      if (!way) return;
      e.preventDefault();
      if (e.target === corner) return grow(p, 1 + (way[0]! + way[1]!) * 0.02);
      p.x += way[0]!;
      p.y += way[1]!;
      place();
    });
    p.fit();
    if (box.x === undefined) {
      const { x, y } = middle();
      // A second one does not hide the first.
      const near = puts.filter((o) => o.page === page && o.what === what).length;
      [p.x, p.y] = [x - p.w / 2 + near * 8, y - p.h / 2 + near * 10];
      p.fit();
    }
    puts.push(p);
    marks();
    choose(p);
    (writing ?? grip).focus({ preventScroll: true });
    ready();
    return p;
  }

  function remove(p: Put): void {
    puts = puts.filter((o) => o !== p);
    marks();
    choose(null);
    ready();
    adds.signature.focus({ preventScroll: true });
  }

  const text = (words: string, box: Partial<Box> = {}) => put({ sort: 'words', text: words, size: 11 }, 'Text', box);
  const small = (it: Drawing, what: 'Tick' | 'Cross') => put({ sort: 'drawing', ...it }, what, { w: 11, h: 11 });

  /** Puts the signature on the page, or asks for one first. */
  function sign(on: Dotted | null = null, fresh = false): void {
    line = on;
    if (!signature) return asks(true);
    const { w, h: high } = signature;
    const to = on?.box ?? { x: 0, y: 0, w: Math.min(150, (view?.width ?? 600) * 0.4), h: 52 };
    const scale = Math.min(to.w / w, to.h / high);
    const it = put(signature, 'Signature', { w: w * scale, h: high * scale, ...(on ? { x: to.x + (to.w - w * scale) / 2, y: to.y + (to.h - high * scale) / 2 } : {}) });
    line = null;
    other.hidden = false;
    // On a phone the page is somewhere below by now.
    if (fresh) it.el.scrollIntoView({ block: 'center', behavior: calmly() ? 'auto' : 'smooth' });
  }

  const adds = {
    signature: key('Sign', () => sign(), true),
    text: key('Text', () => void text(''), true),
    date: key('Date', () => void text(new Date().toLocaleDateString()), true),
    tick: key('✓', () => void small(TICK, 'Tick'), true),
    cross: key('✗', () => void small(CROSS, 'Cross'), true),
  };
  adds.tick.ariaLabel = 'Tick';
  adds.cross.ariaLabel = 'Cross';
  const other = key('Another signature', () => (line = null, asks(true)), true);

  const ink = choice<Name>('Ink', [['black', 'Black'], ['blue', 'Blue']], my.ink, (v) => {
    my.ink = v;
    if (!chosen) return;
    chosen.ink = v;
    chosen.fit();
  });
  const every = tick('On every page', false, (on) => chosen && (chosen.page = on ? null : page));
  const smaller = key('Smaller', () => chosen && grow(chosen, 1 / 1.12), true);
  const larger = key('Larger', () => chosen && grow(chosen, 1.12), true);
  const options = h('div', { class: 'row chips', role: 'group', 'aria-label': 'What is chosen' }, ink.el, smaller, larger, key('Take it away', () => chosen && remove(chosen), true), every.el);
  const hint = h('p', { class: 'source' }, 'Drag things to where they belong, or use the arrow keys.', h('span', { class: 'by-mouse' }, ' A double click on the page writes there.'));

  /* Making a signature ------------------------------------------------------------------------ */

  let bits: Bit[] = [];
  const pad = h('canvas', { class: 'pad', role: 'img', 'aria-label': 'Paper to sign on, with a finger, a pen or a mouse' });
  const pen = new Pen(3.2);
  const wipe = () => {
    bits = [];
    pad.width = Math.round(pad.clientWidth * devicePixelRatio);
    pad.height = Math.round(pad.clientHeight * devicePixelRatio);
    clear.disabled = use.disabled = true;
  };
  const scribble = (more: Bit[]) => {
    if (!more.length) return;
    bits.push(...more);
    const g = pad.getContext('2d')!;
    g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    g.lineCap = 'round';
    g.strokeStyle = INKS[my.ink].css;
    for (const [x, y, x2, y2, wide] of more) {
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2, y2);
      g.stroke();
    }
    clear.disabled = use.disabled = false;
  };
  const dot = (e: PointerEvent) => {
    const { left, top } = pad.getBoundingClientRect();
    return { x: e.clientX - left, y: e.clientY - top, at: e.timeStamp, press: e.pointerType === 'pen' && e.pressure ? e.pressure : undefined };
  };
  pad.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    pen.down(dot(e));
    const on = (e: PointerEvent) => {
      // The hand is faster than the screen. Browsers keep what was in between.
      const all = e.getCoalescedEvents?.() ?? [];
      for (const it of all.length ? all : [e]) scribble(pen.move(dot(it)));
    };
    const off = () => {
      scribble(pen.up());
      pad.removeEventListener('pointermove', on);
      pad.removeEventListener('pointerup', off);
      pad.removeEventListener('pointercancel', off);
    };
    pad.addEventListener('pointermove', on);
    pad.addEventListener('pointerup', off);
    pad.addEventListener('pointercancel', off);
  });
  const clear = key('Start again', wipe, true);

  type How = 'draw' | 'type' | 'photo';
  const how = choice<How>('How', [['draw', 'Draw it'], ['type', 'Type it'], ['photo', 'From a picture']], 'draw', () => asks(false));
  const typed = h('input', { autocomplete: 'off', spellcheck: false, class: 'by-hand', oninput: () => (use.disabled = !typed.value.trim()) });
  const typing = field('Your name', typed);
  let photo: Ink | null = null;
  const got = h('div', { class: 'got', 'aria-live': 'polite' });
  const picture = drop('Choose a picture', { accept: PICTURES, many: false, anywhere: false, more: 'A photo of your signature on white paper. I leave out the paper.', take: ([file]) => void (async () => {
    photo = null;
    use.disabled = true;
    fill(got, 'Looking at it…');
    try {
      const it = await openPicture(file!);
      const scale = Math.min(1, 1400 / Math.max(it.width, it.height));
      const canvas = draw(it.el, it.width * scale, it.height * scale);
      close(it);
      photo = lift(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      if (!photo) throw new Plainly('I do not see any ink on this. Dark ink on white paper works best.');
      fill(got, shown({ sort: 'ink', ...photo }, my.ink));
      use.disabled = false;
    } catch (e) {
      fill(got, h('p', { class: 'problem' }, told(e)));
    }
  })() });
  const remember = tick('Remember it in this browser', !!kept.it, () => {});
  const warn = h('small', null, 'Whoever uses this browser can sign with it then.');
  const use = key('Put it on the page', () => {
    const drawn = how.value === 'draw' ? drawing(bits) : null;
    const it: Signature | null = drawn ? { sort: 'drawing', ...drawn } : how.value === 'type' ? { sort: 'ink', ...trim(inked(typed.value.trim(), 40, '"EB Garamond", Garamond, serif', 4)) } : photo ? { sort: 'ink', ...photo } : null;
    if (!it) return;
    signature = it;
    kept.it = remember.box.checked ? pack(it) : null;
    maker.hidden = true;
    sign(line, true);
  });
  const maker = h('div', { class: 'stack tight making', role: 'group', 'aria-label': 'Your signature', hidden: true },
    how.el, h('div', { class: 'stack tight' }, pad, h('div', { class: 'row' }, clear)), typing, h('div', { class: 'stack tight' }, picture, got),
    h('div', { class: 'stack' }, remember.el, warn),
    h('div', { class: 'row' }, use, key('Never mind', () => {
      maker.hidden = true;
      adds.signature.focus();
    }, true)));

  /** Asks for a signature. */
  function asks(fresh: boolean): void {
    maker.hidden = false;
    const it = how.value;
    pad.parentElement!.hidden = it !== 'draw';
    typing.hidden = it !== 'type';
    picture.parentElement!.hidden = it !== 'photo';
    if (it === 'draw') wipe();
    use.disabled = it === 'type' ? !typed.value.trim() : it === 'draw' || !photo;
    if (it === 'type') typed.focus();
    if (!fresh) return;
    maker.scrollIntoView({ block: 'nearest' });
    if (it !== 'type') how.el.querySelector<HTMLInputElement>('input:checked')!.focus({ preventScroll: true });
  }

  /* Bringing a file, and taking it away again -------------------------------------------------- */

  const name = h('input', { autocomplete: 'off', spellcheck: false, oninput: () => (named = !!name.value.trim()) });
  const says = h('p', { 'aria-live': 'polite' });
  const go = h('button', { type: 'submit', class: 'key large' }, 'Save it');
  const progress = bar();
  const out = h('div', { 'aria-live': 'polite' });
  const next = h('div', { class: 'row next' }, another);
  const table = h('div', { class: 'stack' },
    h('div', { class: 'row chips', role: 'group', 'aria-label': 'Put on the page' }, adds.signature, adds.text, adds.date, adds.tick, adds.cross, other),
    maker,
    h('div', { class: 'desk' }, h('div', { class: 'above' }, options, hint), stage, h('div', { class: 'row under' }, pager, h('div', { class: 'row' }, less, more))),
    h('form', { class: 'stack', onsubmit: (e: SubmitEvent) => (e.preventDefault(), void finish()) }, says, h('div', { class: 'row naming' }, field('Name', name), go)),
  );
  const work = h('div', { class: 'stack', hidden: true }, table, progress.el, out, next);

  function ready(): void {
    if (!paper) return;
    fill(out);
    go.disabled = working || !(paper.form.changed || puts.length);
    if (!named) name.value = `${stem(paper.name)} ${puts.some((p) => p.what === 'Signature') ? 'signed' : 'filled in'}`;
    const drawn = puts.some((p) => p.what === 'Signature');
    const kids: Kid = [
      go.disabled ? 'Fill in what there is to fill in, or put something on the page.' : puts.length ? 'What you have put on it becomes part of the page.' : 'What you have filled in can still be changed afterwards.',
      drawn && ' The signature is a drawing of yours, the way it is on paper. It is not a digital one, which proves with a certificate who has signed.',
      paper.locked && (puts.length ? ' The password, or whatever protects the file, gets lost, because I have to write it anew.' : ' It stays protected the way it is.'),
      paper.sealed && ' There is a digital signature in it already. Everybody will be able to see that something has changed since then.',
      paper.sums && ' This form works something out by itself in other programs. It does not do that here, so look at the sums.',
    ];
    fill(says, kids);
  }

  function take(files: File[]): void {
    const file = files.find((f) => !f.type.startsWith('image/')) ?? files[0];
    if (file) void bring(file);
  }
  async function bring(file: File): Promise<void> {
    fill(note, 'Opening it…');
    try {
      const kind = await look(file);
      if (kind.sort === 'picture') return fill(note, h('p', null, `${file.name} is a picture. `, carry('pdf', [file], 'Another tool turns it into a PDF.')));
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
      const { info } = (await doc.getMetadata().catch(() => ({ info: {} }))) as { info: { IsXFAPresent?: boolean; IsAcroFormPresent?: boolean; IsSignaturesPresent?: boolean; EncryptFilterName?: string | null } };
      if (info.IsXFAPresent && !info.IsAcroFormPresent) throw new Plainly(`${file.name} is a kind of form that only works in Adobe's own reader.`);
      void paper?.doc.loadingTask.destroy();
      const sums = await doc.getCalculationOrderIds().catch(() => null);
      // Whoever is quick puts something on it before all of it is there.
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      paper = { name: file.name, data, ...opened, form: new Form(doc, ready), locked: !!(opened.password || info.EncryptFilterName), sealed: !!info.IsSignaturesPresent && !!(await doc.getSignatures().catch(() => null))?.length, sums: !!sums?.length };
      fill(note);
      puts = [];
      named = false;
      zoom = 1;
      zone.hidden = true;
      work.hidden = false;
      other.hidden = !signature;
      pager.hidden = doc.numPages < 2;
      ready();
      view = first;
      lay();
      stage.scrollTo(0, 0);
      await show(0);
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

  /** Every one of them, on the pages where it belongs, the way the page itself counts. */
  async function placed(doc: PDFDocumentProxy): Promise<Mark[]> {
    const all: Mark[] = [];
    const views = new Map<number, PageViewport>();
    for (const p of puts) {
      if (p.it.sort === 'words' && !p.it.text.trim()) continue;
      const { look, w, h: high } = looks(p);
      for (const n of p.page === null ? Array.from({ length: doc.numPages }, (_, i) => i) : [p.page]) {
        const view = views.get(n) ?? (await doc.getPage(n + 1)).getViewport({ scale: 1 });
        views.set(n, view);
        // Not every page has to be as large as the one that somebody has put it on.
        const [x, y] = [Math.min(p.x, view.width - w / 2), Math.min(p.y, view.height - high / 2)];
        const to = (x: number, y: number) => view.convertToPdfPoint(x, y) as [number, number];
        all.push({ page: n, look, corners: [to(x, y + high), to(x + w, y + high), to(x, y)] });
      }
    }
    return all;
  }

  async function finish(): Promise<void> {
    if (!paper || working || go.disabled) return;
    const { doc, form, password } = paper;
    working = go.disabled = table.inert = next.inert = true;
    fill(out);
    progress.go('Writing it down…');
    try {
      const open = await opens!;
      let data = form.changed ? await doc.saveDocument() : paper.data;
      const marks = await placed(doc);
      let lock = password;
      if (marks.length) {
        const again = await open(data, password);
        const { pdf, anew } = await tidy(data, again);
        data = await press(pdf, marks);
        void again.loadingTask.destroy();
        if (anew) lock = undefined;
      }
      // I would rather look at it than promise something.
      const check = await open(data, lock).catch(() => null);
      if (check?.numPages !== doc.numPages) throw new Plainly('Something went wrong: I cannot read what came out.');
      void check.loadingTask.destroy();
      // The pen writes first.
      if (tell({ write: true })) await new Promise((r) => setTimeout(r, 1050));
      fill(out, saved(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `${safe(name.value, 'Signed')}.pdf`, many(doc.numPages, 'page')));
    } catch (e) {
      fill(out, h('p', { class: 'problem' }, told(e)));
    }
    working = go.disabled = table.inert = next.inert = false;
    progress.stop();
  }

  new ResizeObserver(() => {
    if (work.hidden || !view) return;
    lay();
    print();
  }).observe(stage);
  fill(body, zone, note, work);
  choose(null);
  return { take };
}

/** What goes into the file for it, and how large it is there. */
function looks({ it, ink, w, h: high }: Put): { look: Look; w: number; h: number } {
  const { colour } = INKS[ink];
  if (it.sort !== 'words') return { look: { colour, ...it }, w, h: high };
  const { text, size } = it;
  if (!ordinary(text)) {
    const drawn = inked(text, size, LETTERS, SHARP);
    return { look: { colour, sort: 'ink', ...drawn }, w: drawn.w / SHARP, h: drawn.h / SHARP };
  }
  const { base, lines } = measure(text, size);
  return { look: { colour, sort: 'words', w, h: high, lines, size, lead: size * LEAD, base }, w, h: high };
}

/** Cuts away the paper around it. */
function trim({ w, h: high, mask }: Ink): Ink {
  let [left, top, right, bottom] = [w, high, 0, 0];
  mask.forEach((v, i) => {
    if (v < 20) return;
    const [x, y] = [i % w, Math.floor(i / w)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
  });
  if (right <= left) return { w, h: high, mask };
  const cut = new Uint8Array((right - left) * (bottom - top));
  for (let y = top; y < bottom; y++) cut.set(mask.subarray(y * w + left, y * w + right), (y - top) * (right - left));
  return { w: right - left, h: bottom - top, mask: cut };
}
