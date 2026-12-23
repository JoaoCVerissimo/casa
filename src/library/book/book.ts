import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import type { Place } from '../../casa/room';
import { Bright } from '../../casa/bright';
import { aim, type Pose } from '../../casa/pose';
import { exposed, PRINT } from '../../casa/screen';
import { Shaders } from '../../casa/shaders';
import { air, probe } from '../stuff';
import { HALL, LAMP, OCULUS, SPOT, TABLE } from '../plan';
import { PopUp, SIZE } from './popup';
import { cover, spreads } from './scenes';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string, root: ParentNode) => [...root.querySelectorAll<T>(q)];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Metres in one unit of the book, which makes it a big one: 54 by 66 centimetres. */
const SCALE = 0.125;
const lies = new THREE.Vector3(SPOT.x, TABLE.top, SPOT.z);

export function book(casa: Casa): Place {
  const root = $('.book', document);
  const pages = $('.pages', root);
  const words = all('.words', root);
  const marks = all('.marks a', root);
  const ids = ['', ...spreads.map((s) => s.id)];
  const inks = [cover.ink, ...spreads.map((s) => s.scene.ink)];
  const pop = new PopUp(casa.still, Math.min(screen.width, screen.height) < 620, casa.renderer.capabilities.getMaxAnisotropy());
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
    root.style.setProperty('--on', inks[now]!);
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
  addEventListener('keydown', (e) => {
    if (!open || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') turn(here + 1);
    if (e.key === 'ArrowLeft') turn(here - 1);
  });
  addEventListener('popstate', () => open && casa.where() === 'book' && turn(Math.max(0, ids.indexOf(location.hash.slice(1)))));
  addEventListener('pointermove', (e) => {
    if (open && e.pointerType === 'mouse') pop.point((e.clientX / casa.width) * 2 - 1, (e.clientY / casa.height) * 2 - 1);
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
    // Around noon in summer the sun gets as far as the table.
    const to = air.uSun.value;
    if (to.y < 0.05 || !sun[0]) return;
    const far = (HALL.top - TABLE.top) / to.y;
    const off = Math.hypot(SPOT.x + to.x * far - OCULUS.x, SPOT.z + to.z * far - OCULUS.z);
    const lit = 1 - smooth(OCULUS.r - 0.35, OCULUS.r + 0.35, off);
    room.sun.lerp(some.setRGB(...sun), lit);
    room.from.lerp(to.clone().multiplyScalar(11), lit);
  }

  /* The table takes the colour of the page ----------------------------------------------------- */

  const paint = new THREE.Scene();
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 160).rotateX(-Math.PI / 2), new Bright({ depthTest: false, depthWrite: false }));
  paint.add(pool);
  const flat = new Shaders(casa.renderer, paint, camera);

  /** From where the book is to where the room is. */
  const inBook = ({ at, ...pose }: Pose): Pose => ({ ...pose, at: at.clone().sub(lies).divideScalar(SCALE) });
  const inRoom = ({ at, ...pose }: Pose): Pose => ({ ...pose, at: at.clone().multiplyScalar(SCALE).add(lies) });

  const wide = (SIZE.wide / 2) * SCALE;
  const edge = SPOT.z + (SIZE.deep / 2) * SCALE;
  return {
    id: 'book',
    root,
    handle: new THREE.Box3(
      new THREE.Vector3(SPOT.x - wide, TABLE.top, edge - Math.cos(SIZE.lean) * SIZE.deep * SCALE),
      new THREE.Vector3(SPOT.x + wide, TABLE.top + Math.sin(SIZE.lean) * SIZE.deep * SCALE, edge),
    ),
    pose: (width, height) => inRoom(pop.view(width, height, performance.now() / 1000)),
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
      pop.lean = 1 - smooth(0.12, 0.8, share);
      pop.share = smooth(0.55, 1, share);
      return pop.update(seconds, dt, open) || (open && !casa.still) || (pop.peek && !share);
    },
    ready: () => pop.start().then(() => shaders.send()).then(() => flat.send()),
    draw(renderer, pose, aspect, share) {
      const flood = smooth(0.5, 1, share);
      renderer.autoClear = false;
      aim(camera, inBook(pose), aspect, 1 / SCALE);
      exposed(renderer, PRINT, () => {
        if (share >= 1) {
          renderer.setClearColor(some.copy(pop.now.table).convertLinearToSRGB());
          renderer.clear();
        } else if (flood > 0) {
          // It starts under the book, and ends up being everything there is.
          pool.scale.setScalar(2.4 * (44 / 2.4) ** flood);
          pool.material.color.copy(pop.now.table);
          renderer.render(paint, camera);
          renderer.clearDepth();
        }
        renderer.render(pop.world, camera);
      });
      renderer.autoClear = true;
    },
    covers: () => open,
    resize() {
      const low = casa.height < 520 && casa.width > casa.height;
      root.classList.toggle('low', low);
      pop.resize(casa.width, words.map((w) => w.offsetHeight), low ? words[0]!.offsetWidth : 0);
      turn(here, true);
      read();
    },
  };
}
