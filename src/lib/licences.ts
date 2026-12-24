import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * What other people have made for this site, and what they ask for in return. Most of it wants its own words to go
 * wherever it goes. So this is put together while the site is being built, out of what is really in there, and ends
 * up at `/licences.txt`. Some of it comes without a file for that: those are in `src/data/licences/`.
 */
export interface Licence {
  name: string;
  licence: string;
  /** Where it is from. */
  from: string;
  /** One for each file there is. */
  texts: string[];
}
interface Package {
  name: string;
  version: string;
  license?: string;
  homepage?: string;
  repository?: string | { url?: string };
  dependencies?: Record<string, string>;
}

const own = import.meta.glob<string>('../data/licences/*.txt', { eager: true, query: '?raw', import: 'default' });
/** The files in there begin with a few lines about what it is. */
const written = Object.entries(own).filter(([file]) => !file.endsWith('/gpl-2.txt')).map(([, file]): Licence => {
  const [head, ...rest] = file.split('\n\n');
  const of = (key: string) => new RegExp(`^${key}: (.*)$`, 'm').exec(head!)?.[1] ?? '';
  return { name: of('name'), licence: of('licence'), from: of('from'), texts: [rest.join('\n\n').trim()] };
});
const gpl = Object.entries(own).find(([file]) => file.endsWith('/gpl-2.txt'))![1].trimEnd();

const packageOf = (folder: string): Package => JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as Package;
/** Where a package finds another one that it needs: next to itself, or further up. */
function find(name: string, from: string): string | null {
  for (let at = from; ; at = dirname(at)) {
    const folder = join(at, 'node_modules', name);
    if (existsSync(join(folder, 'package.json'))) return realpathSync(folder);
    if (at === dirname(at)) return null;
  }
}
/** Every file in a package that is about that. */
function files(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((it) => {
    const path = join(folder, it.name);
    if (it.isDirectory()) return /^licen[cs]es$/i.test(it.name) ? readdirSync(path, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)) : [];
    return /^(licen[cs]e|copying|notice)/i.test(it.name) ? [path] : [];
  }).sort();
}

/** All of them: the packages with everything they need, then the rest. */
export function licences(root = process.cwd()): Licence[] {
  const all = new Map<string, Licence>();
  const add = (name: string, from: string) => {
    const folder = find(name, from);
    if (!folder || name.startsWith('@types/') || all.has(name)) return;
    const { version, license = '', homepage, repository, dependencies = {} } = packageOf(folder);
    const url = homepage ?? (typeof repository === 'string' ? repository : repository?.url) ?? `https://www.npmjs.com/package/${name}`;
    all.set(name, {
      name: `${name} ${version}`,
      licence: license,
      from: url.replace(/^git\+|\.git$|#readme$/g, '').replace(/^git:/, 'https:'),
      texts: written.find((it) => it.name === name)?.texts ?? files(folder).map((file) => readFileSync(file, 'utf8').trim()),
    });
    // Astro builds the site. What it needs for that does not end up on it.
    if (name !== 'astro') for (const next of Object.keys(dependencies)) add(next, folder);
  };
  for (const name of Object.keys(packageOf(root).dependencies ?? {})) add(name, root);
  return [...[...all.values()].sort((a, b) => a.name.localeCompare(b.name)), ...written.filter((it) => !all.has(it.name))];
}

/** The page. Whatever several of them have in common is only on it once. */
export function licencePage(all = licences()): string {
  const seen = new Map<string, string>();
  const line = '-'.repeat(100);
  const parts = all.map(({ name, licence, from, texts }) => {
    const words = texts.map((text) => {
      // They do not all agree where a line should end.
      const same = text.replace(/\s+/g, ' ');
      const before = seen.get(same);
      if (!before) seen.set(same, name);
      return before ? `The same words as for ${before}.` : text;
    });
    return `${line}\n${name}\n${licence}${from && `\n${from}`}\n${line}\n\n${words.join('\n\n')}\n`;
  });
  return `What other people have made for this site, and what they ask for in return.

${all.map(({ name, licence }) => `  ${name}, ${licence}`).join('\n')}

Every record in the music room says for itself whom it belongs to.


${parts.join('\n\n')}

${line}
GNU General Public License, version 2
${line}

${gpl}
`;
}
