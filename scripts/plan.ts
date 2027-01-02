/**
 * What there is to look at on a round, for .github/workflows/rounds.yml: the address of the house, and the parts of the
 * round. They all get done at the same time.
 *
 *   MAIN=true GITHUB_REPOSITORY=owner/name node scripts/plan.ts    a short one, needs the gh CLI
 *   WHOLE=true node scripts/plan.ts                                everything, in a copy
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export interface Part {
  name: string;
  /** What everything is called that it leaves behind. */
  id: string;
  /** What Playwright should do. */
  tests: string;
  /** It looks at the real house. Everybody else looks at a copy. */
  there: boolean;
  /** If it takes another one than Chrome. */
  browser?: 'webkit' | 'firefox';
}

/** The second Monday of a month is on one of these days. */
export const long = (monday: string): boolean => /-(0[89]|1[0-4])$/.test(monday);

/** `real` is whether there is a house to go to. Without one, Chrome looks at a copy anyway, and nothing stays out. */
export function parts(whole: boolean, real = true): Part[] {
  const several = (n: number, name: string, tests: string, more: Pick<Part, 'there' | 'browser'>): Part[] =>
    Array.from({ length: n }, (_, i) => ({ name: `${name}, part ${i + 1} of ${n}`, id: `${name.toLowerCase()}-${i + 1}`, tests: `${tests} --shard=${i + 1}/${n}`, ...more }));
  return [
    { name: 'Every page, every neighbour, and the most important features', id: 'main', tests: '--project=live --project=core', there: true },
    ...(whole ? [
      ...several(4, 'Chrome', '--project=works', { there: true }),
      ...(real ? [{ name: 'Chrome, at home', id: 'home', tests: '--project=home', there: false }] : []),
      { name: 'What can be heard', id: 'sound', tests: '--project=heard --no-deps', there: false },
      ...several(2, 'Safari', '--project=safari', { there: false, browser: 'webkit' }),
      ...several(2, 'Firefox', '--project=firefox', { there: false, browser: 'firefox' }),
    ] : []),
  ];
}

function main(): void {
  const { env } = process;
  const whole = env.WHOLE === 'true' || (env.GITHUB_EVENT_NAME === 'schedule' && long(new Date().toISOString().slice(0, 10)));
  // Another branch is not online, so there is only a copy to look at.
  const site = env.MAIN === 'true' ? execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}`, '--jq', '.homepage // ""'], { encoding: 'utf8' }).trim().replace(/\/+$/, '') : '';
  const real = site.startsWith('https://');
  if (real) console.log(`site=${site}`);
  console.log(`parts=${JSON.stringify(parts(whole, real))}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
