import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { neighbours } from '../data/neighbours';
import { guarded, policy } from './guard';

const ruleOf = (words: string, what: string) => words.split('; ').find((rule) => rule.startsWith(`${what} `))!.split(' ').slice(1);

describe('what the browser gets told', () => {
  const page = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>A</title><script>one()</script><script src="/a.js"></script></head><body><script type="module" src="/b.js"></script><script>two(1 < 2)</script></body></html>';

  it('comes before everything else on the page', () => {
    expect(guarded(page)).toMatch(/^<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="[^"]+"><title>/);
    expect(guarded(page).replace(/<meta http-equiv[^>]*>/, '')).toBe(page);
  });
  it('knows the scripts that are written into a page, and no others', () => {
    // Worked out with `printf 'one()' | openssl dgst -sha256 -binary | base64`.
    const known = ruleOf(policy(['one()']), 'script-src').filter((it) => it.startsWith("'sha256-"));
    expect(known).toEqual(["'sha256-HR7iaask9daLMRRskMI++QeJtjWDOjyPA6lGzYGzKW4='"]);
    expect(guarded(page).match(/'sha256-/g)).toHaveLength(2);
    expect(policy([])).not.toMatch(/'unsafe-eval'|script-src[^;]*'unsafe-inline'|\*(?=[ ;])/);
  });
  it('does not take a page that nobody could guard', () => {
    expect(() => guarded('<html></html>')).toThrow();
  });
});

describe('the neighbours', () => {
  it('all have an address, and none of them twice', () => {
    for (const kind of ['answers', 'pictures', 'sounds', 'scripts', 'windows'] as const) {
      const all = neighbours.flatMap((it) => it[kind] ?? []);
      expect(new Set(all).size, kind).toBe(all.length);
      for (const at of all) expect(at).toMatch(/^(https|wss):\/\/(\*\.)?[a-z0-9.-]+$/);
    }
    // Whoever only helps two devices to find each other is not asked by a page, so there is no rule for them.
    for (const at of neighbours.flatMap((it) => it.finds ?? [])) expect(at).toMatch(/^stun:[a-z0-9.-]+:\d+$/);
    for (const it of neighbours) expect(it.answers ?? it.sounds ?? it.scripts ?? it.finds, it.name).toBeDefined();
  });

  /** In the source, whoever gets asked is written out in full. So nobody can be forgotten. */
  it('are everybody the house asks', () => {
    const src = fileURLToPath(new URL('..', import.meta.url));
    const files = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    const asked = files.flatMap((f) => {
      const text = readFileSync(src + f, 'utf8');
      const hosts = [...text.matchAll(/(?:\b(?:ask|read|fetch|bring)(?:<[^()]*>)?\(|new WebSocket\(|\b(?:HOST|FROM|SCRIPT) = |where: \(file\) => )[`'"]((?:https|wss):\/\/[a-z0-9.-]+)/g)].map(([, host]) => host!);
      return hosts.map((host) => ({ f, host }));
    });
    expect(asked.length).toBeGreaterThan(15);
    const known = neighbours.flatMap(({ answers = [], sounds = [], scripts = [], windows = [] }) => [...answers, ...sounds, ...scripts, ...windows]);
    expect(asked.filter(({ host }) => !known.includes(host))).toEqual([]);
  });
});
