import { WROTE } from '../casa/keep';
import { flagged, held, hold, type Held, type Packed } from './held';
import { bytes, keysOf, lock, unlock, type Keys } from './secret';
import { same, THINGS } from './things';
import { about, type Ask, type Lock, type Reply, type Why } from './wire';

/**
 * Takes along what whoever lives here keeps, from one of their devices to the next. It gets locked in this browser, and
 * unlocked in the next one, so whoever carries it in between can't read it.
 *
 * Nobody ever sends what has changed. A device compares what it has with what was in the trunk the last time, makes one
 * out of its own and what others have brought since, and puts all of it back.
 */

const DOOR = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}api/mine/`;
/** So long nothing may have changed before it gets sent, in milliseconds. And if somebody never stops, it goes after a while anyway. */
const [REST, LATEST] = [4000, 20_000];
/** A page that is about to go away can only send this much, in letters. */
const PARTING = 60_000;

/** What can go wrong: what the server says, and what only this side can know. */
export type Trouble = Why | 'silent' | 'none' | 'emptied' | 'stuck';
class No extends Error {
  constructor(readonly why: Trouble) {
    super(why);
  }
}

async function ask(it: Ask): Promise<Exclude<Reply, { why: unknown }>> {
  const body = JSON.stringify(it);
  let got: Reply;
  try {
    const answer = await fetch(DOOR, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: body.length < PARTING, signal: AbortSignal.timeout(20_000) });
    if (!answer.ok) throw new Error(`The trunk answers ${answer.status}.`);
    got = (await answer.json()) as Reply;
  } catch {
    throw new No('silent');
  }
  if ('why' in got) throw new No(got.why);
  return got;
}
const trunkAt = (got: Exclude<Reply, { why: unknown }>) => {
  if (!('at' in got)) throw new No('silent');
  return got;
};

/** How this house is locked, or null if nobody has given it a lock yet. */
export async function theLock(): Promise<Lock | null> {
  const got = await ask({ do: 'lock' });
  return 'lock' in got ? got.lock : null;
}
/** Makes the keys out of a password, and looks whether they fit. */
export async function tried(password: string): Promise<Keys> {
  const lock = await theLock();
  if (!lock) throw new No('none');
  const keys = await keysOf(password, bytes(lock.salt), lock.rounds);
  // Nothing has a number that high. So this only says whether it fits.
  await ask({ do: 'look', proof: keys.shown, have: Number.MAX_SAFE_INTEGER });
  return keys;
}
/** What it is, if it is something that can happen, and null if something is broken here. */
export const known = (e: unknown): Trouble | null => (e instanceof No ? e.why : null);
export const whyOf = (e: unknown): Trouble => known(e) ?? 'silent';

/* What is on this device ------------------------------------------------------------------------ */

const NAMES = Object.keys(THINGS);
function read(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}
/** Puts something down as if another window had done it, so that whoever uses it right now hears about it. */
function write(name: string, it: unknown): void {
  const newValue = JSON.stringify(it);
  localStorage.setItem(name, newValue);
  dispatchEvent(new StorageEvent('storage', { key: name, newValue }));
}

class Trunk {
  open = false;
  /** Something is on its way. */
  busy = false;
  /** Why it did not work the last time, or nothing if it did. */
  why: Trouble | '' = '';
  /** When everything was the same here and there, in milliseconds. */
  when = 0;
  private ears = new Set<() => void>();
  /** When somebody has changed something, by its name. */
  private changed = new Map<string, number>();
  private timer = 0;
  private due = 0;
  private going: Promise<void> | null = null;
  private again = false;

  constructor() {
    if (typeof addEventListener !== 'function') return;
    addEventListener(WROTE, (e) => this.wrote((e as CustomEvent<string>).detail));
    // Whoever goes away takes the other device next. And whoever comes back may have just put it down.
    document.addEventListener('visibilitychange', () => this.open && (!document.hidden || this.timer) && void this.go());
  }

  hear(ear: () => void): void {
    this.ears.add(ear);
  }
  private tell(): void {
    for (const ear of this.ears) ear();
  }

  private wrote(name: string): void {
    if (!(name in THINGS)) return;
    const now = Date.now();
    this.changed.set(name, now);
    if (!this.open) return;
    if (!this.timer) this.due = now + LATEST;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.go(), Math.max(0, Math.min(REST, this.due - now)));
  }

  /** Whoever was here before does not need the password any more. */
  async begin(): Promise<void> {
    if (this.open || !flagged()) return;
    this.open = true;
    await this.go();
  }
  /** Somebody has the right password. From now on, this device belongs to them. */
  async unlock(password: string): Promise<void> {
    const keys = await tried(password);
    try {
      await hold({ ...keys, at: 0, base: {} });
    } catch {
      throw new No('stuck');
    }
    this.open = true;
    this.why = '';
    await this.go();
  }
  /** This device forgets the key. Everything stays where it is, here and in the trunk. */
  async shut(why: Trouble | '' = ''): Promise<void> {
    clearTimeout(this.timer);
    this.timer = 0;
    this.open = false;
    this.why = why;
    await hold(null);
    this.tell();
  }
  /** Throws out what is in the trunk. All the devices keep what they have, and forget the key. */
  async empty(): Promise<void> {
    const me = await held();
    if (me) await ask({ do: 'empty', proof: me.shown });
    await this.shut('emptied');
  }

  /** Makes everything the same, here and there. */
  go(): Promise<void> {
    if (this.going) {
      this.again = true;
      return this.going;
    }
    clearTimeout(this.timer);
    this.timer = 0;
    this.busy = true;
    this.tell();
    // Two windows on one device take turns.
    const turn = <T>(act: () => Promise<T>): Promise<T> => (navigator.locks ? (navigator.locks.request('casa-mine', act) as Promise<T>) : act());
    this.going = turn(() => this.even()).then(
      () => {
        if (this.open) [this.why, this.when] = ['', Date.now()];
      },
      async (e: unknown) => {
        const why = whyOf(e);
        // Somebody has changed the password, or emptied it. Then this device is a stranger again.
        if (why === 'no' || why === 'none' || why === 'emptied') await this.shut(why);
        else this.why = why;
      },
    ).finally(() => {
      this.going = null;
      this.busy = false;
      this.tell();
      if (this.again && this.open) {
        this.again = false;
        void this.go();
      }
    });
    return this.going;
  }

  private async even(): Promise<void> {
    let me = await held();
    // Another window has locked this device in the meantime.
    if (!me) throw new No('emptied');
    /** Whether somebody else may have brought something that nobody here has seen yet. */
    let blind = !me.at;
    let looked = false;
    for (let i = 0; i < 6; i++) {
      const mine = this.mine(me);
      if (!blind && mine) {
        // Nobody asks first. If somebody else was faster, the server says so.
        try {
          const { at } = trunkAt(await ask({ do: 'put', proof: me.shown, after: me.at, text: await lock(me.key, mine, about(me.at + 1)) }));
          await hold((me = { ...me, at, base: mine }));
          looked = true;
        } catch (e) {
          if (whyOf(e) !== 'old') throw e;
          blind = true;
        }
        continue;
      }
      if (looked) return;
      const { at, text } = trunkAt(await ask({ do: 'look', proof: me.shown, have: me.at }));
      looked = true;
      if (at !== me.at) {
        // For a device that has never seen what was in there, an empty trunk is only an empty trunk.
        if (text === '' && me.at) throw new No('emptied');
        // After a new password there is something in there that nobody can open any more. All of it is still on the devices.
        const theirs = text ? await unlock(me.key, text, about(at)).catch(() => ({})) : {};
        await hold((me = this.take(me, at, theirs as Held['base'])));
      }
      blind = false;
    }
    throw new No('silent');
  }

  /** What there is to put in, or null if nothing has changed. */
  private mine(me: Held): Held['base'] | null {
    let news = !me.at;
    const all: Held['base'] = { ...me.base };
    for (const name of NAMES) {
      const it = read(name);
      const was = me.base[name] as Packed | undefined;
      if (it === undefined || same(it, was?.it)) continue;
      all[name] = { at: this.changed.get(name) ?? Date.now(), it };
      news = true;
    }
    return news && Object.keys(all).length ? all : null;
  }

  /** Makes one out of what is here and what others have brought. */
  private take(me: Held, at: number, theirs: Held['base']): Held {
    for (const name of NAMES) {
      const [it, was, now] = [theirs[name] as Packed | undefined, me.base[name] as Packed | undefined, read(name)];
      if (!it) continue;
      const one = now === undefined ? it.it : THINGS[name]!(was?.it, now, it.it, (this.changed.get(name) ?? 0) > it.at);
      if (!same(one, now)) write(name, one);
    }
    return { ...me, at, base: theirs };
  }
}

export const trunk = new Trunk();
