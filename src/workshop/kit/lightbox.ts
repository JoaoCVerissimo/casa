import { choice, field, fill, h, key } from '../../casa/dom';
import { layer, type Layer } from './xray';

type View = 'whole' | 'bits' | 'faint';
const COLOURS = ['Red', 'Green', 'Blue', 'How solid'];
const HINTS: Record<View, string> = {
  whole: 'Hold it under the loupe, and every pixel turns into a tile.',
  bits: 'What is left of the colours when everything important is taken away, made bright enough to be seen. In a photo that is noise. Straight edges and sudden changes have no business there.',
  faint: 'Whatever differs a little from what is around it, 24 times as strong. Writing in nearly the same colour turns up here.',
};
/** How wide the loupe is, and how many of its pixels a pixel of the picture gets. */
const [EYE, LARGER] = [176, 8];

/** The pixels of a picture on glass, with a light behind them: one layer at a time, and a loupe for whoever wants to know exactly. */
export function lightBox({ changed, saved }: { changed(canvas: HTMLCanvasElement, fresh: boolean): void; saved(canvas: HTMLCanvasElement, name: string): void }) {
  let px: Uint8Array | null = null;
  let [wide, high] = [0, 0];
  let view: View = 'whole';

  const canvas = h('canvas', { role: 'img' });
  const eye = h('canvas', { class: 'loupe', width: EYE * 2, height: EYE * 2, hidden: true, 'aria-hidden': 'true' });
  const glass = h('div', { class: 'glass' }, canvas, eye);
  const hint = h('p', { class: 'source' });
  const says = h('output');
  const count = h('input', { type: 'range', min: '1', max: '6', value: '1', step: '1', class: 'level plain', oninput: () => show() });
  const many = h('div', { class: 'stack tight' }, field('How many of them', count), says);
  const colours = h('div');
  let colour = choice<string>('Colours', [['all', 'All']], 'all', () => show(), true);
  const views = choice<View>('Show', [['whole', 'As it is'], ['bits', 'Lowest bits'], ['faint', 'Faint differences']], view, (v) => ((view = v), show()), true);

  const now = (): Layer => ({ deep: view === 'bits' ? 8 - Number(count.value) : 0, strong: view === 'faint', ...(colour.value !== 'all' && { only: Number(colour.value) }) });

  /** A part of the picture, smaller if need be. Pixels get left out then, and never mixed: what is in the lowest bits would be gone. */
  function part(x: number, y: number, w: number, hi: number, scale: number): ImageData {
    const [cols, rows] = [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(hi * scale))];
    const out = new Uint8ClampedArray(cols * rows * 4);
    const from = new Uint32Array(px!.buffer, px!.byteOffset, wide * high);
    const to = new Uint32Array(out.buffer);
    for (let r = 0; r < rows; r++) {
      const line = (y + Math.min(hi - 1, Math.floor((r + 0.5) / scale))) * wide + x;
      for (let c = 0; c < cols; c++) to[r * cols + c] = from[line + Math.min(w - 1, Math.floor((c + 0.5) / scale))]!;
    }
    return new ImageData(layer(out, cols, rows, now()), cols, rows);
  }

  function draw(to: HTMLCanvasElement, scale: number): void {
    const it = part(0, 0, wide, high, scale);
    [to.width, to.height] = [it.width, it.height];
    to.getContext('2d')!.putImageData(it, 0, 0);
  }

  function show(fresh = false): void {
    if (!px) return;
    const n = Number(count.value);
    many.hidden = view !== 'bits';
    fill(hint, HINTS[view]);
    fill(says, n === 1 ? 'Only the lowest of 8' : `The lowest ${n} of 8`);
    draw(canvas, Math.min(1, 1280 / wide, 1000 / high));
    canvas.setAttribute('aria-label', `The picture on the light box: ${view === 'whole' ? 'as it is' : view === 'faint' ? 'faint differences' : `its lowest ${n === 1 ? 'bit' : `${n} bits`}`}${colour.value === 'all' ? '' : `, ${COLOURS[Number(colour.value)]!.toLowerCase()} only`}`);
    if (!eye.hidden) look();
    changed(canvas, fresh);
  }

  /** Where the loupe is, in parts of the picture. */
  let [lx, ly] = [0.5, 0.5];
  function look(): void {
    const n = EYE * 2;
    const side = Math.ceil(n / LARGER / 2) + 1;
    const [x, y] = [lx * wide, ly * high];
    // Faint things need to know what is around them.
    const more = view === 'faint' ? 24 : 0;
    const [l, t] = [Math.max(0, Math.floor(x) - side - more), Math.max(0, Math.floor(y) - side - more)];
    const [r, b] = [Math.min(wide, Math.floor(x) + side + more), Math.min(high, Math.floor(y) + side + more)];
    if (r <= l || b <= t) return;
    const it = part(l, t, r - l, b - t, 1);
    const small = h('canvas', { width: it.width, height: it.height });
    small.getContext('2d')!.putImageData(it, 0, 0);
    const g = eye.getContext('2d')!;
    g.fillStyle = '#cdb98f';
    g.fillRect(0, 0, n, n);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, n / 2 - (x - l) * LARGER, n / 2 - (y - t) * LARGER, it.width * LARGER, it.height * LARGER);
  }
  function move(e: PointerEvent): void {
    const box = canvas.getBoundingClientRect();
    [lx, ly] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    eye.hidden = !px || lx < 0 || ly < 0 || lx > 1 || ly > 1;
    if (eye.hidden) return;
    const all = glass.getBoundingClientRect();
    // A finger would cover it.
    const up = e.pointerType === 'mouse' ? 0 : EYE * 0.7;
    eye.style.left = `${e.clientX - all.left}px`;
    eye.style.top = `${e.clientY - all.top - up}px`;
    look();
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', move);
  for (const gone of ['pointerleave', 'pointercancel'] as const) canvas.addEventListener(gone, () => (eye.hidden = true));

  const keep = key('Save what you see', () => {
    const whole = h('canvas');
    draw(whole, 1);
    saved(whole, `${view === 'whole' ? '' : view === 'faint' ? 'faint' : `lowest ${count.value}`}${colour.value === 'all' ? '' : ` ${COLOURS[Number(colour.value)]!.toLowerCase()}`}`.trim() || 'copy');
  }, true);

  const el = h('div', { class: 'cutting' }, glass, h('div', { class: 'stack' }, views.el, many, colours, hint, h('div', null, keep)));
  return {
    el,
    /** Puts a picture on the glass. `clear` is whether some of it may be see-through. */
    put(data: Uint8Array, w: number, hi: number, clear: boolean, start: { view?: View; bits?: number; only?: number } = {}): void {
      px = data;
      [wide, high] = [w, hi];
      views.value = view = start.view ?? 'whole';
      count.value = String(start.bits ?? 1);
      colour = choice<string>('Colours', [['all', 'All'], ...COLOURS.slice(0, clear ? 4 : 3).map((c, i) => [String(i), c] as const)], start.only === undefined ? 'all' : String(start.only), () => show(), true);
      fill(colours, colour.el);
      show(true);
    },
  };
}
