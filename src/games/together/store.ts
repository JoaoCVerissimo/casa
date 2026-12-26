import { count, pairs, type Line } from '../../server/line.ts';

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

export function tables(line: Line, now: () => number = Date.now): Store {
  const name = (table: string) => `table:${table}`;
  return {
    read: async (table) => Object.fromEntries(pairs((await line(['HGETALL', name(table)]))[0])),
    async put(table, slip, text) {
      const [first] = await line(['HSETNX', name(table), slip, text], ['EXPIRE', name(table), WEEK]);
      return first === 1;
    },
    async lay(table, slips) {
      await line(['HSET', name(table), ...Object.entries(slips).flat()], ['EXPIRE', name(table), WEEK]);
    },
    count: (what) => count(line, what, now()),
  };
}
