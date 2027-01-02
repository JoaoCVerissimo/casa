import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { List } from './list';
import { Changed, choose, chosen, pack, page, part, tidy, unpack } from './pack';

/** Boxes like the ones in a browser, as far as they are needed here. */
class Box {
  readonly all = new Map<string, Response>();
  private readonly url = (at: string) => new URL(at, 'https://house.test').href;
  put = async (at: string, it: Response) => void this.all.set(this.url(at), it);
  match = async (at: string) => this.all.get(this.url(at))?.clone();
  delete = async (at: string) => this.all.delete(this.url(at));
  keys = async () => [...this.all.keys()].map((url) => ({ url }));
}
const boxes = new Map<string, Box>();
const open = async (name: string) => {
  if (!boxes.has(name)) boxes.set(name, new Box());
  return boxes.get(name)!;
};

const at = (name: string, bytes: number) => ({ at: name, bytes });
const one: List = {
  version: 'one', base: '/', moved: {},
  pages: [at('/', 10), at('/gym/', 10)],
  parts: { house: [at('/_astro/a.js', 30), at('/_astro/b.js', 50)], engines: [at('/_astro/e.wasm', 300)], records: [at('/_astro/r.mp3', 600)], words: [] },
};
const two: List = { ...one, version: 'two', parts: { ...one.parts, house: [at('/_astro/a.js', 30), at('/_astro/c.js', 40)] } };

let site: Record<string, string>;
let asked: string[];
beforeEach(() => {
  boxes.clear();
  asked = [];
  site = { '/': '<script src="/_astro/a.js"></script>', '/gym/': '<link href="/_astro/b.js">', '/_astro/a.js': 'a', '/_astro/b.js': 'b', '/_astro/c.js': 'c', '/_astro/e.wasm': 'e', '/_astro/r.mp3': 'r' };
  vi.stubGlobal('caches', { open, has: async (name: string) => boxes.has(name), keys: async () => [...boxes.keys()], delete: async (name: string) => boxes.delete(name) });
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    return url in site ? new Response(site[url]) : new Response('', { status: 404 });
  });
});
afterEach(() => vi.unstubAllGlobals());
const inside = (name: string) => [...(boxes.get(name)?.all.keys() ?? [])].map((u) => new URL(u).pathname).sort();

describe('packing', () => {
  it('brings the house, and says how far it is by weight', async () => {
    const said: number[] = [];
    await pack(one, [], (share) => said.push(share));
    expect(inside('casa pages one')).toEqual(['/', '/gym/']);
    expect(inside('casa parts')).toEqual(['/_astro/a.js', '/_astro/b.js']);
    expect(said[0]).toBe(0);
    expect(said.at(-1)).toBe(1);
    expect(said).toEqual([...said].sort((a, b) => a - b));
  });

  it('never brings anything twice', async () => {
    await pack(one, []);
    asked = [];
    const said: number[] = [];
    await pack(one, ['records'], (share) => said.push(share));
    expect(asked).toEqual(['/_astro/r.mp3']);
    // Six hundred of seven hundred are still to come.
    expect(said).toEqual([100 / 700, 1]);
  });

  it('keeps what has arrived when something gets lost, and says so', async () => {
    delete site['/_astro/b.js'];
    await expect(pack(one, [])).rejects.toThrow('/_astro/b.js says 404');
    expect(inside('casa parts')).toEqual(['/_astro/a.js']);
  });

  it('gives up when a page wants something that is not on the list', async () => {
    site['/gym/'] = '<script src="/_astro/new.js"></script>';
    await expect(pack(one, [])).rejects.toBeInstanceOf(Changed);
    expect(inside('casa pages one')).not.toContain('/gym/');
  });

  it('stops when somebody says so', async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(pack(one, [], undefined, stop.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(asked).toEqual([]);
  });
});

describe('a new version', () => {
  it('only brings what is new, and the old one stays until it is tidied away', async () => {
    await pack(one, ['records']);
    asked = [];
    site['/gym/'] = '<link href="/_astro/c.js">';
    await pack(two, ['records']);
    expect(asked.sort()).toEqual(['/', '/_astro/c.js', '/gym/']);
    // Until then, whoever is in the old house still has all of it.
    expect(await (await page(one, '/gym/'))!.text()).toContain('b.js');
    expect(await part(one, '/_astro/b.js')).toBeDefined();
    await tidy(two, []);
    expect([...boxes.keys()].sort()).toEqual(['casa pages two', 'casa parts']);
    expect(inside('casa parts')).toEqual(['/_astro/a.js', '/_astro/c.js']);
    expect(await part(two, '/_astro/r.mp3')).toBeUndefined();
  });

  it('knows what somebody has chosen, and nothing that does not exist any more', async () => {
    expect(await chosen()).toBeNull();
    await choose(['records', 'cellar' as 'house']);
    expect(await chosen()).toEqual(['records']);
  });
});

it('leaves nothing behind, and nothing of anybody else’s is touched', async () => {
  await open('somebody else');
  await pack(one, ['records', 'engines']);
  await choose(['records']);
  await unpack();
  expect([...boxes.keys()]).toEqual(['somebody else']);
});
