import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import type { Gadget } from '../casa/gadget';
import type { Vec } from '../casa/plan';
import { aim, facing } from '../casa/pose';
import type { Place } from '../casa/room';
import { toolPlace } from '../casa/tool';
import type { Board } from './board';
import { listen, pickUp, putDown } from './desk';
import type { Finance } from './finance';
import { line } from './lines';
import { list } from './market/list';
import { live } from './market/live';
import type { SheetId } from './pages';
import { BOARD, cellAt, FACE, ROOM, SMALL, SPOTS, type SpotId, VAULT, X } from './plan';
import { things } from './things';

const rootOf = (casa: Casa, id: SheetId) => casa.root.querySelector<HTMLElement>(`[data-finance="${id}"]`)!;

interface Flat {
  at: Vec;
  wide: number;
  high: number;
  /** Nobody may stand further away than this, or something would be in the way. In metres. */
  near?: number;
  handle: THREE.Box3;
  update: Place['update'];
}
/** Something flat on the wall, which wants to be seen from right in front of it. */
function flat(casa: Casa, id: SheetId, { at, wide, high, near = Infinity, handle, update }: Flat): Place {
  const root = rootOf(casa, id);
  const middle = new THREE.Vector3(...at);
  return {
    id: `finance/${id}`,
    root,
    handle,
    pose(width, height) {
      const sheet = root.querySelector<HTMLElement>('.sheet')!;
      const beside = !casa.stacked;
      const free = beside ? { w: width - sheet.offsetWidth - 28, h: height } : { w: width, h: height * 0.42 };
      const scale = Math.min((free.w * 0.94) / wide, (free.h * 0.8) / high);
      const lens = Math.max(0.34, height / 2 / scale / near);
      return facing(middle, 0, scale, lens, width, height, free.w / 2 + (beside ? 6 : 0), free.h * (beside ? 0.5 : 0.54));
    },
    approach: () => void pickUp(id),
    leave: () => putDown(id),
    update,
  };
}

/** Lets people touch a line of the board, to see more of what it is about. */
function lines(casa: Casa, { root, pose }: Place, board: Board): void {
  const layer = root.querySelector<HTMLElement>('.touch')!;
  const camera = new THREE.PerspectiveCamera();
  const p = new THREE.Vector3();
  const first = cellAt(0, 0)[1] + BOARD.pitch / 2;
  /** What is on the line below the pointer. */
  const at = (e: MouseEvent): number | null => {
    const { width, height } = casa;
    aim(camera, pose(width, height), width / height);
    p.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2, 0.5).unproject(camera).sub(camera.position);
    p.multiplyScalar((BOARD.z - camera.position.z) / p.z).add(camera.position);
    const row = Math.floor((first - p.y) / BOARD.pitch);
    return Math.abs(p.x - BOARD.x) < FACE.half && row >= 0 && row < list().wall.length ? row : null;
  };
  const point = (row: number | null) => {
    layer.style.cursor = row === null ? '' : 'pointer';
    board.point(row);
    casa.next();
  };
  layer.addEventListener('pointermove', (e) => point(e.pointerType === 'mouse' ? at(e) : null));
  layer.addEventListener('pointerleave', () => point(null));
  layer.addEventListener('click', (e) => {
    const row = at(e);
    // The sheet looks at the address, and it may not even be there yet.
    if (row !== null) location.replace(`#${list().wall[row]!.symbol}`);
  });
}

/** All the places in the finance room. The board and the clocks go on by themselves as long as somebody is in here. */
export function places(casa: Casa, { stage, board, cities, vault }: Finance): Place[] {
  const here = (to = casa.here) => to.split('/')[0] === 'finance';

  /** Writes down what is on the list, and what it costs, as far as anybody knows. */
  const write = () => {
    if (!here()) return;
    const { wall } = list();
    const { quotes, on } = live();
    live().want('board', wall.map((it) => it.live!));
    board.show(wall.map((it) => line(it, quotes.get(it.live!), on !== null)));
    casa.next();
  };
  live().hear(write);
  list().hear(write);
  let begun = 0;
  casa.walks.push((to, long) => {
    clearTimeout(begun);
    if (!here(to)) return live().want('board', []);
    // The prices can set out right away. The letters wait until somebody is through the door, so that nobody misses it.
    live().want('board', list().wall.map((it) => it.live!));
    begun = window.setTimeout(write, long * 550);
  });
  // Whoever comes straight in here sees it once the room is there.
  casa.spare(write);

  const stocks = flat(casa, 'stocks', {
    at: [BOARD.x, (FACE.low + FACE.high) / 2, BOARD.z],
    wide: FACE.half * 2 + 0.24,
    high: FACE.high - FACE.low + 0.24,
    handle: new THREE.Box3(new THREE.Vector3(BOARD.x - FACE.half - 0.1, FACE.low - 0.1, BOARD.z), new THREE.Vector3(BOARD.x + FACE.half + 0.1, FACE.high + 0.1, BOARD.z)),
    update: (_, dt) => board.update(dt, casa.still),
  });
  lines(casa, stocks, board);
  const steel = flat(casa, 'vault', {
    at: [VAULT.x, VAULT.y, ROOM.north + 0.1],
    wide: 2.5,
    high: 2.44,
    // The sofa stands right behind whoever looks in.
    near: 3.4,
    handle: vault.handle,
    update: (_, dt) => vault.update(dt, casa.still),
  });
  listen('vault', (news) => {
    vault.hear(news);
    casa.next();
    return !casa.still;
  });
  return [
    stocks,
    {
      ...steel,
      approach() {
        vault.open(true);
        steel.approach!();
      },
      leave() {
        vault.open(false);
        return steel.leave!();
      },
      reach: (on) => void (casa.still || vault.reach(on)),
    },
    flat(casa, 'markets', {
      at: [X, SMALL.y - 0.02, ROOM.north],
      wide: 3.7,
      high: 0.9,
      // The chandelier hangs further back.
      near: 3.9,
      handle: cities.box,
      update: () => cities.changed(),
    }),
    ...(Object.keys(SPOTS) as SpotId[]).map((id) =>
      toolPlace(casa, stage, {
        id: `finance/${id}`,
        root: rootOf(casa, id),
        spot: SPOTS[id],
        gadget: things[id]() as Gadget<unknown>,
        listen: (hear) => listen(id, hear),
        pickUp: () => void pickUp(id),
        putDown: () => putDown(id),
      }),
    ),
  ];
}
