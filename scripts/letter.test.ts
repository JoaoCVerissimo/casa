import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { before, find, letter, news, reason, type Report, still } from './letter';

const result = (status: 'expected' | 'unexpected' | 'flaky' | 'skipped', message?: string, skip?: string) => ({
  projectName: 'live',
  status,
  annotations: skip ? [{ type: 'skip', description: skip }] : [],
  results: [{ errors: message ? [{ message }] : [] }],
});
const report = (tests: Record<string, ReturnType<typeof result>>): Report => ({
  suites: [{ title: 'neighbours.spec.ts', specs: [], suites: [{ title: 'Gold and silver', specs: Object.entries(tests).map(([title, one]) => ({ title, tests: [one] })) }] }],
});
const about = { site: 'https://example.com', today: '2026-12-24', run: 'https://example.com/run', rounds: 'https://example.com/rounds' };
const silent = '\x1b[31mError: api.gold-api.com should answer\x1b[39m\n\nexpect(received).toBeTruthy()\n\nReceived: undefined\n\nCall Log:\n- Timeout 45000ms exceeded';

describe('what the check has found', () => {
  it('is what is still broken the second time', () => {
    const first = report({ 'Gold-API.com says what they cost': result('unexpected', silent), 'Binance knows the past': result('unexpected', 'late'), 'Coinbase steps in': result('expected') });
    const second = report({ 'Gold-API.com says what they cost': result('unexpected', silent), 'Binance knows the past': result('expected') });
    expect(find([first, second])).toEqual({ tried: ['Gold and silver: Gold-API.com says what they cost', 'Gold and silver: Binance knows the past', 'Gold and silver: Coinbase steps in'], not: [], shaky: [{ where: 'Gold and silver', what: 'Binance knows the past', why: 'late' }], broken: [{ where: 'Gold and silver', what: 'Gold-API.com says what they cost', why: 'api.gold-api.com should answer' }] });
  });

  it('is not what worked the second time, but that gets said as well', () => {
    const flaky: Report = { suites: [{ title: 'films.spec.ts', specs: [{ title: 'a film becomes a record', tests: [{ ...result('flaky'), results: [{ errors: [{ message: 'Error: it took too long' }] }, { errors: [] }] }] }] }] };
    const found = find([flaky, report({ 'Binance knows the past': result('unexpected', 'late'), 'Coinbase steps in': result('unexpected', 'gone') }), report({ 'Binance knows the past': result('expected'), 'Coinbase steps in': result('unexpected', 'gone') })]);
    expect(found.broken.map(({ what }) => what)).toEqual(['Coinbase steps in']);
    expect(found.shaky).toEqual([{ where: 'Films', what: 'A film becomes a record', why: 'it took too long' }, { where: 'Gold and silver', what: 'Binance knows the past', why: 'late' }]);
    const { title, body, now } = letter(found, about);
    expect(title).toBe('One thing does not work: Gold and silver');
    expect(body).toContain('<details><summary>Two things only worked the second time</summary>\n\n- Films: A film becomes a record.<br>`it took too long`\n- Gold and silver: Binance knows the past.<br>`late`\n</details>');
    // What the letter carries along is what the next e-mail is about.
    expect(Object.keys(now)).toEqual(['Gold and silver: Coinbase steps in']);
  });

  it('says where that is, even for a test that stands alone', () => {
    const alone: Report = { suites: [{ title: 'films.spec.ts', specs: [{ title: 'a film becomes a record', tests: [result('unexpected')] }] }] };
    expect(find([alone]).broken).toEqual([{ where: 'Films', what: 'A film becomes a record', why: '' }]);
  });

  it('says in which browser, unless that is Chrome', () => {
    const one = (projectName: string, status: 'expected' | 'unexpected'): Report => ({ suites: [{ title: 'films.spec.ts', specs: [{ title: 'a film becomes a record', tests: [{ ...result(status), projectName }] }] }] });
    const { tried, broken } = find([one('works', 'expected'), one('safari', 'unexpected'), one('firefox', 'expected')]);
    expect(tried).toEqual(['Films: A film becomes a record', 'Films: A film becomes a record, in Safari', 'Films: A film becomes a record, in Firefox']);
    expect(broken).toMatchObject([{ where: 'Films', what: 'A film becomes a record, in Safari' }]);
  });

  it('does not take a copy for the real house', () => {
    const one = (projectName: string, it: ReturnType<typeof result>): Report => ({ suites: [{ title: 'post.spec.ts', specs: [{ title: 'the tube post is open', tests: [{ ...it, projectName }] }] }] });
    expect(find([one('works', result('unexpected')), one('home', result('expected'))])).toMatchObject({ broken: [{ what: 'The tube post is open' }], shaky: [] });
    // And what broke in a copy does not work again because nobody may try it at the real one a week later.
    const was = before(letter(find([one('home', result('unexpected'))]), about).body);
    expect(still(find([one('core', result('skipped', undefined, 'The real house has a real password'))]), was, '2026-12-28')).toMatchObject([{ what: 'The tube post is open, in a copy of the house' }]);
  });

  it('also says what nobody could look at', () => {
    const found = find([report({ 'Binance steps in': result('skipped', undefined, 'Binance does not talk to this country'), 'Something else': result('expected') })]);
    expect(found).toMatchObject({ tried: ['Gold and silver: Something else'], broken: [], not: [{ what: 'Binance steps in', why: 'Binance does not talk to this country' }] });
  });

  it('is not nothing if the check did not even begin', () => {
    expect(find([{ suites: [], errors: [{ message: 'Error: Cannot find module' }] }]).broken).toEqual([{ where: 'The check', what: 'It did not get through', why: 'Cannot find module' }]);
  });
});

