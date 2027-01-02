/**
 * Writes the letter that says what does not work any more: an issue on GitHub, and GitHub sends an e-mail about it.
 * There is only one of them at a time. It gets changed when something else breaks, or works again, and it is closed as
 * soon as all is well. What only worked the second time is in there as well, but nobody gets a letter because of that alone.
 *
 *   node scripts/letter.ts <folder>           what the letter would say. Fails if there is something to say
 *   node scripts/letter.ts <folder> --send    writes it, needs GH_TOKEN and what GitHub sets for every workflow
 *
 * In the folder are the reports of a round, `playwright test --reporter=json`, see .github/workflows/rounds.yml. If there
 * are several about the same thing, the one whose name comes last counts, because it is from the second try.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** What we need of such a report. */
interface Suite {
  title: string;
  suites?: Suite[];
  specs?: { title: string; tests: Result[] }[];
}
interface Result {
  projectName: string;
  status: 'expected' | 'unexpected' | 'flaky' | 'skipped';
  annotations: { type: string; description?: string }[];
  results: { errors?: { message?: string }[]; annotations?: { type: string; description?: string }[] }[];
}
export interface Report {
  suites: Suite[];
  /** What went wrong before the first test. */
  errors?: { message?: string }[];
}

export interface Broken {
  /** The part of the house, and what does not work in there. */
  where: string;
  what: string;
  /** The first thing the test has noticed. */
  why: string;
}
export interface Found {
  /** The names of everything that has been tried. */
  tried: string[];
  broken: Broken[];
  /** What only worked the second time, and what was wrong the first time. */
  shaky: Broken[];
  /** What nobody could look at, and why. */
  not: Broken[];
}

