/** Links to films on YouTube. People copy them from all kinds of places, so they come in all kinds of shapes. */

export interface Link {
  /** The name of the film. A link to a whole list may come without one. */
  id: string;
  /** Where to begin, in seconds. */
  at: number;
  /** The list it is in, or nothing. */
  list: string;
}

const SITE = /(?<![\w.-])(?:https?:)?(?:\/\/)?((?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s"'<>]+)/i;
/** The lists nobody else can see: what somebody wants to watch later, and what they like. */
const OWN = /^(WL|LL|LM)$/;
/** Eleven letters each, like the name of a film, but they mean something else. */
const WORDS = /^(videoseries|live_stream)$/;

/** 90, 90s, 1m30s and 1h2m3s are all the same kind of thing. */
function seconds(text: string | null): number {
  const [, h = 0, m = 0, s = 0] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i.exec(text ?? '') ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/** Finds the film in a text, which can be a link, or anything that has one in it. */
export function linked(text: string): Link | null {
  const found = SITE.exec(text)?.[1];
  if (!found || !URL.canParse(`https://${found}`)) return null;
  // What is meant to be pasted into a page has its signs written out.
  const url = new URL(`https://${found.replaceAll('&amp;', '&')}`);
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean);
  const ask = url.searchParams;
  const name = url.hostname.endsWith('youtu.be') ? first
    : ['watch', 'shorts', 'embed', 'live', 'v', 'e'].includes(first) ? (ask.get('v') ?? second)
      : '';
  const id = /^[\w-]{11}$/.test(name) && !WORDS.test(name) ? name : '';
  const list = /^[\w-]{12,}$/.exec(ask.get('list') ?? '')?.[0] ?? '';
  if (!id && (!list || OWN.test(list))) return null;
  return { id, at: seconds(ask.get('t') ?? ask.get('start') ?? /^#t=(\w+)/.exec(url.hash)?.[1] ?? ''), list };
}

/** The other way around: where to watch it on YouTube itself. */
export function watch({ id, at, list }: Partial<Link>): string {
  const ask = new URLSearchParams({ ...(id && { v: id }), ...(list && { list }), ...(at && { t: `${Math.floor(at)}s` }) });
  return `https://www.youtube.com/${id ? 'watch' : 'playlist'}?${ask}`;
}
