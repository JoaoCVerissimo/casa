import { follow as out, h } from '../../casa/dom';
import type { Rgb } from '../../casa/light';
import { Patience } from '../../casa/patience';
import { dated } from '../../lib/written';
import { testCard } from './card';
import { empty, pages, type Key, type Page } from './pages';
import { BLACK, COLS, CYAN, develop, GREEN, HEIGHT, RED, ROWS, Sheet, WHITE, WIDTH, YELLOW, type Cell, type Target } from './sheet';
import { Tube, type Beam } from './tube';

const LABELS = [RED, GREEN, YELLOW, CYAN];
const COLOURS = ['red', 'green', 'yellow', 'blue'];
const CROPS = [[0, 1], [0, 0.52], [0.48, 0.52]] as const;
const TYPED: Record<string, string> = {
  r: 'red', g: 'green', y: 'yellow', b: 'blue', h: 'hold', s: 'size', m: 'mix', i: 'index', p: 'power',
  ArrowRight: 'next', ArrowLeft: 'last', ArrowDown: 'down', ArrowUp: 'up', Backspace: 'back',
};
const numbers = [...pages.keys()].sort((a, b) => a - b);
/** The light of a set with nothing on. */
const HISS: Rgb = [0.13, 0.17, 0.27];

export interface Decoder {
  readonly on: boolean;
  /** The picture, for whoever wants to see it from further away. */
  readonly screen: HTMLCanvasElement;
  /** Switches it on or off, or over. */
  power(to?: boolean): void;
  /** Warms it up a little, without switching it on. */
  tease(to: boolean): void;
  /** Shows the page in the address, or puts the page it was on in the address. */
  tuneIn(): void;
  key(e: KeyboardEvent): void;
  /** Gets the tube going, if it is still cold, and draws what is on it. */
  heat(): void;
}

/**
 * The teletext decoder, with its picture tube and its remote. `watched` says whether anybody is in
 * front of it, and `seen` whether anybody is in the same room at all. `drawn` is told whenever the
 * picture changes: its colour, and how far it is switched on.
 */
