import { readdirSync, readFileSync } from 'node:fs';
import { person } from '../../src/data/profile';
import { SENDS, tools } from '../../src/workshop/tools';
import { pages } from './addresses';
import { expect, test } from './kit';

/* These look at what the build has made, without a browser. */

test.describe('the finished files', { tag: '@core' }, () => {
  const dist = new URL('../../dist/', import.meta.url);
  const files = readdirSync(dist, { recursive: true }).map(String);
  const html = files.filter((f) => f.endsWith('.html'));
  const read = new Map(html.map((f) => [f, readFileSync(new URL(f, dist), 'utf8')]));

  test('has a page for everything, and nothing else', () => {
    expect(html.map((f) => f.replace(/\/?index\.html$/, '')).sort()).toEqual([...pages, '404.html'].sort());
  });

  test('says what other people have made, in their own words', () => {
    expect(readFileSync(new URL('licences.txt', dist), 'utf8')).toMatch(/three 0\.\d+[^]+Olaf Frohn[^]+GNU GENERAL PUBLIC LICENSE/);
  });

  test('gives each of them a name and a few words of its own', () => {
    const tell = (what: RegExp) => [...read].map(([f, text]) => what.exec(text)?.[1] ?? `nothing in ${f}`);
    for (const all of [tell(/<title>([^<]+)<\/title>/), tell(/<meta name="description" content="([^"]+)"/)]) {
      expect(all.filter((t) => t.startsWith('nothing in'))).toEqual([]);
      expect(new Set(all).size).toBe(read.size);
    }
  });

  test('says whose house it is, wherever somebody only sees a link to it', () => {
    for (const [f, text] of read) {
      expect(/<title>([^<]+)<\/title>/.exec(text)?.[1], f).toContain(person.name);
      expect(text, f).toContain(`<meta property="og:site_name" content="${person.name}">`);
    }
    const sites = [...read].flatMap(([f, text]) => [...text.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(([, data]) => ({ f, ...(JSON.parse(data!) as { '@type': string; name: string }) })));
    expect(sites).toEqual([expect.objectContaining({ f: 'index.html', '@type': 'WebSite', name: person.name })]);
  });

  test('says of every tool that nothing leaves the computer, and not of those that are there to send something', () => {
    const says = tools.map(({ id }) => ({ id, stays: /<meta name="description" content="[^"]*nothing leaves your computer/.test(read.get(`workshop/${id}/index.html`)!), sends: SENDS.includes(id) }));
    expect(says.filter((it) => it.stays === it.sends)).toEqual([]);
    expect(SENDS).toEqual(expect.arrayContaining(['post', 'trunk']));
  });

  test('has no link that leads nowhere', () => {
    const lost: string[] = [];
    for (const [f, text] of read)
      for (const [, to] of text.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
        const [path] = to!.split('#') as [string];
        if (!files.includes(path.endsWith('/') ? `${path.slice(1)}index.html` : path.slice(1))) lost.push(`${f}: ${to}`);
      }
    expect(lost).toEqual([]);
  });
});

test('nobody imports the file a worker starts with', { tag: '@core' }, () => {
  // Safari would start it a second time for that, and then everything in there happens twice.
  const dist = new URL('../../dist/_astro/', import.meta.url);
  const scripts = readdirSync(dist).filter((f) => f.endsWith('.js'));
  const workers = scripts.filter((f) => /\.worker-/.test(f));
  expect(workers.length).toBeGreaterThan(5);
  const text = scripts.map((f) => [f, readFileSync(new URL(f, dist), 'utf8')] as const);
  expect(workers.flatMap((w) => text.filter(([, t]) => new RegExp(`(from|import)\\s*\\(?["'\`]\\./${w.replaceAll('.', '\\.')}`).test(t)).map(([f]) => `${f} imports ${w}`))).toEqual([]);
});
