// Brings up to date what the finance room has to know before anybody asks for a price:
//   names.txt  everything its search can find: the list written by hand (scripts/names.txt), and after that the companies
//              in New York that Wikipedia knows about, the ones with the most articles first
//   days.json  the holidays in Hong Kong, as all others can be worked out, see hours.ts. And the day of all this, so that
//              somebody gets told when it was long ago, see test/live/soon.spec.ts
// It also tells which lines of the list written by hand belong to something that is not traded there any more.
import { readFile, writeFile } from 'node:fs/promises';

const to = (name) => new URL(`../src/finance/market/${name}`, import.meta.url);
const ask = async (url) => {
  const answer = await fetch(url, { headers: { 'User-Agent': 'name-list-builder/1.0', Accept: '*/*' } });
  if (!answer.ok) throw new Error(`${new URL(url).host} said ${answer.status}`);
  return answer.text();
};
/** For what is only needed to check something. */
const maybe = async (what, get) => {
  try {
    return await get();
  } catch (e) {
    console.log(`Could not check ${what}: ${e.message}`);
    return null;
  }
};

/* What there is --------------------------------------------------------------------------------- */

const own = (await readFile(new URL('names.txt', import.meta.url), 'utf8')).split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
  const [symbol, name, words = '', live = ''] = l.split('\t');
  return { symbol, name, words: words.trim(), live: live.trim() };
});

// Everything that is traded in America, and where. This is only for checking, none of its names end up on the site.
const EXCHANGES = { N: 'NYSE', A: 'AMEX', P: 'AMEX', Z: 'CBOE' };
const america = new Map();
for (const [file, at] of [['nasdaqlisted', () => 'NASDAQ'], ['otherlisted', (row) => EXCHANGES[row[2]]]]) {
  const rows = (await ask(`https://www.nasdaqtrader.com/dynamic/symdir/${file}.txt`)).trim().split(/\r?\n/).slice(1, -1).map((l) => l.split('|'));
  for (const row of rows) if (at(row) && row[file === 'otherlisted' ? 6 : 3] === 'N') america.set(row[0], { at: at(row), name: row[1], fund: row[file === 'otherlisted' ? 4 : 6] === 'Y' });
}

// What has a live price: contracts at Binance that follow something else. Shares are called what they are called in New
// York, but so are a few coins that have nothing to do with them, and CLUSDT is a barrel of oil, not toothpaste.
const contracts = new Map(JSON.parse(await ask('https://fapi.binance.com/fapi/v1/exchangeInfo')).symbols.filter((s) => s.status === 'TRADING').map((s) => [s.symbol, s.underlyingType]));

