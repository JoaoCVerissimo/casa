import * as THREE from 'three';
import { lisbonHours, sunOver } from '../lib/sun';
import { dated } from '../lib/written';
import { Backdrop } from './backdrop';
import { STACKED } from './dom';
import { Hall } from './hall';
import { Hints } from './hints';
import { walk, wayTo } from './house';
import { keep } from './keep';
import { lightAt, type Light } from './light';
import { early, Patience } from './patience';
import { aim, alike, aside, blend, overlook, travel, type Pose } from './pose';
import { join, meet, outline, roomy, type Rect } from './rect';
import { isPlace, type Place, type Room, type Thing } from './room';
import { Sharp } from './sharp';

const $ = <T extends HTMLElement>(q: string, root: ParentNode = document) => root.querySelector<T>(q)!;
const DAY = 86_400_000;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** The longest step that anything on a spring can take, in seconds. */
const STEP = 0.05;
/** What somebody has to say about two steps in a row. Whatever has moved in one of them has to be drawn, even if it rests by now. */
function both(a: boolean | number | THREE.Box3, b: boolean | number | THREE.Box3): boolean | number | THREE.Box3 {
  if (a === true || typeof a !== 'object') return a === true || b;
  return typeof b === 'object' && a !== b ? a.clone().union(b) : b === true || a;
}

/** The same view from so much higher up. */
const raised = (pose: Pose, much = 0): Pose => (much ? { ...pose, at: pose.at.clone().setY(pose.at.y + much) } : pose);

/** How to build a room. It is only sent for when somebody goes there. */
export type Open = (casa: Casa) => Promise<Room>;
export type Rooms = Record<string, () => Promise<{ open: Open }>>;

/** On the way somewhere. */
interface Flight {
  from: Pose;
  to: string;
  /** How long it takes, how much of that has gone by, and when somebody last looked. In milliseconds. */
  long: number;
  gone: number;
  last: number;
  patience: Patience;
  shares: Map<string, number>;
  /** Everything that is in sight on the way, and until how much of it is done. Never more than two rooms at a time, and the one closer to the library comes first. */
  legs: { rooms: Room[]; until: number }[];
  /** How much of it is done. */
  share: number;
  /** Within a room, this stays in view. */
  eye?: THREE.Vector3;
  /** From one room to the next, the way through the doors. */
  path?: THREE.CatmullRomCurve3;
}

/** Runs the house: who is where, what time it is, and when there is something to draw. */
export class Casa {
  readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Whoever gets dizzy on the way from one place to another can close their eyes, and be there when they open them again. The house rules ask. */
  readonly eyes = keep('eyes', { shut: false }, 'casa');
  /** Nobody sees the way. It would make them dizzy, or this computer cannot show it. */
  get blinks(): boolean {
    return this.still || this.eyes.shut || this.sharp.slow;
  }
  /** It has tried, and even half the dots were too many for this computer. */
  get slow(): boolean {
    return this.sharp.slow;
  }
  /** On the way from one place to another there are only half as many dots. */
  get halved(): boolean {
    return this.sharp.dots(true) < this.sharp.dots(false);
  }
  /** A phone, or something like it. */
  readonly small = Math.min(screen.width, screen.height) < 620;
  /** The least time between two pictures, in milliseconds. Whoever moves for half an hour goes easy on the battery with it. */
  pace = 0;
  /** Only something small has moved lately. That looks fine at 60 pictures a second, however fast the screen is, see `early`. */
  private calm = false;
  private hints: Hints;
  /** A window without enough room for a sheet next to something, so it goes underneath. The same line is in `sheet.css`. */
  private narrow = matchMedia(STACKED);
  width = innerWidth;
  height = innerHeight;
  /** Where the visitor is. Empty means the library. */
  here = '';
  /** Where the visitor is going. The same, once there. */
  heading = '';
  light!: Light;

  /** Somebody is looking for something. `seek.ts` says so, and the card catalogue in the library keeps its drawer open for them. */
  seeking = false;

  /** Whoever wants to know when somebody sets out: where to, and for how many seconds. */
  readonly walks: ((to: string, long: number) => void)[] = [];

