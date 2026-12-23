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
    });
    it.shadowMap.enabled = true;
    it.shadowMap.type = THREE.PCFShadowMap;
    it.toneMapping = THREE.NeutralToneMapping;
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

/** A tool does not have to wait for the room around it. */
const [room, tool] = root.dataset.at!.split('/');
if (room === 'workshop' && tool) void import('../workshop/desk').then(({ pickUp }) => pickUp(tool as Parameters<typeof pickUp>[0]));

const gl = renderer();
if (gl) void new Casa(root, gl, rooms, root.dataset.base!).start(root.dataset.at!);
else document.documentElement.classList.remove('live');
