import * as THREE from 'three';
import { h } from '../casa/dom';
import { aim, type Pose } from '../casa/pose';

/** What something is called, and where it is. */
export interface Name {
  id: string;
  text: string;
  /** In the room, in metres. */
  at: THREE.Vector3;
  /** Whoever has the lowest number gets a place first. */
  rank: number;
  /** How much room the thing itself takes, in metres to each side, or in pixels for a dot that never gets any larger. */
  off: number;
  dot?: boolean;
  /** Another look, for whatever is not just the name of something: the one that everything is about is `main`. */
  kind?: string;
  /** It belongs right on top of its place, and not next to it. */
  over?: boolean;
  /** Where the lines lead to that begin at its dot, in metres. A name does not like to be crossed out. */
  lines?: readonly THREE.Vector3[];
}

interface Tag {
  el: HTMLElement;
  text: string;
  w: number;
  h: number;
  /** Where next to its thing it was last. It only moves when it has to. */
  side: number;
  on: boolean;
  /** The middle of its thing, and the corner of its name, in pixels. */
  at: [x: number, y: number];
  spot: [x: number, y: number];
}

/** To the right of it, to the left, above, below, and in the corners. */
const SIDES = [[1, 0], [-1, 0], [0, -1], [0, 1], [0.8, -0.8], [-0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]] as const;
const GAP = 7;

