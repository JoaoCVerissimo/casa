import type { Desk, Hand } from '../desk';
import { calmly, choice, field as labelled, fill, h, key, tick } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { facts, type Facts } from '../kit/facts';
import { saved } from '../kit/files';
import { fit, GRIPS, inside, largest, mirrored, move, pull, reshape, turned, whole, type Box, type Field, type Grip } from '../kit/frame';
import { keep } from '../../casa/keep';
import { KINDS, stem } from '../kit/kind';
import { lost, STILL } from '../kit/lost';
import type { KindId } from '../kit/magick';
import { plain, read } from '../../lib/numbers';
import { close, draw, open, PICTURES, raw, type Opened } from '../kit/picture';
import { Plainly, told } from '../../lib/plainly';
import { magick } from '../kit/workers';
import type { CropNews } from '../things/crop';

const SHAPES = { free: null, same: null, square: 1, portrait: 4 / 5, photo: 3 / 2, film: 16 / 9 };
type Shape = keyof typeof SHAPES;
type To = 'jpeg' | 'png' | 'webp';

const SIDES: Record<string, string> = { '-1,-1': 'Upper left corner', '0,-1': 'Upper side', '1,-1': 'Upper right corner', '1,0': 'Right side', '1,1': 'Lower right corner', '0,1': 'Lower side', '-1,1': 'Lower left corner', '-1,0': 'Left side' };

