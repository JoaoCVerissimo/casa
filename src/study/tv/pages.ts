import { chapters, links, person, projects, quote, stack, writing } from '../../data/profile';
import { asOf, candles, last, monthName, peak, total } from '../../lib/market';
import { BLACK, BLUE, CYAN, GREEN, MAGENTA, RED, Sheet, WHITE, YELLOW, type Target } from './sheet';

/** One of the four coloured keys. A `go` of null is a wrong answer. */
export interface Key {
  label: string;
  go: Target | null;
}

export interface Page {
  number: number;
  title: string;
  /** More than one means the page turns by itself, unless it is held. */
  sheets: Sheet[];
  /** Red, green, yellow, blue. */
  keys: Key[];
  /** Shows the television picture behind the text. */
  overPicture?: boolean;
  /** The parts are read in order with the green key, instead of turning by themselves. */
  steps?: boolean;
}

export const pages = new Map<number, Page>();

function page(number: number, title: string, keys: Key[], ...draw: ((s: Sheet) => void)[]): Page {
  const sheets = draw.map((d) => {
    const s = new Sheet();
    d(s);
    return s;
  });
  const made = { number, title, sheets, keys };
  pages.set(number, made);
  return made;
}

/** The page with everything on it, for whoever wants to print it. */
const CV = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}study/cv/`;

const key = (label: string, go: Target | null): Key => ({ label, go });
const year = (month: string) => month.slice(0, 4);
const signed = (n: number) => `${n < 0 ? '-' : '+'}${Math.abs(n)}`;

/** The coloured strip at the top of a section, with its name in blocks. */
function masthead(s: Sheet, text: string, fg: number, bg: number, note = ''): void {
  s.fill(1, 0, 40, 4, bg);
  s.sign(2, 4, text, fg);
  if (note) s.right(3, 39, note, WHITE, { bg });
  s.say('h2', text.charAt(0) + text.slice(1).toLowerCase());
}

/** The top of an inner page: a double-height title on a coloured strip. */
function heading(s: Sheet, text: string, fg: number, bg: number, note = ''): void {
  s.fill(1, 0, 40, 4, bg);
  s.put(2, 1, text, fg, { tall: true, bg });
  if (note) s.right(2, 39, note, fg, { tall: true, bg });
  s.say('h2', text);
}

/** A list too long for one screen becomes several, and they turn by themselves. */
function screens<T>(list: readonly T[], size: number, draw: (s: Sheet, some: { item: T; i: number }[]) => void): ((s: Sheet) => void)[] {
  const numbered = list.map((item, i) => ({ item, i }));
  return Array.from({ length: Math.ceil(list.length / size) }, (_, n) => (s: Sheet) => draw(s, numbered.slice(n * size, (n + 1) * size)));
}

/* 100: the front page ------------------------------------------------------------------------- */

const yearAgo = candles[candles.length - 13]!;
const rise = last.close - yearAgo.close;

const INDEX: [label: string, number: number, fg: number][] = [
  ['Share price', 200, GREEN],
  ['Career', 300, YELLOW],
  ['Projects', 400, CYAN],
  ['About me', 101, WHITE],
  ['Writing', 450, MAGENTA],
  ['Quiz', 500, YELLOW],
  ['Contact', 600, GREEN],
  ['Coming up', 700, CYAN],
];

page(100, 'Index', [key('Prices', 200), key('Career', 300), key('Projects', 400), key('Contact', 600)], (s) => {
  s.fill(1, 0, 40, 4, BLUE);
  s.sign(s.sign(2, 4, 'JOÃO', YELLOW) + 2, 4, 'VERÍSSIMO', WHITE);
  s.say('h2', person.name);
  s.say('p', person.line);

  // The whole price history, squeezed into the width of the screen.
  const SPECTRUM = [BLUE, CYAN, GREEN, YELLOW, RED, MAGENTA];
  for (let x = 0; x < 80; x++) {
    const c = candles[Math.floor((x * candles.length) / 80)]!;
    const high = Math.max(1, Math.round((c.close / peak) * 23));
    for (let y = 0; y < high; y++) s.block(x, 38 - y, SPECTRUM[Math.floor((x >> 1) / 6.67)]!);
  }
  s.put(6, 1, 'I build products from', WHITE);
  s.put(7, 1, 'an empty repo to', WHITE);
  s.put(8, 1, 'production, and lead', WHITE);
  s.put(9, 1, 'the teams that ship them.', WHITE);

  INDEX.forEach(([label, number, fg], i) => {
    const row = 14 + (i % 4) * 2;
    const col = i < 4 ? 1 : 21;
    s.put(row, col, label.padEnd(14), fg, { tall: true, go: number });
    s.put(row, col + 14, String(number), WHITE, { tall: true, go: number });
    s.say('li', `${label}, page ${number}`, number);
  });
  s.put(22, 1, 'Type a number.  Lost? Help is on 199', CYAN);
});

/* 101 and 199: about, help -------------------------------------------------------------------- */

page(101, 'About me', [key('Index', 100), key('Career', 300), key('LinkedIn', links.linkedin), key('Contact', 600)], (s) => {
  heading(s, 'About me', BLACK, CYAN);
  let row = s.flow(6, person.line, YELLOW, { tall: true });
  s.say('p', person.line);
  row = s.flow(row + 1, `${person.role} at ${person.company}. ${person.place}.`, WHITE);
  s.say('p', `${person.role} at ${person.company}. ${person.place}.`);
  row = s.flow(row + 1, `"${quote.text}"`, CYAN);
  row = s.flow(row, `${quote.by}, ${quote.role}`, GREEN);
  s.say('p', `“${quote.text}” ${quote.by}, ${quote.role}.`);
  s.flow(row + 1, `Works with ${stack.slice(0, 5).join(', ')} and more.`, WHITE);
  s.say('p', `Works with ${stack.join(', ')}.`);
});

page(199, 'Help', [key('Index', 100), key('Prices', 200), key('Projects', 400), key('Quiz', 500)], (s) => {
  masthead(s, 'HELP', BLACK, YELLOW);
  s.flow(6, 'Every page has a number. Type it, on the remote or on your keyboard, and wait for it to come round.', WHITE);
  const how: [string, string, number][] = [
    ['0 to 9', 'go to a page', WHITE],
    ['← and →', 'the page before or after', WHITE],
    ['↑ and ↓', 'the parts of a page, like 1/2', WHITE],
    ['R G Y B', 'the four coloured keys', WHITE],
    ['Enter', 'reveal a hidden answer', WHITE],
    ['H', 'hold a page that turns', WHITE],
    ['S', 'bigger text, half at a time', WHITE],
    ['M', 'the picture behind the text', WHITE],
  ];
  how.forEach(([k, what, fg], i) => {
    s.put(10 + i, 1, k, YELLOW);
    s.put(10 + i, 10, what, fg);
  });
  s.flow(19, 'You can also touch any number on the screen. And if you are hard of hearing, 888.', CYAN);
  s.say('p', 'Every page has a number. Type it and the page comes round.');
  for (const [k, what] of how) s.say('li', `${k}: ${what}`);
  s.say('p', 'Subtitles are on 888.', 888);
});

/* 200: the share price ------------------------------------------------------------------------ */

const PRICES = [key('By year', 201), key('About it', 202), key('Career', 300), key('Index', 100)];

interface Bar {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
const gather = (some: typeof candles): Bar => ({
  open: some[0]!.open,
  high: Math.max(...some.map((c) => c.high)),
  low: Math.min(...some.map((c) => c.low)),
  close: some[some.length - 1]!.close,
  volume: some.reduce((a, c) => a + c.volume, 0),
});

page(
  200,
  'Share price',
  PRICES,
  (s) => {
    masthead(s, 'PRICES', YELLOW, BLUE, 'JVER');
    s.put(6, 1, `JVER ${last.close}`, WHITE, { tall: true });
    s.put(6, 11, `${signed(rise)} in a year`, GREEN, { tall: true });
    // One candle a quarter, from the first ever contribution until now.
    const bottom = 62;
    const y = (price: number) => bottom - Math.round((price / 700) * 41);
    for (const mark of [0, 200, 400, 600]) s.right(Math.floor(y(mark) / 3), 5, String(mark), CYAN);
    for (let q = 0; q * 3 < candles.length; q++) {
      const b = gather(candles.slice(q * 3, q * 3 + 3));
      const fg = b.close >= b.open ? GREEN : RED;
      const x = 12 + q * 2;
      for (let i = y(b.high); i <= y(b.low); i++) s.block(x, i, fg);
      for (let i = y(Math.max(b.open, b.close)); i <= y(Math.min(b.open, b.close)); i++) {
        s.block(x, i, fg);
        s.block(x + 1, i, fg);
      }
    }
    candles.forEach((c, i) => {
      if (c.month.endsWith('-01') && Number(year(c.month)) % 2 === 0) s.put(21, 6 + i / 3, year(c.month), CYAN);
    });
    s.put(22, 1, 'One candle a quarter since 2019', WHITE);
    s.say('p', `The price is ${last.close}, ${signed(rise)} in a year. One candle a quarter since 2019.`);
  },
  (s) => {
    masthead(s, 'PRICES', YELLOW, BLUE, 'JVER');
    s.put(6, 1, 'The last twelve months', WHITE, { tall: true });
    const year12 = candles.slice(-12);
    const y = (price: number) => 47 - Math.round(((price - 200) / 500) * 23);
    const most = Math.max(...year12.map((c) => c.volume));
    year12.forEach((c, i) => {
      const x = 4 + i * 6;
      const fg = c.close >= c.open ? GREEN : RED;
      for (let j = y(c.high); j <= y(c.low); j++) for (const dx of [1, 2]) s.block(x + dx, j, fg);
      for (let j = y(Math.max(c.open, c.close)); j <= y(Math.min(c.open, c.close)); j++) {
        for (const dx of [0, 1, 2, 3]) s.block(x + dx, j, fg);
      }
      const high = Math.max(1, Math.round((c.volume / most) * 11));
      for (let j = 0; j < high; j++) for (const dx of [0, 1, 2, 3]) s.block(x + dx, 62 - j, YELLOW);
      s.put(21, 2 + i * 3, monthName(c.month).charAt(0), CYAN);
    });
    s.put(22, 1, 'Green is the price, yellow the work', WHITE);
    s.say('p', `In the last twelve months it went from ${year12[0]!.open} to ${last.close}.`);
  },
);

page(201, 'Prices by year', [key('Chart', 200), key('About it', 202), key('Career', 300), key('Index', 100)], (s) => {
  heading(s, 'JVER, year by year', WHITE, BLUE);
  const cols = [9, 15, 21, 27, 34];
  ['Open', 'High', 'Low', 'Close', 'Made'].forEach((h, i) => s.right(6, cols[i]! + 1, h, CYAN));
  [...new Set(candles.map((c) => year(c.month)))].forEach((y, i) => {
    const b = gather(candles.filter((c) => year(c.month) === y));
    const fg = b.close >= b.open ? GREEN : RED;
    const row = 7 + i * 2;
    s.put(row, 1, y, YELLOW, { tall: true });
    [b.open, b.high, b.low, b.close].forEach((n, j) => s.right(row, cols[j]! + 1, String(n), j === 3 ? fg : WHITE, { tall: true }));
    s.right(row, cols[4]! + 1, String(b.volume), WHITE, { tall: true });
    s.put(row, 36, b.close >= b.open ? '▲' : '▼', fg, { tall: true });
    s.say('li', `${y}: opened at ${b.open}, closed at ${b.close}, ${b.volume} contributions made.`);
  });
});

page(202, 'What the price is', [key('Chart', 200), key('By year', 201), key('Projects', 400), key('Index', 100)], (s) => {
  heading(s, 'What the price is', WHITE, BLUE);
  const paragraphs: [string, number][] = [
    ['It is my own: how many contributions GitHub has counted from me in the last twelve months, on every day since October 2019.', WHITE],
    ['Companies do the same with their earnings, and call it trailing twelve months.', CYAN],
    ['The low years were not quiet ones. That was client work, in private repositories, where GitHub cannot count it.', YELLOW],
    [`${total} contributions so far. Last counted on ${new Date(asOf).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.`, WHITE],
  ];
  let row = 6;
  for (const [text, fg] of paragraphs) {
    row = s.flow(row, text, fg) + 1;
    s.say('p', text);
  }
});

/* 300: career --------------------------------------------------------------------------------- */

const PAPERS: [bg: number, fg: number][] = [
  [MAGENTA, WHITE],
  [RED, WHITE],
  [YELLOW, BLACK],
  [CYAN, BLACK],
  [BLUE, YELLOW],
  [GREEN, BLACK],
  [WHITE, BLUE],
];
const stretch = (from: string, to: string | null) => {
  if (!to) return `${year(from)}-`;
  return year(from) === year(to) ? year(from) : `${year(from)}-${year(to).slice(2)}`;
};

const career = screens(chapters, 7, (s, some) => {
  masthead(s, 'CAREER', BLACK, YELLOW);
  some.forEach(({ item: c, i }, line) => {
    const row = 6 + line * 2;
    const go = 301 + i;
    s.put(row, 1, stretch(c.from, c.to).padEnd(8), CYAN, { tall: true, go });
    s.put(row, 9, c.title.padEnd(26), i % 2 ? WHITE : YELLOW, { tall: true, go });
    s.put(row, 35, String(go), GREEN, { tall: true, go });
    s.say('li', `${c.title}, ${c.org}, ${c.when}. Page ${go}`, go);
  });
  s.put(21, 1, 'It reads best in order. Start at 301', WHITE);
});
page(300, 'Career', [key('First', 301), key('Latest', 300 + chapters.length), key('Projects', 400), key('Index', 100)], ...career);

chapters.forEach((c, i) => {
  const n = 301 + i;
  const before = i ? key('Before', n - 1) : key('Career', 300);
  const after = i < chapters.length - 1 ? key('After', n + 1) : key('Projects', 400);
  const extra = c.id === 'paper' ? key('Read it', links.paper) : key('Career', 300);
  const [bg, fg] = PAPERS[i % PAPERS.length]!;
  page(
    n,
    c.title,
    [before, after, extra, key('Index', 100)],
    (s) => {
      heading(s, c.title, fg, bg, stretch(c.from, c.to));
      const row = s.flow(6, c.role, YELLOW);
      s.put(row, 1, c.org, CYAN);
      s.say('p', `${c.role}, ${c.org}, ${c.place}. ${c.when}.`);
      s.flow(row + 2, c.story, WHITE, { tall: true });
      s.say('p', c.story);
    },
    (s) => {
      heading(s, c.title, fg, bg, stretch(c.from, c.to));
      s.put(6, 1, `${c.when}`, CYAN);
      let row = 8;
      for (const f of c.facts) {
        s.put(row, 1, '→', YELLOW);
        row = s.flow(row, f, WHITE, { left: 3, width: 36 }) + 1;
        s.say('li', f);
      }
    },
  ).steps = true;
});

/* 400: projects ------------------------------------------------------------------------------- */

const KINDS: Record<(typeof projects)[number]['kind'], [name: string, fg: number, bg: number, on: number]> = {
  money: ['Money', GREEN, GREEN, BLACK],
  ai: ['AI', MAGENTA, MAGENTA, WHITE],
  systems: ['Systems', CYAN, CYAN, BLACK],
  learning: ['Learning', YELLOW, YELLOW, BLACK],
  tools: ['Tools', RED, RED, WHITE],
};

const work = screens(projects, 13, (s, some) => {
  masthead(s, 'PROJECTS', WHITE, RED);
  some.forEach(({ item: p, i }, line) => {
    const go = 401 + i;
    const [name, fg] = KINDS[p.kind];
    s.put(6 + line, 1, p.name.padEnd(24), fg, { go });
    s.put(6 + line, 25, name.padEnd(10), WHITE, { go });
    s.put(6 + line, 35, String(go), fg, { go });
    s.say('li', `${p.name}. ${p.line} Page ${go}`, go);
  });
  s.flow(20, 'All of it made after hours, and all of it open on GitHub.', WHITE);
});
page(400, 'Projects', [key('First', 401), key('Writing', 450), key('GitHub', links.github), key('Index', 100)], ...work);

projects.forEach((p, i) => {
  const n = 401 + i;
  const before = i ? key('Before', n - 1) : key('Projects', 400);
  const after = i < projects.length - 1 ? key('After', n + 1) : key('Writing', 450);
  page(n, p.name, [before, after, key('GitHub', p.url), key('Index', 100)], (s) => {
    const [name, fg, bg, on] = KINDS[p.kind];
    heading(s, p.name, on, bg, name);
    const row = s.flow(6, p.line, WHITE, { tall: true });
    s.say('p', p.line);
    const figure = String(p.figure.value);
    s.sign(3, Math.max(row, 13) * 3 - 1, figure, fg, 2);
    const col = Math.ceil((3 + Sheet.width(figure, 2)) / 2) + 2;
    s.flow(Math.max(row, 13) + 3, p.figure.unit, fg, { tall: true, left: col, width: 39 - col });
    s.say('p', `${figure} ${p.figure.unit}`);
    s.put(21, 1, `${p.language}, ${monthName(p.since)}`, CYAN);
    s.put(22, 1, 'The code is on the yellow key', YELLOW, { go: p.url });
    s.say('p', `${p.name} on GitHub`, p.url);
  });
});

/* 450: writing -------------------------------------------------------------------------------- */

page(450, 'Writing', [key('Paper', links.paper), key('Article', links.article), key('Projects', 400), key('Index', 100)], (s) => {
  masthead(s, 'WRITING', WHITE, MAGENTA);
  const paper = chapters.find((c) => c.id === 'paper')!;
  let row = s.flow(6, paper.printed!, YELLOW, { tall: true, go: links.paper });
  s.put(row, 1, paper.place, CYAN);
  row = s.flow(row + 2, paper.story, WHITE);
  s.put(row + 1, 1, 'March 2022. Red key to read', RED, { go: links.paper });
  s.say('p', `${paper.printed}. ${paper.place}.`);
  s.say('p', paper.story);
  s.say('p', 'Read the paper', links.paper);
}, (s) => {
  masthead(s, 'WRITING', WHITE, MAGENTA);
  const article = writing[0];
  s.put(6, 1, article.title.split(',')[0]!, YELLOW, { tall: true, go: article.url });
  const row = s.flow(8, article.line, WHITE);
  s.put(row + 1, 1, 'October 2024. Green key to read', GREEN, { go: article.url });
  s.say('p', article.line);
  s.say('p', 'Read the article', article.url);
});

/* 500: the quiz ------------------------------------------------------------------------------- */

const fall = Math.round((1 - candles.find((c) => c.month === '2025-01')!.close / candles.find((c) => c.month === '2022-04')!.close) * 100);
const chainlab = projects.find((p) => p.id === 'chainlab')!;

const QUIZ: { ask: string; answers: [string, string, string, string]; right: number; because: string }[] = [
  {
    ask: 'Where was my first job?',
    answers: ['Bakery', 'Library', 'Shop', 'Bank'],
    right: 2,
    because: 'A sports shop in Samora Correia, part-time. See 301',
  },
  {
    ask: 'Six of us published a paper in 2022. What was it about?',
    answers: ['Attacks', 'Rowing', 'Prices', 'Books'],
    right: 0,
    because: 'Spotting network attacks from behaviour alone. See 304',
  },
  {
    ask: 'How many levels does ChainLab have?',
    answers: ['8', '12', '21', String(chainlab.figure.value)],
    right: 3,
    because: 'You build Bitcoin and Ethereum byte by byte. See 401',
  },
  {
    ask: 'Which of these plays YouTube from the Mac menu bar?',
    answers: ['TaskFlow', 'Undertone', 'ArchLens', 'ObsLens'],
    right: 1,
    because: 'No tab, no video, no ads. See 402',
  },
  {
    ask: 'What did my share price do from April 2022 to January 2025?',
    answers: [`Fell ${fall}%`, 'Doubled', 'Nothing', 'Rose 16%'],
    right: 0,
    because: 'That was client work, in private repositories. See 202',
  },
];

page(500, 'Quiz', [key('Start', 501), key('Cheat', 300), key('Prices', 200), key('Index', 100)], (s) => {
  masthead(s, 'QUIZ', YELLOW, RED);
  s.flow(7, 'Five questions about me, and four coloured keys.', YELLOW, { tall: true });
  s.flow(12, 'All the answers are somewhere on this channel. Stuck? The Reveal key gives it away, which is what it was always for.', WHITE);
  s.put(18, 1, 'Press red to start', RED, { tall: true, flash: true, go: 501 });
  s.say('p', 'Five questions about me. All the answers are somewhere on this channel.');
  s.say('p', 'Start the quiz', 501);
});

QUIZ.forEach((q, i) => {
  const next = i < QUIZ.length - 1 ? 502 + i : 510;
  page(501 + i, `Question ${i + 1}`, q.answers.map((a, j) => key(a, j === q.right ? next : null)), (s) => {
    s.fill(1, 0, 40, 4, RED);
    s.sign(2, 4, String(i + 1), YELLOW);
    s.put(2, 6, `of ${QUIZ.length}`, WHITE, { tall: true, bg: RED });
    s.say('h2', `Question ${i + 1} of ${QUIZ.length}`);
    s.flow(6, q.ask, YELLOW, { tall: true });
    s.say('p', q.ask);
    [RED, GREEN, YELLOW, CYAN].forEach((fg, j) => {
      s.fill(12 + j * 2, 1, 3, 2, fg);
      s.put(12 + j * 2, 5, q.answers[j]!, WHITE, { tall: true });
      s.say('li', q.answers[j]!);
    });
    s.flow(21, `${q.answers[q.right]}. ${q.because}`, GREEN, { secret: true });
    s.say('p', `${q.answers[q.right]}. ${q.because}`, undefined, true);
  });
});

page(510, 'All five', [key('Again', 501), key('Career', 300), key('Projects', 400), key('Contact', 600)], (s) => {
  s.fill(1, 0, 40, 9, RED);
  s.sign(4, 6, '5 of 5', YELLOW, 2);
  s.flow(12, 'You now know as much about me as this television does.', YELLOW, { tall: true });
  s.flow(18, 'For the rest you would have to ask. That is on 600', WHITE);
  s.say('h2', 'Five out of five');
  s.say('p', 'You now know as much about me as this television does. For the rest you would have to ask.', 600);
});

/* 600, 700, 888 ------------------------------------------------------------------------------- */

page(600, 'Contact', [key('LinkedIn', links.linkedin), key('GitHub', links.github), key('Career', 300), key('Index', 100)], (s) => {
  masthead(s, 'CONTACT', BLACK, GREEN);
  s.flow(6, 'Teletext only ever went one way. For an answer, try one of these.', WHITE);
  s.put(9, 1, 'LinkedIn', RED, { tall: true, go: links.linkedin });
  s.put(9, 14, 'for messages', WHITE, { tall: true, go: links.linkedin });
  s.put(12, 1, 'GitHub', GREEN, { tall: true, go: links.github });
  s.put(12, 14, 'for the code', WHITE, { tall: true, go: links.github });
  s.put(15, 1, 'The CV', YELLOW, { tall: true, go: CV });
  s.put(15, 14, 'on the desk over there', WHITE, { tall: true, go: CV });
  s.flow(19, `I am in the ${person.place.replace(', Portugal', '')}, and work remotely.`, CYAN);
  s.say('p', 'LinkedIn', links.linkedin);
  s.say('p', 'GitHub', links.github);
  s.say('p', 'The CV, on the desk over there', CV);
});

page(700, 'Coming up', [key('Index', 100), key('Projects', 400), key('Quiz', 500), key('Contact', 600)], (s) => {
  masthead(s, 'COMING UP', BLACK, CYAN);
  const now = chapters[chapters.length - 1]!;
  s.put(6, 1, 'Now', GREEN, { tall: true });
  s.put(6, 7, now.title, WHITE, { tall: true, go: 300 + chapters.length });
  s.put(9, 1, 'Next', YELLOW, { tall: true });
  s.put(9, 7, 'Whatever I build next', WHITE, { tall: true });
  s.flow(13, 'Pages 701 to 799 are empty on purpose. This is where new things will go as I make them: small tools, notes, games, and whatever else needs a home.', CYAN);
  s.say('p', `Now: ${now.title}.`, 300 + chapters.length);
  s.say('p', 'Pages 701 to 799 are empty on purpose. This is where new things will go as I make them.');
});

const SUBTITLES: [text: string, fg: number][] = [
  ['(SILENCE)', WHITE],
  ['You found the subtitles.', YELLOW],
  ['There is no programme tonight.', YELLOW],
  ['Is it always this quiet?', CYAN],
  ['Here, yes. The noise is all on 400.', YELLOW],
];
page(
  888,
  'Subtitles',
  [],
  ...SUBTITLES.map(([text, fg]) => (s: Sheet) => {
    const col = (40 - text.length - 2) >> 1;
    for (const row of [20, 21]) s.put(row, col, ' '.repeat(text.length + 2), fg, { boxed: true });
    s.put(20, col + 1, text, fg, { tall: true, boxed: true });
    s.say('p', text);
  }),
).overPicture = true;

/** Shown for any number nobody has used yet. */
export function empty(number: number): Page {
  const s = new Sheet();
  const mine = number > 700 && number < 800;
  s.put(8, 1, `Nothing on ${number} yet`, YELLOW, { tall: true });
  s.flow(11, mine ? 'But this one is reserved. New things go here as I make them.' : 'There are 899 numbers and only one of me.', WHITE);
  s.put(14, 1, 'The index is on 100', CYAN, { go: 100 });
  s.say('p', `Nothing on ${number} yet.`);
  return { number, title: 'Empty', sheets: [s], keys: [key('Index', 100), key('Career', 300), key('Projects', 400), key('Help', 199)] };
}

/* Any page number written anywhere is also a way to get there. */
for (const { sheets } of pages.values()) {
  for (const s of sheets) {
    for (let row = 0; row < 24; row++) {
      const text = s.cells.slice(row * 40, row * 40 + 40).map((c) => (c.blocks < 0 ? c.ch : ' ')).join('');
      for (const m of text.matchAll(/(?<![\d.,])[1-8]\d\d(?![\d%])/g)) {
        const n = Number(m[0]);
        if (!pages.has(n)) continue;
        for (let i = 0; i < 3; i++) s.at(row, m.index + i)!.go ??= n;
      }
    }
  }
}
