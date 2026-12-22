import { expect, it, vi } from 'vitest';
import { chapters, projects } from '../src/data/profile';
import { pages } from '../src/versions/teletext/pages';
import { books, volumes } from '../src/versions/shelf/volumes';

/* The site is meant to grow. This pretends it has, by a few years. */
vi.mock('../src/data/profile', async (load) => {
  const real = await load<typeof import('../src/data/profile')>();
  const job = real.chapters.at(-1)!;
  const project = real.projects.at(-1)!;
  return {
    ...real,
    chapters: [...real.chapters, ...[27, 28, 29, 30, 31, 32, 33, 34, 35].map((y) => ({ ...job, id: `job-${y}`, title: `A job in 20${y}`, from: `20${y}-01` }))],
    projects: [...real.projects, ...Array.from({ length: 20 }, (_, i) => ({ ...project, id: `later-${i}`, name: `A later project ${i}` }))],
    reading: [{ title: 'A book', author: 'Somebody' }, { title: 'Another book', author: 'Somebody else', note: 'With a note.' }],
  };
});

it('gives every new job and project a teletext page, and a way to get there', () => {
  chapters.forEach((c, i) => expect(pages.get(301 + i)?.title).toBe(c.title));
  projects.forEach((p, i) => expect(pages.get(401 + i)?.title).toBe(p.name));
  for (const [index, first, count] of [[300, 301, chapters.length], [400, 401, projects.length]] as const) {
    const listed = new Set(pages.get(index)!.sheets.flatMap((s) => s.cells.map((c) => c.go)));
    for (let n = first; n < first + count; n++) expect(listed.has(n), `${index} lists ${n}`).toBe(true);
  }
});

it('still loses nothing off the edge of the screen', () => {
  expect([...pages.values()].flatMap((p) => p.sheets.flatMap((s) => s.lost.map((x) => `${p.number}: ${x}`)))).toEqual([]);
});

it('puts everything on the shelf, once', () => {
  const ids = volumes.map((v) => v.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const { id } of [...chapters, ...projects]) expect(ids).toContain(id);
  expect(books).toHaveLength(2);
});
