import * as THREE from 'three';
import { Casa, type Rooms } from './casa';

const root = document.querySelector<HTMLElement>('.casa')!;

/** The house needs WebGL. Without it, what is left is a page to read, which is fine too. */
function renderer(): THREE.WebGLRenderer | null {
  try {
    const it = new THREE.WebGLRenderer({
      canvas: root.querySelector<HTMLCanvasElement>('.scene')!,
      antialias: true,
      powerPreference: 'high-performance',
      // Most of the time only something small moves. Then the rest of the picture stays the way it is.
      preserveDrawingBuffer: true,
    });
    it.shadowMap.enabled = true;
    it.shadowMap.type = THREE.PCFShadowMap;
    it.toneMapping = THREE.NeutralToneMapping;
    // Asking whether a shader is fine takes longer than using it, and only helps whoever wrote it.
    it.debug.checkShaderErrors = import.meta.env.DEV;
    return it;
  } catch {
    return null;
  }
}

/** The rooms there are. Nobody downloads one before they are about to walk in. */
const rooms: Rooms = {
  '': () => import('../library/room'),
  workshop: () => import('../workshop/room'),
  gym: () => import('../gym/room'),
};

/** What is on a sheet of paper does not have to wait for the room around it. */
const [room, sheet] = root.dataset.at!.split('/');
if (room === 'workshop' && sheet) void import('../workshop/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));
if (room === 'gym' && sheet) void import('../gym/desk').then(({ pickUp }) => pickUp(sheet as Parameters<typeof pickUp>[0]));

const gl = renderer();
if (gl) {
  const casa = new Casa(root, gl, rooms, root.dataset.base!);
  // While building, the console can walk around as well: `casa.go('gym')`.
  if (import.meta.env.DEV) Object.assign(window, { casa });
  void casa.start(root.dataset.at!);
} else document.documentElement.classList.remove('live');
