/**
 * The line to the database: a few of the commands Redis knows, sent one after the other, and what comes of each. Anything
 * that has to be remembered somewhere else than in the visitor's own browser goes through here: the tables for two, the
 * lists of the best, and whatever comes next.
 */
export type Command = readonly [what: string, name: string, ...more: (string | number)[]];
export type Line = (...commands: Command[]) => Promise<unknown[]>;

/** A Redis database at Upstash. It is asked by ordinary web requests: https://upstash.com/docs/redis/features/restapi */
export const upstash = (url: string, token: string, ask: typeof fetch = fetch): Line => async (...commands) => {
  const answer = await ask(`${url.replace(/\/+$/, '')}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(5000),
  });
  const all = (await answer.json()) as { result?: unknown; error?: string }[] | { error?: string };
  if (!Array.isArray(all)) throw new Error(all.error ?? `The database answers ${answer.status}.`);
  return all.map(({ result, error }) => {
    if (error) throw new Error(error);
    return result;
  });
};

/** The one that comes along with the house at Vercel. Without a database there is no line, and then everything that needs one says that it is closed. */
export function lineOf({ KV_REST_API_URL: url, KV_REST_API_TOKEN: token }: Record<string, string | undefined>): Line | null {
  return url && token ? upstash(url, token) : null;
}

/** The same commands inside this computer, for as long as it runs. That is enough for `pnpm dev` and for the tests. */
export function memory(now: () => number = Date.now): Line {
  type Thing = { until: number; text?: string; slips?: Map<string, string>; ranks?: Map<string, number> };
  const all = new Map<string, Thing>();
  const at = (name: string): Thing | undefined => {
    const it = all.get(name);
    if (!it || it.until > now()) return it;
    all.delete(name);
    return undefined;
  };
  const make = (name: string): Thing => at(name) ?? all.set(name, { until: Infinity }).get(name)!;
  const slips = (name: string) => (make(name).slips ??= new Map());
  const ranks = (name: string) => (make(name).ranks ??= new Map());
  /** The lowest number first. Among equals, the alphabet decides. */
  const sorted = (name: string) => [...(at(name)?.ranks ?? [])].sort(([a, x], [b, y]) => x - y || (a < b ? -1 : 1));
  const cut = <T>(list: T[], from: number, to: number) => list.slice(from, to < 0 ? list.length + to + 1 : to + 1);

  const does: Record<string, (name: string, ...more: string[]) => unknown> = {
    GET: (name) => at(name)?.text ?? null,
    GETDEL(name) {
      const text = at(name)?.text ?? null;
      all.delete(name);
      return text;
    },
    SET(name, text, ...how) {
      if (how.includes('NX') && at(name)) return null;
      const seconds = how[how.indexOf('EX') + 1];
      all.set(name, { text: text!, until: how.includes('EX') ? now() + Number(seconds) * 1000 : Infinity });
      return 'OK';
    },
    DEL: (name) => Number(!!at(name) && all.delete(name)),
    EXISTS: (name) => Number(!!at(name)),
    INCR(name) {
      const it = make(name);
      it.text = String(Number(it.text ?? 0) + 1);
      return Number(it.text);
    },
    EXPIRE(name, seconds) {
      const it = at(name);
      if (it) it.until = now() + Number(seconds) * 1000;
      return Number(!!it);
    },
    HGETALL: (name) => [...(at(name)?.slips ?? [])].flat(),
    HKEYS: (name) => [...(at(name)?.slips?.keys() ?? [])],
    HGET: (name, slip) => at(name)?.slips?.get(slip!) ?? null,
    HMGET: (name, ...some) => some.map((slip) => at(name)?.slips?.get(slip) ?? null),
    HDEL: (name, ...some) => some.filter((slip) => at(name)?.slips?.delete(slip)).length,
    HSET(name, ...more) {
      for (let i = 0; i < more.length; i += 2) slips(name).set(more[i]!, more[i + 1]!);
      return more.length / 2;
    },
    HSETNX(name, slip, text) {
      if (slips(name).has(slip!)) return 0;
      slips(name).set(slip!, text!);
      return 1;
    },
    ZADD(name, lower, rank, who) {
      if (lower !== 'LT') throw new Error('Only with LT in here.');
      const was = ranks(name).get(who!);
      if (was === undefined || Number(rank) < was) ranks(name).set(who!, Number(rank));
      return Number(was === undefined);
    },
    ZRANGE: (name, from, to) => cut(sorted(name), Number(from), Number(to)).flatMap(([who, rank]) => [who, String(rank)]),
    ZREMRANGEBYRANK(name, from, to) {
      const gone = cut(sorted(name), Number(from), Number(to));
      for (const [who] of gone) ranks(name).delete(who);
      return gone.length;
    },
  };
  return (...commands) => Promise.resolve(commands.map(([what, name, ...more]) => {
    const act = does[what];
    if (!act) throw new Error(`Nobody has taught this one ${what} yet.`);
    return act(name, ...more.map(String));
  }));
}

/** Names and what belongs to them, out of a list where they follow each other. */
export function pairs(list: unknown): [string, string][] {
  // Some answer with a list, and others have put it in order already.
  if (!Array.isArray(list)) return Object.entries((list ?? {}) as Record<string, unknown>).map(([k, v]) => [k, String(v)]);
  const flat = list.flat() as unknown[];
  return Array.from({ length: flat.length / 2 }, (_, i) => [String(flat[i * 2]), String(flat[i * 2 + 1])]);
}

export const DAY = 24 * 3600;
const today = (what: string, now: number) => `count:${what}:${new Date(now).toISOString().slice(0, 10)}`;
/** Counts something, and says how many there have been today. */
export async function count(line: Line, what: string, now = Date.now()): Promise<number> {
  const of = today(what, now);
  const [many] = await line(['INCR', of], ['EXPIRE', of, DAY]);
  return Number(many);
}
/** Only says how many there have been. */
export const counted = async (line: Line, what: string, now = Date.now()): Promise<number> => Number((await line(['GET', today(what, now)]))[0] ?? 0);