export function teletext(root: HTMLElement, still: boolean, watched: () => boolean, seen: () => boolean, drawn: (glow: Rgb, power: number) => void): Decoder {
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const all = <T extends HTMLElement>(q: string) => [...root.querySelectorAll<T>(q)];
  const glass = $<HTMLCanvasElement>('.glass');
  const heard = $('.heard');
  const tube = new Tube(glass);
  const image = new ImageData(WIDTH, HEIGHT);

  /* What the set is doing ----------------------------------------------------------------------- */

  let on = false;
  let page: Page = pages.get(100)!;
  let part = 0;
  /** Digits typed so far. */
  let typed = '';
  /** The number going by at the top while a page is looked for. */
  let passing: number | null = null;
  let held = false;
  let revealed = false;
  let size: 0 | 1 | 2 = 0;
  let mix = false;
  let lit = true;
  let over: Target | null = null;
  let wrong = false;

  let shown: Cell[] = [];
  let teased = false;
  const beam = { fade: 0, power: 0, snow: 0, hiss: 0 };
  const crop = (): Beam['crop'] => CROPS[size];

  /* Drawing ------------------------------------------------------------------------------------- */

  /** The coloured keys as they are now. On a page read in steps, red and green walk through its parts first. */
  function colours(): Key[] {
    if (!page.steps) return page.keys;
    const now = [...page.keys];
    if (part > 0) now[0] = { label: 'Back', go: 'part:-1' };
    if (part < page.sheets.length - 1) now[1] = { label: 'More', go: 'part:1' };
    return now;
  }

  /** The page, plus the two rows the decoder adds itself: the header and the coloured keys. */
  function compose(): Cell[] {
    const own = new Sheet();
    const bare = page.overPicture && passing === null && !typed;
    if (!bare) {
      const now = new Date();
      const day = dated(now, { weekday: 'short', day: '2-digit', month: 'short' }).replace(',', '');
      const looking = passing !== null;
      own.put(0, 0, typed ? `P${typed.padEnd(3, '-')}` : held ? 'HOLD' : `P${looking ? wanted : page.number}`, WHITE);
      own.put(0, 8, 'TELEJOÃO', looking ? GREEN : YELLOW);
      own.put(0, 17, String(passing ?? page.number), looking ? GREEN : WHITE);
      own.put(0, 21, day.slice(0, 10), WHITE);
      own.put(0, 32, dated(now, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:(\d\d)$/, '/$1'), YELLOW);
      colours().forEach((k, i) => own.put(24, i * 10, k.label, LABELS[i], { go: `key:${i}` }));
    }
    if (wrong) own.put(23, 1, 'Not that one. Try another', RED, { flash: !still });
    const sheet = page.sheets[part]!;
    const cells = sheet.cells.map((c, i) => {
      const row = Math.floor(i / COLS);
      return row === 0 || row === 24 || (row === 23 && wrong) ? own.cells[i]! : c;
    });
    if (page.sheets.length > 1 && !page.overPicture) {
      [...`${part + 1}/${page.sheets.length}`].forEach((ch, i) => {
        const at = COLS + 36 + i;
        const under = cells[at]!;
        cells[at] = { ...under, ch, blocks: -1, fg: [GREEN, YELLOW, CYAN, WHITE].includes(under.bg) ? BLACK : WHITE };
      });
    }
    return cells;
  }

  /** The average of the picture, which is the light it throws into the room. */
  let glow: Rgb = [0, 0, 0];
  function light(): void {
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < image.data.length; i += 4 * 37) {
      for (let k = 0; k < 3; k++) sum[k]! += (image.data[i + k]! / 255) ** 2.2;
      n++;
    }
    glow = sum.map((v) => v / n) as Rgb;
  }

  let stale = true;
  let frame = 0;
  let before = 0;
  const patience = new Patience(0.05);

  /** Asks for the page to be drawn again. */
  function redraw(): void {
    stale = true;
    // Until somebody touches it, it is only a dark piece of glass.
    if (!frame && (tube.warm || on || teased)) frame = requestAnimationFrame(tick);
  }

  function heat(): void {
    if (!tube.warm) tick(performance.now());
  }

  function tick(t: number): void {
    const dt = patience.counts(before ? (t - before) / 1000 : 0.016) * 1000;
    before = t;
    frame = 0;
    tube.heat();
    if (stale) {
      stale = false;
      shown = compose();
      const picture = mix || page.overPicture ? testCard((glass.clientWidth / glass.clientHeight) * (HEIGHT / WIDTH), new Date()) : null;
      develop(shown, { lit, revealed, picture, level: page.overPicture ? 1 : 0.42, over }, image);
      tube.show(image);
      light();
    }
    const toward = (value: number, goal: number, ms: number) =>
      still ? goal : value < goal ? Math.min(goal, value + dt / ms) : Math.max(goal, value - dt / ms);
    beam.fade = toward(beam.fade, 0, 260);
    beam.snow = toward(beam.snow, 0, 420);
    beam.power = toward(beam.power, on ? 1 : 0, on ? 900 : 420);
    beam.hiss = toward(beam.hiss, teased && !on ? 0.7 : 0, on ? 90 : 420);
    tube.draw({ ...beam, spill: mix || page.overPicture ? 1 : 0, crop: crop() });
    drawn(beam.hiss > 0 && !on ? HISS : glow, Math.max(beam.power, beam.hiss));
    if (beam.fade > 0 || beam.snow > 0 || beam.hiss > 0 || (teased && !on && !still) || beam.power !== (on ? 1 : 0)) frame = requestAnimationFrame(tick);
    else before = 0;
  }

  /* Finding a page ------------------------------------------------------------------------------ */

  let wanted = 100;
  let search = 0;

  /**
   * Pages used to be broadcast one after another, round and round, and the set waited for yours to
   * come by. The numbers rolling past at the top are the ones it let go.
   */
  function tune(number: number, remember = true): void {
    clearInterval(search);
    typed = '';
    wrong = false;
    wanted = number;
    const found = pages.get(number);
    const arrive = () => {
      clearInterval(search);
      passing = null;
      open(found ?? empty(number), remember);
    };
    if (still) return arrive();
    const from = numbers.findIndex((n) => n >= page.number);
    const to = numbers.findIndex((n) => n >= number);
    const whole = found ? (to - from + numbers.length) % numbers.length || numbers.length : numbers.length;
    const steps = Math.min(whole, found ? 20 : 34);
    let step = 0;
    const pass = () => {
      if (step >= steps) return arrive();
      passing = numbers[(from + 1 + Math.floor((step * whole) / steps)) % numbers.length]!;
      step++;
      redraw();
    };
    search = window.setInterval(pass, 32);
    pass();
  }

  function open(next: Page, remember = true): void {
    tube.leave();
    beam.fade = still ? 0 : 1;
    beam.snow = still ? 0 : 1;
    page = next;
    part = 0;
    held = false;
    revealed = false;
    size = 0;
    over = null;
    if (remember) history.pushState(null, '', `${location.pathname}${location.search}#${next.number}`);
    label();
    read();
    schedule();
    redraw();
  }

  let turning = 0;
  /** Pages in parts turn by themselves, unless somebody is holding them, or nobody is there to read them. */
  function schedule(): void {
    clearTimeout(turning);
    if (page.sheets.length < 2 || page.steps || held || still || !on) return;
    turning = window.setTimeout(() => (seen() ? turn(1) : schedule()), page.overPicture ? 3400 : 14000);
  }
  function turn(by: number): void {
    if (page.sheets.length < 2) return;
    tube.leave();
    beam.fade = still || page.overPicture ? 0 : 1;
    part = (part + by + page.sheets.length) % page.sheets.length;
    over = null;
    label();
    read();
    schedule();
    redraw();
  }

  /* The same page in words ---------------------------------------------------------------------- */

  function read(): void {
    heard.replaceChildren(
      ...page.sheets[part]!.said
        .filter((s) => !s.secret || revealed)
        .map(({ tag, text, go }) => {
          const el = document.createElement(tag === 'li' ? 'p' : tag);
          if (go === undefined) {
            el.textContent = text;
            return el;
          }
          const a = document.createElement('a');
          a.textContent = text;
          a.href = typeof go === 'number' ? `#${go}` : go;
          el.append(a);
          return el;
        }),
    );
  }

  const keys = Object.fromEntries(all('[data-key]').map((b) => [b.dataset.key!, b]));

  function label(): void {
    COLOURS.forEach((c, i) => {
      const k = colours()[i];
      keys[c]!.setAttribute('aria-label', k ? `${c}: ${k.label}` : `${c}: nothing here`);
    });
    keys.hold!.setAttribute('aria-pressed', String(held));
    keys.mix!.setAttribute('aria-pressed', String(mix));
    keys.reveal!.setAttribute('aria-pressed', String(revealed));
    keys.size!.setAttribute('aria-pressed', String(size > 0));
    for (const b of all('[data-key=power]')) b.setAttribute('aria-pressed', String(on));
    root.classList.toggle('on', on);
  }

  /* Buttons ------------------------------------------------------------------------------------- */

  function follow(go: Target): void {
    if (typeof go === 'number') tune(go);
    else if (go.startsWith('key:')) press(COLOURS[Number(go.slice(4))]!);
    else if (go.startsWith('part:')) turn(Number(go.slice(5)));
    else out(h('a', { href: go }));
  }

  function power(to = !on): void {
    if (to === on) return;
    on = to;
    if (on) {
      schedule();
      read();
    } else {
      clearInterval(search);
      clearTimeout(turning);
      passing = null;
      heard.replaceChildren();
    }
    label();
    redraw();
  }

  function press(k: string): void {
    if (k === 'power' || !on) return power();
    if (/^\d$/.test(k)) {
      if (!typed && !/[1-8]/.test(k)) return;
      clearInterval(search);
      passing = null;
      typed += k;
      if (typed.length === 3) return tune(Number(typed));
      return redraw();
    }
    const colour = COLOURS.indexOf(k);
    if (colour >= 0) {
      const target = colours()[colour];
      if (!target) return;
      if (target.go !== null) return follow(target.go);
      wrong = true;
      heard.append(Object.assign(document.createElement('p'), { textContent: 'Not that one. Try another.' }));
      return redraw();
    }
    if (k === 'back') typed = typed.slice(0, -1);
    if (k === 'index') return tune(100);
    if (k === 'next') return tune(numbers.find((n) => n > page.number) ?? numbers[0]!);
    if (k === 'last') return tune(numbers.findLast((n) => n < page.number) ?? numbers[numbers.length - 1]!);
    if (k === 'down') return turn(1);
    if (k === 'up') return turn(-1);
    if (k === 'reveal') {
      revealed = !revealed;
      read();
    }
    if (k === 'size') size = ((size + 1) % 3) as 0 | 1 | 2;
    if (k === 'mix') mix = !mix;
    if (k === 'hold') {
      held = !held;
      schedule();
    }
    label();
    redraw();
  }

  function touch(k: string): void {
    const b = keys[k];
    if (b) {
      b.classList.add('down');
      setTimeout(() => b.classList.remove('down'), 130);
    }
    press(k);
  }
  for (const b of all('[data-key]')) b.addEventListener('click', () => press(b.dataset.key!));

  function key(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const free = document.activeElement === document.body || document.activeElement === null || document.activeElement!.matches('[tabindex="-1"]');
    const k = /^\d$/.test(e.key) ? e.key : e.key === 'Enter' && free ? 'reveal' : TYPED[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k) return;
    if ((k === 'up' || k === 'down') && page.sheets.length < 2) return;
    e.preventDefault();
    touch(k);
  }

  /* Touching the glass -------------------------------------------------------------------------- */

  function under(e: PointerEvent | MouseEvent): Cell | null {
    if (!on) return null;
    const box = glass.getBoundingClientRect();
    // The flat screen has its border outside the picture, the bulging one inside it.
    const rim = tube.plain ? parseFloat(getComputedStyle(glass).paddingLeft) : 0;
    const x = (e.clientX - box.left - rim) / (box.width - rim * 2);
    const y = (e.clientY - box.top - rim) / (box.height - rim * 2);
    const at = Tube.under(x, y, crop(), tube.plain);
    if (!at) return null;
    return shown[Math.min(ROWS - 1, Math.floor(at[1] * ROWS)) * COLS + Math.floor(at[0] * COLS)] ?? null;
  }
  function point(to: Target | null): void {
    if (to === over) return;
    over = to;
    glass.style.cursor = to === null ? '' : 'pointer';
    redraw();
  }
  glass.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && point(under(e)?.go ?? null));
  glass.addEventListener('pointerleave', () => point(null));
  glass.addEventListener('click', (e) => {
    if (!on) return power();
    const go = under(e)?.go;
    if (go !== null && go !== undefined) follow(go);
  });

  /* Time passes --------------------------------------------------------------------------------- */

  setInterval(() => {
    if (!on || !watched() || document.hidden || passing !== null) return;
    redraw();
  }, 1000);
  /** Somebody could see it a moment ago. */
  let there = true;
  setInterval(() => {
    const was = there;
    there = on && seen();
    if (on && !there) return;
    // The clock on it has stopped for as long as nobody was there.
    if (there && !was) redraw();
    if (!on || still || document.hidden || !shown.some((c) => c.flash)) {
      lit = true;
      return;
    }
    lit = !lit;
    redraw();
  }, 520);

  new ResizeObserver(() => {
    tube.measure();
    redraw();
  }).observe(glass);

  const linked = () => {
    const n = Number(location.hash.slice(1));
    return n >= 100 && n < 900 ? n : 100;
  };
  const follows = () => on && watched() && linked() !== page.number && linked() !== wanted && tune(linked(), false);
  addEventListener('popstate', follows);
  addEventListener('hashchange', follows);

  function tuneIn(): void {
    if (!location.hash && page.number !== 100) return history.replaceState(null, '', `${location.pathname}${location.search}#${page.number}`);
    if (linked() === page.number) return;
    clearInterval(search);
    passing = null;
    open(pages.get(linked()) ?? empty(linked()), false);
    wanted = page.number;
  }

  function tease(to: boolean): void {
    if (still || to === teased) return;
    teased = to;
    if (!on) redraw();
  }

  wanted = page.number;
  label();
  redraw();

  return {
    get on() {
      return on;
    },
    screen: glass,
    power,
    tease,
    tuneIn,
    key,
    heat,
  };
}
