import { ask, type Kept, sparing } from '../../lib/ask';

/** What people write about space. The Spaceflight News API gathers it, and everything here says whose it is and leads there. */
const HOST = 'https://api.spaceflightnewsapi.net/v4/articles/';

export interface Story {
  title: string;
  text: string;
  /** Who has written it, and where to read the rest. */
  site: string;
  url: string;
  at: number;
}
export interface Theirs {
  title?: string | null;
  summary?: string | null;
  news_site?: string | null;
  url?: string | null;
  published_at?: string | null;
}

export const TOPICS = {
  all: '',
  sky: '&title_contains_one=telescope,galaxy,galaxies,black%20hole,exoplanet,asteroid,comet,nebula,supernova,cosmic,moon,mars,planet,eclipse,meteor,star%20',
  spacex: '&title_contains_one=spacex,starship,falcon,starlink,dragon',
  nasa: '&title_contains_one=nasa,artemis,orion,sls',
} as const;
export type Topic = keyof typeof TOPICS;

/** Some of them end with where they were written first. That is what the link is for. */
const bare = (text: string): string => text.replace(/\s+/g, ' ').replace(/\s*The post .* (?:first appeared|appeared first) on .*$/, '').trim();

export function tidy(all: readonly Theirs[]): Story[] {
  const seen = new Set<string>();
  return all.flatMap((a) => {
    const [title, url] = [bare(a.title ?? ''), a.url ?? ''];
    const same = title.toLowerCase();
    if (!title || !/^https?:\/\//.test(url) || seen.has(same)) return [];
    seen.add(same);
    const text = bare(a.summary ?? '');
    // Whole sentences, as far as there is room for them.
    const cut = text.length <= 260 ? text : `${text.slice(0, 260).replace(/\s+\S*$/, '').replace(/[.,;:…]+$/, '')}…`;
    return [{ title, url, text: cut === title ? '' : cut, site: a.news_site ?? new URL(url).host, at: Date.parse(a.published_at ?? '') || 0 }];
  });
}

export const news = (topic: Topic = 'all'): Promise<Kept<Story[]>> =>
  sparing(`news ${topic} 1`, 20, async () => tidy((await ask<{ results: Theirs[] }>(`${HOST}?limit=14${TOPICS[topic]}`, 15)).results));