const QUERY = `SELECT ?item ?itemLabel ?ticker ?links WHERE {
  VALUES ?ex { wd:Q13677 wd:Q82059 }
  ?item p:P414 ?s . ?s ps:P414 ?ex ; pq:P249 ?ticker .
  FILTER NOT EXISTS { ?s pq:P582 ?end } FILTER NOT EXISTS { ?item wdt:P576 ?gone }
  ?item wikibase:sitelinks ?links .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,pt,fr,de,es,it,nl" }
}`;
const wiki = JSON.parse(await ask(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(QUERY)}`)).results.bindings;

/* Names ---------------------------------------------------------------------------------------- */

/** What the law asks for, and nobody says. A group may well be called one. */
const LEGAL = /[\s,]+(inc|incorporated|corp|corporation|co|company|ltd|limited|plc|llc|l\.?p|n\.?v|s\.?a|s\.?e|a\.?g|ab|asa|a\/s|s\.p\.a)\.?$/i;
/** The way people say it. */
function said(label) {
  let name = label.replace(/\s*\([^)]*\)\s*$/, '').trim();
  while (LEGAL.test(name)) name = name.replace(LEGAL, '');
  return name.replace(/^The /, '').replace(/[,&\s]+$/, '').replace(/'/g, '’');
}
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const FILLERS = new Set('the of and inc corp corporation company co ltd limited plc group holdings holding trust common stock shares ordinary class american depositary each representing one new'.split(' '));
/** Whether two names belong to the same company. Some letters mean another one every few years. */
function same(label, official) {
  const [a, b] = [plain(label), plain(official)].map((t) => t.split(' ').filter((w) => !FILLERS.has(w)));
  const both = a.filter((w) => w.length > 1 && b.includes(w)).length;
  return both * 2 >= a.length && both > 0 || b.join('').startsWith(a.join('')) || a.map((w) => w[0]).join('') === b[0];
}

const found = new Map();
const doubts = [];
for (const { itemLabel, ticker, links } of wiki) {
  const letters = ticker.value.trim().toUpperCase().replace(/[-/ ]/, '.').replace(/^(NYSE|NASDAQ):\s*/, '');
  const it = america.get(letters);
  if (!it || it.fund || /^Q\d+$/.test(itemLabel.value)) continue;
  const known = found.get(letters);
  // Some companies have two kinds of shares, and only one of them gets to vote.
  const kind = it.name.match(/\bclass ([B-Z])\b/i)?.[1];
  const [name, many] = [`${said(itemLabel.value)}${kind ? `, class ${kind}` : ''}`, Number(links.value)];
  if (!same(said(itemLabel.value), it.name)) doubts.push([many, letters, name, it.name]);
  else if (!known || many > known.many) found.set(letters, { symbol: `${it.at}:${letters}`, name, many });
}
const taken = new Set(own.map((o) => o.symbol));
const names = new Set(own.map((o) => plain(o.name)));
const more = [...found.values()].filter((f) => !taken.has(f.symbol) && !names.has(plain(f.name))).sort((a, b) => b.many - a.many || (a.symbol < b.symbol ? -1 : 1));

/** Its contract, if there is one. A star stands for the same letters as the share. */
const live = ({ symbol, live: said }) => {
  if (said) return contracts.has(said) ? said : '';
  const [at, letters] = symbol.split(':');
  return ['NASDAQ', 'NYSE', 'AMEX', 'CBOE'].includes(at) && contracts.get(`${letters.replace('.', '')}USDT`) === 'EQUITY' ? '*' : '';
};
const lines = [...own, ...more].map((o) => [o.symbol, o.name, o.words ?? '', live(o)].join('\t').trimEnd());
await writeFile(to('names.txt'), `${lines.join('\n')}\n`);
const alive = lines.filter((l) => l.split('\t')[3]).length;
console.log(`${lines.length} names, ${own.length} of them by hand, and ${alive} with a live price`);

/* Is all of that still there? -------------------------------------------------------------------- */

const europe = await maybe('Euronext', async () => {
  const rows = (await ask('https://live.euronext.com/en/pd_es/data/stocks/download?mics=dm_all_stock')).split('\n').map((l) => l.split(';'));
  return new Set(rows.map((r) => r[2]));
});
const xetra = await maybe('Xetra', async () => {
  const page = await ask('https://www.cashmarket.deutsche-boerse.com/cash-en/trading/Tradable-Instruments-Xetra/Downloads');
  const link = page.match(/[^"' ]*t7-xetr-allTradableInstruments\.csv/)?.[0];
  if (!link) throw new Error('the list has moved');
  const rows = (await ask(new URL(link, 'https://www.cashmarket.deutsche-boerse.com/').href)).split('\n').map((l) => l.split(';'));
  const at = rows[2].indexOf('Mnemonic');
  return new Set(rows.map((r) => r[at]));
});
const HERE = { NASDAQ: america, NYSE: america, AMEX: america, CBOE: america, EURONEXT: europe, MIL: europe, OSL: europe, XETR: xetra };
/** Funds and indices are not on Euronext's list of shares. */
const share = (o) => !/\b(etf|etc|index)\b/.test(o.words);
for (const o of own) {
  const [at, letters] = o.symbol.split(':');
  const list = HERE[at];
  if (!list || (list === europe && !share(o))) continue;
  if (!list.has(letters) || (list === america && america.get(letters).at !== at)) console.log(`Not there any more: ${o.symbol} ${o.name}${list === america && list.has(letters) ? `, try ${america.get(letters).at}` : ''}`);
}
for (const o of own) if (o.live && !contracts.has(o.live)) console.log(`No live price any more: ${o.symbol} ${o.name} (${o.live})`);
if (process.argv.includes('--doubts')) for (const d of doubts.sort((a, b) => b[0] - a[0])) console.log(d.join(' | '));

/* Hong Kong ---------------------------------------------------------------------------------------- */

const { vcalendar } = JSON.parse((await ask('https://www.1823.gov.hk/common/ical/en.json')).replace(/^\uFEFF/, ''));
const year = new Date().getUTCFullYear();
/** The way it would stand in the middle of a sentence. */
const spoken = (name) => name.replace(/'/g, '’').replace('The first day of January', 'New Year’s Day').replace('Hong Kong Special Administrative Region ', '').replace('The day following', 'the day after').replace('the Chinese Mid', 'the Mid')
  .replace(/(day after) (Ching|Chung)/, '$1 the $2').replace(/^The (?=\w+ (day|weekday)|Birthday)/, 'the ');
/** What the list says already. The years that are over stay: every address takes a day, and the tests compare them. */
const old = Object.entries(JSON.parse(await readFile(to('days.json'), 'utf8')).hongKong.days).filter(([d]) => Number(d.slice(0, 4)) < year);
const days = Object.fromEntries([...old, ...vcalendar[0].vevent.map(({ dtstart: [d], summary }) => [`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, spoken(summary)]).filter(([d]) => Number(d.slice(0, 4)) >= year)]);
const until = Number(Object.keys(days).at(-1).slice(0, 4));
await writeFile(to('days.json'), `${JSON.stringify({ asked: new Date().toISOString().slice(0, 10), hongKong: { until, days } }, null, 2)}\n`);
console.log(`${Object.keys(days).length} holidays in Hong Kong, until the end of ${until}`);
