import type { Desk, Hand } from '../../casa/desk';
import { choice, fill, h, rise } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { Screening } from '../../casa/screening';
import { now } from '../../lib/now';
import { dated } from '../../lib/written';
import type { News } from '../desk';
import { ahead, coming, counted, flown, type Launch, next, quiet, type Status } from '../live/launches';

type When = 'coming' | 'flown';
type Whose = 'all' | 'spacex' | 'nasa';
const SAYS: Record<Status, string> = { go: 'Ready to go', open: 'Not fixed yet', hold: 'On hold', flying: 'Flying right now', worked: 'It worked', partly: 'It worked in part', failed: 'It failed' };

const two = (v: number) => String(v).padStart(2, '0');
/** How long that is, as clocks for this would say it. */
export function clock(seconds: number): string {
  const s = Math.floor(Math.abs(seconds));
  const days = Math.floor(s / 86400);
  return `${days ? `${days} d ` : ''}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
/** A moment before or after, in as few letters as possible: "−38 min", "+2:26". */
export function brief(at: number): string {
  if (at === 0) return '0:00';
  const s = Math.abs(at);
  const text = s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  return `${at < 0 ? '−' : '+'}${text}`;
}

/** When it flies, as well as anybody knows. */
export function when({ net, sure }: Launch): string {
  if (sure === 'time') return dated(net, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  // Nobody means midnight in Lisbon by that, but some day in Greenwich.
  if (sure === 'day') return dated(net, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return dated(net, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const belongs = (l: Launch, whose: Whose): boolean =>
  whose === 'all' || (whose === 'spacex' ? /spacex/i.test(l.who) : /nasa|national aeronautics/i.test(l.who) || l.also.some((a) => /^nasa$/i.test(a)));

/** What became of a booster. */
export function landed({ name, flight, back, where }: Launch['boosters'][number], over: boolean): string {
  const it = `${name || 'The booster'}${flight ? (flight === 1 ? ', on its first flight' : `, on flight number ${flight}`) : ''}`;
  if (back === undefined) return `${it}. Nobody expects it back.`;
  const at = where ? ` (${where})` : '';
  if (back === null) return over ? `${it}. Nobody has said yet whether it came back.` : `${it}. It is supposed to come back${at}.`;
  return back ? `${it}. It came back${at}.` : `${it}. It did not come back.`;
}

export function mount({ body, tell }: Desk<News['launches']>): Hand {
  const my = keep('launches', { whose: 'all' as Whose }, 'planetarium');
  let list: When = 'coming';
  const known: Partial<Record<When, Launch[]>> = {};
  let on: Launch | null = null;
  let ticking = 0;

  const pick = choice<When>('Which ones', [['coming', 'Coming up'], ['flown', 'Just flown']], list, (v) => {
    list = v;
    on = null;
    void load();
  });
  const whose = choice<Whose>('Whose', [['all', 'Everybody'], ['spacex', 'SpaceX'], ['nasa', 'NASA']], my.whose, (v) => {
    my.whose = v;
    on = null;
    write();
  });
  const hero = h('div', { class: 'one stack' });
  const count = h('p', { class: 'count', role: 'timer' });
  const step = h('p', { class: 'step' });
  const film = new Screening();
  const rest = h('div', { class: 'stack' });
  const says = h('p', { role: 'status' });
  const source = h('p', { class: 'source' });
  body.append(h('div', { class: 'row' }, pick.el, whose.el), says, hero, film.el, rest, source);

  /** The countdown, and what happens at the moment. */
  function tick(): void {
    clearTimeout(ticking);
    if (!on) return;
    const { steps, status } = on;
    const t = list === 'coming' ? counted(on, now()) : null;
    const fixed = t !== null;
    count.hidden = !fixed;
    if (fixed) {
      count.textContent = `T${t < 0 ? '−' : '+'} ${clock(t)}`;
      const at = steps.findLastIndex(([, k]) => k <= t);
      const [last, after] = [steps[at], steps[at + 1]];
      const busy = t > -3600 && status !== 'hold';
      step.textContent = busy && after ? `${last && t > last[1] ? `${last[0]}. ` : ''}Then ${after[0]} in ${clock(after[1] - t).replace(/^00:/, '')}.` : '';
      if (status !== 'hold') ticking = window.setTimeout(tick, 1000 - (((now() % 1000) + 1000) % 1000));
    }
    step.hidden = !step.textContent || !fixed;
  }

  function show(it: Launch | null): void {
    on = it;
    tell({ launch: it });
    hero.hidden = !it;
    if (!it) {
      film.offer(null);
      return;
    }
    const over = it.net < now() && !['go', 'open', 'hold'].includes(it.status);
    const rows: [string, (string | Node)[]][] = [
      ['When', [when(it), ...(it.sure === 'time' ? [' where you are'] : [])]],
      ['With', [`${it.rocket}${it.who ? `, ${it.who}` : ''}`]],
      ...([['From', [it.pad, it.place].filter(Boolean).join(', ')], ['To', it.orbit]] as const).filter(([, v]) => v).map(([k, v]): [string, string[]] => [k, [v!]]),
      ...it.boosters.filter((b) => b.name || b.flight || b.back !== undefined).map((b): [string, string[]] => ['Booster', [landed(b, over)]]),
    ];
    // Whatever has just been taken up there can be found again, as long as it is new.
    const seen = over && it.status !== 'failed' && !/suborbital/i.test(it.orbit ?? '') && now() - it.net < 29 * 86_400_000;
    fill(hero,
      h('h3', null, it.name),
      h('p', { class: `state ${quiet(it, now()) ? 'open' : it.status}` }, quiet(it, now()) ? 'Nobody has said yet how it went' : SAYS[it.status], it.live && ' · they are showing it live'),
      count, step,
      it.what && h('p', null, it.what),
      h('dl', null, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
      seen && h('p', null, h('a', { class: 'key', href: `${body.closest<HTMLElement>('.casa')?.dataset.base ?? '/'}planetarium/orbit/#${it.number ?? it.id}` }, 'Where is it now?')),
      it.steps.length > 0 && h('details', null, h('summary', null, 'What happens when'), h('table', { class: 'steps' }, h('tbody', null, it.steps.map(([name, at, what]) => h('tr', null, h('td', { class: 'number' }, brief(at)), h('td', null, name, what && h('small', null, what))))))),
    );
    film.offer(it.film ? { id: it.film.id, label: over ? 'Watch it again' : 'Watch it', by: it.film.own ? `This is ${it.who}’s own film.` : `This is a film by somebody else${it.link ? '.' : ', because they do not make one themselves.'}` } : null);
    if (it.link) film.el.append(h('p', null, h('a', { href: it.link, target: '_blank', rel: 'noopener noreferrer' }, `Their own film is on ${new URL(it.link).host.replace(/^www\./, '')}`)));
    tick();
  }

  function write(): void {
    const all = known[list];
    if (!all) return;
    const these = list === 'coming' ? ahead(all, now(), on?.id) : all;
    const mine = these.filter((l) => belongs(l, my.whose));
    if (!on || !mine.some((l) => l.id === on!.id)) show((list === 'coming' ? next(mine, now()) : undefined) ?? mine[0] ?? null);
    const others = mine.filter((l) => l !== on);
    says.textContent = mine.length ? '' : `None of the ${list === 'coming' ? 'next' : 'last'} ${these.length} is theirs.`;
    says.hidden = !says.textContent;
    // Whoever looks at a later one has some before it and some after it.
    const first = others.every((l) => (list === 'coming' ? l.net >= on!.net : l.net <= on!.net));
    const title = !first ? 'The others' : list === 'coming' ? 'And after that' : 'And before that';
    fill(rest, others.length > 0 && h('h3', null, title), h('ul', { class: 'flights' }, others.map((l) => h('li', null, h('button', {
      type: 'button',
      onclick: () => {
        show(l);
        write();
        rise(body.closest('.place'));
        body.closest('.sheet')?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      },
    }, h('b', null, l.name), h('span', null, `${l.rocket}${l.letters ? `, ${l.letters}` : ''}`), h('span', { class: `state ${quiet(l, now()) ? 'open' : l.status}` }, `${when(l)}${quiet(l, now()) ? ' · No word yet' : ['go', 'open'].includes(l.status) ? '' : ` · ${SAYS[l.status]}`}`))))));
  }

  let turn = 0;
  async function load(): Promise<void> {
    const mine = ++turn;
    if (known[list]) write();
    else {
      show(null);
      fill(rest);
      says.hidden = false;
      says.textContent = 'Asking around…';
    }
    try {
      const { it, at, old } = await (list === 'coming' ? coming() : flown());
      if (mine !== turn) return;
      known[list] = it;
      // Something may have changed about the one that is open.
      if (on) on = it.find((l) => l.id === on!.id) ?? null;
      if (on) show(on);
      write();
      const from = () => h('a', { href: 'https://thespacedevs.com/llapi', target: '_blank', rel: 'noopener' }, 'Launch Library');
      fill(source, old ? ['Nobody answers right now. This is from ', dated(at, { weekday: 'long', hour: '2-digit', minute: '2-digit' }), '. It comes from the '] : 'From the ', from(), ` of The Space Devs. Asked at ${dated(at, { hour: '2-digit', minute: '2-digit' })}. Countdowns stop and start again all the time.`);
    } catch (why) {
      if (mine !== turn) return;
      console.info(why);
      if (!known[list]) says.textContent = 'The Launch Library does not answer. It only talks to everybody a few times an hour, so try again in a while.';
    }
  }

  let again = 0;
  return {
    here(is) {
      clearTimeout(ticking);
      clearInterval(again);
      if (!is) return film.leave();
      void load();
      again = window.setInterval(() => void load(), 5 * 60_000);
    },
  };
}
