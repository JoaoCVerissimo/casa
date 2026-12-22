import { display, header, meets, type Block } from '../../lib/chain';
import { miner } from '../../lib/miner';
import { fromHex, sha256d } from '../../lib/sha256';
import { BITS, count, GUEST_BITS, pages, thickness, tidy, unsealed } from './blocks';
import { blend, RISE, Tower, type Pose } from './tower';

const $ = <T extends HTMLElement>(q: string, root: ParentNode = document) => root.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string, root: ParentNode = document) => [...root.querySelectorAll<T>(q)];

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ZEROS = BITS / 4;

/* The chain ----------------------------------------------------------------------------------- */

const chain: Block[] = unsealed();
const written = chain.map((b) => [...b.txs]);
const GUEST = chain.length;

/** The hash each block had when I published it. Filled in as they are mined. */
const mine: Uint8Array[] = [];
const nonces: number[] = [];
const hashOf = (b: Block) => sha256d(header(b, BITS));
const same = (a?: Uint8Array, b?: Uint8Array) => !!a && !!b && a.every((byte, i) => byte === b[i]);

/** The first block that does not hold, or -1. A block holds if its own work and its link both check out. */
function firstLoose(): number {
  let prev: Uint8Array = new Uint8Array(32);
  for (let i = 0; i < mine.length; i++) {
    const hash = hashOf(chain[i]!);
    if (!meets(hash, BITS) || !same(chain[i]!.prev, prev)) return i;
    prev = hash;
  }
  return -1;
}

/* Mining, a slice per frame so the page stays smooth ------------------------------------------ */

let tried = 0;
let spent = 0;

interface Job {
  run(nonce: number, count: number): number;
  hash(): Uint8Array;
  nonce: number;
  since: number;
  least: number;
  slice: number;
  found: number;
  step(hash: Uint8Array, tries: number): void;
  done(nonce: number | null): void;
}
let job: Job | null = null;

const SLICE = 900;

function mineBlock(block: Block, bits: number, step: Job['step'], how: { least?: number; slice?: number } = {}) {
  job?.done(null);
  return new Promise<number | null>((resolve) => {
    job = {
      ...miner(header(block, bits), bits),
      nonce: 0,
      since: performance.now(),
      least: still ? 0 : (how.least ?? 420),
      slice: how.slice ?? 3,
      found: -1,
      step,
      done: (nonce) => {
        job = null;
        resolve(nonce);
      },
    };
    wake();
  });
}

function work(now: number): void {
  if (!job) return;
  const j = job;
  if (j.found < 0) {
    const start = performance.now();
    do {
      const hit = j.run(j.nonce, SLICE);
      tried += hit < 0 ? SLICE : hit - j.nonce + 1;
      if (hit >= 0) j.found = hit;
      else j.nonce += SLICE;
    } while (j.found < 0 && performance.now() - start < (still ? 14 : j.slice));
    spent += performance.now() - start;
    meter.textContent = count.format(tried);
  }
  // A lucky block can be found in the first few milliseconds. Let it be seen anyway.
  if (j.found >= 0 && now - j.since >= j.least) {
    j.done(j.found);
    return;
  }
  const hash = j.found >= 0 ? scramble(j.hash()) : j.hash();
  j.step(hash, (j.found < 0 ? j.nonce : j.found) + 1);
}
const scramble = (hash: Uint8Array) => sha256d(hash.map((b) => b ^ (Math.random() * 256)));

/* The page ------------------------------------------------------------------------------------- */

const meter = $('[data-count]');
const alarm = $('.alarm');
const alarmText = $('[data-alarm]');
const remineButton = $<HTMLButtonElement>('[data-do=remine]');
const stops = all('[data-stop]');
const sections = all('section[data-block]');
const stage = $('.stage');

const heights = [...pages.map(thickness), 204];
const floors = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
const TOTAL = floors[GUEST]!;

const year = all('.year span');

