import * as THREE from 'three';
import { stand, type Library } from '../library/library';
import { lisbonHours, sunOver } from '../lib/sun';
import { lightAt, type Light } from './light';
import { aim, aside, overlook, travel, type Pose } from './pose';

/** Somewhere to go in the library. */
export interface Place {
  /** Its address: `/shelf/` for `shelf`. */
  id: string;
  root: HTMLElement;
  /** Where to stand to look at it, in a window of this size. */
  pose(width: number, height: number): Pose;
  /** What you touch in the room to go there, in metres. */
  handle: THREE.Box3;
  /** Somebody is about to touch it. */
  reach?(on: boolean): void;
  /** The camera sets out for it. */
  approach?(): void;
  /** The camera is there. */
  arrive?(): void;
  /** Somebody wants to leave. The camera waits until this is done. */
  leave?(): Promise<void> | void;
  /** Moves things along. `share` is how much of the way there the camera is. True means it is not finished. */
  update?(seconds: number, dt: number, share: number): boolean;
  /** Draws something of its own on top of the room. */
  draw?(renderer: THREE.WebGLRenderer, pose: Pose, aspect: number, share: number): void;
  /** True when what it draws hides the room completely. */
  covers?(): boolean;
  /** From blank, 0, to all its colours, 1. */
  print?(t: number): void;
  resize?(): void;
}

const $ = <T extends HTMLElement>(q: string, root: ParentNode = document) => root.querySelector<T>(q)!;
const DAY = 86_400_000;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Runs the library: who is where, what time it is, and when there is something to draw. */
export class Casa {
  readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly places = new Map<string, Place>();
  width = innerWidth;
  height = innerHeight;
  /** Where the visitor is. Empty means the hall. */
  here = '';
  private camera = new THREE.PerspectiveCamera();
  /** True while the camera is on its way somewhere. */
  get flying(): boolean {
    return !!this.flight;
  }
  private flight: { from: Pose; to: string; eye: THREE.Vector3; at: number; long: number; shares: Map<string, number> } | null = null;
  /** How much of the way to every place the camera is, from 0 to 1. */
  private shares = new Map<string, number>();
  private pose!: Pose;
  private leaving = 0;
  private frame = 0;
  private before = 0;
  private look = { x: 0, y: 0, tx: 0, ty: 0 };
  /** How much of the opening has gone by, in seconds. Null once it is over. */
  private opening: number | null = 0;
  private day: { from: number } | null = null;
  private lit = 0;
  private toned = 0;
  private hours = -1;
  light!: Light;

  private hall = $('.hall');
  private pan = $('.pan');
  private lead = $('.lead');
  private spots = new Map<string, HTMLElement>();
  private clock = $<HTMLButtonElement>('.clock');
  private home = $<HTMLAnchorElement>('.home');
  private from: HTMLElement | null = null;

  constructor(
    readonly root: HTMLElement,
    readonly renderer: THREE.WebGLRenderer,
    readonly library: Library,
    private base: string,
  ) {}

  add(place: Place): void {
    this.places.set(place.id, place);
    const spot = $(`[data-spot="${place.id}"]`, this.hall);
    this.spots.set(place.id, spot);
    const reach = (on: boolean) => {
      place.reach?.(on);
      this.wake();
    };
    for (const a of [spot, ...this.hall.querySelectorAll<HTMLElement>(`[data-to="${place.id}"]`)]) {
      a.addEventListener('pointerenter', () => reach(true));
      a.addEventListener('pointerleave', () => reach(false));
      a.addEventListener('focus', () => reach(true));
      a.addEventListener('blur', () => reach(false));
    }
  }

  /* Coming in ------------------------------------------------------------------------------- */

