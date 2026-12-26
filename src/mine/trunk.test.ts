import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSWORD, testLock } from '../../test/lock.ts';
import { memory, type Line } from '../server/line.ts';
import { houseOf, Wrong } from '../server/lock.ts';
import type { Held } from './held.ts';
import { answer } from './service.ts';

/** Two devices of one person, and the server in between. A browser keeps a key in a place that Node does not have, so here it is only remembered. */
const { drawer } = vi.hoisted(() => ({ drawer: { now: null as Held | null } }));
vi.mock('./held.ts', () => ({ flagged: () => !!drawer.now, held: () => Promise.resolve(drawer.now), hold: (it: Held | null) => Promise.resolve(void (drawer.now = it)) }));

let line: Line;
let house: Awaited<ReturnType<typeof testLock>>;
let online = true;
const sent: string[] = [];

class Device {
  private kept = new Map<string, string>();
  private mine: Held | null = null;
  private constructor(private trunk: typeof import('./trunk.ts').trunk) {}
  static async make(): Promise<Device> {
    vi.resetModules();
    return new Device((await import('./trunk.ts')).trunk);
  }
  /** Somebody uses this one, and lets go of it again. */
  async use<T>(act: (trunk: typeof this.trunk) => Promise<T> | T): Promise<T> {
    drawer.now = this.mine;
    vi.stubGlobal('localStorage', { getItem: (k: string) => this.kept.get(k) ?? null, setItem: (k: string, v: string) => void this.kept.set(k, v) });
    const it = await act(this.trunk);
    this.mine = drawer.now;
    return it;
  }
  get(name: string): unknown {
    return JSON.parse(this.kept.get(name) ?? 'null');
  }
  put(name: string, it: unknown): this {
    this.kept.set(name, JSON.stringify(it));
    return this;
  }
  even = () => this.use((t) => t.go());
  unlock = (password = PASSWORD) => this.use((t) => t.unlock(password));
  get why() {
    return this.trunk.why;
  }
  get open() {
    return this.trunk.open;
  }
}

beforeEach(async () => {
  line = memory();
  house = await testLock();
  online = true;
  sent.length = 0;
  const wrong = new Wrong();
  vi.stubGlobal('window', { setTimeout: () => 0 });
  vi.stubGlobal('dispatchEvent', () => true);
  vi.stubGlobal('StorageEvent', class {});
  vi.stubGlobal('fetch', (_: string, init: RequestInit) => {
    if (!online) return Promise.reject(new TypeError('Failed to fetch'));
    sent.push(init.body as string);
    return answer(new Request('https://house.example/api/mine/', { method: 'POST', body: init.body as string }), line, houseOf({ HOUSE_LOCK: house }), wrong);
  });
});
afterEach(() => vi.unstubAllGlobals());

const entry = (day: number) => ({ at: `2026-12-${day}T19:00:00.000Z`, zone: 'whole', minutes: 30, planned: 30, sets: {} });

