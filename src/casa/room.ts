import type * as THREE from 'three';
import type { Sun } from '../lib/sun';
import type { Light } from './light';
import type { Vec } from './plan';
import type { Pose, Stand } from './pose';
import type { Stage } from './stage';

/**
 * How a house is put together. It has rooms, a room has things in it, and some things are places:
 * you can go there and look at them from close by.
 *
 * Everything has an address. The library is the front page, so what is in there is only called `rules`.
 * Things in other rooms carry the name of their room: `workshop/crop` is at `/workshop/crop/`.
 */

/** Something you can touch. Touching it leads to whatever has the same address: a place, or a room, if it is a door. */
export interface Thing {
  id: string;
  /** What you touch, in metres. */
  handle: THREE.Box3;
  /** Somebody is about to touch it. */
  reach?(on: boolean): void;
  /**
   * Moves things along. `share` is how much of the way there the camera is, and `beyond` tells a door
   * that the room behind it can be seen. True means it is not finished. A box means that as well, but
   * nothing outside of it has changed, so only that part gets drawn again. A number means that there is
   * nothing to see for so many seconds.
   */
  update?(seconds: number, dt: number, share: number, beyond: boolean): boolean | number | THREE.Box3;
  /** Gets ready whatever it draws by itself, before anybody sees the room. */
  ready?(): Promise<void>;
  /**
   * Draws something of its own in front of the room. While somebody stands there, the room behind it is a picture,
   * until something in there changes. So nothing of the room may be in front of it.
   */
  draw?(renderer: THREE.WebGLRenderer, pose: Pose, aspect: number, share: number): void;
  /** What it draws can be seen from the other places in the room as well, like pieces on a table. */
  around?: boolean;
}

export interface Place extends Thing {
  root: HTMLElement;
  /** Where to stand to look at it, in a window of this size. */
  pose(width: number, height: number): Pose;
  /** What stays in sight on the way there and back, if it is not the handle. */
  middle?(): THREE.Vector3;
  /** The camera sets out for it. */
  approach?(): void;
  /** The camera is there. */
  arrive?(): void;
  /** Somebody wants to leave. The camera waits until this is done. */
  leave?(): Promise<void> | void;
  resize?(): void;
}

export interface Room {
  /** Its address. The library has none, because that is where the house begins. */
  id: string;
  /** Its scene, its sun and its mirror. */
  stage: Stage;
  /** How high above the ground its floor is. In the room itself, everything is measured from there. */
  floor?: number;
  /** Where to stand to see all of it. */
  stand: Stand;
  things: Thing[];
  /** How to get in from the room it lies behind: a point in front of the door, and one behind it. Those are measured from the ground. */
  door?: [front: Vec, behind: Vec];
  clock?: { box: THREE.Box3; set(hours: number, ticking: boolean): void };
  /** Whoever and whatever moves in here all by itself, and where the floor is darker because of that. A postcard shows the room without them. */
  alive: { it: THREE.Object3D; shade?: { value: THREE.Vector4[] } }[];
  /** Sets the time of day. While it is as light or as dark as before, nobody asks for it again. */
  light(light: Light, sun: Sun): void;
  /** Unless the time itself can be seen in here, like in a sky full of stars. */
  timely?: true;
}

export const isPlace = (thing?: Thing): thing is Place => !!thing && 'root' in thing;
