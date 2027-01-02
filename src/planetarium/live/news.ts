import { ask, type Kept, sparing } from '../../lib/ask';
import { shortened } from '../../lib/written';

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

/** What belongs to the universe. Each of them may have an s at the end. */
const SKY = ['telescope', 'galaxy', 'galaxies', 'black hole', 'exoplanet', 'asteroid', 'comet', 'nebula', 'nebulae', 'supernova', 'supernovae', 'cosmic', 'moon', 'mars', 'planet', 'eclipse', 'meteor', 'meteorite', 'star'];
const WHOLE = new RegExp(`\\b(?:${SKY.join('|')})s?\\b`, 'i');
/**
 * Whether a title is about the universe. Whoever gathers the news looks for letters and not for words: with "star" they also
 * find Starlink and every startup, and with "mars" a Tim Marshall.
 */
export const universal = ({ title }: Pick<Story, 'title'>): boolean => WHOLE.test(title);

export const TOPICS = {
  all: '',
  sky: `&title_contains_one=${SKY.map(encodeURIComponent).join(',')}`,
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
    const cut = shortened(text, 260);
    return [{ title, url, text: cut === title ? '' : cut, site: a.news_site ?? new URL(url).host, at: Date.parse(a.published_at ?? '') || 0 }];
  });
}

/** How many of them are in the paper, and how many it takes to find as many about the universe: more than a third of those are about rockets. */
const [MANY, MORE] = [14, 40];
export const news = (topic: Topic = 'all'): Promise<Kept<Story[]>> =>
  sparing(`news ${topic} 2`, 20, async () => {
    const all = tidy((await ask<{ results: Theirs[] }>(`${HOST}?limit=${topic === 'sky' ? MORE : MANY}${TOPICS[topic]}`, 15)).results);
    return topic === 'sky' ? all.filter(universal).slice(0, MANY) : all;
  });
