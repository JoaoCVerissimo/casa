import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../src', import.meta.url));
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join(root, f));

/** What a file asks for before it can start, and where that would be. Types are gone by then. */
function named(file: string): { from: string; at: string }[] {
  const found: { from: string; at: string }[] = [];
  for (const [, type, names, from] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(type\s+)?([^;]*?)\s*from\s+'(\.[^']+)'/gm)) {
    const all = names!.replace(/[{}]/g, '').split(',').map((n) => n.trim()).filter(Boolean);
    if (type || all.every((n) => n.startsWith('type '))) continue;
    found.push({ from: from!, at: join(dirname(file), from!) });
  }
  return found;
}
/** The files that have to be there before this one can start. */
const needs = (file: string): string[] => named(file).flatMap(({ at }) => [at, `${at}.ts`, join(at, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile()) ?? []);

// Whether that works depends on which of them comes first, so it would break one day for no reason anybody can see.
it('has no files that need each other in a circle', () => {
  const circles = new Set<string>();
  const done = new Set<string>();
  const look = (file: string, path: string[]): void => {
    if (path.includes(file)) circles.add([...path.slice(path.indexOf(file)), file].map((p) => relative(root, p)).join(' → '));
    else if (!done.has(file)) {
      for (const next of needs(file)) look(next, [...path, file]);
      done.add(file);
    }
  };
  for (const file of files) look(file, []);
  expect([...circles]).toEqual([]);
  expect(files.length).toBeGreaterThan(200);
});

// Vite finds `./zones` as well, but Node only finds `./zones.ts`, and nobody would notice before the next picture of a room is due.
it('calls everything that runs without a browser by its full name', () => {
  const house = fileURLToPath(new URL('..', import.meta.url));
  const rest = ['scripts', 'api'].flatMap((dir) => readdirSync(join(house, dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join(house, dir, f)));
  // `scripts/bake.ts` works these out when it gets told a room.
  rest.push(...files.filter((f) => f.endsWith('/plan.ts')));
  const seen = new Set(rest);
  const wrong: string[] = [];
  for (const file of seen) {
    for (const { from, at } of named(file)) {
      if (!existsSync(at) || !statSync(at).isFile()) wrong.push(`${relative(house, file)} asks for ${from}`);
      else if (at.endsWith('.ts')) seen.add(at);
    }
  }
  expect(wrong).toEqual([]);
  expect(seen.size).toBeGreaterThan(rest.length + 20);
});

// Browsers glide when a script tells them to, even for people who have asked their computer for less movement.
it('never lets a page glide without asking whether that is fine', () => {
  const glides = files.filter((f) => readFileSync(f, 'utf8').split('\n').some((line) => /['"]smooth['"]/.test(line) && !/calmly\(\)|casa\.still/.test(line)));
  expect(glides.map((f) => relative(root, f))).toEqual([]);
});

// `keep()` tells other windows about a change, but not a second copy in the same one. That would go on believing what it read at the beginning.
it('keeps everything in one place only', () => {
  const all = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\bkeep(?:<.+?>)?\('([\w-]+)',.*?(?:, '(\w+)')?\);$/gm)].map(([, name, room = 'workshop']) => `${room}:${name}`));
  expect(all.filter((it, i) => all.indexOf(it) !== i)).toEqual([]);
  expect(all.length).toBeGreaterThan(30);
});
