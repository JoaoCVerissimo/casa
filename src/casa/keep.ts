/** Remembers what somebody chose, on their own computer. */
export function keep<T extends object>(name: string, first: T, room = 'workshop'): T {
  const key = `${room}:${name}`;
  let was: Partial<T> = {};
  try {
    was = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<T>;
  } catch {
    // Private windows may not have a memory. Then it starts fresh every time.
  }
  return new Proxy({ ...first, ...was }, {
    set(it, k, v) {
      (it as Record<PropertyKey, unknown>)[k] = v;
      try {
        localStorage.setItem(key, JSON.stringify(it));
      } catch {
        // See above.
      }
      return true;
    },
  });
}
