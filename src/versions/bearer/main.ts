import { Lathe, rgb, type Band, type RGB } from './lathe';
import { flower, frame, rosette, waves } from './rosette';

const $ = <T extends Element>(q: string, root: ParentNode = document) => root.querySelector<T>(q)!;
const all = <T extends Element>(q: string, root: ParentNode = document) => [...root.querySelectorAll<T>(q)];

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const page = document.documentElement;
const lathe = new Lathe();
const scale = Math.min(2, Math.max(1, devicePixelRatio));

/* Inks --------------------------------------------------------------------------------------- */

const split = (a: string, b: string, c: string): [RGB, RGB, RGB] => [rgb(a), rgb(b), rgb(c)];
const INKS: Record<string, [RGB, RGB, RGB]> = {
  money: split('#0a6b4c', '#1d8a5c', '#6f8a1c'),
  learning: split('#1b559c', '#3a6fc0', '#6a4fb0'),
  tools: split('#b34a14', '#cc6a1a', '#a83252'),
  ai: split('#6a2f94', '#97359a', '#c23a72'),
  systems: split('#9a2740', '#b8434a', '#7a4a94'),
};

/* The sheet ---------------------------------------------------------------------------------- */

const paper = $<HTMLCanvasElement>('.paper canvas');
const sheet = $<HTMLElement>('.certificate');
const face = $<HTMLCanvasElement>('canvas', sheet);
const engraver = new Lathe(face);
const seal = $<HTMLElement>('.seal');

let ground: Band[] = [];
let engraving: Band[] = [];
let size = { width: 0, height: 0 };
let view = { width: 0, height: 0 };

function cut(): void {
  view = { width: innerWidth, height: Math.max(innerHeight, page.clientHeight) };
  ground = [waves(view.width, view.height)];
  size = { width: sheet.clientWidth, height: sheet.clientHeight };
  const radius = seal.offsetWidth / 2;
  const small = size.width < 700;
  const inset = small ? 17 : 28;
  const reach = small ? 9 : 16;
  const edge = inset + reach * 1.25 + 4;
  // On a phone the rosette sets behind the name, so that nothing runs into the signature.
  const panel = $<HTMLElement>('.panel');
  const floor = small ? panel.offsetTop + panel.offsetHeight / 2 : size.height - edge;
  const box: Band['box'] = [edge, edge, size.width - edge * 2, floor - edge];
  engraving = [
    ...rosette(seal.offsetLeft + radius, seal.offsetTop + radius, radius).map((b) => ({ ...b, box })),
    ...frame(size.width, size.height, inset, reach),
    // A flower behind each figure one, if there is room beside the rosette.
    ...all<HTMLElement>('.one').flatMap((one) =>
      one.offsetWidth ? flower('one share', ...middle(one), Math.min(118, seal.offsetLeft * 0.33), INKS.learning!) : [],
    ),
  ];
}

/** The middle of something on the certificate, whatever is holding it there. */
function middle(el: HTMLElement): [number, number] {
  const a = el.getBoundingClientRect();
  const b = sheet.getBoundingClientRect();
  return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2];
}

interface Note {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  bands: Band[];
  width: number;
  height: number;
  drawn: boolean;
}
const notes: Note[] = all<HTMLElement>('.note[data-name]').map((el) => ({
  el,
  canvas: $<HTMLCanvasElement>('canvas', el),
  bands: [],
  width: 0,
  height: 0,
  drawn: false,
}));

function print(note: Note, tilt: number): void {
  const { el, canvas } = note;
  if (note.width !== el.clientWidth || note.height !== el.clientHeight) {
    note.width = el.clientWidth;
    note.height = el.clientHeight;
    const ink = INKS[el.classList[1]!]!;
    note.bands = [
      waves(note.width, note.height, ink, 5, 0.3),
      ...flower(el.dataset.name!, note.width * 0.735, note.height * 0.5, note.height * 0.47, ink),
    ];
  }
  lathe.draw(canvas, note.bands, { width: note.width, height: note.height, scale, tilt, uv: lit });
  note.drawn = true;
}