  readonly halls = new Map<string, Hall>();
  private rooms = new Map<string, Room>();
  private coming = new Map<string, Promise<Room>>();
  private things = new Map<string, Thing>();
  private camera = new THREE.PerspectiveCamera();
  /** For having a look at the library from where somebody would stand in it. */
  private lookout = new THREE.PerspectiveCamera();
  private flight: Flight | null = null;
  /** How much of the way to every thing the camera is, from 0 to 1. */
  private shares = new Map<string, number>();
  private pose!: Pose;
  private leaving = 0;
  private frame = 0;
  /** Everything has to be drawn again, not only what moves. */
  private stale = true;
  /** The rooms in the last picture. When there is another one in the next, all of it is new. */
  private shown = '';
  /** Where in the window each thing that moves on its own was drawn last. */
  private drawn = new Map<string, Rect>();
  private before = 0;
  private patience = new Patience(STEP);
  /** How many dots there are to every pixel of the page right now. */
  private dots = 0;
  private sharp = new Sharp();
  /** The room, behind somebody who draws in front of it. */
  private backdrop: Backdrop;
  private look = { x: 0, y: 0, tx: 0, ty: 0 };
  /** Where the mouse is, if there is one, in pixels. */
  private mouse: [x: number, y: number] | null = null;
  /** When somebody last did something. */
  private touched = performance.now();
  /** Whoever wants to be looked at again later on. */
  private later = 0;
  /** The room whose door somebody holds open, and until when, in case they let go of it. */
  private peek = { id: '', until: 0 };
  private day: { from: number } | null = null;
  /** The moment each room is lit for, and the light it got. That is empty once it has been drawn for any other reason. */
  private lit = new Map<Room, { at: number; light: string }>();
  /** The ones that can be drawn without waiting for anything. */
  private ready = new Set<Room>();
  private home = $<HTMLAnchorElement>('.home');

  constructor(
    readonly root: HTMLElement,
    readonly renderer: THREE.WebGLRenderer,
    private plans: Rooms,
    private base: string,
  ) {
    root.classList.add('open');
    this.backdrop = new Backdrop(renderer);
    for (const id of Object.keys(plans)) {
      const hall = new Hall($(`[data-room="${id}"]`), () => this.wake(), (to, on) => this.reach(to, on), (spot) => this.held(spot));
      hall.clock?.addEventListener('click', () => this.wholeDay());
      this.halls.set(id, hall);
    }
    const { spots } = this.halls.get('')!;
    const seen = (id: string) => {
      const { x, y } = spots.get(id)!.getBoundingClientRect();
      return x > 16 && x < this.width - 16 && y > 0 && y < this.height;
    };
    this.hints = new Hints(spots.keys(), seen, (id, on) => this.nudge(id, on));
  }

  get stacked(): boolean {
    return this.narrow.matches;
  }

  /** True while the camera is on its way somewhere. */
  get flying(): boolean {
    return !!this.flight;
  }
  /** True on the way from one room to another. Nobody should walk into a door then. */
  get passing(): boolean {
    return !!this.flight?.path;
  }
  /** True while a whole day goes by. */
  get hurrying(): boolean {
    return !!this.day;
  }

  /** For how many seconds nobody has touched anything. */
  get quiet(): number {
    return (performance.now() - this.touched) / 1000;
  }
  /** Where the visitor's eyes are. */
  get eye(): THREE.Vector3 {
    return this.pose.at;
  }

  /** Where a point in the library is in the window, in pixels. Null when nobody stands there to see it. */
  window(p: THREE.Vector3): [x: number, y: number] | null {
    if (this.here || this.flight) return null;
    const { x, y, z } = p.clone().project(this.camera);
    return z > 1 ? null : [((x + 1) / 2) * this.width, ((1 - y) / 2) * this.height];
  }

  /** Where a box in the library is in the window for somebody who stands in there, wherever they are right now. Null when that is outside of it. */
  outline(box: THREE.Box3): Rect | null {
    aim(this.lookout, this.hallway(this.rooms.get('')!), this.width / this.height);
    return outline(box, this.lookout, this.width, this.height, 0);
  }

  /** What the mouse points at, on an invisible wall so far away from the visitor. */
  pointing(z: number): THREE.Vector3 | null {
    if (!this.mouse) return null;
    const p = new THREE.Vector3((this.mouse[0] / this.width) * 2 - 1, 1 - (this.mouse[1] / this.height) * 2, 0.5).unproject(this.camera).sub(this.pose.at);
    return p.multiplyScalar((z - this.pose.at.z) / p.z).add(this.pose.at);
  }

  /* Addresses --------------------------------------------------------------------------------- */

  /** The room something is in. */
  private roomOf(id: string): string {
    const first = id.split('/', 1)[0]!;
    return first in this.plans ? first : '';
  }

  /** Where you come out when you leave. */
  private above(id: string): string {
    return id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : (wayTo(id)?.from ?? '');
  }

  private knows(id: string): boolean {
    const spot = this.halls.get(this.roomOf(id))?.spots.get(id);
    // What leads out of the house has no place in it, and neither has a button, which leads nowhere.
    return id in this.plans || !!spot?.matches('a:not([target])');
  }