let poses: Pose[] = [];
let overview: Pose;
/** Where the tower goes when something is wrong: small enough to see, with room for the note beside it. */
let damage: Pose;
let marks: { from: number; to: number }[] = [];

function measure(): void {
  const w = innerWidth;
  const h = innerHeight;
  const wide = w > 900;
  const x = wide ? w * (w > 1200 ? 0.71 : 0.74) : w / 2;
  const near = wide ? Math.min(1.1, h / 1060, (w * 0.5) / 620) : Math.min(0.62, (h * 0.42) / 620, w / 700);
  const whole = wide ? Math.min(near, (h - 90) / (TOTAL * RISE + 260)) : (h * 0.44) / (TOTAL * RISE + 260);
  const middle = wide ? h * 0.54 : h * 0.27;

  overview = { focus: TOTAL / 2 + 40, x, y: wide ? h * 0.56 : h * 0.29, scale: whole };
  damage = { ...overview, x: w > 1200 ? w * 0.62 : x };
  // The nearest corner sits 109 units in front of the middle of the block.
  const hero: Pose = wide
    ? { focus: 0, x, y: h * 0.86, scale: near * 1.08 }
    : { focus: 0, x: w * 0.54, y: h - 24 - 109 * near, scale: near };
  poses = [
    hero,
    ...sections.map((_, i) => ({ focus: floors[i]! + heights[i]! * 0.5 + 60, x, y: middle, scale: near })),
    overview,
    { focus: TOTAL + 90, x, y: middle, scale: near },
  ];
  marks = stops.map((el) => {
    const top = el.offsetTop;
    return { from: top - h * 0.18, to: Math.max(top - h * 0.18, top + el.offsetHeight - h * 1.02) };
  });
  marks[0]!.from = 0;
}

/** Where we are in the page, in stops: 2.5 is halfway between the second and third block. */
function progress(): number {
  const y = scrollY;
  for (let i = marks.length - 1; i >= 0; i--) {
    const { from, to } = marks[i]!;
    if (y < from) continue;
    if (y <= to || i === marks.length - 1) return i;
    return i + Math.min(1, (y - to) / (marks[i + 1]!.from - to));
  }
  return 0;
}

/** Pulls the camera back while something is wrong, so you can see the damage. */
let pull = false;

function aim(): void {
  const p = progress();
  // Moving on to leave a block of your own puts mine back as it was.
  if (pull && p > GUEST + 1.55) undo();
  const i = Math.min(Math.floor(p), poses.length - 1);
  const t = p - i;
  const eased = t * t * (3 - 2 * t);
  tower.target = pull ? damage : blend(poses[i]!, poses[Math.min(i + 1, poses.length - 1)]!, eased);
  want(Math.min(GUEST, Math.floor(p + 0.62) || 1));
  const at = pages[Math.min(GUEST, Math.max(1, Math.round(p))) - 1]!;
  year.forEach((el, n) => el.style.setProperty('--d', at.year[n]!));
  year[0]!.parentElement!.classList.toggle('shown', p > 0.45);
  wake();
}

const tower = new Tower(stage, still, { focus: 0, x: innerWidth * 0.7, y: innerHeight, scale: 0.8 }, () => wake(), (i) => {
  const to = i < GUEST ? sections[i]! : $('#leave');
  to.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
});

let running = false;
let last = 0;
function wake(): void {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}
function tick(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  work(now);
  const moving = tower.frame(dt, now);
  if (job || moving) requestAnimationFrame(tick);
  else running = false;
}

/* Climbing: each block is mined when you reach it --------------------------------------------- */

let wanted = 0;
let climbing = false;

function want(n: number): void {
  if (n <= wanted) return;
  wanted = n;
  void climb();
}

