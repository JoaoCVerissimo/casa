import type { Keys } from './secret';

/** What a device that is open remembers: how to show who it is, the key, and what was in the trunk when it looked the last time. */
export interface Held extends Keys {
  at: number;
  /** Every thing in there, the way both sides knew it, and when somebody has changed it, in milliseconds. */
  base: Record<string, Packed>;
}
export interface Packed {
  at: number;
  it: unknown;
}

/** A browser can keep a key in here without ever telling anybody what it is, not even this page. */
const opened = (): Promise<IDBDatabase> =>
  new Promise((done, fail) => {
    const it = indexedDB.open('casa-mine', 1);
    it.onupgradeneeded = () => it.result.createObjectStore('held');
    it.onsuccess = () => done(it.result);
    it.onerror = () => fail(it.error ?? new Error('Nothing can be kept in here.'));
  });
async function store<T>(mode: IDBTransactionMode, act: (all: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await opened();
  try {
    return await new Promise<T>((done, fail) => {
      const all = db.transaction('held', mode);
      const it = act(all.objectStore('held'));
      all.oncomplete = () => done(it.result);
      all.onabort = all.onerror = () => fail(all.error ?? new Error('Nothing can be kept in here.'));
    });
  } finally {
    db.close();
  }
}

/** Only so that nobody has to ask the slow one on every page: whether there is anything at all. */
const FLAG = 'casa:mine';
export function flagged(): boolean {
  try {
    return localStorage.getItem(FLAG) === '1';
  } catch {
    return false;
  }
}

export async function held(): Promise<Held | null> {
  if (!flagged()) return null;
  return (await store('readonly', (all) => all.get('me') as IDBRequest<Held | undefined>)) ?? null;
}
export async function hold(it: Held | null): Promise<void> {
  await store('readwrite', (all) => (it ? all.put(it, 'me') : all.delete('me')) as IDBRequest<unknown>);
  if (it) localStorage.setItem(FLAG, '1');
  else localStorage.removeItem(FLAG);
}
