import { describe, expect, it } from 'vitest';
import { chapters, projects, type Chapter } from '../../data/profile';
import { employers, month, newest, others, paper, span, studies, work } from './facts';

const job = (org: string, from: string, to: string | null): Chapter => ({ id: `${org}-${from}`, org, from, to, when: '', place: '', role: `at ${org} since ${from}`, title: '', story: '', facts: [] });

describe('the CV', () => {
  it('has every chapter of the book in it, once', () => {
    const ids = [...work.flatMap((at) => at.roles.map((r) => r.id)), studies.id, paper.id];
    expect(ids.sort()).toEqual(chapters.map((c) => c.id).sort());
  });

  it('begins with the job that came last, and puts what somebody did at one place together', () => {
    const all = employers([job('A', '2018-04', '2018-09'), job('B', '2021-11', '2022-04'), job('B', '2024-01', null), job('B', '2022-04', '2024-01')]);
    expect(all.map((at) => [at.org, at.when])).toEqual([['B', 'Since November 2021'], ['A', 'April 2018 to September 2018']]);
    expect(all[0]!.roles.map((r) => r.from)).toEqual(['2024-01', '2022-04', '2021-11']);
  });

  it('does not say that somebody was at one place all along, if they were somewhere else in between', () => {
    const all = employers([job('A', '2019-01', '2020-01'), job('B', '2020-01', '2021-01'), job('A', '2021-01', null)]);
    expect(all.map((at) => at.org)).toEqual(['A', 'B', 'A']);
  });

  it('writes months the way people do', () => {
    expect(month('2022-03')).toBe('March 2022');
    expect(span('2025-12', '2026-01')).toBe('December 2025 to January 2026');
    expect(span('2026-11', null)).toBe('Since November 2026');
  });

  it('shows the newest projects, and says how many more there are', () => {
    expect(newest.length + others).toBe(projects.length);
    const rest = projects.filter((p) => !newest.includes(p));
    for (const p of rest) for (const n of newest) expect(n.since >= p.since, `${n.name} before ${p.name}`).toBe(true);
  });
});
