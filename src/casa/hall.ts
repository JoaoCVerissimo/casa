import * as THREE from 'three';
import { aside, type Stand } from './pose';
import { spared, type Rect } from './rect';
import type { Room } from './room';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;

/** The page's side of a room: a link on top of everything that can be touched, and sometimes words at the bottom. */
export class Hall {
  readonly spots = new Map<string, HTMLElement>();
  readonly clock: HTMLButtonElement | null;
  /** How much of the window belongs to the words, in pixels. */
  low = 0;
  /** How far up from the bottom they reach. On a phone that lies on its side, that is further: there they lie on top of the picture. */
  private high = 0;
  private pan: HTMLElement;
  /** Where somebody has been standing, from -1 to 1, in a window that was so wide. */
  private stood = 0;
  private wide = 0;
  private lead: HTMLElement | null;

  /** `held` says whether a place has the focus because somebody went there with the keyboard. */
  constructor(readonly root: HTMLElement, moved: () => void, reach: (id: string, on: boolean) => void, held: (spot: HTMLElement) => boolean) {
    this.pan = $('.pan', root);
    this.lead = root.querySelector('.lead');
    this.clock = root.querySelector('.clock');
    this.pan.addEventListener('scroll', () => {
      // When the window has just changed, that is not somebody who walks.
      if (this.pan.clientWidth === this.wide) this.stood = this.walk;
      moved();
    }, { passive: true });
    for (const spot of root.querySelectorAll<HTMLElement>('[data-spot]')) this.spots.set(spot.dataset.spot!, spot);
    for (const a of root.querySelectorAll<HTMLElement>('[data-spot], [data-to]')) {
      const id = a.dataset.spot ?? a.dataset.to!;
      a.addEventListener('pointerenter', () => reach(id, true));
      a.addEventListener('pointerleave', () => reach(id, false));
      // Whoever steps back with a mouse ends up on a link as well, but is not reaching for anything.
      a.addEventListener('focus', () => held(a) && reach(id, true));
      a.addEventListener('blur', () => reach(id, false));
    }
  }

  /** How far to the side it has been scrolled, from -1 to 1. */
  get walk(): number {
    const most = this.pan.scrollWidth - this.pan.clientWidth;
    return most > 0 ? (this.pan.scrollLeft / most) * 2 - 1 : 0;
  }

  resize(stand: Stand, width: number, height: number): void {
    this.told.clear();
    this.labels.clear();
    this.low = this.lead?.offsetHeight ?? 0;
    this.high = this.low - Math.min(0, this.lead?.querySelector('nav')?.offsetTop ?? 0);
    const walk = aside(stand, width, height, this.low);
    const inner = this.pan.firstElementChild as HTMLElement;
    // Nobody can scroll by half a pixel. So there is an even number of them, or the first picture would not be from the very middle.
    inner.style.width = walk > 0.3 ? `${width + Math.round(walk * 31) * 2}px` : '100%';
    // Whoever turns their phone around still stands in the same spot. At first, that is the middle.
    this.wide = this.pan.clientWidth;
    this.pan.scrollLeft = ((this.stood + 1) / 2) * (this.pan.scrollWidth - this.wide);
  }

  /** Scrolls until something is in view, for whoever comes back from it. */
  show(x: number, stand: Stand, width: number, height: number): void {
    const walk = aside(stand, width, height, this.low);
    if (walk < 0.3) return;
    const to = Math.min(1, Math.max(-1, (x - stand.x) / walk));
    this.pan.scrollLeft = ((to + 1) / 2) * (this.pan.scrollWidth - this.pan.clientWidth);
  }

  private corner = new THREE.Vector3();
  /** What the page heard last about every link. Most of them never move. */
  private told = new Map<HTMLElement, string>();
  /** How large their labels are. */
  private labels = new Map<HTMLElement, [wide: number, high: number]>();

  private labelOf(el: HTMLElement): [wide: number, high: number] {
    let it = this.labels.get(el);
    if (!it) {
      const { offsetWidth, offsetHeight } = $('.label', el);
      this.labels.set(el, (it = [offsetWidth, offsetHeight]));
    }
    return it;
  }

  /** Keeps the links on top of what they stand for. */
  point(room: Room, camera: THREE.Camera, width: number, height: number): void {
    const all = new Map<HTMLElement, Rect>();
    const find = (el: HTMLElement, box: THREE.Box3) => {
      let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < 8; i++) {
        this.corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        const x = ((this.corner.x + 1) / 2) * width;
        const y = ((1 - this.corner.y) / 2) * height;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
      }
      all.set(el, { x: left, y: top, w: right - left, h: bottom - top });
    };
    for (const t of room.things) {
      const spot = this.spots.get(t.id);
      if (spot) find(spot, t.handle);
    }
    if (this.clock && room.clock) find(this.clock, room.clock.box);

    const half = (v: number) => Math.round(v * 2) / 2;
    for (const [el, it] of all) {
      const [x, y, w, h] = [it.x + it.w / 2, it.y + it.h / 2, it.w, it.h].map(half) as [number, number, number, number];
      const less = spared(it, all.values()).map(half);
      const news = `${x} ${y} ${w} ${h} ${less}`;
      if (this.told.get(el) === news) continue;
      this.told.set(el, news);
      // The label goes below the thing and in its middle, unless that is outside of the window, or where the words are.
      const [wide, high] = this.labelOf(el);
      const shift = x + w / 2 < 0 || x - w / 2 > width ? 0 : Math.max(wide / 2 + 10, Math.min(width - wide / 2 - 10, x)) - x;
      const away = Math.max(24, h / 2 + 7) + 6 + high + 8;
      el.classList.toggle('over', el.dataset.over === undefined ? y + away > height - this.high : y > away);
      el.style.transform = `translate(${x}px, ${y}px)`;
      // Where two of them overlap, the smaller one is on top. Nobody would find it under the other one, like the television in front of a door.
      el.style.zIndex = String(Math.max(1, Math.round(9999 - Math.sqrt(w * h))));
      el.style.setProperty('--w', `${w}px`);
      el.style.setProperty('--h', `${h}px`);
      el.style.setProperty('--aside', `${shift.toFixed(1)}px`);
      // Next to it there is some more room for a finger, but not where something else is.
      if (less.some(Boolean)) el.style.setProperty('--spared', `inset(${less.map((v) => `${v}px`).join(' ')})`);
      else el.style.removeProperty('--spared');
    }
  }
}
