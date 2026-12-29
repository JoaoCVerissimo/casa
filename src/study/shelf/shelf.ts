import * as THREE from 'three';
import { chapters } from '../../data/profile';
import { monthName } from '../../lib/market';
import { onWall, SET_BACK } from '../plan';
import type { Casa } from '../../casa/casa';
import type { Place } from '../../casa/room';
import { Pane } from '../../casa/pane';
import { facing } from '../../casa/pose';
import { Shelf } from './books';
import { arrange, chart, months, region, wide, type Order } from './layout';
import { Reader } from './reader';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string, root: ParentNode) => [...root.querySelectorAll<T>(q)];
const el = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });

/** Half the picture's height, one metre away: a long lens, so that the spines stand straight. */
const LENS = 0.27;
/** Nobody steps back further than this, or they would bump into the chair. In a very tall window the lens gets wider instead. In metres. */
const BACK = 3.4;

export function shelf(casa: Casa, scene: THREE.Scene): Place {
  const root = $('.shelf', document);
  const pane = new Pane(root, () => casa.wake());
  const ledger = $('.months', root);
  const card = $('.card', root);
  const slots = all('.slot', root);
  const books = new Shelf();
  scene.add(books.group);

  /* The view -------------------------------------------------------------------------------- */

  let scale = 600;
  /** A phone on its side. There is no room above the text for what is only wood. */
  let low = false;

  /** Works out how many pixels a metre gets, and lays the buttons over the books to match. */
  function measure(): void {
    const { width, height } = casa;
    const bar = 62;
    const high = region.top - region.bottom + 0.1;
    const long = region.right - region.left;
    low = height < 480;
    // All of it at once, for as long as the spines can be read that way. Otherwise it is a walk along the shelf.
    const least = low ? 340 : 415;
    const all = (width - 40) / long;
    scale = Math.min(1000, Math.max(least, Math.min((height - bar - 10) / high, all < least ? 560 : all)));
    root.classList.toggle('low', low);
    const side = Math.max(20, (width - long * scale) / 2);
    const inner = { w: Math.max(width, long * scale + side * 2), h: Math.max(height, high * scale + bar) };
    pane.size(inner.w, inner.h, side, Math.max(bar, (inner.h - high * scale + bar * 0.4) / 2));
    root.style.setProperty('--s', String(scale));
  }

  /** Metres along the wall, and up, to pixels in the scroller. */
  const x = (along: number) => (along - region.left) * scale;
  const y = (up: number) => (region.top - up) * scale;

  function lay(): void {
    const now = books.arrangement;
    now.standing.forEach((s, i) => {
      const slot = slots[i]!;
      slot.style.setProperty('--x', `${x(s.along)}px`);
      slot.style.setProperty('--y', `${y(s.row.foot + s.high)}px`);
      slot.style.setProperty('--w', `${s.wide * scale}px`);
      slot.style.setProperty('--h', `${s.high * scale}px`);
    });
    const gap = $('.gap', root);
    gap.style.cssText = `--x:${x(now.next.along)}px;--y:${y(now.next.row.foot + now.next.high)}px;--w:${now.next.wide * scale}px;--h:${now.next.high * scale}px`;
    $('.subjects', root).replaceChildren(
      ...now.labels.map((l) => {
        const label = el('span', l.text);
        label.style.cssText = `left:${x(l.along)}px;top:${y(l.row.foot)}px`;
        return label;
      }),
    );
  }

  /* The top shelf --------------------------------------------------------------------------- */

  const data = months.map(({ candle, high }) => ({
    high,
    name: monthName(candle.month),
    numbers: `${candle.close} in the past year, ${candle.volume} that month`,
    /** What was going on, and the volume it belongs to: whichever chapter had started most recently. */
    during: chapters.filter((c) => c.from <= candle.month && (c.to ?? '9999') >= candle.month).map((c) => c.title).join(', '),
    open: (chapters.filter((c) => c.from <= candle.month).at(-1) ?? chapters[0]!).id as string,
  }));

  let held: number | null = null;
  function reach(e: PointerEvent): void {
    const box = ledger.getBoundingClientRect();
    held = books.reach(chart.along + ((e.clientX - box.left) / box.width) * wide);
    const { name, numbers, during, high } = data[held!]!;
    card.replaceChildren(el('b', name), el('span', numbers), ...(during ? [el('i', during)] : []));
    card.hidden = false;
    root.classList.add('held');
    const half = card.offsetWidth / 2 + 8;
    const middle = Math.min(casa.width - half, Math.max(half, e.clientX));
    const over = box.bottom - high * scale - 16;
    const tall = card.offsetHeight;
    card.style.transform = `translate(${middle - half + 8}px, ${Math.max(70, over - tall)}px)`;
    casa.wake();
  }
  function release(): void {
    held = books.reach(null);
    card.hidden = true;
    root.classList.remove('held');
    casa.wake();
  }
  ledger.addEventListener('pointermove', reach);
  ledger.addEventListener('pointerdown', reach);
  ledger.addEventListener('pointerleave', release);
  ledger.addEventListener('pointercancel', release);
  ledger.addEventListener('click', () => {
    if (held === null) return;
    const i = slots.findIndex((s) => s.id === data[held!]!.open);
    release();
    void reader.take(i);
  });

  /* The books ------------------------------------------------------------------------------- */

  const reader = new Reader($<HTMLDialogElement>('.reader', root), slots, casa.still, {
    out(i) {
      books.take(i);
      books.tip(null);
      books.light(null);
      casa.wake();
    },
    next: (i, by) => {
      const { sequence } = books.arrangement;
      const many = sequence.length;
      return sequence[(((sequence.indexOf(i) + by) % many) + many) % many]!;
    },
    show(i) {
      // It has to be in sight before a book can go back to it.
      const s = books.arrangement.standing[i]!;
      const at = pane.left + x(s.along + s.wide / 2);
      const foot = pane.top + y(s.row.foot);
      pane.to(
        at < pane.x + 60 || at > pane.x + casa.width - 60 ? at - casa.width / 2 : pane.x,
        foot > pane.y + casa.height - 20 ? foot - casa.height + 60 : pane.y,
      );
    },
  });

  const point = (i: number | null) => {
    if (reader.busy) return;
    books.tip(i);
    books.light(i);
    casa.wake();
  };
  slots.forEach((slot, i) => {
    const spine = $('.spine', slot);
    slot.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && point(i));
    slot.addEventListener('pointerleave', () => point(null));
    spine.addEventListener('focus', () => spine.matches(':focus-visible') && point(i));
    spine.addEventListener('blur', () => point(null));
    spine.addEventListener('click', () => void reader.take(i));
  });
  all('.read li', root).forEach((li, k) => {
    li.addEventListener('pointerenter', () => point(slots.length + k));
    li.addEventListener('pointerleave', () => point(null));
  });

  const sorts = all<HTMLButtonElement>('[data-sort]', root);
  for (const b of sorts) {
    b.addEventListener('click', () => {
      const by = b.dataset.sort as Order;
      books.arrange(by, casa.still);
      // Tabbing goes from left to right, however they are arranged.
      const list = slots[0]!.parentElement!;
      for (const i of arrange(by).sequence) list.append(slots[i]!);
      list.append($('.gap', root));
      sorts.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      lay();
      casa.wake();
    });
  }

  /* The place ------------------------------------------------------------------------------- */

  const at = (along: number, up: number) => new THREE.Vector3(...onWall(along, up, -SET_BACK));
  /** Somebody came for one of them. */
  const wanted = () => {
    const i = slots.findIndex((s) => `#${s.id}` === location.hash);
    if (i >= 0) void reader.take(i, false);
  };
  addEventListener('hashchange', () => casa.here === 'study/shelf' && !casa.flying && wanted());
  return {
    id: 'study/shelf',
    root,
    handle: new THREE.Box3(at(region.left, region.bottom), at(region.right, region.top - 0.05)),
    pose(width, height) {
      const middle = at(region.left + (pane.x + width / 2 - pane.left) / scale, region.top - (pane.y + height / 2 - pane.top) / scale);
      // By day the shelf is in the shade, and eyes get used to that.
      return { ...facing(middle, 0, scale, Math.max(LENS, height / 2 / scale / BACK), width, height), exposure: 1.32 - casa.light.night * 0.32 };
    },
    reach: (on) => {
      books.reach(on ? chart.along + wide * 0.93 : null);
      if (on) casa.wake();
    },
    approach() {
      if (!location.hash) pane.to(0, low ? 0.2 * scale : 0);
      books.reach(null);
    },
    arrive: wanted,
    leave: () => reader.close(),
    update: (_, dt) => books.update(dt),
    resize() {
      measure();
      lay();
    },
  };
}