async function climb(): Promise<void> {
  if (climbing) return;
  climbing = true;
  while (mine.length < wanted) {
    const i = mine.length;
    const block = chain[i]!;
    block.prev = mine[i - 1] ?? block.prev;
    tower.set(i, 'mining');
    // If they have run ahead of us, hurry.
    const behind = wanted - i > 1;
    const nonce = await mineBlock(block, BITS, (hash) => tower.show(i, display(hash), 0), {
      least: behind ? 120 : 520,
      slice: behind ? 9 : 3,
    });
    if (nonce === null) continue;
    block.nonce = nonces[i] = nonce;
    mine[i] = hashOf(block);
    paint();
  }
  climbing = false;
}

/* Tampering ----------------------------------------------------------------------------------- */

let forging = 0;
const ripple: number[] = [];

/** Redraws every block that exists from what the maths says about it. */
function paint(): void {
  const loose = firstLoose();
  for (let i = 0; i < mine.length; i++) {
    const hash = hashOf(chain[i]!);
    const ok = loose < 0 || i < loose;
    const state = !ok ? 'broken' : same(hash, mine[i]) ? 'sealed' : 'forged';
    const zeros = meets(hash, BITS) ? ZEROS : 0;
    if (!ok) tower.slip(i, hash);
    tower.crack(i, zeros === 0);
    // The damage travels upwards.
    const wait = !ok && loose >= 0 && !still ? (i - loose) * 90 : 0;
    clearTimeout(ripple[i]);
    ripple[i] = window.setTimeout(() => tower.set(i, state), wait);
    tower.show(i, display(hash), zeros);

    const s = sections[i]!;
    s.dataset.state = state;
    const digits = display(hash);
    const lead = document.createElement('b');
    lead.textContent = digits.slice(0, zeros);
    $('[data-hash]', s).replaceChildren(lead, digits.slice(zeros));
    $('[data-prev]', s).textContent = display(chain[i]!.prev);
    $('[data-tries]', s).textContent = meets(hash, BITS) ? count.format(chain[i]!.nonce + 1) : 'Not found yet';
  }
}

const TOMAR = pages.findIndex((p) => p.id === 'tomar');
const several = (n: number) => (n === 1 ? 'the block above it is' : `the ${n} blocks above it are`);

function judge(): void {
  forging++;
  const loose = firstLoose();
  const top = mine.length - 1;
  const forged = loose < 0 && !same(hashOf(chain[top]!), mine[top]);
  paint();
  pull = loose >= 0 || forged;
  document.documentElement.classList.toggle('lying', chain[TOMAR]!.txs.includes('Final grade 20/20'));
  aim();
  if (!pull) {
    alarm.hidden = true;
    return;
  }
  if (loose >= 0) {
    const n = top - loose;
    alarmText.textContent =
      n > 0
        ? `“${pages[loose]!.title}” no longer matches its own hash, and ${several(n)} pointing at something that no longer exists.`
        : `“${pages[loose]!.title}” no longer matches its own hash.`;
    remineButton.textContent = n > 0 ? `Re-mine all ${n + 1}` : 'Re-mine it';
    remineButton.hidden = false;
  }
  alarm.hidden = false;
}

async function remine(): Promise<void> {
  const round = ++forging;
  const before = tried;
  const at = performance.now();
  remineButton.hidden = true;
  for (let i = Math.max(0, firstLoose()); i < mine.length; i++) {
    const block = chain[i]!;
    block.prev = i ? hashOf(chain[i - 1]!) : block.prev;
    clearTimeout(ripple[i]);
    tower.set(i, 'mining');
    alarmText.textContent = `Doing the work again: “${pages[i]!.title}”.`;
    const nonce = await mineBlock(block, BITS, (hash) => tower.show(i, display(hash), 0), { least: 260, slice: 8 });
    if (nonce === null || round !== forging) return;
    block.nonce = nonce;
    paint();
  }
  const top = mine.length - 1;
  const seconds = Math.max(0.1, (performance.now() - at) / 1000).toFixed(1);
  alarmText.textContent =
    `It holds again, after ${count.format(tried - before)} tries and ${seconds} seconds. But the top hash is now ` +
    `${display(hashOf(chain[top]!)).slice(0, 10)}… and mine was ${display(mine[top]!).slice(0, 10)}…, so anyone who kept a copy can tell.`;
}