/* Tilt: the pointer on a desk, scrolling on a phone ------------------------------------------- */

const inks = all<HTMLElement>('.shift');
let lit = false;
let grown = still ? 1 : 0;
let tilt = 0;
let lean = 0;
let dirty = true;
let onScreen = true;
let running = false;
let last = 0;

const fine = matchMedia('(hover: hover)').matches;
if (fine) {
  addEventListener('pointermove', (e) => {
    lean = (e.clientX / innerWidth) * 2 - 1 + (e.clientY / innerHeight - 0.5) * 0.6;
    wake();
  });
}
addEventListener(
  'scroll',
  () => {
    if (!fine) lean = Math.sin(scrollY / 260);
    wake();
  },
  { passive: true },
);

function wake(): void {
  dirty = true;
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}

function tick(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const growing = grown < 1;
  if (growing) grown = Math.min(1, grown + dt / 3.4);
  const before = tilt;
  tilt += (lean - tilt) * (still ? 1 : 1 - Math.exp(-dt * 5));
  const moving = Math.abs(tilt - before) > 0.0004;
  if (dirty || growing || moving) {
    // Set on the few things that use it. On the root, every element on the page would have to be restyled.
    for (const ink of inks) ink.style.setProperty('--tilt', tilt.toFixed(4));
    const sway = still ? 0 : tilt;
    lathe.draw(paper, ground, { ...view, scale: 1, tilt: sway * 2 + scrollY / 500, uv: lit });
    if (onScreen || growing) engraver.draw(face, engraving, { ...size, scale, tilt: sway, grown: ease(grown), uv: lit });
    dirty = false;
  }
  if (growing || moving) requestAnimationFrame(tick);
  else running = false;
}
const ease = (t: number) => 1 - (1 - t) ** 1.7;

new IntersectionObserver(([entry]) => {
  onScreen = entry!.isIntersecting;
  if (onScreen) wake();
}).observe(sheet);

const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const note = notes.find((n) => n.el === e.target)!;
      note.el.dataset.near = String(e.isIntersecting);
      if (e.isIntersecting && !note.drawn) print(note, 0);
    }
  },
  { rootMargin: '300px' },
);
notes.forEach((n) => seen.observe(n.el));

// Hovering a note sets its flower turning.
for (const note of notes) {
  let over = false;
  let t = 0;
  const turn = () => {
    if (!over) return;
    t += 0.022;
    print(note, t);
    requestAnimationFrame(turn);
  };
  const start = () => {
    if (over || still) return;
    over = true;
    turn();
  };
  const stop = () => (over = false);
  note.el.addEventListener('pointerenter', start);
  note.el.addEventListener('focus', start);
  note.el.addEventListener('pointerleave', stop);
  note.el.addEventListener('blur', stop);
}

/* The lamp ------------------------------------------------------------------------------------ */

const torch = $<HTMLButtonElement>('.torch');

