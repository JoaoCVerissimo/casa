import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { aim } from '../casa/pose';
import type { Place } from '../casa/room';

/** Finds out where somebody points on something flat. `up` is which way it faces. */
export function pointer(casa: Casa, place: () => Place, on: THREE.Vector3, up = new THREE.Vector3(0, 1, 0)): (e: { clientX: number; clientY: number }) => THREE.Vector3 | null {
  const camera = new THREE.PerspectiveCamera();
  const flat = new THREE.Plane().setFromNormalAndCoplanarPoint(up, on);
  const ray = new THREE.Ray();
  return ({ clientX, clientY }) => {
    const { width, height } = casa;
    aim(camera, place().pose(width, height), width / height);
    ray.origin.copy(camera.position);
    ray.direction.set((clientX / width) * 2 - 1, 1 - (clientY / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    return ray.intersectPlane(flat, new THREE.Vector3());
  };
}
