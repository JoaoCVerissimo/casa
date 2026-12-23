import * as THREE from 'three';
import { aside, type Stand } from './pose';
import type { Room } from './room';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;

/** The page's side of a room: a link on top of everything that can be touched, and sometimes words at the bottom. */
export class Hall {
  readonly spots = new Map<string, HTMLElement>();
  readonly clock: HTMLButtonElement | null;
  /** How much of the window belongs to the words, in pixels. */
  low = 0;
  private pan: HTMLElement;
  private lead: HTMLElement | null;

  constructor(readonly root: HTMLElement, moved: () => void, reach: (id: string, on: boolean) => void) {
    this.pan = $('.pan', root);
    this.lead = root.querySelector('.lead');
    this.clock = root.querySelector('.clock');
    this.pan.addEventListener('scroll', moved, { passive: true });
    for (const spot of root.querySelectorAll<HTMLElement>('[data-spot]')) this.spots.set(spot.dataset.spot!, spot);
    for (const a of root.querySelectorAll<HTMLElement>('[data-spot], [data-to]')) {
      const id = a.dataset.spot ?? a.dataset.to!;
      a.addEventListener('pointerenter', () => reach(id, true));
      a.addEventListener('pointerleave', () => reach(id, false));
      // Whoever steps back with a mouse ends up on a link as well, but is not reaching for anything.
      a.addEventListener('focus', () => a.matches(':focus-visible') && reach(id, true));
      a.addEventListener('blur', () => reach(id, false));
    }
  }

  /** How far to the side it has been scrolled, from -1 to 1. */
  get walk(): number {
    const most = this.pan.scrollWidth - this.pan.clientWidth;
    return most > 0 ? (this.pan.scrollLeft / most) * 2 - 1 : 0;
  }

  resize(stand: Stand, width: number, height: number): void {
    // The words at the bottom take what they need. On a wide window most of the floor is theirs already.
    const across = !!this.lead && getComputedStyle(this.lead).gridTemplateColumns.split(' ').length > 1;
    this.low = !this.lead ? 0 : across ? Math.max(110, this.lead.offsetHeight * 0.72) : this.lead.offsetHeight;
    const walk = aside(stand, width, height, this.low);
    const inner = this.pan.firstElementChild as HTMLElement;
    const middle = !inner.style.width;
    inner.style.width = walk > 0.3 ? `${Math.round(width + walk * 62)}px` : '100%';
    if (middle) this.pan.scrollLeft = (this.pan.scrollWidth - this.pan.clientWidth) / 2;
  }

  /** Scrolls until something is in view, for whoever comes back from it. */
  show(x: number, stand: Stand, width: number, height: number): void {
    const walk = aside(stand, width, height, this.low);
    if (walk < 0.3) return;
    const to = Math.min(1, Math.max(-1, (x - stand.x) / walk));
    this.pan.scrollLeft = ((to + 1) / 2) * (this.pan.scrollWidth - this.pan.clientWidth);
  }

  private corner = new THREE.Vector3();

  /** Keeps the links on top of what they stand for. */
  point(room: Room, camera: THREE.Camera, width: number, height: number): void {
    const put = (el: HTMLElement, box: THREE.Box3) => {
      let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < 8; i++) {
        this.corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        const x = ((this.corner.x + 1) / 2) * width;
        const y = ((1 - this.corner.y) / 2) * height;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
      }
      el.style.transform = `translate(${((left + right) / 2).toFixed(1)}px, ${((top + bottom) / 2).toFixed(1)}px)`;
      el.style.setProperty('--w', `${(right - left).toFixed(1)}px`);
      el.style.setProperty('--h', `${(bottom - top).toFixed(1)}px`);
    };
    for (const t of room.things) {
      const spot = this.spots.get(t.id);
      if (spot) put(spot, t.handle);
    }
    if (this.clock && room.clock) put(this.clock, room.clock.box);
  }
}
