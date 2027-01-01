import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../playwright.config';
import { long, parts } from './plan';

describe('a round', () => {
  it('is a long one once a month', () => {
    const mondays: string[] = [];
    for (let day = Date.UTC(2027, 0, 4); day < Date.UTC(2031, 0, 1); day += 7 * 86_400_000) mondays.push(new Date(day).toISOString().slice(0, 10));
    const months = mondays.filter(long).map((day) => day.slice(0, 7));
    expect(months).toHaveLength(48);
    expect(new Set(months).size).toBe(48);
    expect(mondays.filter(long)[0]).toBe('2027-01-11');
  });

  it('gives everything its turn once a month, apart from the tests for speed', () => {
    const tried = parts(true).flatMap(({ tests }) => [...tests.matchAll(/--project=(\w+)/g)].map(([, name]) => name!));
    // They need a graphics card, and there is none.
    expect(config.projects!.map(({ name }) => name!).filter((name) => !tried.includes(name))).toEqual(['speed']);
  });

  it('is short on every other Monday, and goes to the real house', () => {
    expect(parts(false)).toMatchObject([{ tests: '--project=live --project=core', there: true }]);
  });

  it('has every part put away what it finds under a name of its own', () => {
    const ids = parts(true).map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the Node this house runs on', () => {
  const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const { engines, devDependencies } = JSON.parse(read('package.json')) as { engines: { node: string }; devDependencies: Record<string, string> };
  const node = read('.nvmrc').trim();

  it('is the same one here, at GitHub and at Vercel', () => {
    expect(node).toMatch(/^\d+$/);
    expect(engines.node).toBe(`${node}.x`);
    expect(devDependencies['@types/node']).toMatch(new RegExp(`^\\^${node}\\.`));
    expect(read('README.md')).toContain(`It needs Node ${node},`);
    for (const file of ['actions/ready/action.yml', 'workflows/rounds.yml']) {
      const asked = [...read(`.github/${file}`).matchAll(/node-version.*/g)].map(([it]) => it);
      expect(asked.length).toBeGreaterThan(0);
      expect(new Set(asked)).toEqual(new Set(['node-version-file: .nvmrc']));
    }
  });
});
