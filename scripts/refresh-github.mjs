// Pulls the contribution calendar through the gh CLI (so no token lives in this repo) and
// rewrites src/data/contributions.json. Run it whenever the charts should catch up.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const FROM = '2019-10-28'; // the day the account was created
const asOf = new Date().toISOString().slice(0, 10);

const query = `query($from: DateTime!, $to: DateTime!) {
  viewer { contributionsCollection(from: $from, to: $to) {
    contributionCalendar { weeks { contributionDays { date contributionCount } } }
  } }
}`;

const counts = new Map();
for (let year = Number(FROM.slice(0, 4)); year <= Number(asOf.slice(0, 4)); year++) {
  const out = execFileSync('gh', [
    'api', 'graphql', '-f', `query=${query}`,
    '-F', `from=${year}-01-01T00:00:00Z`, '-F', `to=${year}-12-31T23:59:59Z`,
  ], { encoding: 'utf8' });
  const { weeks } = JSON.parse(out).data.viewer.contributionsCollection.contributionCalendar;
  for (const { contributionDays } of weeks) {
    for (const d of contributionDays) counts.set(d.date, d.contributionCount);
  }
}

const days = [];
for (let t = Date.parse(FROM); t <= Date.parse(asOf); t += 86_400_000) {
  days.push(counts.get(new Date(t).toISOString().slice(0, 10)) ?? 0);
}
writeFileSync(new URL('../src/data/contributions.json', import.meta.url), JSON.stringify({ from: FROM, asOf, days }));
console.log(`${days.reduce((a, b) => a + b, 0)} contributions, ${FROM} to ${asOf}`);