function undo(): void {
  job?.done(null);
  chain.forEach((block, i) => {
    block.txs = [...written[i]!];
    if (i < mine.length) block.prev = mine[i - 1] ?? new Uint8Array(32);
    all('[data-tx]', sections[i]!).forEach((el) => {
      const text = written[i]![Number(el.dataset.tx)]!;
      if (tidy(el.textContent!) !== text) restore(el, text);
      el.classList.remove('changed');
    });
  });
  // The original nonces are deterministic, but there is no need to look for them twice.
  nonces.forEach((n, i) => i < mine.length && (chain[i]!.nonce = n));
  judge();
}

/** Puts a line's own text back without losing the link some lines start with. */
function restore(el: HTMLElement, text: string): void {
  const link = originals.get(el);
  if (link) el.replaceChildren(...link.map((n) => n.cloneNode(true)));
  else el.textContent = text;
}
const originals = new Map<HTMLElement, ChildNode[]>();

function edited(el: HTMLElement): void {
  const i = Number(el.closest<HTMLElement>('[data-block]')!.dataset.block);
  const tx = Number(el.dataset.tx);
  const text = tidy(el.textContent!);
  if (chain[i]!.txs[tx] === text) return;
  chain[i]!.txs[tx] = text;
  el.classList.toggle('changed', text !== written[i]![tx]);
  if (i >= mine.length) return;
  judge();
}

const canType = matchMedia('(hover: hover)').matches;
all('[data-tx]').forEach((el) => {
  originals.set(el, [...el.childNodes].map((n) => n.cloneNode(true) as ChildNode));
  // On touch screens only the facts can be edited, so scrolling never opens the keyboard by accident.
  if (!canType && Number(el.dataset.tx) < 3) return;
  el.contentEditable = 'true';
  el.spellcheck = false;
  if (el.dataset.tx !== '3') el.tabIndex = -1; // one tab stop per block is plenty
  el.addEventListener('input', () => edited(el));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      el.blur();
    }
  });
  el.addEventListener('paste', (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, tidy(e.clipboardData?.getData('text/plain') ?? ''));
  });
});

/** Types the lie in for you, one key at a time. */
async function lie(): Promise<void> {
  want(GUEST);
  const tx = written[TOMAR]!.indexOf('Final grade 16/20');
  const el = $(`[data-tx="${tx}"]`, sections[TOMAR]!);
  while (mine.length < GUEST) await new Promise((r) => setTimeout(r, 60));
  for (const text of ['Final grade 1/20', 'Final grade /20', 'Final grade 2/20', 'Final grade 20/20']) {
    el.textContent = text;
    edited(el);
    await new Promise((r) => setTimeout(r, still ? 0 : 160));
  }
}

/* Leaving a block ------------------------------------------------------------------------------ */

interface Guest {
  m: string;
  t: number;
  n: number;
}
const box = $<HTMLTextAreaElement>('#message');
const face = $('[data-message]', stage);
const status = $('[data-leave-status]');
const copy = $<HTMLButtonElement>('[data-do=copy]');
const mineButton = $<HTMLButtonElement>('[data-do=mine]');
let left: Guest | null = null;

const guestBlock = ({ m, t, n }: Guest): Block => ({
  height: GUEST,
  time: t,
  prev: mine[GUEST - 1]!,
  txs: [m],
  nonce: n,
});

const pack = (g: Guest) => {
  const bytes = new TextEncoder().encode(JSON.stringify([g.m, g.t, g.n]));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};
function unpack(text: string): Guest | null {
  try {
    const raw = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    const [m, t, n] = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    if (typeof m !== 'string' || !Number.isInteger(t) || !Number.isInteger(n)) return null;
    return { m: tidy(m).slice(0, 140), t, n };
  } catch {
    return null;
  }
}

function write(text: string): void {
  face.textContent = text || 'Yours';
  face.style.setProperty('--long', String(Math.min(1, 26 / Math.max(26, text.length)) ** 0.5));
}

