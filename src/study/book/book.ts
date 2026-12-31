import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { swiped } from '../../casa/dom';
import type { Place } from '../../casa/room';
import type { Stage } from '../../casa/stage';
import { aim, type Pose } from '../../casa/pose';
import { exposed, PRINT } from '../../casa/screen';
import { Shaders } from '../../casa/shaders';
import { air, probe } from '../stuff';
import { LAMP, SPOT, TABLE } from '../plan';
import { AJAR, PopUp, SIZE } from './popup';
import { spreads } from './scenes';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string, root: ParentNode) => [...root.querySelectorAll<T>(q)];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Metres in one unit of the book, which makes it a big one: 54 by 66 centimetres. */
const SCALE = 0.125;
/** Every page has a light of its own. So much of it is in there, and the rest is the light of the room. */
const PAGE = 0.6;
/** How bright its paper gets at the most, where 1 is as bright as a screen can be. */
const WHITE = 0.96;
const lies = new THREE.Vector3(SPOT.x, TABLE.top, SPOT.z);

export function book(casa: Casa, stage: Stage): Place {
  const root = $('.book', document);
  const pages = $('.pages', root);
  const words = all('.words', root);
  const marks = all('.marks a', root);
  const ids = ['', ...spreads.map((s) => s.id)];
  const pop = new PopUp(casa.still, casa.small, casa.renderer.capabilities.getMaxAnisotropy(), {
    wide: TABLE.long / SCALE, deep: TABLE.wide / SCALE, x: (TABLE.x - SPOT.x) / SCALE, z: (TABLE.z - SPOT.z) / SCALE,
  });
  const camera = new THREE.PerspectiveCamera();
  let here = 0;
  let open = false;
  /** When it was last drawn, in seconds. */
  let drawn = 0;

  /** It is paper in its own light, so it has shaders of its own as well. */
  const shaders = new Shaders(casa.renderer, pop.world, camera);
  // The first spread is cut out while nobody is looking.
  casa.spare(() => pop.prepare(1).then(() => shaders.send()));

  /* Turning pages ----------------------------------------------------------------------------- */

  function read(): void {
    const p = pages.scrollTop / casa.height;
    if (open) pop.progress = p;
    const now = Math.min(spreads.length, Math.max(0, Math.round(p)));
    words.forEach((w, i) => (w.style.opacity = String(Math.max(0, 1 - Math.abs(p - i) * 2.6))));
    casa.wake();
    if (now === here && root.dataset.page) return;
    here = now;
    root.dataset.page = String(now);
    marks.forEach((m, i) => (i + 1 === now ? m.setAttribute('aria-current', 'step') : m.removeAttribute('aria-current')));
    if (open) history.replaceState(history.state, '', `${location.pathname}${location.search}${now ? `#${ids[now]}` : ''}`);
  }
  pages.addEventListener('scroll', read, { passive: true });

  const turn = (to: number, at = false) =>
    pages.scrollTo({ top: Math.min(spreads.length, Math.max(0, to)) * casa.height, behavior: at || casa.still ? 'instant' : 'smooth' });
  root.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (a) {
      e.preventDefault();
      turn(ids.indexOf(a.hash.slice(1)));
    } else if (!(e.target as Element).closest('.words, .marks')) turn(here + (e.clientX > casa.width / 2 || !here ? 1 : -1));
  });
  swiped(root, (way) => turn(here + way));
  addEventListener('keydown', (e) => {
    if (!open || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') turn(here + 1);
    if (e.key === 'ArrowLeft') turn(here - 1);
  });
  addEventListener('popstate', () => open && casa.where() === 'study/book' && turn(Math.max(0, ids.indexOf(location.hash.slice(1)))));
  addEventListener('pointermove', (e) => {
    if (open && !casa.still && e.pointerType === 'mouse') pop.point((e.clientX / casa.width) * 2 - 1, (e.clientY / casa.height) * 2 - 1);
  });

  /* The light it lies in ---------------------------------------------------------------------- */

  const measured = probe('book');
  /** What comes from one of six directions, as this book's lamps count it. */
  const from = (out: THREE.Color, side: number, share: number) => {
    out.setRGB(0, 0, 0);
    air.uLight.value.forEach((light, i) => {
      out.r += light.r * measured[side]![i]!;
      out.g += light.g * measured[side]![i]!;
      out.b += light.b * measured[side]![i]!;
    });
    return out.multiplyScalar(Math.PI * share);
  };
  const some = new THREE.Color();
  const point = new THREE.Vector3();
  /** Towards the reading lamp, which is what throws its shadow at night. */
  const lamp = new THREE.Vector3(LAMP.x, LAMP.y, LAMP.z).sub(lies).normalize().multiplyScalar(11);
  function settle(): void {
    const { room } = pop;
    const { sun, night } = casa.light;
    from(room.sky, 3, 0.86);
    room.sky.add(from(some, 5, 0.2));
    from(room.ground, 2, 0.8);
    from(room.sun, 5, 0.34).lerp(from(some, 1, 1.3).add(from(some.clone(), 5, 0.3)), night);
    room.from.set(-2.5, 9, 6).lerp(lamp, night);
    // Late in the afternoon the sun gets as far as the desk. It comes and goes over the width of the book.
    if (sun[0]) {
      const lit = Array.from({ length: 12 }, (_, i) => stage.sunny(point.copy(lies).setX(lies.x + i * 0.05 - 0.275))).filter(Boolean).length / 12;
      room.sun.lerp(some.setRGB(...sun), lit);
      room.from.lerp(point.copy(air.uSun.value).multiplyScalar(11), lit);
    }
    // White paper in the sun is too bright to read. Eyes get used to that, so here nothing gets brighter than white.
    const flat = (room.sky.r + (room.sun.r * room.from.y) / room.from.length()) / Math.PI;
    for (const light of [room.sky, room.ground, room.sun]) light.multiplyScalar(Math.min(1, WHITE / flat));
  }

  /** From where the book is to where the room is. */
  const inBook = ({ at, ...pose }: Pose): Pose => ({ ...pose, at: at.clone().sub(lies).divideScalar(SCALE) });
  const inRoom = ({ at, ...pose }: Pose): Pose => ({ ...pose, at: at.clone().multiplyScalar(SCALE).add(lies) });

  /** Half of what it takes on the table, across and deep. It does not lie straight. */
  const [wide, deep] = [[SIZE.wide, SIZE.deep], [SIZE.deep, SIZE.wide]].map(([a, b]) => (a! * Math.cos(SIZE.askew) + b! * Math.sin(SIZE.askew)) * 0.5 * SCALE) as [number, number];
  const handle = new THREE.Box3(new THREE.Vector3(-wide, 0, -deep), new THREE.Vector3(wide, SIZE.high * SCALE, deep)).translate(lies);
  /** Where something changes when the cover goes up a little, and when a page gets turned. Shadows are part of that. */
  const lifted = handle.clone().expandByVector(new THREE.Vector3(0.12, 0.26, 0.12));
  const { open: { side, far, near, high } } = SIZE;
  const spread = new THREE.Box3(new THREE.Vector3(-side, 0, far), new THREE.Vector3(side, high, near));
  spread.min.multiplyScalar(SCALE).add(lies);
  spread.max.multiplyScalar(SCALE).add(lies);
  return {
    id: 'study/book',
    root,
    handle,
    pose: (width, height) => inRoom(pop.view(width, height)),
    reach(on) {
      pop.peek = on;
      if (on) void pop.prepare(1);
    },
    approach() {
      pop.peek = false;
      const to = Math.max(0, ids.indexOf(location.hash.slice(1)));
      turn(to, true);
      read();
      void pop.prepare(Math.max(1, to));
    },
    arrive() {
      open = true;
      read();
    },
    async leave() {
      open = false;
      pop.progress = 0;
      pop.point(0, 0);
      while (!casa.still && pop.shown > 0.3) await new Promise(requestAnimationFrame);
    },
    update(seconds, dt, share) {
      // A page can stay open for an hour. While nobody does anything, every other picture is enough.
      if (open && casa.quiet > 20 && pop.rests && seconds - drawn < 0.026) return 0.012;
      drawn = seconds;
      settle();
      pop.share = PAGE * smooth(0.3, 1, share);
      const turns = pop.update(seconds, dt, open);
      if (!turns && !(open && !casa.still)) return false;
      return open || pop.shown > AJAR ? spread : lifted;
    },
    ready: () => pop.start().then(() => shaders.send()),
    draw(renderer, pose, aspect) {
      renderer.autoClear = false;
      aim(camera, inBook(pose), aspect, 1 / SCALE);
      exposed(renderer, PRINT, () => renderer.render(pop.world, camera));
      renderer.autoClear = true;
    },
    resize() {
      const low = casa.height < 520 && casa.width > casa.height;
      root.classList.toggle('low', low);
      pop.resize(casa.width, words.map((w) => w.offsetHeight), low ? words[0]!.offsetWidth : 0);
      turn(here, true);
      read();
    },
  };
}
