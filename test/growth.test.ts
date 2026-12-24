import { describe, expect, it, vi } from 'vitest';
import { chapters, projects, reading } from '../src/data/profile';
import { spreads } from '../src/library/book/scenes';
import { NICHE } from '../src/library/plan';
import { arrange, reading as read, type Order, type Standing } from '../src/library/shelf/layout';
import { books, volumes } from '../src/library/shelf/volumes';
import { pages } from '../src/library/tv/pages';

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

describe('the television', () => {
  it('gives every new job and project a page, and a way to get there', () => {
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
});

describe('the shelf', () => {
  it('has everything on it, once', () => {
    const ids = volumes.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { id } of [...chapters, ...projects]) expect(ids).toContain(id);
    expect(books).toHaveLength(reading.length);
    expect(read).toHaveLength(reading.length);
  });

  it('never puts two books in the same spot, or one past the end of a board', () => {
    const apart = (some: Standing[]) => {
      const sorted = [...some].sort((a, b) => a.row.foot - b.row.foot || a.along - b.along);
      sorted.forEach((s, i) => {
        const next = sorted[i + 1];
        expect(s.along + s.wide).toBeLessThanOrEqual(NICHE.to);
        expect(s.high).toBeLessThan(s.row.clear);
        if (next?.row === s.row) expect(s.along + s.wide).toBeLessThanOrEqual(next.along);
      });
    };
    for (const by of ['date', 'subject', 'title', 'size'] satisfies Order[]) {
      const { standing, next } = arrange(by);
      expect(standing.filter(Boolean)).toHaveLength(volumes.length);
      apart([...standing, next, ...read]);
    }
  });
});

describe('the book', () => {
  it('opens a page for every job, drawn or not', () => {
    for (const { id } of chapters) expect(spreads.map((s) => s.id)).toContain(id);
    expect(new Set(spreads.map((s) => s.id)).size).toBe(spreads.length);
  });
});
