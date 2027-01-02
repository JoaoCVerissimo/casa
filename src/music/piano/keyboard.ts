import { h } from '../../casa/dom';
import { hub } from './hub';
import { BLACK, black, keyAt, placeOf, said, short, whites, written, type Names } from './notes.ts';

/** What is written on the keys. */
export interface Labels {
  names: Names | null;
  /** What to press on the keyboard of the computer. */
  typed(key: number): string | undefined;
}

/**
 * Some of the keys, large enough for fingers, on the sheet. It can be played with as many fingers as a screen can feel,
 * with a mouse, and with the arrows and Enter.
 */
export class Keyboard {
  readonly el: HTMLElement;
  private keys = new Map<number, HTMLButtonElement>();
  private first: number;
  private many: number;
  private quiet: () => void;

  constructor(from: number, to: number, label: string, labels: Labels) {
    this.first = whites(from);
    this.many = whites(to) - this.first + 1;
    const all = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const share = (v: number) => `${((v / this.many) * 100).toFixed(3)}%`;
    for (const key of all) {
      const { from, wide } = placeOf(key);
      const it = written(key);
      const name = labels.names && !black(key) ? short(it, labels.names) : '';
      this.keys.set(key, h('button', {
        type: 'button', class: black(key) ? 'black' : 'white', tabIndex: -1, 'data-key': String(key),
        'aria-label': `${said(it, labels.names ?? 'letters')} ${it.octave}`,
        style: `left: ${share(from - this.first)}; width: ${share(wide)}${black(key) ? `; height: ${BLACK.long * 100}%` : ''}`,
      }, h('i', { 'aria-hidden': 'true' }), h('span', { 'aria-hidden': 'true' }, labels.typed(key) ? h('kbd', null, labels.typed(key)!) : null, name)));
    }
    // The black ones lie on top of the others.
    const sorted = [...this.keys.entries()].sort(([a], [b]) => Number(black(a)) - Number(black(b)) || a - b).map(([, el]) => el);
    this.el = h('div', { class: 'keys', role: 'group', 'aria-label': label }, sorted);
    (this.keys.get(60) ?? this.keys.get(from))!.tabIndex = 0;
    this.fingers();
    this.typing(all);
    this.quiet = hub.listen((key, it) => {
      if (key < 0) return this.want();
      const el = this.keys.get(key);
      el?.classList.toggle('down', !!it);
      if (el) el.dataset.by = it?.from ?? '';
    });
    for (const key of hub.down.keys()) this.keys.get(key)?.classList.add('down');
    this.want();
  }
  close(): void {
    this.quiet();
  }
  has(key: number): boolean {
    return this.keys.has(key);
  }
  /** Which finger goes on which of the wanted keys. */
  hint(fingers: ReadonlyMap<number, number | undefined>): void {
    for (const [key, el] of this.keys) el.querySelector('i')!.textContent = String(fingers.get(key) ?? '');
  }
  private want(): void {
    for (const [key, el] of this.keys) el.classList.toggle('next', hub.wanted.includes(key));
  }

  private under(e: PointerEvent): { key: number; strength: number } | null {
    const r = this.el.getBoundingClientRect();
    const down = (e.clientY - r.top) / r.height;
    const across = (e.clientX - r.left) / r.width;
    if (across < 0 || across >= 1 || down < -0.15 || down > 1.15) return null;
    const key = keyAt(this.first + across * this.many, Math.max(0, down));
    // Near the end of a key it is easier to press it hard, as on a real one.
    return key === null || !this.keys.has(key) ? null : { key, strength: 0.42 + 0.4 * Math.min(1, Math.max(0, black(key) ? down / BLACK.long : down)) };
  }
  private fingers(): void {
    const { el } = this;
    const held = new Map<number, number>();
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const it = this.under(e);
      // Otherwise the key would be marked as if somebody had come there with the arrows.
      e.preventDefault();
      if (!it) return;
      el.setPointerCapture(e.pointerId);
      held.set(e.pointerId, it.key);
      hub.press(it.key, it.strength, 'hand', e.timeStamp);
    });
    el.addEventListener('pointermove', (e) => {
      const was = held.get(e.pointerId);
      if (was === undefined) return;
      const it = this.under(e);
      if (!it || it.key === was) return;
      // Somebody runs a finger over all of them.
      hub.release(was);
      held.set(e.pointerId, it.key);
      hub.press(it.key, it.strength, 'hand', e.timeStamp);
    });
    for (const over of ['pointerup', 'pointercancel'] as const) el.addEventListener(over, (e) => {
      const was = held.get(e.pointerId);
      held.delete(e.pointerId);
      if (was !== undefined && ![...held.values()].includes(was)) hub.release(was);
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private typing(all: number[]): void {
    const { el } = this;
    const keyOf = (e: Event) => Number((e.target as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key ?? NaN);
    el.addEventListener('keydown', (e) => {
      const key = keyOf(e);
      const to = e.key === 'ArrowRight' ? key + 1 : e.key === 'ArrowLeft' ? key - 1 : e.key === 'Home' ? all[0]! : e.key === 'End' ? all.at(-1)! : null;
      const next = to === null ? undefined : this.keys.get(to);
      if (next) {
        this.keys.get(key)!.tabIndex = -1;
        next.tabIndex = 0;
        next.focus();
      }
      if (to !== null || e.key === 'Enter') e.preventDefault();
      if (e.key === 'Enter' && !e.repeat) hub.press(key, 0.65, 'hand', e.timeStamp);
    });
    el.addEventListener('keyup', (e) => e.key === 'Enter' && hub.release(keyOf(e)));
    el.addEventListener('focusout', (e) => hub.down.get(keyOf(e))?.from === 'hand' && hub.release(keyOf(e)));
    // A screen reader only clicks, and never lets go.
    el.addEventListener('click', (e) => {
      const key = keyOf(e);
      if (e.detail || !this.keys.has(key)) return;
      hub.press(key, 0.65, 'hand', e.timeStamp);
      setTimeout(() => hub.release(key), 500);
    });
  }
}