describe('a phone and a computer', () => {
  it('have the same in them once both have been unlocked', async () => {
    const [phone, computer] = [await Device.make(), await Device.make()];
    phone.put('gym:diary', [entry(20)]).put('workshop:savings', { monthly: '100' });
    computer.put('gym:diary', [entry(21)]).put('games:chess', { moves: ['e2e4'], side: 1, level: 'casual' });
    await phone.unlock();
    await computer.unlock();
    await phone.even();
    for (const it of [phone, computer]) {
      expect(it.why).toBe('');
      expect(it.get('gym:diary')).toEqual([entry(20), entry(21)]);
      expect(it.get('workshop:savings')).toEqual({ monthly: '100' });
      expect(it.get('games:chess')).toMatchObject({ moves: ['e2e4'] });
    }
  });

  it('only say that there is nothing new when there is nothing new', async () => {
    const phone = (await Device.make()).put('games:pinball', { best: 700 });
    await phone.unlock();
    sent.length = 0;
    await phone.even();
    await phone.even();
    expect(sent.map((it) => (JSON.parse(it) as { do: string }).do)).toEqual(['look', 'look']);
  });

  it('can both do something while they do not know of each other', async () => {
    const [phone, computer] = [await Device.make(), await Device.make()];
    phone.put('gym:diary', [entry(20), entry(21)]);
    await phone.unlock();
    await computer.unlock();
    // On the way, without a connection.
    online = false;
    phone.put('gym:diary', [entry(20), entry(21), entry(22)]);
    await phone.even();
    expect(phone.why).toBe('silent');
    expect(phone.open).toBe(true);
    online = true;
    computer.put('gym:diary', [entry(21), entry(23)]);
    await computer.even();
    await phone.even();
    await computer.even();
    for (const it of [phone, computer]) expect(it.get('gym:diary')).toEqual([entry(21), entry(22), entry(23)]);
  });

  it('do not lose anything when the server has lost everything', async () => {
    const [phone, computer] = [await Device.make(), await Device.make()];
    phone.put('gym:diary', [entry(20)]);
    await phone.unlock();
    await computer.unlock();
    line = memory();
    await computer.even();
    await phone.even();
    expect([phone.open, computer.open]).toEqual([true, true]);
    phone.put('gym:diary', [entry(20), entry(22)]);
    await phone.even();
    await computer.even();
    expect(computer.get('gym:diary')).toEqual([entry(20), entry(22)]);
  });

  it('send nothing that anybody in between could read', async () => {
    const phone = (await Device.make()).put('gym:diary', [entry(20)]).put('reading:places', { all: { emma: { letter: 1, of: 2, when: 3 } }, open: '' });
    await phone.unlock();
    const all = sent.join() + JSON.stringify(await line(['HGETALL', 'trunk']));
    for (const word of ['diary', 'emma', 'minutes', '2026', PASSWORD]) expect(all).not.toContain(word);
  });
});

describe('the lock', () => {
  it('stays shut for the wrong password, and when there is none', async () => {
    const it = (await Device.make()).put('gym:diary', [entry(20)]);
    await expect(it.unlock('not this one')).rejects.toMatchObject({ why: 'no' });
    house = '';
    await expect(it.unlock()).rejects.toMatchObject({ why: 'none' });
    expect(it.open).toBe(false);
    expect(await line(['HKEYS', 'trunk'])).toEqual([[]]);
  });

  it('gets a new password, and whatever is on the devices goes along', async () => {
    const [phone, computer] = [await Device.make(), await Device.make()];
    phone.put('gym:diary', [entry(20)]);
    await phone.unlock();
    await computer.unlock();
    house = await testLock('another one');
    await phone.even();
    expect([phone.open, phone.why]).toEqual([false, 'no']);
    phone.put('gym:diary', [entry(20), entry(21)]);
    await phone.unlock('another one');
    await computer.even();
    await computer.unlock('another one');
    for (const it of [phone, computer]) expect([it.open, it.get('gym:diary')]).toEqual([true, [entry(20), entry(21)]]);
  });

  it('stays open when the first answer gets lost, even if somebody has emptied the trunk before', async () => {
    const [phone, computer] = [await Device.make(), (await Device.make()).put('games:pinball', { best: 700 })];
    await phone.unlock();
    await phone.use((t) => t.empty());
    // The password fits, and then somebody goes to the next page, or into a tunnel.
    const door = fetch;
    let answers = 2;
    vi.stubGlobal('fetch', (...it: Parameters<typeof fetch>) => (answers-- > 0 ? door(...it) : Promise.reject(new TypeError('Failed to fetch'))));
    await computer.unlock();
    expect([computer.open, computer.why]).toEqual([true, 'silent']);
    vi.stubGlobal('fetch', door);
    await computer.even();
    expect([computer.open, computer.why]).toEqual([true, '']);
    await phone.unlock();
    expect(phone.get('games:pinball')).toEqual({ best: 700 });
  });

  it('is shut on every device once somebody has emptied the trunk, and nobody has lost anything', async () => {
    const [phone, computer] = [await Device.make(), await Device.make()];
    phone.put('gym:diary', [entry(20)]);
    await phone.unlock();
    await computer.unlock();
    await phone.use((t) => t.empty());
    computer.put('gym:diary', [entry(20), entry(21)]);
    await computer.even();
    expect([phone.open, computer.open, computer.why]).toEqual([false, false, 'emptied']);
    expect(await line(['HGETALL', 'trunk'])).toEqual([[expect.any(String), '']]);
    expect(phone.get('gym:diary')).toEqual([entry(20)]);
    // And it can begin again.
    await computer.unlock();
    await phone.unlock();
    expect(phone.get('gym:diary')).toEqual([entry(20), entry(21)]);
  });
});
