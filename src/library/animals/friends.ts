import type { Vector3 } from 'three';

/** What the animals know about each other. */
export interface Friends {
  /** Where the owl is, and whether it is in the air. */
  owl: Vector3 | null;
  flying: boolean;
  /** Where the cat is. */
  cat: Vector3 | null;
}

/** Every picture of a story is either a way to be, or a number of seconds in which nothing happens. */
export type Story<Shape, T = void> = Generator<Shape | number, T, void>;