const pool = $<HTMLElement>('.lamp');
function shine(x: number, y: number): void {
  pool.style.setProperty('--lx', `${x}px`);
  pool.style.setProperty('--ly', `${y}px`);
}
shine(innerWidth / 2, innerHeight * 0.45);
addEventListener('pointermove', (e) => shine(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => shine(e.clientX, e.clientY));

function setLamp(on: boolean): void {
  lit = on;
  page.classList.toggle('uv', on);
  torch.setAttribute('aria-pressed', String(on));
  all('.checks [data-do=lamp]').forEach((b) => (b.textContent = on ? 'Switch it off' : 'Switch on the lamp'));
  for (const note of notes) {
    note.drawn = false;
    if (note.el.dataset.near === 'true') print(note, 0);
  }
  wake();
}

async function lamp(): Promise<void> {
  if (lit || still) return setLamp(!lit);
  // An old tube never comes on first time.
  for (const [on, ms] of [[true, 60], [false, 90], [true, 40], [false, 160]] as const) {
    page.classList.toggle('uv', on);
    await new Promise((r) => setTimeout(r, ms));
  }
  setLamp(true);
}
addEventListener('keydown', (e) => e.key === 'Escape' && lit && setLamp(false));

/* Coupons ------------------------------------------------------------------------------------- */

const coupons = all<HTMLButtonElement>('.coupon');
const clipAll = $<HTMLButtonElement>('[data-do=clip]');

const SCISSORS =
  '<svg class="scissors" viewBox="-40 -24 80 48" aria-hidden="true">' +
  '<g><path d="M36 -3 0 1-8 3" /><circle cx="-18" cy="9" r="8" /></g>' +
  '<g><path d="M36 3 0-1-8-3" /><circle cx="-18" cy="-9" r="8" /></g></svg>';

async function clip(coupon: HTMLButtonElement, quick = false): Promise<void> {
  if (coupon.disabled) return;
  coupon.disabled = true;
  const cell = coupon.parentElement!;
  if (!still) {
    cell.classList.add('cutting');
    if (!quick) {
      coupon.insertAdjacentHTML('beforebegin', SCISSORS);
      const blades = $<SVGElement>('.scissors', cell);
      const w = cell.clientWidth;
      const h = cell.clientHeight;
      const at = (x: number, y: number, turn: number, offset: number) => ({
        transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`,
        offset,
      });
      const turnAt = w / (w + h);
      await blades.animate([at(-10, 0, 0, 0), at(w, 0, 0, turnAt - 0.02), at(w, 6, 90, turnAt + 0.02), at(w, h + 10, 90, 1)], {
        duration: 900,
        easing: 'linear',
      }).finished;
      blades.remove();
    }
    const drift = (Math.random() - 0.5) * 120;
    await coupon.animate(
      [
        { transform: 'none', easing: 'ease-out' },
        { transform: 'translate(-6px, 10px) rotate(-3deg)', offset: 0.22, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: `translate(${drift}px, ${innerHeight}px) rotate(${drift / 4 + 14}deg)` },
      ],
      { duration: 1000 },
    ).finished;
    cell.classList.remove('cutting');
  }
  coupon.hidden = true;
  if (!quick) $<HTMLElement>('article', cell).focus({ preventScroll: true });
  relabel();
}

function relabel(): void {
  clipAll.textContent = coupons.every((c) => c.hidden) ? 'Put them back' : 'Clip them all';
}

function clipThem(): void {
  if (coupons.every((c) => c.hidden)) {
    coupons.forEach((c, i) => {
      c.hidden = c.disabled = false;
      if (!still) c.animate([{ opacity: 0, transform: 'scale(1.1) rotate(2deg)' }, {}], { duration: 260, delay: i * 50, fill: 'backwards' });
    });
    relabel();
    return;
  }
  coupons.filter((c) => !c.hidden).forEach((c, i) => setTimeout(() => void clip(c, true), still ? 0 : i * 90));
}
coupons.forEach((c) => c.addEventListener('click', () => void clip(c)));

/* Wiring -------------------------------------------------------------------------------------- */

document.addEventListener('click', (e) => {
  const what = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
  if (what === 'lamp') void lamp();
  if (what === 'clip') clipThem();
});

/** One pattern, shared by every coupon. */
function pattern(): void {
  const tile = document.createElement('canvas');
  const box = { width: 460, height: 460, scale };
  const bands = [waves(460, 460, undefined, 5, 0.34), ...flower('coupon', 230, 240, 200, INKS.learning!).map((b) => ({ ...b, strength: 0.13 }))];
  lathe.draw(tile, bands, box);
  tile.toBlob((blob) => {
    if (blob) $<HTMLElement>('.coupons ol').style.setProperty('--pattern', `url(${URL.createObjectURL(blob)})`);
  });
}

cut();
pattern();
new ResizeObserver(() => {
  cut();
  notes.forEach((n) => n.el.dataset.near === 'true' && print(n, 0));
  wake();
}).observe(sheet);
page.classList.add('ready');
wake();
