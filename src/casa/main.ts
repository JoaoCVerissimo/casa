import * as THREE from 'three';
import { Casa, type Open, type Rooms } from './casa';
import { flagged } from '../mine/held';
import { waiting } from '../kitchen/timers/waiting';
import { begin as listen } from '../pocket/offer';
import { untouched } from './screen';
import { seek } from './seek';
import { ahead } from './shaders';

const root = document.querySelector<HTMLElement>('.casa')!;

/** The house needs WebGL. Without it, what is left is a page to read, which is fine too. */
function renderer(): THREE.WebGLRenderer | null {
  try {
    const it = untouched(new THREE.WebGLRenderer({
      canvas: root.querySelector<HTMLCanvasElement>('.scene')!,
      antialias: true,
      powerPreference: 'high-performance',
      // Most of the time only something small moves. Then the rest of the picture stays the way it is.
      preserveDrawingBuffer: true,
    }));
    it.shadowMap.enabled = true;
    it.shadowMap.type = THREE.PCFShadowMap;
    // Asking whether a shader is fine takes longer than using it, and only helps whoever wrote it.
    it.debug.checkShaderErrors = import.meta.env.DEV;
    // three.js remembers the answer. Later on, the graphics card has other things to do than to answer questions.
    it.capabilities.getMaxAnisotropy();
    return it;
  } catch {
    return null;
  }
}

/** The rooms there are. Nobody downloads one before they are about to walk in, except for the first one. */
const rooms: Rooms = {
  '': () => import('../library/room'),
  workshop: () => import('../workshop/room'),
  gym: () => import('../gym/room'),
  music: () => import('../music/room'),
  finance: () => import('../finance/room'),
  planetarium: () => import('../planetarium/room'),
  reading: () => import('../reading/room'),
  games: () => import('../games/room'),
  study: () => import('../study/room'),
  kitchen: () => import('../kitchen/room'),
  backroom: () => import('../backroom/room'),
};

const [at, sheet] = root.dataset.at!.split('/');
/** Where somebody comes in. */
const room = at! in rooms ? at! : '';

// What is on a sheet of paper does not have to wait for the room around it.
if (at === 'key') void import('../pocket/desk').then(({ pickUp }) => pickUp('key'));
if (at === 'paper') void import('../library/paper/desk').then(({ pickUp }) => pickUp('paper'));
if (room === 'workshop' && sheet) void import('../workshop/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'gym' && sheet) void import('../gym/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'finance' && sheet) void import('../finance/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'music' && sheet) void import('../music/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'planetarium' && sheet) void import('../planetarium/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'reading' && sheet) void import('../reading/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'backroom' && sheet) void import('../backroom/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'kitchen' && sheet) void import('../kitchen/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'games' && sheet) void import('../games/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));

// Somebody has something on the stove, and it has to ring no matter which room they are in.
if (waiting()) void import('../kitchen/timers/bell');

// The browser may offer to make an app of it any moment now.
listen();

// Whoever lives here may have done something on another device. It is good to know that before anybody looks at it.
if (flagged()) void import('../mine/trunk').then(({ trunk }) => trunk.begin());

const gl = renderer();
// Not every room has old books in it.
if (gl) ahead(gl, ['plain', 'pattern', ...(['', 'reading', 'study'].includes(room) ? ['bound' as const] : [])]);
const casa = gl && new Casa(root, gl, rooms, root.dataset.base!);
if (!casa) document.documentElement.classList.remove('live');
// The console can walk around as well: `casa.go('gym')`. The tests use it to look behind the scenes.
Object.assign(window, { casa });
if (casa) seek(root, casa);

/** Opens the house. The page has brought the first room along, see `Casa.astro`. */
export function begin(open: Open): void {
  rooms[room] = () => Promise.resolve({ open });
  casa?.start(root.dataset.at!).then(() => {
    // All of it got here, so the next time something gets lost is worth another try. See `Casa.astro`.
    try {
      sessionStorage.removeItem('lost');
    } catch {
      // Some browsers do not let anybody write anything down.
    }
  }, (why: unknown) => {
    // No connection, perhaps. There is still something to read.
    document.documentElement.classList.remove('live');
    throw why;
  });
}
