import { Vector3 } from 'three';

/** How the light is at one place: what comes from the west, the east, below, above, the north and the south, for every kind of light. */
export type Around = number[][];

/** The light around something that moves. Every material that has been told to use it follows. */
export class Probe {
  /** Six sides, two times three kinds of light each. The way `material.ts` wants them. */
  readonly value = Array.from({ length: 12 }, () => new Vector3());

  constructor(at?: Around) {
    if (at) this.set([at, 1]);
  }

  /** Somewhere between a few places, by how much of each. */
  set(...some: (readonly [at: Around, share: number])[]): void {
    this.value.forEach((v, i) => {
      v.set(0, 0, 0);
      const from = i % 2 ? 3 : 0;
      for (const [at, share] of some) {
        const side = at[i >> 1]!;
        v.x += side[from]! * share;
        v.y += side[from + 1]! * share;
        v.z += side[from + 2]! * share;
      }
    });
  }
}
