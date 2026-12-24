import * as THREE from 'three';
import type { Casa } from './casa';
import { lightAt } from './light';
import { aim, framed, type Pose, type Stand } from './pose';

/**
 * Takes the pictures for `pnpm postcards`, see `scripts/postcards.ts`. Nobody else ever downloads this file.
 * The visitor has to be in another room meanwhile, so that everything in this one is still where it belongs.
 */

/** How far a picture goes to each side of where you look, up, and down, for every metre away. */
export interface Frame {
  side: number;
  up: number;
  down: number;
}

/** What somebody sees of a room in a window like this one, and from where. */
export async function seen(casa: Casa, id: string): Promise<{ frame: Frame; stand: Stand }> {
  const { stand } = await casa.enter(id);
  const { width, height } = casa;
  const { focal, horizon } = framed(stand, width, height, casa.halls.get(id)!.low);
  return { frame: { side: width / 2 / focal, up: horizon / focal, down: (height - horizon) / focal }, stand };
}

/** A room with the sun so many degrees above the horizon, though behind a cloud, and with nobody in it. */
export async function take(casa: Casa, id: string, degrees: number, { side, up, down }: Frame, wide: number): Promise<string> {
  const { stage, stand, things, alive, light } = await casa.enter(id);
  const sun = { height: (degrees * Math.PI) / 180, from: Math.PI };
  light({ ...lightAt(sun), sun: [0, 0, 0] }, sun);
  for (const thing of things) thing.update?.(0, 0.001, 0, false);
  for (const { it, shade } of alive) {
    it.visible = false;
    for (const v of shade?.value ?? []) v.set(0, 0, 0, 0);
  }
  // Whatever is polished does not look up more often than that.
  await new Promise((go) => setTimeout(go, 250));

  const high = Math.round((wide * (up + down)) / (side * 2));
  const pose: Pose = {
    at: new THREE.Vector3(stand.x, stand.eye, stand.z), turn: new THREE.Quaternion(),
    lens: (up + down) / 2, shift: [0, (down - up) / (up + down)], exposure: 1,
  };
  const { renderer } = casa;
  const camera = new THREE.PerspectiveCamera();
  aim(camera, pose, wide / high);
  renderer.setDrawingBufferSize(wide, high, 1);
  renderer.toneMappingExposure = pose.exposure;
  renderer.setScissorTest(false);
  stage.polish();
  renderer.render(stage.scene, camera);
  for (const thing of things) thing.draw?.(renderer, pose, wide / high, 0);
  return renderer.domElement.toDataURL('image/png');
}
