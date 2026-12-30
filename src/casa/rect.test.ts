import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { covers, join, meet, outline, spared } from './rect';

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

describe('two things that can be touched', () => {
  const book = part(100, 200, 60, 20);
  it('are in the way of each other where one lies over the middle of the other one', () => {
    expect(covers(part(110, 190, 50, 40), book)).toBe(true);
    expect(covers(part(180, 190, 50, 40), book)).toBe(false);
    expect(covers(part(110, 100, 50, 40), book)).toBe(false);
  });
  it('are larger for a finger than they look', () => {
    // It ends 6 pixels above the middle half of the book, and a finger gets hold of it 7 pixels further down.
    expect(covers(part(105, 149, 50, 50), book)).toBe(true);
    expect(covers(part(105, 145, 50, 50), book)).toBe(false);
    // However small something is, it takes 48 pixels to touch it.
    expect(covers(part(128, 184, 4, 4), book)).toBe(true);
  });
  it('may stand in front of each other as long as the middle stays free', () => expect(covers(part(0, 330, 60, 60), part(0, 0, 200, 400))).toBe(false));
});

describe('the room for a finger around something small', () => {
  const key = part(100, 100, 8, 14);
  it('is all there where there is nothing else', () => {
    expect(spared(key, [key])).toEqual([0, 0, 0, 0]);
    // It is 48 pixels wide, so 20 on each side.
    expect(spared(key, [part(128, 80, 60, 60), part(0, 0, 80, 200)])).toEqual([0, 0, 0, 0]);
  });
  it('ends where its neighbour begins, on whichever side that is', () => {
    expect(spared(key, [part(120, 60, 60, 120)])).toEqual([0, 8, 0, 0]);
    expect(spared(key, [part(20, 60, 65, 120)])).toEqual([0, 0, 0, 5]);
    expect(spared(key, [part(60, 40, 120, 50)])).toEqual([7, 0, 0, 0]);
    expect(spared(key, [part(60, 122, 120, 50)])).toEqual([0, 0, 9, 0]);
    // Two of them, one after the other.
    expect(spared(key, [part(120, 60, 60, 120), part(60, 40, 120, 50)])).toEqual([7, 8, 0, 0]);
  });
  it('gives away the smaller side at a corner', () => expect(spared(key, [part(118, 40, 200, 51)])).toEqual([8, 0, 0, 0]));
  it('never becomes so small that nobody could touch it', () => {
    // They nearly touch. So 24 pixels stay, even if some of those are on the neighbour.
    expect(spared(key, [part(60, 40, 120, 59)])).toEqual([12, 0, 0, 0]);
    expect(spared(key, [part(60, 40, 120, 64)])).toEqual([12, 0, 0, 0]);
  });
  it('is not given to what lies on top anyway', () => expect(spared(part(100, 100, 40, 40), [part(142, 100, 8, 14)])).toEqual([0, 0, 0, 0]));
  it('stays with a cat that stands in front of a door', () => expect(spared(part(100, 100, 30, 20), [part(80, 40, 90, 200)])).toEqual([0, 0, 0, 0]));
});

describe('something flat, like the opening of a door', () => {
  const camera = new THREE.PerspectiveCamera(90, 1, 0.1, 100);
  camera.updateMatrixWorld();
  const door = (z: number) => new THREE.Box3(new THREE.Vector3(-1, -1, z), new THREE.Vector3(1, 1, z));
  it('has an outline of exactly its size', () => expect(outline(door(-4), camera, 400, 400, 0)).toEqual(part(150, 150, 100, 100)));
  it('has none once it is behind you', () => expect(outline(door(4), camera, 400, 400, 0)).toBeNull());
});
