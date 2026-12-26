import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { join, meet, outline } from './rect';

const part = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe('parts of the window', () => {
  it('have in common what is in both of them', () => {
    expect(meet(part(0, 0, 100, 80), part(60, 20, 100, 30))).toEqual(part(60, 20, 40, 30));
    expect(meet(part(10, 10, 20, 20), part(0, 0, 100, 100))).toEqual(part(10, 10, 20, 20));
  });
  it('have nothing in common when they only touch', () => {
    expect(meet(part(0, 0, 50, 50), part(50, 0, 50, 50))).toBeNull();
    expect(meet(part(0, 0, 50, 50), part(0, 90, 50, 50))).toBeNull();
  });
  it('become one that is around both', () => {
    expect(join(part(0, 0, 10, 10), part(30, 40, 10, 10))).toEqual(part(0, 0, 40, 50));
    expect(join(null, part(1, 2, 3, 4))).toEqual(part(1, 2, 3, 4));
  });
});

describe('something flat, like the opening of a door', () => {
  const camera = new THREE.PerspectiveCamera(90, 1, 0.1, 100);
  camera.updateMatrixWorld();
  const door = (z: number) => new THREE.Box3(new THREE.Vector3(-1, -1, z), new THREE.Vector3(1, 1, z));
  it('has an outline of exactly its size', () => expect(outline(door(-4), camera, 400, 400, 0)).toEqual(part(150, 150, 100, 100)));
  it('has none once it is behind you', () => expect(outline(door(4), camera, 400, 400, 0)).toBeNull());
});
