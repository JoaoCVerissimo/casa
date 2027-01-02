import type { Desk, Hand } from '../../casa/desk';
import { calm, choice, copier, fill, h, key, type Kid, rise } from '../../casa/dom';
import { catching, drop } from '../../casa/drops';
import { day, many as count } from '../../lib/numbers';
import { safe, save } from '../../workshop/kit/files';
import type { News } from '../desk';
import { put as onto } from '../list';
import { all, back, bin, changes, DAYS, isMine, ofHouse, recipe, search, throwAway, write } from '../recipes/box';
import { found, plainly, written } from '../recipes/ld';
import { hours, type Recipe } from '../recipes/recipe';
import { heading } from '../sums/gather';
import { read } from '../sums/read';
import { advice } from '../sums/times';
import { say } from '../sums/write';
import { how, many, timed, WAYS } from './bits';
import { Cook, place, STAYS } from './cook';
import { EMPTY, Write } from './write';

/** The recipe box. What is open stands in the address: nothing for all of them, the name of one, `new`, or a name and `/change`. */
export function mount({ body, tell }: Desk<News['recipes']>): Hand {
  let here = false;
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  const sheet = body.closest<HTMLElement>('.place')!;
  const go = (hash: string) => {
    if (location.hash.slice(1) === hash) return look();
    // Without a name there is no `#` either. But then the browser says nothing, so somebody has to look.
    if (hash) location.hash = hash;
    else {
      history.pushState(history.state, '', location.pathname + location.search);
      look();
    }
  };
  const cook = new Cook(() => look(true));

  /* All of them ------------------------------------------------------------------------------ */

  const find = h('input', { type: 'text', placeholder: 'Soup, eggs, grandmother', 'aria-label': 'Find a recipe', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
  const cards = h('ul', { 'data-cards': '' });
  const said = h('p', { class: 'source', role: 'status' });
  const gone = h('details', null);
  const saveAll = key('Save all in one file', () => file(all(), 'recipes'), true);
  const list = h('div', { class: 'stack' },
    h('div', { class: 'finder' }, find), said, cards,
    h('div', { class: 'row chips' }, key('Write one down', () => go('new')), key('Bring some in', () => go('bring'), true), saveAll), gone);

  const draw = () => {
    const asked = find.value.trim();
    const some = search(asked);
    fill(cards, some.map((it) => h('li', null, h('a', { href: `#${it.id}` }, h('b', null, it.title), h('small', null, [ofHouse(it.id)?.about ?? it.words.join(', '), it.minutes ? hours(it.minutes) : ''].filter(Boolean).join(' · '))))));
    said.textContent = asked ? (some.length ? `${some.length} of ${all().length}` : 'None of them has that in it.') : '';
    said.hidden = !asked;
    const old = bin();
    gone.hidden = !old.length;
    const open = gone.open;
    fill(gone, h('summary', null, `Thrown away (${old.length})`), h('p', { class: 'source' }, `They stay here for ${DAYS} days.`),
      h('ul', { 'data-bin': '' }, old.map((it) => h('li', null, h('span', null, it.title, h('small', null, ` ${day(it.thrown)}`)), key('Take it back', () => back(it.id), true)))));
    gone.open = open;
  };
  find.addEventListener('input', calm(80, draw));

  const file = (some: readonly Recipe[], name: string) => save(new Blob([written(some)], { type: 'application/ld+json' }), `${safe(name, 'recipe')}.json`);

  /* One of them ------------------------------------------------------------------------------ */

  const page = h('article', { 'data-recipe': '' });
  /** Its amounts, for as many people as somebody wants. */
  const show = (it: Recipe) => {
    const known = ofHouse(it.id);
    const lines = h('ul', { 'data-lines': '' });
    const hints = h('ul', { 'data-hints': '', 'aria-label': 'What changes' });
    const serves = many('For how many', how.serves[it.id] ?? it.serves, (n) => {
      how.serves = { ...how.serves, [it.id]: n };
      amounts();
    });
    const whom = h('span');
    const amounts = () => {
      const times = serves.value / it.serves;
      whom.textContent = serves.value === 1 && it.makes === 'people' ? 'person' : it.makes;
      fill(lines, it.lines.map((raw) => {
        if (heading(raw)) return h('li', { 'data-heading': '' }, raw.replace(/:\s*$/, ''));
        const { much, what, note } = say(read(raw), times, how.way);
        return h('li', null, h('span', null, much ? h('b', null, much) : null, much ? ' ' : null, what), note ? h('small', null, note) : null);
      }));
      const all = advice(it, times);
      fill(hints, all.map((text) => h('li', null, text)));
      hints.hidden = !all.length;
    };
    const ways = choice('Amounts', WAYS, how.way, (way) => {
      how.way = way;
      amounts();
    });
    const put = key('Onto the shopping list', () => {
      onto(it, serves.value);
      fill(listed, 'It is on ', h('a', { href: `${base}kitchen/list/` }, 'the shopping list'), `, for ${serves.value} ${whom.textContent}.`);
    }, true);
    const listed = h('p', { class: 'source', role: 'status' });
    const resumes = place.id === it.id && place.step > 0 && place.step < it.steps.length && Date.now() - place.at < 12 * 3600_000;
    const start = key('Cook along', () => cook.open(it, serves.value, how.way));
    start.classList.add('large');
    amounts();
    const link = ([name, url]: readonly [string, string]): Kid => h('a', { href: url, target: '_blank', rel: 'noopener' }, name);
    const listOf = (some: readonly (readonly [string, string])[]): Kid[] => some.flatMap((one, i) => [i ? (i === some.length - 1 ? ' and ' : ', ') : '', link(one)]);
    fill(page,
      h('p', { 'data-way': '' }, h('a', { href: location.pathname, onclick: (e: Event) => { e.preventDefault(); go(''); } }, 'All recipes')),
      h('h3', { tabIndex: -1 }, it.title),
      h('p', { class: 'source' }, [known?.about, it.minutes ? hours(it.minutes) : ''].filter(Boolean).join(' · ')),
      h('div', { class: 'row', 'data-for': '' }, h('div', { 'data-whom-for': '' }, 'For', serves.el, whom), ways.el),
      lines, hints,
      h('div', { class: 'row chips' }, it.steps.length > 0 && start, resumes && key(`Go on with step ${place.step + 1}`, () => cook.open(it, place.serves || serves.value, how.way, place.step), true), it.lines.length > 0 && put),
      listed,
      it.steps.length > 0 && h('ol', { 'data-steps': '' }, it.steps.map((s) => h('li', null, h('span', null, timed(s, it.title))))),
      it.steps.length > 0 && h('p', { class: 'source', 'data-touch': '' }, 'Touch a time, and it starts a timer. ', STAYS()),
      it.note && h('p', { 'data-note': '' }, it.note),
      it.source && h('p', { class: 'source' }, 'From ', /^https?:\/\/\S+$/.test(it.source) ? link([host(it.source), it.source]) : it.source),
      known && !isMine(it.id) && h('p', { class: 'source' }, 'In my own words. The amounts and the times are what these agree on: ', listOf(known.from), '.', known.safe.length ? [' What is safe is from ', listOf(known.safe), '.'] : null),
      h('div', { class: 'row chips' },
        key('Change it', () => go(`${it.id}/change`), true), copier(() => plainly({ ...it, serves: serves.value, lines: it.lines.map((l) => say(read(l), serves.value / it.serves, how.way).text.replace(/\u00a0/g, ' ')) })),
        key('Save as a file', () => file([it], it.title), true),
        isMine(it.id) && key(known ? 'Back to how it was' : 'Throw it away', () => {
          throwAway(it.id);
          if (!known) go('');
        }, true)));
    tell({ card: it.title });
  };
  const host = (url: string): string => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };

  /* Writing ----------------------------------------------------------------------------------- */

  /** What comes in next is not kept yet: somebody may want to have a look first. */
  let draft: Recipe | null = null;
  const form = new Write((it) => {
    draft = null;
    const { id } = write(it);
    // The form is not a page to go back to.
    history.replaceState(history.state, '', `#${id}`);
    look();
  }, () => {
    draft = null;
    history.replaceState(history.state, '', wanted().id ? `#${wanted().id}` : location.pathname + location.search);
    look();
  });
  const writing = h('div', { class: 'stack' }, h('h3', { tabIndex: -1 }), form.el);

  /* Bringing some in --------------------------------------------------------------------------- */

  const text = h('textarea', { rows: 7, 'aria-label': 'A recipe as text', placeholder: 'Or paste one in here, the way you got it.' });
  const result = h('div', { role: 'status', class: 'stack' });
  const take = (some: Recipe[], what: string) => {
    if (!some.length) return fill(result, h('p', { class: 'problem' }, `I can’t find a recipe in ${what}. Copy the words themselves and paste them, that always works.`));
    if (some.length === 1) {
      draft = some[0]!;
      fill(result);
      text.value = '';
      return go('new');
    }
    // Whoever saves all of them also gets those that came with the house, and nobody needs them twice.
    const same = (a: Recipe, b: Recipe) => a.title === b.title && a.lines.join('\n') === b.lines.join('\n') && a.steps.join('\n') === b.steps.join('\n');
    const there = all();
    const kept = some.filter((it) => !there.some((r) => same(r, it))).map((it) => write({ ...it, id: '' }));
    const rest = some.length - kept.length;
    text.value = '';
    fill(result, h('p', null, kept.length ? `New in the box: ${count(kept.length, 'recipe')}.${rest ? ` You had ${count(rest, 'other')} already.` : ''}` : 'You have all of them already.'), h('ul', null, kept.slice(0, 30).map((it) => h('li', null, h('a', { href: `#${it.id}` }, it.title)))));
  };
  const open = async (files: File[]) => {
    const some: Recipe[] = [];
    for (const f of files) if (f.size < 20_000_000) some.push(...found(await f.text()));
    if (wanted().view !== 'bring') go('bring');
    take(some, files.length === 1 ? files[0]!.name : 'these files');
  };
  const bring = h('div', { class: 'stack' },
    h('p', { 'data-way': '' }, h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); go(''); } }, 'All recipes')),
    h('h3', { tabIndex: -1 }, 'Bring some in'),
    h('p', null, 'A file from here, or a page with a recipe on it that you have saved: most of them have a part that is meant for computers, and I read that. Nobody fetches an address for you, because then somebody would know what you eat.'),
    drop('Choose files', { accept: '.json,.jsonld,.html,.htm,.txt,.md,application/ld+json,application/json,text/html,text/plain', take: (files) => void open(files) }),
    text,
    h('div', { class: 'row chips' }, key('Read it', () => take(found(text.value), 'that'))), result);
  catching(() => (here && !cook.el.open ? (files) => void open(files) : undefined));

  /* Which of them it is ------------------------------------------------------------------------ */

  const wanted = (): { view: 'all' | 'one' | 'write' | 'bring'; id: string } => {
    // Every name in there is made of plain letters, so nothing has to be decoded.
    const [id = '', more] = location.hash.slice(1).split('/');
    return id === 'new' ? { view: 'write', id: '' } : id === 'bring' ? { view: 'bring', id: '' } : !recipe(id) ? { view: 'all', id: '' } : { view: more === 'change' ? 'write' : 'one', id };
  };
  let on = '';
  /** Going from one to the next, a browser says so twice. Whoever has changed something has to ask for it. */
  const look = (again = false) => {
    if (!here) return;
    const { view, id } = wanted();
    const now = `${view} ${id}`;
    const other = now !== on;
    if (!other && !again) return;
    on = now;
    const held = body.contains(document.activeElement);
    if (view === 'all') draw();
    if (view === 'one') show(recipe(id)!);
    if (view === 'write' && other) {
      const it = id ? recipe(id)! : (draft ?? EMPTY);
      fill(writing.firstElementChild!, id ? 'Change it' : draft ? 'Is that right?' : 'Write one down');
      form.fill(it);
      tell({ card: it.title });
    }
    const it = { all: list, one: page, write: writing, bring }[view];
    if (it.parentElement !== body) body.replaceChildren(it);
    // What had the focus may be gone by now, and nobody should have to begin at the top of the page again.
    if (!other && held && !body.contains(document.activeElement)) (it.querySelector<HTMLElement>('h3') ?? sheet.querySelector<HTMLElement>('h2'))?.focus({ preventScroll: true });
    if (!other) return;
    sheet.toggleAttribute('data-deep', view !== 'all');
    // Whoever reads with their ears wants to hear where they are. The first time, the house says that.
    if (moved && !document.querySelector('dialog[open]')) it.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
    if (moved) rise(sheet);
    moved = true;
  };
  let moved = false;
  addEventListener('hashchange', () => look());
  addEventListener('popstate', () => look());
  changes(() => here && wanted().view !== 'write' && look(true));
  body.append(list);
  return {
    here(now) {
      here = now;
      moved = false;
      on = '';
      if (now) look();
      else if (cook.el.open) cook.el.close();
    },
  };
}
