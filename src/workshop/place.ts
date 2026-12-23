import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import type { Vec } from '../casa/plan';
import { facing } from '../casa/pose';
import type { Place } from '../casa/room';
import type { Stage } from '../casa/stage';
import type { Gadget } from './gadget';
import { listen, pickUp, putDown } from './desk';
import { SPOTS } from './plan';
import { things } from './things';
import type { Tool, ToolId } from './tools';

/** A tool as a place to go to: the thing on the bench, and next to it a sheet of paper that does the work. */
export function place(casa: Casa, stage: Stage, tool: Tool & { id: ToolId }): Place {
  const root = casa.root.querySelector<HTMLElement>(`[data-tool="${tool.id}"]`)!;
  const { at, turn, size } = SPOTS[tool.id] as { at: Vec; turn: number; size: Vec };
  const gadget = things[tool.id]() as Gadget<unknown>;
  gadget.group.position.set(...at);
  gadget.group.rotation.y = turn;
  stage.scene.add(gadget.group);
  gadget.group.updateMatrixWorld(true);

  /** There is news, and nobody has seen what it did. */
  let fresh = false;
  listen(tool.id, (news) => {
    gadget.hear?.(news);
    fresh = true;
    casa.next();
    return !casa.still;
  });

  const { look } = gadget;
  const middle = new THREE.Vector3(...look.at).applyMatrix4(gadget.group.matrixWorld);
  const [w, h, d] = size;
  const reach = Math.max(w, d) / 2;

  /** Where the thing is, everything that changes when it moves, and whether it stands in the sun. */
  const [body, part] = [new THREE.Box3(), new THREE.Box3()];
  let shades = false;
  const around = () => {
    part.copy(body.setFromObject(gadget.group)).expandByScalar(0.04);
    shades = stage.cast(body, part, shades);
    return part;
  };

  return {
    id: `workshop/${tool.id}`,
    root,
    handle: new THREE.Box3(new THREE.Vector3(at[0] - reach, at[1], at[2] - d / 2), new THREE.Vector3(at[0] + reach, at[1] + h, at[2] + d / 2)),
    pose(width, height) {
      const sheet = root.querySelector<HTMLElement>('.sheet')!;
      // The sheet takes the right side of a wide window, and the bottom of a narrow one.
      const beside = !casa.stacked;
      const free = beside ? { w: width - sheet.offsetWidth - 28, h: height } : { w: width, h: height * 0.42 };
      const scale = Math.min((free.w * 0.8) / look.wide, (free.h * (beside ? 0.62 : 0.74)) / look.high);
      return facing(middle, turn + (look.turn ?? 0), scale, 0.3, width, height, free.w / 2, beside ? free.h * 0.52 : free.h * 0.56, look.nod ?? 0.16);
    },
    approach: () => void pickUp(tool.id),
    leave: () => putDown(tool.id),
    reach: (on) => void (casa.still || gadget.reach?.(on)),
    update(seconds, dt, share) {
      const moves = gadget.update?.(seconds, dt, share) || fresh;
      fresh = false;
      // Whoever asked for less movement only sees how it ends.
      if (moves && casa.still) for (let i = 1; i < 400 && gadget.update?.(seconds + i * 0.03, 0.03, share); i++);
      return moves && around();
    },
  };
}