export function mount({ body, tell }: Desk<CropNews>): Hand {
  const my = keep('crop', { shape: 'free' as Shape, upright: false, round: false });
  let pic: Opened | null = null;
  /** What it is made of, and so what a PNG or a JPEG has no room for. */
  let about: Facts;
  /** The picture, no larger than it is on the screen. */
  let small: HTMLCanvasElement | null = null;
  let [mirror, turns, angle] = [false, 0, 0];
  let box: Box = { x: 0, y: 0, w: 1, h: 1 };
  /** The box somebody wanted before they straightened the picture. */
  let wish = box;
  /** Screen pixels for every pixel of the picture. */
  let scale = 1;

  const zone = drop('Choose a picture', { accept: PICTURES, many: false, take });
  const note = h('p', { 'aria-live': 'polite' });
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const grips = GRIPS.map((g) => h('button', { type: 'button', class: 'grip', 'data-grip': g.join(), 'aria-label': SIDES[g.join()] }));
  const frame = h('div', { class: 'frame', tabIndex: 0, role: 'group' }, h('i', { class: 'thirds' }), grips);
  const hole = h('i');
  const view = h('div', { class: 'board' }, canvas, h('div', { class: 'shade' }, hole), frame);
  const stage = h('div', { class: 'stage' }, view);

  const shape = choice<Shape>('Shape', [['free', 'Free'], ['same', 'As it is'], ['square', '1 : 1'], ['portrait', '4 : 5'], ['photo', '3 : 2'], ['film', '16 : 9']], my.shape, (v) => {
    my.shape = v;
    my.upright = v === 'portrait';
    form();
  }, true);
  const flip = key('Turn the frame', () => ((my.upright = !my.upright), form()), true);
  const round = tick('Round', my.round, (on) => {
    my.round = on;
    if (on && to.value === 'jpeg') to.value = 'png';
    show();
  });
  const level = h('input', { type: 'range', min: '-15', max: '15', step: '0.1', value: '0', class: 'level', 'aria-label': 'Straighten, in degrees' });
  const degrees = h('output', null, '0°');
  const wide = h('input', { inputMode: 'numeric', autocomplete: 'off' });
  const high = h('input', { inputMode: 'numeric', autocomplete: 'off' });
  const resize = tick('Resize it afterwards', false, (on) => ((final.parentElement!.hidden = !on), on && ((final.value = wide.value), final.select())));
  const final = h('input', { inputMode: 'numeric', autocomplete: 'off' });
  const to = choice<To>('Save it as', [['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']], 'jpeg', () => show(), true);
  const nowhere = tick('Leave out where it was taken', true, () => show());
  const honest = h('p', { class: 'source' });
  const go = key('Cut', () => void cut());
  go.classList.add('large');
  const out = h('div', { 'aria-live': 'polite' });
  const other = drop('Take another one', { accept: PICTURES, many: false, take });
  other.className = 'drop slim';
  const work = h('div', { class: 'cutting' },
    h('div', { class: 'stack' }, stage,
      h('div', { class: 'row turning' },
        h('div', { class: 'field' }, h('div', { class: 'ends' }, h('small', null, 'Straighten'), degrees), level),
        h('div', { class: 'row chips' }, key('Turn left', () => turn(3), true), key('Turn right', () => turn(1), true), key('Mirror', flop, true))),
    ),
    h('div', { class: 'stack' },
      shape.el, h('div', { class: 'row chips' }, flip, round.el),
      h('div', { class: 'row two' }, labelled('Width', wide), labelled('Height', high)),
      h('div', null, resize.el, labelled('Final width', final)),
      to.el, nowhere.el, honest, go,
    ),
  );
  final.parentElement!.hidden = true;

  /** Whether it says where it was taken. */
  const knows = () => !nowhere.el.hidden;
  const field = (): Field => (turns % 2 ? { w: pic!.height, h: pic!.width, angle } : { w: pic!.width, h: pic!.height, angle });
  const ratio = (): number | null => {
    if (my.shape === 'free') return null;
    const { w, h } = field();
    const r = my.shape === 'same' ? w / h : SHAPES[my.shape]!;
    return my.shape !== 'same' && my.upright === r > 1 ? 1 / r : r;
  };

  async function take(files: File[]): Promise<void> {
    const file = files[0];
    if (!file) return;
    fill(note, 'Opening…');
    try {
      const it = await open(file, (why) => fill(note, why));
      const b = new Uint8Array(await file.arrayBuffer());
      const { placed } = await import('../kit/tags');
      nowhere.el.hidden = !(await placed(b));
      nowhere.box.checked = true;
      about = { ...facts(b, it.kind), width: it.width, height: it.height };
      if (pic) close(pic);
      pic = it;
      fill(note);
      // What does the cutting takes a moment to arrive. Better now than later.
      magick.warm();
    } catch (e) {
      fill(note, h('span', { class: 'problem' }, told(e)));
      return;
    }
    [mirror, turns, angle] = [false, 0, 0];
    level.value = '0';
    const { id } = pic.kind;
    to.value = my.round ? 'png' : id === 'png' || id === 'webp' ? id : ['svg', 'gif', 'bmp', 'ico', 'qoi'].includes(id) ? 'png' : 'jpeg';
    resize.box.checked = false;
    final.parentElement!.hidden = true;
    fill(out);
    zone.hidden = true;
    work.hidden = other.hidden = false;
    small = null;
    box = wish = largest(field(), ratio() ?? pic.width / pic.height);
    measure();
    tell({ picture: { it: pic.el, w: pic.el.naturalWidth || pic.width, h: pic.el.naturalHeight || pic.height } });
  }

  /** Finds out how large the picture can be on the screen. */
  function measure(): void {
    if (!pic || !stage.clientWidth) return;
    const { w, h } = field();
    const room = { w: stage.clientWidth, h: Math.max(240, Math.min(innerHeight * 0.68, 760)) };
    scale = Math.min(room.w / w, room.h / h, 24);
    view.style.width = `${w * scale}px`;
    view.style.height = `${h * scale}px`;
    paint();
    show();
  }

  function paint(): void {
    const { w, h } = field();
    const sharp = Math.min(2, devicePixelRatio);
    const [cw, ch] = [Math.round(w * scale * sharp), Math.round(h * scale * sharp)];
    const k = Math.min(1, scale * sharp);
    if (!small || small.width < pic!.width * k * 0.98) small = draw(pic!.el, pic!.width * k, pic!.height * k);
    if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
    const g = canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cw, ch);
    g.translate(cw / 2, ch / 2);
    g.rotate((angle * Math.PI) / 180);
    g.rotate((turns * Math.PI) / 2);
    if (mirror) g.scale(-1, 1);
    // A tiny picture is shown the way it is: in squares.
    g.imageSmoothingEnabled = scale < 3;
    const [pw, ph] = [pic!.width * scale * sharp, pic!.height * scale * sharp];
    g.drawImage(small, -pw / 2, -ph / 2, pw, ph);
  }

  function show(): void {
    if (!pic) return;
    const it = whole(box, field());
    for (const el of [frame, hole]) Object.assign(el.style, { left: `${box.x * scale}px`, top: `${box.y * scale}px`, width: `${box.w * scale}px`, height: `${box.h * scale}px` });
    hole.classList.toggle('round', my.round);
    frame.setAttribute('aria-label', `The piece to keep: ${it.w} by ${it.h} pixels, ${it.x} from the left and ${it.y} from the top. The arrow keys move it.`);
    if (document.activeElement !== wide) wide.value = String(it.w);
    if (document.activeElement !== high) high.value = String(it.h);
    degrees.textContent = `${angle > 0 ? '+' : ''}${plain(angle, 1)}°`;
    flip.hidden = my.shape === 'free' || my.shape === 'same' || my.shape === 'square';
    const loses = lost(pic.kind, about, false, { to: to.value, exact: true, still: true, nowhere: knows() && nowhere.box.checked });
    fill(honest,
      loses.length ? loses.join(' ') : 'Nothing gets lost.',
      to.value === 'webp' ? ' It is smaller than a PNG. A few old programs cannot open it.' : null,
      my.round && to.value === 'jpeg' ? ' Around the circle it turns white.' : null);
  }

  /** Another shape for the frame. */
  function form(): void {
    if (!pic) return;
    const r = ratio();
    if (r) box = my.shape === 'same' ? largest(field(), r) : reshape(box, r, field());
    wish = box;
    show();
  }

  /** Lets the picture swing into place. */
  function swing(from: string): void {
    if (calmly()) return;
    stage.classList.add('swinging');
    view.animate([{ transform: from }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.25,.5,1)' }).onfinish = () => stage.classList.remove('swinging');
  }

  function turn(by: 1 | 3): void {
    const before = scale;
    for (let i = 0; i < by; i++) {
      box = turned(box, field());
      turns = (turns + 1) % 4;
    }
    if (my.shape !== 'free' && my.shape !== 'same') my.upright = !my.upright;
    wish = box;
    measure();
    swing(`rotate(${by === 1 ? -90 : 90}deg) scale(${before / scale})`);
  }

  function flop(): void {
    box = mirrored(box, field());
    mirror = !mirror;
    turns = (4 - turns) % 4;
    angle = angle && -angle;
    level.value = String(angle);
    wish = box;
    paint();
    show();
    swing('scaleX(-1)');
  }

  level.addEventListener('input', () => {
    angle = Number(level.value);
    // The middle is easy to miss.
    if (Math.abs(angle) < 0.25) angle = 0;
    box = fit(wish, field());
    stage.classList.add('levelling');
    paint();
    show();
  });
  level.addEventListener('change', () => stage.classList.remove('levelling'));
  level.addEventListener('dblclick', () => {
    level.value = '0';
    level.dispatchEvent(new Event('input'));
    stage.classList.remove('levelling');
  });

  /* Pulling and pushing ------------------------------------------------------------------------ */

  const least = () => Math.min(12 / scale, box.w, box.h);
  view.addEventListener('pointerdown', (e) => {
    if (e.button || !pic) return;
    const target = e.target as HTMLElement;
    const grip = target.dataset.grip?.split(',').map(Number) as Grip | undefined;
    const from = box;
    const at = view.getBoundingClientRect();
    const start = { x: (e.clientX - at.left) / scale, y: (e.clientY - at.top) / scale };
    const inFrame = !!grip || frame.contains(target);
    view.setPointerCapture(e.pointerId);
    stage.classList.add('busy');
    const on = (e: PointerEvent) => {
      const [dx, dy] = [(e.clientX - at.left) / scale - start.x, (e.clientY - at.top) / scale - start.y];
      if (grip) box = pull(from, grip, dx, dy, field(), ratio(), least());
      else if (inFrame) box = move(from, dx, dy, field());
      else if (Math.hypot(dx, dy) * scale > 6) {
        // Outside of the frame somebody draws a new one.
        const r = ratio();
        const w = r ? Math.max(Math.abs(dx), Math.abs(dy) * r) : Math.abs(dx);
        const h = r ? w / r : Math.abs(dy);
        const next = { x: dx < 0 ? start.x - w : start.x, y: dy < 0 ? start.y - h : start.y, w, h };
        if (Math.min(w, h) * scale > 12 && inside(next, field())) box = next;
      }
      wish = box;
      show();
    };
    const off = () => {
      stage.classList.remove('busy');
      view.removeEventListener('pointermove', on);
      view.removeEventListener('pointerup', off);
      view.removeEventListener('pointercancel', off);
    };
    view.addEventListener('pointermove', on);
    view.addEventListener('pointerup', off);
    view.addEventListener('pointercancel', off);
  });
  frame.addEventListener('keydown', (e) => {
    const by = e.shiftKey ? 10 : 1;
    const [dx, dy] = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    const grip = (e.target as HTMLElement).dataset.grip?.split(',').map(Number) as Grip | undefined;
    box = grip ? pull(whole(box, field()), grip, dx, dy, field(), ratio()) : move(whole(box, field()), dx, dy, field());
    wish = box;
    show();
  });

  /** Somebody typed how large they want it. */
  function typed(which: 'w' | 'h', text: string): void {
    const n = Math.round(read(text) ?? 0);
    const f = field();
    if (n > 0) {
      const r = ratio();
      let [w, h] = which === 'w' ? [Math.min(n, f.w), r ? n / r : box.h] : [r ? n * r : box.w, Math.min(n, f.h)];
      const s = Math.min(1, f.w / w, f.h / h);
      [w, h] = [w * s, h * s];
      const next = { w, h, x: Math.min(f.w - w, Math.max(0, box.x + (box.w - w) / 2)), y: Math.min(f.h - h, Math.max(0, box.y + (box.h - h) / 2)) };
      box = wish = inside(next, f) ? next : fit(next, f);
    }
    const it = whole(box, f);
    wide.value = String(it.w);
    high.value = String(it.h);
    show();
  }
  wide.addEventListener('change', () => typed('w', wide.value));
  high.addEventListener('change', () => typed('h', high.value));

  async function cut(): Promise<void> {
    if (!pic) return;
    const it = pic;
    go.disabled = true;
    go.textContent = 'Cutting…';
    fill(out);
    const moves = tell({ cut: true });
    const blade = new Promise((r) => setTimeout(r, moves ? 300 : 0));
    try {
      const piece = whole(box, field());
      const w = resize.box.checked ? Math.round(read(final.value) ?? 0) : 0;
      const size = w > 0 && w !== piece.w ? ([Math.min(w, 12_000), Math.max(1, Math.round((Math.min(w, 12_000) * piece.h) / piece.w))] as [number, number]) : undefined;
      let source = await raw(it.file, it.kind);
      if (it.kind.id === 'svg') {
        // A drawing becomes pixels first.
        const drawn = await new Promise<Blob>((done) => draw(it.el, it.width, it.height).toBlob((b) => done(b!)));
        source = { bytes: new Uint8Array(await drawn.arrayBuffer()), kind: 'png', name: 'drawing.png' };
      }
      const kind = KINDS[to.value];
      const gone = knows() && nowhere.box.checked;
      const data = await magick.do('cut', [source, { mirror, turns, angle, ...piece, size, round: my.round }, { to: to.value as KindId, exact: to.value !== 'jpeg', quality: 95, nowhere: nowhere.box.checked }]);
      if (gone && (await (await import('../kit/tags')).placed(data))) throw new Plainly(STILL);
      const file = new Blob([data], { type: kind.mime });
      await blade;
      const [fw, fh] = size ?? [piece.w, piece.h];
      fill(out, saved(file, `${stem(it.file.name)} cut.${kind.ends[0]}`, `${plain(fw)} × ${plain(fh)}${gone ? ', without the place' : ''}`));
      // The piece stays on the board.
      const el = new Image();
      el.src = URL.createObjectURL(file);
      await el.decode();
      tell({ picture: { it: el, w: el.naturalWidth, h: el.naturalHeight } });
      URL.revokeObjectURL(el.src);
    } catch (e) {
      fill(out, h('p', { class: 'problem' }, told(e)));
    }
    go.disabled = false;
    go.textContent = 'Cut';
  }

  new ResizeObserver(() => measure()).observe(stage);
  work.hidden = other.hidden = true;
  fill(body, zone, note, work, out, other);
  return { take };
}
