import { answer as knock, CLOSED, json } from '../../server/door.ts';
import { count, counted, DAY, pairs, type Line } from '../../server/line.ts';
import { solved } from '../patience/today.ts';
import { Machine } from '../pinball/machine.ts';
import { cleared } from '../pool/alone.ts';
import { better, isBoard, MANY, NAME, rude, type Best, type BoardName, type Claim, type Reply } from './wire.ts';

/**
 * The lists of the best. Anybody can send anything to a server, so nobody is believed: whoever wants to be on a list
 * sends every single thing they have done, and it all gets played once more in here. Only what comes out of that counts.
 */

/** So many get checked in a day, for everybody together. Whoever is not good enough for the list does not even get here. */
export const CLAIMS = 200;
/** The page never sends anything that comes out differently. So after this many of them on one day, somebody is playing with the server, and that is not one of the games. */
export const LIES = 20;
/** So often in a day somebody may only ask. A round that has to try everything four times needs twenty. */
export const TRIALS = 40;
/** A long game of pinball has a few thousand touches. */
const LONG = 120_000;

const judge = ({ board, proof }: Claim): number | null => (board === 'pinball' ? Machine.replayed(proof) : board === 'pool' ? cleared(proof) : solved(board.slice(9), proof));

const name = (board: BoardName) => `best:${board}`;
/*
 * The database puts the lowest number first, so pinball is written down below zero. Whoever was first stays ahead of
 * everybody who does the same later: how many of those were there before them is a tiny part of the number.
 *
 * That part used to be the moment they came, about 0.018, and the lists should not know that. So everybody who is on one
 * gets written down again whenever somebody new comes. Nobody can lose anything by that: with `LT`, a number only ever
 * gets smaller, and the smallest one a result can have is that result.
 */
const rank = (board: BoardName, value: number, before: number) => (board === 'pinball' ? -value : value) + before / 1000;
const valueOf = (board: BoardName, rank: number) => (board === 'pinball' ? -Math.floor(rank) : Math.floor(rank)) + 0;

export async function best(line: Line, board: BoardName): Promise<Best[]> {
  const [all] = await line(['ZRANGE', name(board), 0, MANY - 1, 'WITHSCORES']);
  return pairs(all).map(([who, rank]) => ({ name: who, value: valueOf(board, Number(rank)) }));
}

export function isClaim(it: unknown): it is Claim {
  const claim = it as Record<string, unknown>;
  return isBoard(claim.board) && typeof claim.name === 'string' && NAME.test(claim.name) && Number.isSafeInteger(claim.value) && Array.isArray(claim.proof) && claim.proof.every((e) => typeof e === 'string');
}

export async function claim(it: Claim, line: Line, now = Date.now()): Promise<Reply> {
  const { board, value } = it;
  const who = it.name.slice(0, 3);
  if (rude(who)) return { why: 'rude' };
  // Whoever has begun before midnight may finish.
  if (board.startsWith('patience') && Math.abs(Date.parse(board.slice(9)) + (DAY * 1000) / 2 - now) > DAY * 1500) return { why: 'wrong' };
  if (it.name.endsWith('?')) {
    // These are counted by themselves, so nobody can close the lists for the others like this. And there is nothing to find out: whoever asks only gets back what they have brought.
    if ((await count(line, 'trials', now)) > TRIALS) return { why: 'full' };
    return judge(it) === value ? { best: [{ name: who, value }] } : { why: 'wrong' };
  }
  const before = await best(line, board);
  const last = before.length < MANY ? null : before.at(-1)!;
  const own = before.find((b) => b.name === who);
  if ((last && !better(board, value, last.value)) || (own && !better(board, value, own.value))) return { best: before };
  if ((await count(line, 'claims', now)) > CLAIMS || (await counted(line, 'lies', now)) >= LIES) return { why: 'full' };
  if (judge(it) !== value) {
    await count(line, 'lies', now);
    return { why: 'wrong' };
  }
  // Everybody is on a list once, with the best they have done.
  const all = [...before.filter((b) => b.name !== who), { name: who, value }];
  await line(
    ...all.map((b, i) => ['ZADD', name(board), 'LT', rank(board, b.value, all.slice(0, i).filter((a) => a.value === b.value).length), b.name] as const),
    ['ZREMRANGEBYRANK', name(board), MANY, -1],
    // Nobody looks at the list of a day for longer than that.
    ...(board.startsWith('patience') ? [['EXPIRE', name(board), 3 * DAY] as const] : []),
  );
  return { best: await best(line, board) };
}

/** Whoever only wants to look asks for `?board=…`. Vercel remembers the answer for a minute, so the database does not get asked every time. */
export async function answer(request: Request, line: Line | null): Promise<Response> {
  if (request.method !== 'GET') return knock(request, { name: 'The lists of the best', line, long: LONG }, async (it, line) => (isClaim(it) ? claim(it, line) : null));
  const board = new URL(request.url).searchParams.get('board');
  if (!isBoard(board)) return json(CLOSED, 400);
  if (!line) return json(CLOSED);
  try {
    return json({ best: await best(line, board) } satisfies Reply, 200, 'public, max-age=0, s-maxage=60');
  } catch (e) {
    console.error('The lists of the best:', e instanceof Error ? e.message : e);
    return json(CLOSED);
  }
}
