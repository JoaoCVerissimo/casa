export {};

const $ = <T extends HTMLElement>(q: string, root: ParentNode = document) => root.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string, root: ParentNode = document) => [...root.querySelectorAll<T>(q)];

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* The top shelf ------------------------------------------------------------------------------- */

const ledger = $('.ledger');
const row = $('.months');
const months = all('.months li');
const card = $('.card');

const line = (tag: string, text: string) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};

/** Makes room around the spine under the pointer, the way books part when you reach for one. */
function reach(x: number): void {
  const box = row.getBoundingClientRect();
  const at = Math.min(0.999, Math.max(0, (x - box.left) / box.width)) * months.length;
  const spread = Math.max(2, 34 / (box.width / months.length));
  months.forEach((m, i) => {
    const d = (i + 0.5 - at) / spread;
    m.style.setProperty('--g', (1 + 4.2 * Math.exp(-d * d * 2.4)).toFixed(3));
  });
  const on = months[Math.floor(at)]!;
  months.forEach((m) => m.classList.toggle('on', m === on));
  const { name, close, volume, during } = on.dataset;
  card.replaceChildren(
    line('b', name!),
    line('span', `${close} in the past year, ${volume} that month`),
    ...(during ? [line('i', during)] : []),
  );
  card.hidden = false;
  ledger.classList.add('held');
  const spine = on.getBoundingClientRect();
  const half = card.offsetWidth / 2;
  const middle = Math.min(box.width - half, Math.max(half, x - box.left));
  const top = Math.max(card.offsetHeight + 8, spine.top - box.top - 14);
  card.style.transform = `translate(${middle - half}px, ${top - card.offsetHeight}px)`;
}
function release(): void {
  months.forEach((m) => {
    m.style.removeProperty('--g');
    m.classList.remove('on');
  });
  card.hidden = true;
  ledger.classList.remove('held');
}
row.addEventListener('pointermove', (e) => reach(e.clientX));
row.addEventListener('pointerdown', (e) => reach(e.clientX));
row.addEventListener('pointerleave', release);
row.addEventListener('click', () => {
  const on = $('.on', row);
  const slot = on && document.getElementById(on.dataset.open!);
  if (slot) void take(slot);
});

/** Lifts the months a volume belongs to. */
function light(slot: HTMLElement | null): void {
  ledger.classList.toggle('lit', !!slot);
  for (const m of months) {
    const month = m.dataset.month!;
    m.classList.toggle('during', !!slot && month >= slot.dataset.from! && month <= slot.dataset.to!);
  }
}

/* The library --------------------------------------------------------------------------------- */

const library = $('.library');
const slots = all('.slot:not(.gap)', library);
const gap = $('.gap', library);
const SUBJECTS = ['The path', 'Writing', 'Money', 'AI', 'Systems', 'Learning', 'Tools'];

const orders: Record<string, (a: HTMLElement, b: HTMLElement) => number> = {
  date: (a, b) => Number(a.dataset.order) - Number(b.dataset.order),
  subject: (a, b) =>
    SUBJECTS.indexOf(a.dataset.subject!) - SUBJECTS.indexOf(b.dataset.subject!) ||
    Number(a.dataset.order) - Number(b.dataset.order),
  title: (a, b) => a.dataset.title!.localeCompare(b.dataset.title!),
  size: (a, b) => Number(b.dataset.size) - Number(a.dataset.size),
};

function arrange(by: string): void {
  const before = new Map(slots.map((s) => [s, s.getBoundingClientRect()]));
  const sorted = [...slots].sort(orders[by]);
  sorted.forEach((s, i) => {
    // A small label at the start of each run, and a little air before it.
    const first = by === 'subject' && s.dataset.subject !== sorted[i - 1]?.dataset.subject;
    s.classList.toggle('starts', first);
    library.insertBefore(s, gap);
  });
  library.dataset.by = by;
  all('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === by)));
  if (still) return;
  sorted.forEach((s, i) => {
    const a = before.get(s)!;
    const b = s.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) < 1) return;
    const hop = 24 + Math.min(70, Math.abs(dx) * 0.12);
    s.style.zIndex = String(i % 7);
    s.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)`, easing: 'cubic-bezier(.3,0,.4,1)' },
        { transform: `translate(${dx * 0.92}px, ${dy - hop}px)`, offset: 0.24, easing: 'cubic-bezier(.5,0,.2,1)' },
        { transform: `translate(${dx * 0.05}px, ${-hop}px)`, offset: 0.76, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { transform: 'none' },
      ],
      { duration: 820, delay: i * 14, fill: 'backwards' },
    );
  });
}
all('[data-sort]').forEach((b) => b.addEventListener('click', () => arrange(b.dataset.sort!)));

for (const slot of slots) {
  slot.addEventListener('pointerenter', () => light(slot));
  slot.addEventListener('pointerleave', () => light(null));
  slot.addEventListener('focusin', () => light(slot));
  slot.addEventListener('focusout', () => light(null));
  $('.spine', slot).addEventListener('click', () => void take(slot));
}

/* Reading ------------------------------------------------------------------------------------- */

const reader = $<HTMLDialogElement>('.reader');
const tome = $('.tome', reader);
const cover = $('.cover', reader);
const leaf = $('.leaf', reader);
let out: HTMLElement | null = null;
let busy = false;

/** Copies a volume's own words into the book in front of you. */
function print(slot: HTMLElement): void {
  const article = $('article', slot);
  tome.style.cssText = slot.style.cssText;
  leaf.replaceChildren(...[...article.childNodes].map((n) => n.cloneNode(true)));
  $('h3', leaf).id = 'open-title';
  leaf.scrollTop = 0;
  $('.heading', cover).textContent = $('h3', article).textContent;
  $('.stamp', cover).textContent = slot.dataset.from!.slice(0, 4);
  $('.backbone span', tome).textContent = slot.dataset.title!;
  $('.number', cover).replaceChildren(...[...$('.figure', article).childNodes].map((n) => n.cloneNode(true)));
  // The stretch of the top shelf this volume covers, in miniature.
  const covered = months.filter((m) => m.dataset.month! >= slot.dataset.from! && m.dataset.month! <= slot.dataset.to!);
  $('.slice', cover).replaceChildren(
    ...(covered.length > 2
      ? covered.map((m) => {
          const bar = document.createElement('i');
          bar.style.height = `${Math.max(2, Number(m.dataset.close) / 6.92)}%`;
          return bar;
        })
      : []),
  );
  history.replaceState(null, '', `#${slot.id}`);
}

