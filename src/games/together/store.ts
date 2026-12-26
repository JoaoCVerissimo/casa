/**
 * Where tables are kept while somebody plays at them. On a table there are slips of paper, each with a name and something
 * written on it, and once one lies there nobody can change it. So two people who do something at the same moment can't
 * spoil anything: one of them was first, and the other one finds out.
 */
export interface Store {
  /** Everything on a table. If there is no such table, there is nothing on it. */
  read(table: string): Promise<Record<string, string>>;
  /** Puts something on a table, unless there is a slip of that name already. Says whether it did. */
  put(table: string, name: string, text: string): Promise<boolean>;
  /** Lays a new one. */
  lay(table: string, slips: Record<string, string>): Promise<void>;
  /** Counts something, and says how many there have been today. */
  count(what: string): Promise<number>;
}

/** Tables get cleared away when nobody has touched them for a week. */
export const WEEK = 7 * 24 * 3600;
const DAY = 24 * 3600;
const today = (now: number) => new Date(now).toISOString().slice(0, 10);

/** Keeps them in this computer, for as long as it runs. That is enough for `pnpm dev` and for the tests. */
export function memory(now: () => number = Date.now): Store {
  const tables = new Map<string, { slips: Record<string, string>; until: number }>();
  const counts = new Map<string, number>();
  const at = (table: string) => {
    const it = tables.get(table);
    return it && it.until > now() ? it.slips : undefined;
  };
  const lay = (table: string, slips: Record<string, string>) => void tables.set(table, { slips, until: now() + WEEK * 1000 });
  return {
    read: async (table) => ({ ...at(table) }),
    async put(table, name, text) {
      const slips = at(table) ?? {};
      if (Object.hasOwn(slips, name)) return false;
      lay(table, { ...slips, [name]: text });
      return true;
    },
    lay: async (table, slips) => lay(table, slips),
    async count(what) {
      const of = `${what} ${today(now())}`;
      counts.set(of, (counts.get(of) ?? 0) + 1);
      return counts.get(of)!;
    },
  };
}

/** Keeps them in a Redis database at Upstash. It is asked by ordinary web requests: https://upstash.com/docs/redis/features/restapi */
export function upstash(url: string, token: string, ask: typeof fetch = fetch): Store {
  const run = async (...commands: (string | number)[][]): Promise<unknown[]> => {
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
  const name = (table: string) => `table:${table}`;
  return {
    async read(table) {
      const [all] = await run(['HGETALL', name(table)]);
      // Names and texts, one after the other.
      if (!Array.isArray(all)) return { ...(all as Record<string, string> | null) };
      return Object.fromEntries(Array.from({ length: all.length / 2 }, (_, i) => [String(all[i * 2]), String(all[i * 2 + 1])]));
    },
    async put(table, slip, text) {
      const [first] = await run(['HSETNX', name(table), slip, text], ['EXPIRE', name(table), WEEK]);
      return first === 1;
    },
    async lay(table, slips) {
      await run(['HSET', name(table), ...Object.entries(slips).flat()], ['EXPIRE', name(table), WEEK]);
    },
    async count(what) {
      const of = `count:${what}:${today(Date.now())}`;
      const [many] = await run(['INCR', of], ['EXPIRE', of, DAY]);
      return Number(many);
    },
  };
}