  /** The place an address stands for. */
  where({ pathname }: { pathname: string } = location): string {
    const id = pathname.startsWith(this.base) ? pathname.slice(this.base.length).replace(/\/+$/, '') : '';
    return this.knows(id) ? id : '';
  }

  private address(id: string): string {
    return `${this.base}${id ? `${id}/` : ''}`;
  }

  private place(id: string): Place | undefined {
    const thing = this.things.get(id);
    return isPlace(thing) ? thing : undefined;
  }

  /** The place that knows somebody is there, or on their way to it. */
  private near: Place | undefined;
  private approach(id: string): void {
    const place = this.place(id);
    if (place === this.near) return;
    this.near = place;
    place?.approach?.();
  }
  /** Also for whoever changes their mind before they get there. Otherwise it would wait for them, and hear every key they press somewhere else. */
  private leave(): Promise<void> | void {
    const { near } = this;
    this.near = undefined;
    return near?.leave?.();
  }

  private rootOf(id: string): HTMLElement {
    return this.place(id)?.root ?? this.halls.get(this.roomOf(id))!.root;
  }

  /** Whether somebody is there, or further in. */
  private shareOf(id: string): number {
    for (let at = this.here; at; at = this.above(at)) if (at === id) return 1;
    return 0;
  }

  /* Rooms ------------------------------------------------------------------------------------- */

  /** Builds a room, the first time somebody needs it. */
  enter(id: string): Promise<Room> {
    const waiting = this.coming.get(id);
    if (waiting) return waiting;
    const coming = this.plans[id]!()
      .then((plan) => plan.open(this))
      .then(async (room) => {
        this.rooms.set(id, room);
        for (const thing of room.things) {
          this.things.set(thing.id, thing);
          // Whoever began somewhere else has come through this door as well, so it opens on the way back.
          this.shares.set(thing.id, this.shareOf(thing.id));
        }
        this.measure(room);
        this.tellTime([room]);
        // Everything is made ready before it is seen, so that walking in does not stutter.
        await room.stage.ready(Promise.all(room.things.map((t) => t.ready?.())));
        this.ready.add(room);
        return room;
      });
    this.coming.set(id, coming);
    coming.catch(() => this.coming.delete(id));
    return coming;
  }

  private reach(id: string, on: boolean): void {
    this.things.get(id)?.reach?.(on);
    if (this.roomOf(id) === id) {
      // It takes a moment until the door has fallen shut again.
      if (on || this.peek.id === id) this.peek = { id, until: on ? Infinity : performance.now() + 900 };
      if (on) void this.enter(id).then(() => this.wake(), () => undefined);
    }
    this.wake();
  }

  /** Whether a finger or a mouse was the last thing that somebody used, and not the keyboard. */
  private hand = false;

  /**
   * Whoever closes something with a finger gets the focus back where they were. Safari shows that as if they had used the
   * keyboard, once they have written something. But they are not reaching for anything any more.
   */
  private held(spot: HTMLElement): boolean {
    return !this.hand && spot.matches(':focus-visible');
  }

  /** Something in the library shows by itself that it can be touched. */
  private nudge(id: string, on: boolean): void {
    const spot = this.halls.get('')!.spots.get(id)!;
    spot.classList.toggle('hint', on && matchMedia('(hover: none)').matches);
    // By now somebody may have a hand on it.
    if (on || !(spot.matches(':hover') || this.held(spot))) this.things.get(id)?.reach?.(on);
    this.next();
  }

  /** What can wait until nobody is doing anything. */
  private chores: (() => unknown)[] = [];
  /** For how many seconds they have been waiting for such a moment. */
  private waited = 0;

  /** Has something done later, once there is a moment to spare. */
  spare(chore: () => unknown): void {
    this.chores.push(chore);
  }

  /** The rooms that can be seen at the moment. */
  private get seen(): Room[] {
    if (this.flight) {
      const { legs, share } = this.flight;
      return legs.find(({ until }) => share < until)?.rooms ?? legs.at(-1)!.rooms;
    }
    const room = this.rooms.get(this.roomOf(this.here))!;
    const next = this.here === room.id && this.peek.id && this.above(this.peek.id) === room.id && performance.now() < this.peek.until && this.rooms.get(this.peek.id);
    return next && this.ready.has(next) ? [room, next] : [room];
  }

  /** Whether any of a room can be seen from where somebody is. Through its door is enough. */
  sees(id: string): boolean {
    return this.seen.some((room) => room.id === id);
  }

  /** The room the camera is in. On the way, that is not always the one somebody is heading for. */
  private get inside(): string {
    if (!this.flight?.path) return this.roomOf(this.here);
    const [outer, inner] = this.seen;
    return inner && this.pose.at.z <= wayTo(inner.id)!.front ? inner.id : outer!.id;
  }