describe('the reason', () => {
  it('is one line, with what was there instead', () => {
    expect(reason('Error: the newest story should not be hours old\n\nexpect(received).toBeLessThan(expected)\n\nExpected: < 72\nReceived:   103.5')).toBe('the newest story should not be hours old: 103.5');
    expect(reason('Error: expect(locator).toHaveText(expected) failed\n\nLocator: x\nExpected: "live"\nReceived string: "every 15 seconds"')).toBe('It looks different: every 15 seconds');
    expect(reason()).toBe('');
    // Nobody wants to read a whole page.
    expect(reason(`Error: the prices should come from somewhere\n\nReceived string: "${'price '.repeat(40)}"`)).toBe('the prices should come from somewhere');
  });
  it('lists what should not be there', () => {
    expect(reason('Error: expect(received).toEqual(expected) // deep equality\n\n- Expected  - 1\n+ Received  + 4\n\n- Array []\n+ Array [\n+   "https://example.com/gone",\n+   "https://example.com/lost",\n+ ]\n')).toBe('It looks different: https://example.com/gone, https://example.com/lost');
  });
});

describe('the letter', () => {
  const found = find([report({ 'Gold-API.com says what they cost': result('unexpected', silent) })]);

  it('says what does not work, and since when', () => {
    const { title, body } = letter(found, about);
    expect(title).toBe('One thing does not work: Gold and silver');
    expect(body).toContain('### Gold and silver\n- **Gold-API.com says what they cost** – broken since 24 December.<br>`api.gold-api.com should answer`');
    // The next day it still knows when that began.
    const next = letter(found, { ...about, today: '2026-12-26' }, before(body));
    expect(next.body).toContain('broken since 24 December');
    expect(news(before(body), next.now)).toBe('');
  });

  it('does not believe that something works again before somebody has tried', () => {
    const was = before(letter(found, about).body);
    const short = find([report({ 'Coinbase steps in': result('expected') })]);
    const left = still(short, was, '2026-12-27');
    expect(left).toEqual([{ where: 'Gold and silver', what: 'Gold-API.com says what they cost', why: 'not tried again since 24 December' }]);
    const { body, now } = letter({ ...short, broken: left }, { ...about, today: '2026-12-27' }, was);
    expect(body).toContain('– broken since 24 December.<br>`not tried again since 24 December`');
    expect(now).toEqual(was);
    // Some things only get their turn once a month. The letter says how to be quicker than that.
    expect(body).toContain('[“Run workflow”](https://example.com/rounds) starts a round right away, and with the tick it also tries what only gets its turn once a month.');
    expect(still(short, was, '2027-01-30')).toEqual(left);
    // After that, it may have got another name, or somebody has taken it out.
    expect(still(short, was, '2027-02-10')).toEqual([]);
    expect(still(find([report({ 'Gold-API.com says what they cost': result('expected') })]), was, '2026-12-27')).toEqual([]);
  });

  it('does not go on about something that nobody can look at from there', () => {
    const was = before(letter(found, about).body);
    const refused = find([report({ 'Gold-API.com says what they cost': result('skipped', undefined, 'api.gold-api.com has had enough questions from this computer for now'), 'Coinbase steps in': result('expected') })]);
    expect(still(refused, was, '2026-12-28')).toEqual([]);
  });

  it('is short when everything breaks at once, because that is one thing', () => {
    const all = Array.from({ length: 30 }, (_, i) => ({ where: i < 28 ? 'The house' : 'Space', what: `/${i}/ opens`, why: i < 29 ? 'Nobody answers' : 'Something else' }));
    const { title, body } = letter({ tried: all.map((it) => `${it.where}: ${it.what}`), broken: all, shaky: all, not: [] }, about);
    expect(title).toBe('30 things do not work: The house, Space');
    expect(body).toContain('**29 of them broke in the same way, so it is probably one thing:** `Nobody answers`');
    expect(body).toContain('<summary>And 23 more</summary>');
    expect(body.indexOf('/4/ opens')).toBeLessThan(body.indexOf('And 23 more'));
    expect(Object.keys(before(body))).toHaveLength(30);
    expect(body).toContain('- And 10 more.\n</details>');
  });

  it('says what has changed', () => {
    const now = letter(find([report({ 'Binance knows the past': result('unexpected', '<!-- @somebody `x` -->') })]), about, { 'Gold and silver: Gold-API.com says what they cost': ['2026-12-01', '2026-12-23'] });
    expect(news({ 'Gold and silver: Gold-API.com says what they cost': ['2026-12-01', '2026-12-23'] }, now.now)).toBe('New since the last time:\n- Gold and silver: Binance knows the past\n\nWorks again:\n- Gold and silver: Gold-API.com says what they cost');
    // What a page has said is only quoted.
    expect(now.body).toContain('`<!-- @somebody ’x’ -->`');
    expect(before(now.body)).toEqual({ 'Gold and silver: Binance knows the past': ['2026-12-24', '2026-12-24'] });
  });

  it('is not written because of what only worked the second time', () => {
    const folder = mkdtempSync(join(tmpdir(), 'casa-letter-'));
    try {
      mkdirSync(join(folder, 'reports'));
      writeFileSync(join(folder, 'reports', 'main-1.json'), JSON.stringify(report({ 'Binance knows the past': result('flaky', 'late'), 'Coinbase steps in': result('expected') })));
      // Somebody who only writes down what GitHub would have been asked for.
      writeFileSync(join(folder, 'gh'), `#!/bin/sh\necho "$1 $2" >> '${folder}/asked'\necho '[]'\n`, { mode: 0o755 });
      const said = execFileSync(process.execPath, [fileURLToPath(new URL('letter.ts', import.meta.url)), join(folder, 'reports'), '--send'], { env: { PATH: `${folder}:/usr/bin:/bin` }, encoding: 'utf8' });
      expect(said).toBe('Everything works. 2 things tried.\n\n<details><summary>One thing only worked the second time</summary>\n\n- Gold and silver: Binance knows the past.<br>`late`\n</details>\n');
      expect(readFileSync(join(folder, 'asked'), 'utf8')).toBe('issue list\n');
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
