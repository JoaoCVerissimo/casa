/** Remembers what somebody chose, on their own computer. */

type Ear = () => void;
const ears = new Map<string, Set<Ear>>();
/** Calls somebody when something that is kept has changed without them: in another window, or on another device. */
export function whenever(key: string, ear: Ear): void {
  ears.set(key, (ears.get(key) ?? new Set()).add(ear));
}
if (typeof addEventListener === 'function') addEventListener('storage', ({ key }) => key && ears.get(key)?.forEach((ear) => ear()));

/** Tells the trunk, if there is one, that somebody has changed something in here. See `src/mine/trunk.ts`. */
export const WROTE = 'casa:wrote';
export const wrote = (key: string): unknown => typeof dispatchEvent === 'function' && dispatchEvent(new CustomEvent(WROTE, { detail: key }));

export function keep<T extends object>(name: string, first: T, room = 'workshop'): T {
  const key = `${room}:${name}`;
  const read = (): T => {
    try {
      return { ...first, ...(JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<T>) };
    } catch {
      // Private windows may not have a memory. Then it starts fresh every time.
      return { ...first };
    }
  };
  const it = read();
  whenever(key, () => Object.assign(it, read()));
  return new Proxy(it, {
    set(it, k, v) {
      (it as Record<PropertyKey, unknown>)[k] = v;
      try {
        localStorage.setItem(key, JSON.stringify(it));
      } catch {
        // See above.
      }
      wrote(key);
      return true;
    },
  });
}
