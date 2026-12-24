import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../src', import.meta.url));
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join(root, f));

/** The files that have to be there before this one can start. Types are gone by then. */
function needs(file: string): string[] {
  const found: string[] = [];
  for (const [, type, names, from] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(type\s+)?([^;]*?)\s*from\s+'(\.[^']+)'/gm)) {
    const all = names!.replace(/[{}]/g, '').split(',').map((n) => n.trim()).filter(Boolean);
    if (type || all.every((n) => n.startsWith('type '))) continue;
    const at = join(dirname(file), from!);
    const it = [at, `${at}.ts`, join(at, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile());
    if (it) found.push(it);
  }
  return found;
}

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

// Browsers glide when a script tells them to, even for people who have asked their computer for less movement.
it('never lets a page glide without asking whether that is fine', () => {
  const glides = files.filter((f) => readFileSync(f, 'utf8').split('\n').some((line) => /['"]smooth['"]/.test(line) && !/calmly\(\)|casa\.still/.test(line)));
  expect(glides.map((f) => relative(root, f))).toEqual([]);
});
