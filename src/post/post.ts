import { lock, unlock } from '../mine/secret';
import { keysTo } from './code';
import type { Ask, Reply, Wait, What, Why } from './wire';

/** The browser's side of the tube post. Everything is locked before it leaves, and only opens with the code. */

const DOOR = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}api/post/`;

export class No extends Error {
  constructor(readonly why: Why | 'silent') {
    super(why);
  }
}
export const whyOf = (e: unknown): Why | 'silent' => (e instanceof No ? e.why : 'silent');

export async function ask(it: Ask): Promise<Exclude<Reply, { why: unknown }>> {
  let got: Reply;
  try {
    const answer = await fetch(DOOR, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(it), signal: AbortSignal.timeout(15_000) });
    if (!answer.ok) throw new Error(`The tube post answers ${answer.status}.`);
    got = (await answer.json()) as Reply;
  } catch {
    throw new No('silent');
  }
  if ('why' in got) throw new No(got.why);
  return got;
}

/** What a code leads to. It stays where it is. */
export async function peek(code: string): Promise<What> {
  const got = await ask({ do: 'peek', id: (await keysTo(code)).shown });
  if (!('what' in got)) throw new No('silent');
  return got.what;
}

export async function leave(code: string, text: string, wait: Wait, proof: string): Promise<void> {
  const { shown, key } = await keysTo(code);
  await ask({ do: 'leave', proof, id: shown, text: await lock(key, text, 'note'), wait });
}
/** Reads a note, and nobody can ever do that again. */
export async function open(code: string): Promise<string> {
  const { shown, key } = await keysTo(code);
  const got = await ask({ do: 'open', id: shown });
  if (!('text' in got) || got.text === null) throw new No('gone');
  return String(await unlock(key, got.text, 'note'));
}
/** Takes back whatever the code leads to. */
export async function away(code: string): Promise<void> {
  await ask({ do: 'away', id: (await keysTo(code)).shown });
}