/** Whether a straight line from one point to another goes through a box. */
export function crosses([x, y]: readonly [number, number], [u, v]: readonly [number, number], left: number, top: number, right: number, bottom: number): boolean {
  let [from, to] = [0, 1];
  for (const [step, low, high] of [[u - x, left - x, right - x], [v - y, top - y, bottom - y]] as const) {
    if (step === 0) {
      if (low > 0 || high < 0) return false;
      continue;
    }
    const [a, b] = [low / step, high / step];
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return from < to;
}

/** Names next to things in the room. They are part of the page, so they are as sharp as any other text, and never on top of each other. */
export class Names {
  /** A ring around whatever all of this is about, so many pixels wide. */
  ring: { at: THREE.Vector3; wide: number } | null = null;
  /** The one that all of this is about. */
  about: string | null = null;
  private circle = h('i');
  private el = h('div', { class: 'names', 'aria-hidden': 'true' }, this.circle);
  private tags = new Map<string, Tag>();
  private camera = new THREE.PerspectiveCamera();
  private p = new THREE.Vector3();

  constructor(private layer: HTMLElement) {
    layer.append(this.el);
  }

  /** What is in the way already: the label with the way back. And how far down the place begins. On a phone, that is below the label. */
  private get edge(): { corner: DOMRect; top: number } {
    const now = performance.now();
    if (now > this.known.till) this.known = { corner: document.querySelector('.corner')!.getBoundingClientRect(), top: Math.max(0, this.layer.getBoundingClientRect().top), till: now + 1000 };
    return this.known;
  }
  private known = { corner: new DOMRect(), top: 0, till: 0 };

  /** Puts them where they belong. `right` and `low` is where the room ends and the sheet begins, in pixels. */
  show(names: readonly Name[], pose: Pose, width: number, height: number, right = width, low = height): void {
    const { camera, p, tags } = this;
    aim(camera, pose, width / height);
    const seen = new Set<string>();
    /** Where that is, in pixels, and how far in front. It may be outside of the window. */
    const anywhere = (it: THREE.Vector3): [x: number, y: number, far: number] | null => {
      const far = p.copy(it).applyMatrix4(camera.matrixWorldInverse).z;
      if (far > -0.12) return null;
      p.applyMatrix4(camera.projectionMatrix);
      return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height, -far];
    };
    const project = (it: THREE.Vector3): ReturnType<typeof anywhere> => {
      const at = anywhere(it);
      return at && (at[0] < -20 || at[1] < -20 || at[0] > right + 20 || at[1] > low + 20) ? null : at;
    };
    const all = names.flatMap((it) => {
      const [x, y, far] = project(it.at) ?? [];
      return far === undefined ? [] : [{ it, x: x!, y: y!, off: it.dot ? it.off : (it.off / far / pose.lens) * (height / 2) }];
    }).sort((a, b) => a.it.rank - b.it.rank);
    const ring = this.ring && project(this.ring.at);
    this.circle.classList.toggle('on', !!ring);
    if (ring) {
      const { wide } = this.ring!;
      this.circle.style.cssText = `width:${wide}px;height:${wide}px;transform:translate(${(ring[0] - wide / 2).toFixed(1)}px,${(ring[1] - wide / 2).toFixed(1)}px)`;
    }
    // Nobody's name goes on top of somebody else, and not on top of anybody's name either.
    const { corner, top } = this.edge;
    const taken: [x: number, y: number, w: number, h: number][] = [[corner.x, corner.y, corner.width + 6, corner.height + 4], ...all.filter(({ it }) => !it.over).map(({ x, y, off }): [number, number, number, number] => [x - off * 0.7, y - off * 0.7, off * 1.4, off * 1.4])];
    for (const { it, x, y, off: big } of all) {
      let tag = tags.get(it.id);
      if (!tag) {
        tag = { el: h('span', { class: it.kind ?? '' }), text: '', w: 0, h: 0, side: 0, on: false, at: [0, 0], spot: [0, 0] };
        tags.set(it.id, tag);
        this.el.append(tag.el);
      }
      if (tag.text !== it.text) {
        tag.el.textContent = tag.text = it.text;
        [tag.w, tag.h] = [tag.el.offsetWidth, tag.el.offsetHeight];
      }
      const off = Math.max(big + GAP, ring && it.id === this.about ? this.ring!.wide / 2 + 4 : 0);
      const { w, h: high } = tag;
      const spot = (side: number): [number, number] => {
        if (it.over) return [x - w / 2, y - high / 2];
        const [a, b] = SIDES[side]!;
        return [x + a * off + (a < 0 ? -w : a > 0 ? 0 : -w / 2), y + b * off + (b < 0 ? -high : b > 0 ? 0 : -high / 2)];
      };
      const free = ([a, b]: [number, number]) => a > 4 && b > top + 4 && a + w < right - 4 && b + high < low - 4 && taken.every(([c, d, e, f]) => a > c + e + 3 || a + w + 3 < c || b > d + f || b + high < d);
      const ends = it.lines?.flatMap((to) => anywhere(to) ?? []) ?? [];
      /** No line goes through its letters. They do not take up all of the height. */
      const clear = ([a, b]: [number, number]) => {
        for (let i = 0; i < ends.length; i += 3) if (crosses([x, y], [ends[i]!, ends[i + 1]!], a - 1, b + 3, a + w + 1, b + high - 2)) return false;
        return true;
      };
      const good = (it.over ? [0] : [tag.side, 0, 1, 2, 3, 4, 5, 6, 7]).filter((s) => free(spot(s)));
      const side = good.find((s) => clear(spot(s))) ?? good[0];
      if (side === undefined) continue;
      const [a, b] = spot(side);
      tag.side = side;
      tag.at = [x, y];
      tag.spot = [a, b];
      taken.push([a, b, w, high]);
      seen.add(it.id);
      tag.el.style.transform = `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px)`;
    }
    for (const [id, tag] of tags) {
      const on = seen.has(id);
      if (on !== tag.on) tag.el.classList.toggle('on', (tag.on = on));
      tag.el.classList.toggle('about', id === this.about);
    }
  }

  /** Forgets how wide they are, because the letters have another size now. */
  measure(): void {
    this.known.till = 0;
    for (const tag of this.tags.values()) [tag.w, tag.h] = [tag.el.offsetWidth, tag.el.offsetHeight];
  }

  /** Which of them somebody points at: at its name, or at the thing itself. */
  under(x: number, y: number, about: (id: string) => boolean = () => true): string | null {
    let best: string | null = null;
    let near = 22;
    for (const [id, { on, at, spot, w, h: high }] of this.tags) {
      if (!on || !about(id)) continue;
      const name = Math.hypot(Math.max(0, spot[0] - x, x - spot[0] - w), Math.max(0, spot[1] - y, y - spot[1] - high));
      const far = Math.min(name * 2, Math.hypot(at[0] - x, at[1] - y));
      if (far < near) [best, near] = [id, far];
    }
    return best;
  }

  /** Lights one of them up, because a mouse is over it. */
  mark(id: string | null): void {
    for (const [k, { el }] of this.tags) el.classList.toggle('lit', k === id);
  }

  hide(): void {
    this.circle.classList.remove('on');
    for (const tag of this.tags.values()) if (tag.on) tag.el.classList.toggle('on', (tag.on = false));
  }
}