  /* Coming in ------------------------------------------------------------------------------- */

  async start(at: string): Promise<void> {
    this.here = this.heading = this.knows(at) ? at : '';
    this.fit();
    const first = this.roomOf(this.here);
    await this.enter(first);
    this.resize();
    this.pose = this.view(this.here);
    this.approach(this.here);
    this.pose = this.view(this.here);
    this.paint(0, performance.now());
    this.settle(true);
    this.root.classList.add('ready');
    // The house rules tell whoever wants to know how long that took.
    performance.mark('open');
    this.postcard();

    addEventListener('resize', () => this.resize());
    // Whoever turns an iPhone changes the size first. Whether that makes it a narrow window, Safari only says a moment later.
    this.narrow.addEventListener('change', () => this.resize());
    addEventListener('popstate', () => void this.go(this.where(), false));
    for (const kind of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(kind, () => (this.touched = performance.now()), { passive: true });
    for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, () => (this.hand = kind === 'pointerdown'), { capture: true, passive: true });
    document.documentElement.addEventListener('pointerleave', () => (this.mouse = null));
    addEventListener('pointermove', (e) => {
      this.mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null;
      if (!this.mouse || this.blinks) return;
      this.look.tx = (e.clientX / this.width) * 2 - 1;
      this.look.ty = (e.clientY / this.height) * 2 - 1;
      if (!this.place(this.here)) this.wake();
    });
    document.addEventListener('click', (e) => {
      const a = (e.target as Element).closest('a');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.origin !== location.origin || a.target || a.hasAttribute('download')) return;
      const to = this.where(a);
      if (a.pathname.replace(/\/+$/, '') !== this.address(to).replace(/\/+$/, '')) return;
      if (to === this.here && !this.flight) return;
      e.preventDefault();
      void this.go(to, true, a.hash);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented && this.here && !document.querySelector('dialog[open]')) void this.go(this.above(this.here), true);
    });
    document.addEventListener('visibilitychange', () => !document.hidden && this.wake());
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.lit.clear();
      for (const room of this.rooms.values()) room.stage.restore();
      this.wake();
    });
    this.touched = performance.now();
    // The clock ticks, and with it the light.
    setInterval(() => {
      if (document.hidden) return;
      if (!this.here && !this.flight && !this.still) this.hints.tick(this.quiet);
      // While something is on the move, a pause would be seen. But nobody waits for a cat for long.
      if (!this.flight && (!this.before || ++this.waited > 8)) {
        this.waited = 0;
        this.chores.shift()?.();
      }
      this.next();
    }, 1000);
    this.wake();
    void this.beat();
  }

  /** Nobody needs the picture of the room any more, once the room has come out in front of it. A slow computer begins with that late. */
  private postcard(): void {
    const card = this.root.querySelector<HTMLElement>('.postcard');
    const [x, y] = (card?.querySelector('img')?.dataset.touched ?? '').split(' ').map(Number);
    if (y) (document.elementFromPoint(x!, y)?.closest('a, button') as HTMLElement | null)?.click();
    void Promise.allSettled(this.renderer.domElement.getAnimations().map((it) => it.finished)).then(() => card?.remove());
  }

  /** Walks somewhere. */
  async go(to: string, remember = true, hash = ''): Promise<void> {
    if (to === this.heading) return;
    this.heading = to;
    this.hints.enough();
    if (remember) history.pushState(null, '', `${this.address(to)}${hash}`);
    const turn = ++this.leaving;
    // Changed their mind before they set out.
    if (to === this.here && !this.flight) {
      this.approach(to);
      return this.settle();
    }
    const from = this.here;
    const [a, b] = [this.roomOf(from), this.roomOf(to)];
    const old = this.place(from);
    this.rootOf(from).inert = true;
    this.rootOf(from).classList.remove('here');
    this.home.hidden = true;
    this.root.dataset.walking = '';
    // There may be others in between, like the library. They have to be there as well.
    const coming = Promise.all(walk(a, b).map((id) => this.enter(id)));
    // Somebody opens the doors while the rooms behind them get ready.
    const doors = walk(this.inside, b);
    if (doors.length > 1) for (const id of doors) this.things.get(id)?.reach?.(true);
    this.wake();
    const left = this.leave();
    if (!this.flight) await left;
    try {
      await coming;
    } catch {
      // No connection, perhaps. A fresh start either works or says what is wrong. But only if they still want to go there.
      if (turn === this.leaving) location.assign(`${this.address(to)}${hash}`);
      return;
    }
    if (this.blinks && !this.flight) await this.close();
    if (turn !== this.leaving) return;
    for (const t of this.things.values()) t.reach?.(false);
    this.approach(to);
    if (!to.includes('/') && this.above(from) === to) this.show(from);
    const goal = this.view(to);
    // Whoever turns around may not have got through the first door yet.
    const rooms = walk(this.inside, b).map((id) => this.rooms.get(id)!);
    const room = rooms.at(-1)!;
    // Then it falls shut behind them, and until then there is something to see in it.
    const sight = this.flight?.path && this.seen[0] === room ? this.seen : [room];
    this.flight = { from: this.pose, to, long: 0, gone: 0, last: performance.now(), patience: new Patience(0.09), shares: new Map(this.shares), legs: [{ rooms: sight, until: 1 }], share: 0 };
    if (rooms.length < 2) {
      const what = a === b ? (this.place(to) ?? old) : undefined;
      this.flight.eye = what?.middle?.() ?? (what ?? (a === b ? this.things.get(to) : undefined))?.handle.getCenter(new THREE.Vector3());
      if (this.flight.eye) this.flight.eye = this.flight.eye.clone().setY(this.flight.eye.y + (room.floor ?? 0));
      this.flight.long = 900 + Math.min(1100, this.pose.at.distanceTo(goal.at) * 52);
    } else {
      // Out of one door and in through the other. Each of them is between two rooms, and leads out of the one that is further in.
      const steps = rooms.slice(1).map((next, i) => {
        const inwards = this.above(next.id) === rooms[i]!.id;
        const pair = inwards ? [rooms[i]!, next] : [next, rooms[i]!];
        const [front, behind] = pair[1]!.door!;
        return { rooms: pair, stops: inwards ? [front, behind] : [behind, front] };
      });
      const path = (this.flight.path = new THREE.CatmullRomCurve3([this.pose.at, ...steps.flatMap(({ stops }) => stops.map((p) => new THREE.Vector3(...p))), goal.at], false, 'centripetal'));
      const long = path.getLength();
      this.flight.long = 1100 + Math.min(2200, long * 82);
      // Rooms next to each other take the same space, so somebody halfway from one door to the other only sees what is behind the next one.
      const far = path.getLengths();
      this.flight.legs = steps.map((step, i) => ({ rooms: step.rooms, until: i + 1 < steps.length ? far[Math.round(((i * 2 + 2.5) / (steps.length * 2 + 1)) * (far.length - 1))]! / long : 1 }));
    }
    if (this.blinks) {
      this.flight.long = 0;
      // They hold their head still as well.
      this.look = { x: 0, y: 0, tx: 0, ty: 0 };
    }
    this.here = to;
    for (const tell of this.walks) tell(to, this.flight.long / 1000);
    this.wake();
  }

  /** How often this screen shows a new picture when there is nothing to draw. The shortest of a few, because there may be something else to do. */
  private async beat(): Promise<void> {
    let [before, least] = [0, Infinity];
    for (let i = 0; i < 24; i++) {
      const t = await new Promise<number>(requestAnimationFrame);
      if (i) least = Math.min(least, t - before);
      before = t;
    }
    this.sharp.beat = least;
  }

  private lids: Animation | null = null;
  /** Closes somebody's eyes. */
  private async close(): Promise<void> {
    this.lids ??= this.renderer.domElement.animate({ opacity: [1, 0] }, { duration: 170, easing: 'ease-in', fill: 'forwards' });
    // Somebody may have opened them again before they were shut.
    await this.lids.finished.catch(() => undefined);
  }
  private open(): void {
    if (!this.lids) return;
    this.lids.cancel();
    this.lids = null;
    this.renderer.domElement.animate({ opacity: [0, 1] }, { duration: 260, easing: 'ease-out' });
  }

  /** Has the hall look at something, so that it is there when you step back from it. */
  private show(id: string): void {
    // A door is in the room in front of it.
    const room = this.rooms.get(this.roomOf(this.above(id)))!;
    const thing = this.things.get(id);
    if (thing) this.halls.get(room.id)!.show(thing.handle.getCenter(new THREE.Vector3()).x, room.stand, this.width, this.height);
  }

  private last = '';

  /** Everything that happens once you stand somewhere. */
  private settle(first = false): void {
    this.open();
    const place = this.place(this.here);
    const root = this.rootOf(this.here);
    for (const r of new Set([...[...this.halls.values()].map((h) => h.root), ...[...this.things.values()].filter(isPlace).map((p) => p.root)])) {
      r.inert = r !== root;
      r.classList.toggle('here', r === root);
    }
    const above = this.above(this.here);
    this.home.hidden = !this.here;
    this.home.href = this.address(above);
    this.home.textContent = `Back to ${this.halls.get(above)?.root.dataset.name ?? ''}`;
    this.root.dataset.here = this.here;
    delete this.root.dataset.walking;
    document.title = root.dataset.title!;
    if (!first) {
      // Whoever steps back finds the link they came by.
      const back = [...root.querySelectorAll<HTMLElement>(`[data-to="${this.last}"], [data-spot="${this.last}"]:not([aria-hidden])`)].find((a) => a.offsetParent);
      (place ? $('[tabindex="-1"]', root) : (back ?? root.querySelector<HTMLElement>('h2[tabindex="-1"]')))?.focus({ preventScroll: true });
    }
    this.last = this.here;
    place?.arrive?.();
  }

  /* Where to look from ----------------------------------------------------------------------- */

  /** Where to stand for an address, measured from the ground. */
  private view(id: string): Pose {
    const room = this.rooms.get(this.roomOf(id))!;
    return raised(this.place(id)?.pose(this.width, this.height) ?? this.hallway(room), room.floor);
  }

  private hallway({ id, stand }: Room): Pose {
    const { low, walk } = this.halls.get(id)!;
    return overlook(stand, this.width, this.height, low, walk * aside(stand, this.width, this.height, low) + this.look.x * 0.32, -this.look.y * 0.14);
  }

  /** Where the visitor is, measured from the floor of a room. */
  private within({ floor = 0 }: Room): Pose {
    return raised(this.pose, -floor);
  }

  /** The camera, as that room needs it. */
  private aimed(room: Room): THREE.PerspectiveCamera {
    aim(this.camera, this.within(room), this.width / this.height);
    return this.camera;
  }

  private fit(): void {
    // Two dots to a pixel are plenty, and so are as many of them as a 4K screen has.
    const size = [innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1, Math.sqrt((3840 * 2160) / (innerWidth * innerHeight)))] as const;
    // Even the same size again would mean a new, empty picture.
    if (size.join() === this.size) return;
    this.size = size.join();
    [this.width, this.height, this.dots] = size;
    this.sharp.fit(this.dots, this.width * this.height * this.dots ** 2);
    this.sized();
  }
  private size = '';
  /** Three.js rounds the size of a picture down, and that of what it draws into it up or down. With half the dots, that can be one row more than there is, and Firefox says so. */
  private sized(): void {
    const { renderer, width, height, dots } = this;
    renderer.setDrawingBufferSize(width, height, dots);
    const { width: across, height: down } = renderer.domElement;
    renderer.setViewport(0, 0, across / dots, down / dots);
  }

  private measure(room: Room): void {
    this.halls.get(room.id)!.resize(room.stand, this.width, this.height);
    for (const t of room.things) if (isPlace(t)) t.resize?.();
  }

  resize(): void {
    this.fit();
    for (const room of this.rooms.values()) this.measure(room);
    this.wake();
  }

  /* Time ------------------------------------------------------------------------------------- */

  /** Set for testing: `?at=2026-06-21T12:00`. */
  private frozen = Date.parse(new URLSearchParams(location.search).get('at') ?? '');

  /** What time it is in here. That may be another one than outside, see `wholeDay`. */
  now(): number {
    const real = Number.isNaN(this.frozen) ? Date.now() : this.frozen;
    if (!this.day) return real;
    const t = clamp((performance.now() - this.day.from) / 17_000);
    if (t >= 1) this.day = null;
    // It sets off slowly, and it slows down again when it is nearly today.
    return real + (t - Math.sin(t * Math.PI * 2) / (Math.PI * 2)) * DAY;
  }

  /** Shows a whole day, from now until now. */
  wholeDay(): void {
    if (this.still) return;
    this.day ??= { from: performance.now() };
    this.wake();
  }

  /** Sets the clocks and the light. True means that the light has changed. */
  private tellTime(rooms: Room[]): boolean {
    let changed = false;
    const now = this.now();
    const date = new Date(now);
    const hours = lisbonHours(date);
    const said = `It is ${dated(date, { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' })} in Lisbon`;
    for (const room of rooms) {
      room.clock?.set(this.day ? hours : Math.floor(hours * 3600) / 3600, !this.day && !this.still);
      const before = this.lit.get(room);
      if (Math.abs(now - (before?.at ?? 0)) > 15_000) {
        const sun = sunOver(date);
        this.light = lightAt(sun);
        const light = Object.values(this.light).join();
        this.lit.set(room, { at: now, light });
        // Half of a winter's day is night, and then it is as dark as it was before.
        if (room.timely || light !== before?.light) {
          room.light(this.light, sun);
          changed = true;
        }
      }
      const clock = this.halls.get(room.id)?.clock;
      if (clock && !this.day && clock.dataset.time !== said) {
        clock.dataset.time = said;
        clock.setAttribute('aria-label', `${said}. Show a whole day`);
        $('.time', clock).textContent = said;
      }
    }
    return changed;
  }

  /* Drawing ---------------------------------------------------------------------------------- */

  /** Something has changed, so everything gets drawn again. */
  wake(): void {
    this.stale = true;
    this.next();
  }

  /** Has another look at whatever moves on its own. Only what has moved gets drawn again. */
  next(): void {
    if (!this.frame && this.pose) this.frame = requestAnimationFrame(this.tick);
  }

  /** The part of the window that something has moved in. Null when that is outside of it. */
  private partOf(id: string, box: THREE.Box3): Rect | null {
    const now = outline(box, this.camera, this.width, this.height);
    const before = this.drawn.get(id);
    if (now) this.drawn.set(id, now);
    else this.drawn.delete(id);
    // Where it was has to be drawn as well as where it is.
    return join(now, before);
  }

  /**
   * Where a room behind a door can be seen from the one in front of it: in the opening, and nowhere else. Rooms do not end where their
   * walls do. There is a sky around them, and the sun shines through their windows and out on the other side. All of that
   * would stand between the bookshelves otherwise. Null when nobody can see the door.
   */
  private opening({ id }: Room): Rect | null {
    // Whoever is already in the doorway has the wall behind them.
    const { x, y, wide, high, front } = wayTo(id)!;
    if (this.pose.at.z <= front) return { x: 0, y: 0, w: this.width, h: this.height };
    const half = wide / 2;
    aim(this.camera, this.pose, this.width / this.height);
    return outline(new THREE.Box3(new THREE.Vector3(x - half, y, front), new THREE.Vector3(x + half, y + high, front)), this.camera, this.width, this.height, 0);
  }

  private tick = (t: number): void => {
    this.frame = 0;
    if (document.hidden) return;
    if (this.before && !this.flight && early(t - this.before, this.pace, this.calm && !this.stale)) return this.next();
    const passed = this.patience.counts(this.before ? (t - this.before) / 1000 : 0.016);
    if (this.before && this.flight) this.sharp.took(t - this.before);
    clearTimeout(this.later);
    const soon = this.paint(passed, t);
    this.before = soon === 0 ? t : 0;
    if (soon === 0) this.next();
    else if (soon < Infinity) this.later = window.setTimeout(() => this.next(), soon * 1000);
  };

  /** Draws the next picture, after so many seconds. `t` is the time the browser has given to it. Says in how many seconds there is another one to come, if there is. */
  private paint(passed: number, t: number): number {
    const time = performance.now();
    const rooms = this.seen;
    const place = this.place(this.here);
    const shown = rooms.map(({ id }) => id).join();
    // A day that flies by changes everything, and so does whoever opens a door. But only once: they may well stand there for an hour.
    let busy = !!this.day;
    let all = this.stale || busy || shown !== this.shown;
    // Somebody has let go of it, so it is about to fall shut.
    let soon = rooms.length > 1 && !this.flight ? Math.max(0, this.peek.until - time) / 1000 : Infinity;
    this.stale = false;
    this.shown = shown;
    const told = this.tellTime(rooms);

    // A shy version of moving your head.
    const near = Math.abs(this.look.tx - this.look.x) + Math.abs(this.look.ty - this.look.y);
    if (near > 0.002 && !place) {
      const k = 1 - Math.exp(-passed * 3.2);
      this.look.x += (this.look.tx - this.look.x) * k;
      this.look.y += (this.look.ty - this.look.y) * k;
      busy = all = true;
    }

    /** What moves on its own, and the part of the window it does it in. */
    const moved = new Map<string, Rect | null>();
    let share = 1;
    let landed = false;
    const goal = this.view(this.here);
    if (this.flight) {
      const { from, eye, path, long } = this.flight;
      // A picture that takes a while to draw makes the way longer, so that nothing gets skipped. How long it takes until somebody
      // gets around to drawing is different every time, so that does not count, or the steps would be uneven. And they may have set
      // out a moment after the time of the first one.
      this.flight.gone += this.flight.patience.counts(Math.max(0, t - this.flight.last) / 1000) * 1000;
      this.flight.last = t;
      const far = long ? clamp(this.flight.gone / long) : 1;
      share = this.flight.share = ease(far);
      if (path) this.pose = { ...blend(from, goal, share), at: path.getPointAt(share) };
      else this.pose = eye ? travel(from, goal, eye, this.width / this.height, share) : blend(from, goal, share);
      landed = far >= 1;
      if (landed) this.pose = goal;
      busy = all = true;
    } else if (!this.blinks || this.heading === this.here) {
      // Whoever reads may move their head, or turn to something of another size. But not while they close their eyes.
      if (!alike(this.pose, goal)) all = true;
      this.pose = goal;
    }

    const { renderer, backdrop } = this;
    const steps = Math.max(1, Math.ceil(passed / STEP));
    const dt = passed / steps;
    // The first one is where the visitor is, or closer to the library. The second one is behind a door of it.
    const openings = rooms.map((room, i) => (i ? this.opening(room) : null));
    /** The same as `partOf`, but behind a door there is no more to see than its opening. */
    const sight = (i: number, id: string, box: THREE.Box3): Rect | null => {
      const part = this.partOf(id, box);
      const door = openings[i];
      return i && part ? door && meet(part, door) : part;
    };
    const some: Rect[] = [];
    for (const [i, room] of rooms.entries()) {
      this.aimed(room);
      const ticks = room.clock && !this.still && sight(i, `clock ${room.id}`, room.clock.box);
      if (ticks) some.push(ticks);
      for (const thing of room.things) {
        const { id } = thing;
        const goes = this.shareOf(id);
        const was = this.flight?.shares.get(id) ?? 0;
        const now = this.flight ? was + (goes - was) * share : goes;
        this.shares.set(id, now);
        const beyond = rooms.some((r) => r.id === id);
        let more: boolean | number | THREE.Box3 = false;
        for (let left = steps; left--; ) more = both(more, thing.update?.(time / 1000 - left * dt, dt, now, beyond) ?? false);
        if (more === true) busy = all = true;
        else if (typeof more === 'number') soon = Math.min(soon, more);
        else if (more) moved.set(id, sight(i, id, more));
      }
    }
    // Whatever it was may also show in something polished. The mirror looks around when the light is set, so that has to happen once more.
    if (all) for (const room of rooms) this.lit.get(room)!.light = '';
    if (told) all = true;

    // Whoever has arrived wants to see everything as sharp as it gets.
    const dots = this.sharp.dots(!!this.flight && !landed);
    if (dots !== this.dots) {
      this.dots = dots;
      this.sized();
    }

    /** Somebody who draws in front of the room, and the part of the window that only they have moved in. */
    const front = !this.flight && place?.draw ? place.id : null;
    let own: Rect | null = null;
    for (const [id, part] of moved) {
      if (id === front) own = part;
      else if (part) some.push(part);
      if (part) busy = true;
      else soon = Math.min(soon, 0.04);
    }
    // As soon as the camera rests, the room gets drawn one last time. From then on, a picture of it will do.
    const rests = front !== null && !all;
    if (!rests) backdrop.good = false;
    if (front === null) backdrop.free();
    const whole = all || (rests && !backdrop.good);
    const parts = whole ? [null] : roomy(some, this.width * this.height);
    this.calm = !all;
    renderer.toneMappingExposure = this.pose.exposure;
    for (const room of rooms) room.stage.polish();
    const only = (part: Rect | null) => {
      if (part) renderer.setScissor(part.x, this.height - part.y - part.h, part.w, part.h);
      renderer.setScissorTest(!!part);
    };
    /** Goes through the rooms, and draws no more of each one than there is to see. */
    const each = (part: Rect | null, draw: (room: Room, i: number) => void) => {
      rooms.forEach((room, i) => {
        const door = openings[i];
        const some = i && door ? (part ? meet(part, door) : door) : part;
        if (i && !(door && some)) return;
        only(some);
        draw(room, i);
      });
      only(part);
    };
    const cut = (part: Rect | null, room: () => void) => {
      only(part);
      room();
      // From a place you only see that place, and whatever lies `around`. From the hall, or on the way, you see everything.
      each(part, (room) => {
        for (const t of room.things) if (t === place || !place || this.flight) t.draw?.(renderer, this.within(room), this.width / this.height, this.shares.get(t.id)!);
      });
    };
    for (const part of parts)
      cut(part, () => {
        each(part, (room, i) => {
          renderer.autoClear = i === 0;
          renderer.render(room.stage.scene, this.aimed(room));
        });
        renderer.autoClear = true;
        if (place && !this.flight) for (const room of rooms) for (const t of room.things) if (t.around && t !== place) t.draw?.(renderer, this.within(room), this.width / this.height, 0);
        if (rests) backdrop.keep();
      });
    if (own && !whole) cut(own, () => backdrop.show());
    renderer.setScissorTest(false);

    if (!place) {
      const room = this.rooms.get(this.roomOf(this.here))!;
      this.halls.get(room.id)!.point(room, this.aimed(room), this.width, this.height);
    }
    if (landed) {
      this.flight = null;
      // Unless they already want to go somewhere else, and only wait for the room to be ready.
      if (this.heading === this.here) this.settle();
    }
    return busy ? 0 : soon;
  }
}
