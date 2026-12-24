import type { Desk, Hand } from '../../casa/desk';
import { choice, fill, h } from '../../casa/dom';
import { now } from '../../lib/now';
import { dated } from '../../lib/written';
import type { News } from '../desk';
import { news, type Story, type Topic } from '../live/news';

/** How long ago that was, the way people say it. */
export function ago(ms: number, at: number): string {
  const minutes = Math.max(0, Math.round((ms - at) / 60_000));
  if (minutes < 60) return minutes < 2 ? 'just now' : `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? 'an hour ago' : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'a day ago' : days < 7 ? `${days} days ago` : dated(at, { day: 'numeric', month: 'long', ...(ms - at > 300 * 86_400_000 && { year: 'numeric' }) });
}

export function mount({ body, tell }: Desk<News['news']>): Hand {
  let topic: Topic = 'all';
  const known = new Map<Topic, Story[]>();
  const pick = choice<Topic>('About', [['all', 'Everything'], ['sky', 'The universe'], ['nasa', 'NASA'], ['spacex', 'SpaceX']], topic, (v) => {
    topic = v;
    void load();
  });
  const says = h('p', { role: 'status', hidden: true });
  const list = h('ul', { class: 'stories' });
  const source = h('p', { class: 'source' });
  body.append(pick.el, says, list, source);

  function write(all: Story[]): void {
    const ms = now();
    fill(list, all.map((s) => h('li', null,
      h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title),
      h('small', null, `${s.site}${s.at ? `, ${ago(ms, s.at)}` : ''}`),
      s.text && h('p', null, s.text),
    )));
  }

  let turn = 0;
  async function load(): Promise<void> {
    const mine = ++turn;
    const before = known.get(topic);
    if (before) write(before);
    else {
      fill(list);
      says.hidden = false;
      says.textContent = 'Going out to buy the paper…';
    }
    try {
      const { it, at, old } = await news(topic);
      if (mine !== turn) return;
      known.set(topic, it);
      write(it);
      says.hidden = it.length > 0;
      says.textContent = it.length ? '' : 'Nobody has written anything about that lately.';
      if (topic === 'all') tell({ stories: it });
      fill(source, old && `Nobody answers right now. This is from ${dated(at, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}. `, 'Gathered by the ', h('a', { href: 'https://spaceflightnewsapi.net', target: '_blank', rel: 'noopener' }, 'Spaceflight News API'), '. Everything belongs to whoever has written it, and is best read there.');
    } catch (why) {
      if (mine !== turn) return;
      console.info(why);
      if (!before) says.textContent = 'There is no paper today: whoever gathers the news does not answer. Are you online?';
    }
  }

  let again = 0;
  return {
    here(is) {
      clearInterval(again);
      if (!is) return;
      void load();
      again = window.setInterval(() => void load(), 10 * 60_000);
    },
  };
}