/** What a test says when it fails, in one line. The rest is for somebody who has the test in front of them. */
export function reason(message = ''): string {
  const plain = message.replace(/\x1b\[[0-9;]*m/g, '');
  const first = plain.split('\n').map((l) => l.trim().replace(/^Error: /, '')).find(Boolean) ?? '';
  // Either something is there that should not be, or something is not what it should be.
  const extra = /Received\s*\+ \d+\n([\s\S]*)/.exec(plain)?.[1]?.split('\n').flatMap((l) => /^\s*\+\s+"(.*)",?$/.exec(l)?.[1] ?? []) ?? [];
  const other = /Received(?: string| array)?:\s+(.+)/.exec(plain)?.[1]?.trim().replace(/^"(.*)"$/, '$1') ?? '';
  const more = extra.length ? `${extra.slice(0, 3).join(', ')}${extra.length > 3 ? ` and ${extra.length - 3} more` : ''}` : other.length > 80 || /^(?:undefined|null|false|0)?$/.test(other) ? '' : other;
  return `${/^expect\(/.test(first) ? 'It looks different' : first}${more && `: ${more}`}`.slice(0, 300);
}

/** Whatever only breaks in one of these should say so. Everything else is Chrome. What it does at home it may also have tried at the real house, and one says nothing about the other. */
const BROWSERS: Record<string, string> = { safari: ', in Safari', firefox: ', in Firefox', home: ', in a copy of the house' };

export function find(reports: readonly Report[]): Found {
  const last = new Map<string, { where: string; what: string; it: Result; tries: Result[] }>();
  const large = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
  const walk = (suite: Suite, way: string[]): void => {
    // The first of them is the name of the file.
    const where = large(way[1] ?? way[0]!.replace(/^.*\/|\.spec\.ts$/g, ''));
    for (const { title, tests } of suite.specs ?? []) for (const it of tests) {
      const key = [it.projectName, ...way, title].join('\n');
      last.set(key, { where, what: large([...way.slice(2), title].join(', ')) + (BROWSERS[it.projectName] ?? ''), it, tries: [...(last.get(key)?.tries ?? []), it] });
    }
    for (const inner of suite.suites ?? []) walk(inner, [...way, inner.title]);
  };
  for (const { suites } of reports) for (const suite of suites) walk(suite, [suite.title]);
  const all = [...last.values()];
  return {
    tried: all.filter(({ it }) => it.status !== 'skipped').map(nameOf),
    broken: [
      ...reports.flatMap(({ errors = [] }) => errors.map(({ message }) => ({ where: CHECK, what: 'It did not get through', why: reason(message) }))),
      ...all.filter(({ it }) => it.status === 'unexpected').map(({ where, what, it }) => ({ where, what, why: reason(it.results.at(-1)?.errors?.[0]?.message) })),
    ],
    // Either Playwright has tried it again by itself, or the second step of the round has.
    shaky: all.filter(({ it, tries }) => it.status === 'flaky' || (it.status === 'expected' && tries.some(({ status }) => status === 'unexpected')))
      .map(({ where, what, tries }) => ({ where, what, why: reason(tries.flatMap(({ results }) => results).flatMap(({ errors = [] }) => errors)[0]?.message) })),
    not: all.filter(({ it }) => it.status === 'skipped').flatMap(({ where, what, it }) => {
      const why = [...it.annotations, ...(it.results.at(-1)?.annotations ?? [])].find((a) => a.type === 'skip')?.description;
      return why ? [{ where, what, why }] : [];
    }),
  };
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const many = (n: number): string => (n === 1 ? 'One thing does not work' : `${WORDS[n] ?? n} things do not work`);
const day = (iso: string): string => new Date(`${iso}T12:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
/** Nothing in a report should turn into a link, a mention or a heading. */
const quoted = (text: string): string => `\`${text.replace(/`/g, '’')}\``;

/** The letter carries along what it has said before, where nobody sees it: since when something is broken, and when that was tried the last time. */
export type Before = Record<string, [since: string, tried: string]>;
const nameOf = ({ where, what }: { where: string; what: string }): string => `${where}: ${what}`;
export const before = (body: string): Before => JSON.parse(/<!-- before (\{.*\}) -->/.exec(body)?.[1] ?? '{}') as Before;

/** If it is more than this, somebody was away for a while, and GitHub does not take a letter of any length. */
const ENOUGH = 20;
/** What only worked the second time, folded away. Nobody has to do anything about it today, so it is no reason for a letter. */
function second({ shaky }: Found): string[] {
  if (!shaky.length) return [];
  const lines = shaky.slice(0, ENOUGH).map((s) => `- ${nameOf(s)}.${s.why && `<br>${quoted(s.why)}`}`);
  if (shaky.length > ENOUGH) lines.push(`- And ${shaky.length - ENOUGH} more.`);
  return [`<details><summary>${shaky.length === 1 ? 'One thing' : `${WORDS[shaky.length] ?? shaky.length} things`} only worked the second time</summary>\n\n${lines.join('\n')}\n</details>`];
}

const CHECK = 'The check';
/** More than this in one place, and most of them get folded away. */
const LONG = 8;
/** So many days somebody waits for the long round, which only comes once a month. After that, there is no such test any more. */
const MONTH = 40;

const LEFT = 'not tried again since';
/** What was broken the last time, and has not been tried since. That does not mean that it works again. But if somebody has gone there and could not look at it, that is something else. */
export const still = (found: Found, was: Before, today: string): Broken[] =>
  Object.entries(was).filter(([name, [, tried]]) => ![...found.tried, ...found.not.map(nameOf)].includes(name) && !name.startsWith(`${CHECK}: `) && (Date.parse(today) - Date.parse(tried)) / 86_400_000 <= MONTH).map(([name, [, tried]]) => {
    const [where = '', ...what] = name.split(': ');
    return { where, what: what.join(': '), why: `${LEFT} ${day(tried)}` };
  });

export function letter(found: Found, about: { site: string; today: string; run: string; rounds: string }, was: Before = {}): { title: string; body: string; now: Before } {
  const { broken, not, tried } = found;
  const now: Before = Object.fromEntries(broken.map((b) => {
    const [name, old] = [nameOf(b), was[nameOf(b)]];
    return [name, [old?.[0] ?? about.today, tried.includes(name) ? about.today : (old?.[1] ?? about.today)]];
  }));
  const parts = [...new Set(broken.map(({ where }) => where))].map((where) => {
    const lines = broken.filter((b) => b.where === where).map((b) => `- **${b.what}** – broken since ${day(now[nameOf(b)]![0])}.${b.why && `<br>${quoted(b.why)}`}`);
    const [first, rest] = lines.length > LONG ? [lines.slice(0, LONG - 3), lines.slice(LONG - 3)] : [lines, []];
    return [`### ${where}`, ...first, ...(rest.length ? [`\n<details><summary>And ${rest.length} more</summary>\n`, ...rest, '</details>'] : [])].join('\n');
  });
  // If everything breaks at once, and always for the same reason, then it is one thing, and nobody has to read all of it to find that out.
  const why = new Map<string, number>();
  for (const b of broken) if (b.why) why.set(b.why, (why.get(b.why) ?? 0) + 1);
  const [same, times] = [...why].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  return {
    title: `${many(broken.length)}: ${[...new Set(broken.map(({ where }) => where))].join(', ')}`.slice(0, 200),
    now,
    body: [
      `I have tried ${tried.length} things at ${about.site}, and what failed got a second chance. This is what is left. The names say what should be true.`,
      ...(times >= LONG / 2 ? [`**${times === broken.length ? `All ${times}` : `${times} of them`} broke in the same way, so it is probably one thing:** ${quoted(same)}`] : []),
      ...parts,
      ...second(found),
      ...(not.length ? [`<details><summary>Nobody could look at ${not.length === 1 ? 'one thing' : `${not.length} things`}</summary>\n\n${not.map(({ what, why }) => `- ${what}. ${why}.`).join('\n')}\n</details>`] : []),
      `[What the check has seen](${about.run}), with pictures at the end of the page. This letter changes by itself, and it is closed as soon as everything works again.`,
      `Nobody has to wait for that until Monday. [“Run workflow”](${about.rounds}) starts a round right away${broken.some((b) => b.why.startsWith(LEFT)) ? ', and with the tick it also tries what only gets its turn once a month' : ''}.`,
      `<!-- before ${JSON.stringify(now).replaceAll('--', '- -')} -->`,
    ].join('\n\n'),
  };
}

/** What is new since the last letter, if anything. */
export function news(was: Before, now: Before): string {
  const [more, less] = [Object.keys(now).filter((k) => !(k in was)), Object.keys(was).filter((k) => !(k in now))];
  return [
    ...(more.length ? [`New since the last time:\n${more.map((k) => `- ${k}`).join('\n')}`] : []),
    ...(less.length ? [`Works again:\n${less.map((k) => `- ${k}`).join('\n')}`] : []),
  ].join('\n\n');
}

const LABEL = 'broken';
function main([folder = 'reports', send]: string[]): void {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.json')).sort((a, b) => a.split('/').pop()!.localeCompare(b.split('/').pop()!));
  const { env } = process;
  const actions = `${env.GITHUB_SERVER_URL ?? 'https://github.com'}/${env.GITHUB_REPOSITORY ?? ''}/actions`;
  const about = {
    site: env.SITE ? `${env.SITE}${env.COPY === 'true' ? ' and in a copy of it' : ''}` : 'a copy of the house',
    today: new Date().toISOString().slice(0, 10),
    run: `${actions}/runs/${env.GITHUB_RUN_ID ?? ''}`,
    rounds: `${actions}/workflows/rounds.yml`,
  };
  const found = find(files.map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')) as Report));
  // A check that does not come to its end has not said that all is well.
  for (const [name, result] of Object.entries(JSON.parse(env.JOBS || '{}') as Record<string, { result: string }>)) if (result.result === 'failure' || result.result === 'cancelled') found.broken.push({ where: CHECK, what: `The part called “${name}” did not come to its end`, why: '' });
  if (!files.length && !found.broken.length) found.broken.push({ where: CHECK, what: 'It has not left any report', why: '' });

  const gh = (...words: string[]): string => execFileSync('gh', words, { encoding: 'utf8' });
  // The one that is open is known by what it carries along, and nobody else can write one like that in the name of a workflow.
  const issues = send ? (JSON.parse(gh('issue', 'list', '--state', 'open', '--limit', '200', '--json', 'number,body,author')) as { number: number; body: string; author: { login: string } }[]) : [];
  const open = issues.find(({ body, author }) => author.login === 'app/github-actions' && body.includes('<!-- before {'));
  const was = before(open?.body ?? '');
  found.broken.push(...still(found, was, about.today));
  const it = letter(found, about, was);
  // Without a letter, there is nothing that could change by itself.
  console.log(found.broken.length ? `${it.title}\n\n${send ? it.body : it.body.split('\n\n[What the check')[0]}` : [`Everything works. ${found.tried.length} things tried.${found.not.map(({ what, why }) => `\nNot looked at: ${what}. ${why}.`).join('')}`, ...second(found)].join('\n\n'));
  if (!send) return void (process.exitCode = found.broken.length ? 1 : 0);
  const number = String(open?.number);
  if (found.broken.length) {
    if (!open) {
      gh('label', 'create', LABEL, '--force', '--color', 'b5532a', '--description', 'Something in the house does not work any more. Written by the rounds');
      gh('issue', 'create', '--title', it.title, '--body', it.body, '--label', LABEL, '--assignee', env.GITHUB_REPOSITORY_OWNER ?? '@me');
      return;
    }
    gh('issue', 'edit', number, '--title', it.title, '--body', it.body);
    const changed = news(was, it.now);
    if (changed) gh('issue', 'comment', number, '--body', changed);
  } else if (open) gh('issue', 'close', number, '--comment', `Everything works again. ${found.tried.length} things tried.`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
