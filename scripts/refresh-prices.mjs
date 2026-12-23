// Takes a copy of what does not change any more, a point a week, so that the workshop has something to show
// while the newest numbers are on their way, or when one of the sources is down:
//   cycles.json  bitcoin, and its realized, balanced and terminal price
//   rates.json   what a dollar was worth in euros and in pounds
import { writeFile } from 'node:fs/promises';

const DAY = 86_400_000;
const START = Date.UTC(2009, 0, 1);
const ask = async (url) => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${new URL(url).host} said ${answer.status}`);
  return answer.json();
};
const save = (name, it) => writeFile(new URL(`../src/finance/market/${name}.json`, import.meta.url), `${JSON.stringify(it)}\n`);
const iso = (t) => new Date(t).toISOString().slice(0, 10);

const lines = async (pair) => (await ask(`https://bitview.space/api/series/bulk?series=${pair}&index=day1&format=json`)).map((row) => row.data);
const [[price, realized], [balanced, terminal]] = await Promise.all([lines('price,realized_price'), lines('balanced_price,terminal_price')]);
const first = price.findIndex((v) => v > 0);
const from = START + first * DAY;
const weekly = (all) => all.slice(first).filter((_, i) => i % 7 === 0).map((v) => (v > 0 ? Number(v.toPrecision(4)) : null));
const cycles = { from: iso(from), days: 7, price: weekly(price), realized: weekly(realized), balanced: weekly(balanced), terminal: weekly(terminal) };
await save('cycles', cycles);

const { rates } = await ask(`https://api.frankfurter.dev/v1/${iso(from - 7 * DAY)}..?base=USD&symbols=EUR,GBP`);
const days = Object.keys(rates).sort();
let k = 0;
const each = cycles.price.map((_, i) => {
  // There are no rates on weekends. Then the last ones count.
  while (k < days.length - 1 && Date.parse(days[k + 1]) <= from + i * 7 * DAY) k++;
  return rates[days[k]];
});
await save('rates', { from: iso(from), days: 7, EUR: each.map((r) => r.EUR), GBP: each.map((r) => r.GBP) });
console.log(`${cycles.price.length} weeks since ${cycles.from}`);
