/**
 * Which keys of the piano are down at the moment, and who has pressed them. The keys in the room, the ones on paper, a
 * wire, a microphone and the house itself all tell it here, and whoever wants to know listens.
 */
/** A `wire` is a piano that makes its own sound, and so does the one that an `ear` hears. */
export type From = 'hand' | 'house' | 'ear' | 'wire';
export interface Pressed {
  key: number;
  /** From 0 to 1. */
  strength: number;
  from: From;
  /** When it was, on the clock that events have, in milliseconds. */
  time: number;
}
type Ear = (key: number, pressed: Pressed | null) => void;

const ears = new Set<Ear>();
const down = new Map<number, Pressed>();
let wanted: readonly number[] = [];

export const hub = {
  /** The strings, as long as somebody is there to hear them. */
  strings: null as { press(key: number, strength: number): void; release(key: number): void } | null,
  down: down as ReadonlyMap<number, Pressed>,
  /** The keys that come next, if somebody would like to see them. */
  get wanted(): readonly number[] {
    return wanted;
  },
  set wanted(keys) {
    if (keys.length === wanted.length && keys.every((k, i) => k === wanted[i])) return;
    wanted = keys;
    for (const ear of ears) ear(-1, null);
  },

  press(key: number, strength = 0.65, from: From = 'hand', time = performance.now()): void {
    const it: Pressed = { key, strength, from, time };
    down.set(key, it);
    // What the house plays is already on its way, and a real piano can be heard without us.
    if (from === 'hand') hub.strings?.press(key, strength);
    for (const ear of ears) ear(key, it);
  },
  release(key: number): void {
    const it = down.get(key);
    if (!it) return;
    down.delete(key);
    if (it.from === 'hand') hub.strings?.release(key);
    for (const ear of ears) ear(key, null);
  },
  /** All hands off. */
  clear(): void {
    for (const key of [...down.keys()]) hub.release(key);
    hub.wanted = [];
  },
  /** Tells somebody about every key. −1 means that other keys are wanted now. Whoever gets this calls it once they have heard enough. */
  listen(ear: Ear): () => void {
    ears.add(ear);
    return () => ears.delete(ear);
  },
};