const wide = () => innerWidth > 860;

async function play(el: HTMLElement, frames: Keyframe[], duration: number, easing = 'cubic-bezier(.4,0,.2,1)') {
  await el.animate(frames, { duration: still ? 1 : duration, easing, fill: 'forwards' }).finished;
}

/** Where the closed book has to be so that its spine sits exactly in its slot on the shelf. */
function shelved(slot: HTMLElement): { rest: string; lifted: string } {
  const r = $('.spine', slot).getBoundingClientRect();
  const height = tome.offsetHeight;
  const scale = r.height / height;
  tome.style.setProperty('--t', `${r.width / scale}px`);
  const x = r.right - innerWidth / 2;
  const y = r.top + r.height / 2 - (tome.offsetTop + height / 2);
  const at = (up: number, k: number) => `translate(${x}px, ${y - up}px) scale(${scale * k}) rotateY(90deg)`;
  return { rest: at(0, 1), lifted: at(56, 1.05) };
}
const shut = () => `translate(${-tome.offsetWidth / 2}px, 0) scale(1) rotateY(0deg)`;
const open = () => (wide() ? 'translate(0, 0) scale(1) rotateY(0deg)' : shut());

async function take(slot: HTMLElement, fly = true): Promise<void> {
  if (busy) return;
  busy = true;
  out = slot;
  print(slot);
  reader.showModal();
  reader.classList.add('opening');
  if (fly && !still) {
    const { rest, lifted } = shelved(slot);
    slot.classList.add('out');
    cover.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)' }], { duration: 1, fill: 'forwards' });
    await play(tome, [{ transform: rest }, { transform: lifted }], 240, 'cubic-bezier(.3,0,.5,1)');
    await play(tome, [{ transform: lifted }, { transform: shut() }], 620);
  }
  slot.classList.add('out');
  reader.classList.remove('opening');
  await spread();
  busy = false;
}

async function spread(): Promise<void> {
  await Promise.all([
    play(cover, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], 620),
    play(tome, [{ transform: shut() }, { transform: open() }], 620),
  ]);
}
async function fold(): Promise<void> {
  await Promise.all([
    play(cover, [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], 360),
    play(tome, [{ transform: open() }, { transform: shut() }], 360),
  ]);
}

async function putBack(): Promise<void> {
  if (busy || !out) return;
  busy = true;
  const slot = out;
  await fold();
  reader.classList.add('opening');
  if (!still) {
    slot.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const { rest, lifted } = shelved(slot);
    await play(tome, [{ transform: shut() }, { transform: lifted }], 440);
    await play(tome, [{ transform: lifted }, { transform: rest }], 170, 'cubic-bezier(.5,0,.9,.6)');
  }
  slot.classList.remove('out');
  reader.close();
  reader.classList.remove('opening');
  out = null;
  busy = false;
  history.replaceState(null, '', location.pathname);
  $('.spine', slot).focus({ preventScroll: true });
}

async function turn(by: number): Promise<void> {
  if (busy || !out) return;
  busy = true;
  const shelf = all('.slot:not(.gap)', library);
  const next = shelf[(shelf.indexOf(out) + by + shelf.length) % shelf.length]!;
  await fold();
  out.classList.remove('out');
  out = next;
  out.classList.add('out');
  print(next);
  await spread();
  busy = false;
}

all('[data-go]', reader).forEach((b) =>
  b.addEventListener('click', () => {
    const by = Number(b.dataset.go);
    void (by ? turn(by) : putBack());
  }),
);
reader.addEventListener('cancel', (e) => {
  e.preventDefault();
  void putBack();
});
reader.addEventListener('click', (e) => {
  const where = e.target as HTMLElement;
  if (where === reader || where.classList.contains('room')) void putBack();
});
addEventListener('keydown', (e) => {
  if (!out) return;
  if (e.key === 'ArrowRight') void turn(1);
  if (e.key === 'ArrowLeft') void turn(-1);
});

/* Books land when their shelf comes into view ------------------------------------------------- */

const land = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('landed');
      land.unobserve(e.target);
    }
  },
  { threshold: 0.08 },
);
[row, ...all('.library')].forEach((el) => land.observe(el));

const linked = slots.find((s) => `#${s.id}` === location.hash);
if (linked) {
  linked.scrollIntoView({ block: 'center', behavior: 'instant' });
  void take(linked, false);
}