  start(at: string): void {
    this.tellTime();
    this.resize();
    this.here = this.places.has(at) ? at : '';
    this.pose = this.view(this.here);
    if (this.still || this.here) this.opening = Infinity;
    this.places.get(this.here)?.approach?.();
    this.paint(0);
    this.settle(true);
    this.root.classList.add('ready');

    addEventListener('resize', () => this.resize());
    addEventListener('popstate', () => void this.go(this.where(), false));
    this.pan.addEventListener('scroll', () => this.wake(), { passive: true });
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || this.still) return;
      this.look.tx = (e.clientX / this.width) * 2 - 1;
      this.look.ty = (e.clientY / this.height) * 2 - 1;
      if (!this.here) this.wake();
    });
    document.addEventListener('click', (e) => {
      const a = (e.target as Element).closest('a');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.origin !== location.origin) return;
      const to = this.where(a);
      if (a.pathname !== this.base && !this.places.has(to)) return;
      if (to === this.here && !this.flight) return;
      e.preventDefault();
      this.from = a;
      void this.go(to, true, a.hash);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented && this.here && !document.querySelector('dialog[open]')) void this.go('', true);
    });
    this.clock.addEventListener('click', () => this.wholeDay());
    document.addEventListener('visibilitychange', () => !document.hidden && this.wake());
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.lit = 0;
      this.wake();
    });
    // The clock ticks, and with it the light.
    setInterval(() => !document.hidden && !this.places.get(this.here)?.covers?.() && this.wake(), 1000);
    this.wake();
  }

  /** The place an address stands for. */
  where({ pathname }: { pathname: string } = location): string {
    const id = pathname.startsWith(this.base) ? pathname.slice(this.base.length).replace(/\/.*$/, '') : '';
    return this.places.has(id) ? id : '';
  }

  /** Walks somewhere. */
  async go(to: string, remember = true, hash = ''): Promise<void> {
    if (to === (this.flight?.to ?? this.here)) return;
    if (remember) history.pushState(null, '', `${this.base}${to ? `${to}/` : ''}${hash}`);
    const turn = ++this.leaving;
    const old = this.places.get(this.here);
    this.rootOf(this.here).inert = true;
    this.rootOf(this.here).classList.remove('here');
    this.home.hidden = true;
    if (!this.flight) {
      this.wake();
      await old?.leave?.();
    }
    if (turn !== this.leaving) return;
    for (const p of this.places.values()) p.reach?.(false);
    this.places.get(to)?.approach?.();
    if (this.opening !== null) this.opening = Infinity;
    const away = this.pose.at.distanceTo(this.view(to).at);
    const eye = (this.places.get(to) ?? old)!.handle.getCenter(new THREE.Vector3());
    this.flight = { from: this.pose, to, eye, at: performance.now(), long: this.still ? 0 : 900 + Math.min(1100, away * 52), shares: new Map(this.shares) };
    this.here = to;
    this.root.dataset.walking = '';
    this.wake();
  }

  private rootOf(id: string): HTMLElement {
    return this.places.get(id)?.root ?? this.hall;
  }

  /** Everything that happens once you stand somewhere. */
  private settle(first = false): void {
    const place = this.places.get(this.here);
    const root = this.rootOf(this.here);
    for (const id of ['', ...this.places.keys()]) {
      this.rootOf(id).inert = id !== this.here;
      this.rootOf(id).classList.toggle('here', id === this.here);
    }
    this.home.hidden = !this.here;
    this.root.dataset.here = this.here;
    delete this.root.dataset.walking;
    document.title = root.dataset.title!;
    if (!first) {
      const next = this.here ? $('[tabindex="-1"]', root) : this.from && this.hall.contains(this.from) ? this.from : null;
      next?.focus({ preventScroll: true });
    }
    place?.arrive?.();
  }

  /* Where to look from ----------------------------------------------------------------------- */

  private low = 0;

  private view(id: string): Pose {
    const place = this.places.get(id);
    if (place) return place.pose(this.width, this.height);
    const most = this.pan.scrollWidth - this.pan.clientWidth;
    const walk = most > 0 ? (this.pan.scrollLeft / most) * 2 - 1 : 0;
    return overlook(stand, this.height, this.low, walk * aside(stand, this.width, this.height, this.low) + this.look.x * 0.32, -this.look.y * 0.14);
  }

  resize(): void {
    this.width = innerWidth;
    this.height = innerHeight;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.setSize(this.width, this.height, false);
    // The words at the bottom take what they need. On a wide window most of the floor is theirs already.
    this.low = this.width < 760 ? this.lead.offsetHeight : Math.max(110, this.lead.offsetHeight * 0.72);
    const walk = aside(stand, this.width, this.height, this.low);
    const inner = this.pan.firstElementChild as HTMLElement;
    const middle = !inner.style.width;
    inner.style.width = walk > 0.3 ? `${Math.round(this.width + walk * 62)}px` : '100%';
    if (middle) this.pan.scrollLeft = (this.pan.scrollWidth - this.pan.clientWidth) / 2;
    for (const p of this.places.values()) p.resize?.();
    this.toned = 0;
    this.wake();
  }

  /* Time ------------------------------------------------------------------------------------- */

  /** Set for testing: `?at=2026-06-21T12:00`. */
  private frozen = Date.parse(new URLSearchParams(location.search).get('at') ?? '');

  private now(): number {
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

  private tellTime(): boolean {
    const now = this.now();
    const date = new Date(now);
    const hours = lisbonHours(date);
    if (hours !== this.hours) {
      this.library.clock.set(this.day ? hours : Math.floor(hours * 3600) / 3600, !this.day && !this.still);
      this.hours = hours;
    }
    if (Math.abs(now - this.lit) > 15_000) {
      this.lit = now;
      const sun = sunOver(date);
      this.light = lightAt(sun);
      this.library.light(this.light, sun);
      this.toned = 0;
    }
    const said = `It is ${date.toLocaleTimeString('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' })} in Lisbon`;
    if (!this.day && this.clock.dataset.time !== said) {
      this.clock.dataset.time = said;
      this.clock.setAttribute('aria-label', `${said}. Show a whole day`);
      $('.time', this.clock).textContent = said;
    }
    return !!this.day;
  }

  /* Drawing ---------------------------------------------------------------------------------- */

  wake(): void {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (t: number): void => {
    this.frame = 0;
    if (document.hidden) return;
    const dt = Math.min(0.05, this.before ? (t - this.before) / 1000 : 0.016);
    const busy = this.paint(dt);
    this.before = busy ? t : 0;
    if (busy) this.wake();
  };

  private paint(dt: number): boolean {
    const time = performance.now();
    let busy = this.tellTime();

    // A shy version of moving your head.
    const near = Math.abs(this.look.tx - this.look.x) + Math.abs(this.look.ty - this.look.y);
    if (near > 0.002 && !this.here) {
      const k = 1 - Math.exp(-dt * 3.2);
      this.look.x += (this.look.tx - this.look.x) * k;
      this.look.y += (this.look.ty - this.look.y) * k;
      busy = true;
    }

    // Colour comes in from the left, one thing after the other.
    if (this.opening !== null) {
      this.opening += dt;
      const over = this.opening > 0.5 + this.places.size * 0.55 + 1.6;
      let k = 0;
      for (const p of this.places.values()) p.print?.(over ? 1 : clamp((this.opening - 0.5 - k++ * 0.55) / 1.6));
      if (over) this.opening = null;
      busy = true;
    }

    let share = 1;
    let landed = false;
    const goal = this.view(this.here);
    if (this.flight) {
      const { from, eye, at, long } = this.flight;
      const t = long ? clamp((time - at) / long) : 1;
      share = ease(t);
      this.pose = travel(from, goal, eye, this.width / this.height, share);
      landed = t >= 1;
      busy = true;
    } else this.pose = goal;

    for (const [id, p] of this.places) {
      const was = this.flight?.shares.get(id) ?? 0;
      const now = this.flight ? was + ((id === this.here ? 1 : 0) - was) * share : id === this.here ? 1 : 0;
      this.shares.set(id, now);
      if (p.update?.(time / 1000, dt, now)) busy = true;
    }

    const { renderer, camera } = this;
    const aspect = this.width / this.height;
    const place = this.places.get(this.here);
    renderer.toneMappingExposure = this.pose.exposure;
    if (this.flight || !place?.covers?.()) {
      aim(camera, this.pose, aspect);
      renderer.render(this.library.scene, camera);
    }
    // From a place you only see that place. From the hall, or on the way, you see everything.
    for (const p of this.places.values()) if (p === place || !place || this.flight) p.draw?.(renderer, this.pose, aspect, this.shares.get(p.id)!);

    if (!this.here) this.point();
    if (landed) {
      this.flight = null;
      this.settle();
    }
    return busy;
  }

  /* The things you can touch ------------------------------------------------------------------ */

  private corner = new THREE.Vector3();

  /** Keeps the links on top of what they stand for, and the words readable. */
  private point(): void {
    const put = (el: HTMLElement, box: THREE.Box3) => {
      let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < 8; i++) {
        this.corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(this.camera);
        const x = ((this.corner.x + 1) / 2) * this.width;
        const y = ((1 - this.corner.y) / 2) * this.height;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
      }
      el.style.transform = `translate(${((left + right) / 2).toFixed(1)}px, ${((top + bottom) / 2).toFixed(1)}px)`;
      el.style.setProperty('--w', `${(right - left).toFixed(1)}px`);
      el.style.setProperty('--h', `${(bottom - top).toFixed(1)}px`);
    };
    for (const [id, el] of this.spots) put(el, this.places.get(id)!.handle);
    put(this.clock, this.library.clock.box);

    if (!this.toned) {
      this.toned = 1;
      this.hall.dataset.ink = this.brightness(this.lead) > 0.19 ? 'dark' : 'light';
    }
  }

  /** How bright the picture is behind an element, from 0 to 1. Only right after drawing. */
  private brightness(el: HTMLElement): number {
    const gl = this.renderer.getContext();
    const box = el.getBoundingClientRect();
    const scale = this.renderer.getPixelRatio();
    const px = new Uint8Array(4);
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      const x = box.left + box.width * (0.08 + 0.4 * (i % 3));
      const y = box.top + box.height * (0.15 + 0.35 * Math.floor(i / 3));
      gl.readPixels(Math.round(x * scale), Math.round((this.height - y) * scale), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const [r, g, b] = [px[0]!, px[1]!, px[2]!].map((v) => (v / 255) ** 2.2) as [number, number, number];
      sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    return sum / 9;
  }
}