box.addEventListener('input', () => {
  write(tidy(box.value));
  if (left) {
    left = null;
    copy.hidden = true;
    mineButton.hidden = false;
  }
  if (mine.length === GUEST && !job) tower.set(GUEST, 'mining');
});

async function leave(): Promise<void> {
  const m = tidy(box.value);
  if (!m) return;
  if (pull) undo();
  want(GUEST);
  while (mine.length < GUEST) await new Promise((r) => setTimeout(r, 60));
  const g: Guest = { m, t: Math.floor(Date.now() / 1000), n: 0 };
  write(m);
  tower.set(GUEST, 'mining');
  mineButton.disabled = true;
  const from = tried;
  const spentBefore = spent;
  const nonce = await mineBlock(
    guestBlock(g),
    GUEST_BITS,
    (hash) => {
      tower.show(GUEST, display(hash), 0);
      status.textContent = `${count.format(tried - from)} tries, and counting.`;
    },
    { least: 600, slice: 11 },
  );
  mineButton.disabled = false;
  if (nonce === null) return;
  left = { ...g, n: nonce };
  const hash = sha256d(header(guestBlock(left), GUEST_BITS));
  tower.show(GUEST, display(hash), GUEST_BITS / 4);
  tower.set(GUEST, 'sealed');
  const rate = (tried - from) / Math.max(1, spent - spentBefore) / 1000;
  status.textContent =
    `Block ${GUEST} is yours. It took ${count.format(tried - from)} tries, at ${rate.toFixed(1)} million a second. ` +
    'Copy the link and send it to me.';
  copy.hidden = false;
  mineButton.hidden = true;
}

/** Someone has opened a link with a block in it: check the work and put it on top. */
async function receive(g: Guest): Promise<void> {
  want(GUEST);
  while (mine.length < GUEST) await new Promise((r) => setTimeout(r, 60));
  const hash = sha256d(header(guestBlock(g), GUEST_BITS));
  const good = meets(hash, GUEST_BITS);
  write(g.m);
  tower.set(GUEST, 'mining');
  tower.show(GUEST, display(hash), good ? GUEST_BITS / 4 : 0);
  $('[data-leave-story]').textContent = good
    ? `This one came by link, and says: “${g.m}”. One hash was enough to check that somebody’s computer did the work.`
    : 'This link has a block in it, but the work does not check out. Somebody changed it on the way.';
  if (good) setTimeout(() => tower.set(GUEST, 'sealed'), still ? 0 : 500);
}

/* Wiring -------------------------------------------------------------------------------------- */

const actions: Record<string, () => unknown> = {
  lie,
  remine,
  undo,
  copy: async () => {
    if (!left) return;
    const link = `${location.origin}${location.pathname}#b=${pack(left)}`;
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = 'Copied';
      setTimeout(() => (copy.textContent = 'Copy the link'), 1600);
    } catch {
      status.textContent = link;
    }
  },
};
document.addEventListener('click', (e) => {
  const name = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do;
  if (name && actions[name]) void actions[name]();
});
$('form.leave').addEventListener('submit', (e) => {
  e.preventDefault();
  void leave();
});

// Bitcoin's first block, checked rather than quoted.
const genesis = fromHex(
  `01000000${'00'.repeat(32)}3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c`,
);
$('[data-genesis]').textContent = display(sha256d(genesis));

chain.forEach((_, i) => tower.set(i, 'waiting'));
tower.set(GUEST, 'waiting');
measure();
tower.target = poses[0]!;
addEventListener('scroll', aim, { passive: true });
addEventListener('resize', () => {
  measure();
  aim();
});
document.fonts.ready.then(() => {
  measure();
  aim();
});
aim();
document.documentElement.classList.add('ready');

const arrived = location.hash.startsWith('#b=') ? unpack(location.hash.slice(3)) : null;
if (arrived) {
  $('#leave').scrollIntoView();
  void receive(arrived);
}
