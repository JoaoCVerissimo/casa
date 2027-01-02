import { bytes, hashed } from '../mine/secret.ts';
import { answer as knock } from '../server/door.ts';
import type { Line } from '../server/line.ts';
import { addressOf, fits, isProof, Wrong, type House } from '../server/lock.ts';
import { AGAIN, LONG, RINGS, WAITS, type Ask, type Reply } from './wire.ts';

/**
 * The office of the tube post. It never knows what is in a capsule, because it gets there locked, and the code that opens
 * it does not. A note is handed out to one reader, and gone for everybody else in the same moment. For files it only helps
 * two devices to find each other: the files themselves go straight from one to the other, and never come through here.
 */

const ID = /^[\w-]{43}$/;
const note = (id: string) => `post:note:${id}`;
/** What has just been handed out, for whoever it was. */
const copy = (id: string) => `post:copy:${id}`;
const wire = (id: string) => `post:line:${id}`;

export function isAsk(it: unknown): it is Ask {
  const ask = it as Record<string, unknown>;
  if (typeof ask.id !== 'string' || !ID.test(ask.id)) return false;
  const text = typeof ask.text === 'string' && ask.text.length > 0 && ask.text.length <= LONG && /^[\w-]+$/.test(ask.text);
  const end = (it: unknown) => it === 'guest' || it === 'host';
  switch (ask.do) {
    case 'leave':
      return isProof(ask.proof) && text && typeof ask.wait === 'string' && Object.hasOwn(WAITS, ask.wait);
    case 'ring':
      return isProof(ask.proof);
    case 'say':
      return text && end(ask.as);
    case 'hear':
      return end(ask.from);
    case 'open':
      return ask.word === undefined || isProof(ask.word);
    default:
      return ask.do === 'peek' || ask.do === 'away';
  }
}

export async function deal(ask: Ask, line: Line): Promise<Reply> {
  const { id } = ask;
  switch (ask.do) {
    case 'leave':
      await line(['SET', note(id), ask.text, 'EX', WAITS[ask.wait]]);
      return { ok: true };
    case 'ring':
      await line(['DEL', wire(id)], ['HSET', wire(id), 'open', '1'], ['EXPIRE', wire(id), RINGS]);
      return { ok: true };
    case 'peek': {
      const [a, b] = await line(['EXISTS', note(id)], ['EXISTS', wire(id)]);
      return Number(a) ? { what: 'note' } : Number(b) ? { what: 'line' } : { why: 'gone' };
    }
    case 'open': {
      // Read and gone in one go, so two who are equally fast can't both have it.
      const [text] = await line(['GETDEL', note(id)]);
      // Pages from before there was a word get it once, and that is it.
      const print = ask.word && `${await hashed(bytes(ask.word))} `;
      if (typeof text === 'string') {
        // The answer can still get lost. If this goes wrong, they have the note all the same.
        if (print) await line(['SET', copy(id), print + text, 'EX', AGAIN]).catch(() => undefined);
        return { text };
      }
      const [last] = print ? await line(['GET', copy(id)]) : [];
      return print && typeof last === 'string' && last.startsWith(print) ? { text: last.slice(print.length) } : { why: 'gone' };
    }
    case 'say': {
      const [open] = await line(['HGET', wire(id), 'open']);
      if (!open) return { why: 'gone' };
      await line(['HSET', wire(id), ask.as, ask.text], ['EXPIRE', wire(id), RINGS]);
      return { ok: true };
    }
    case 'hear': {
      const [all] = await line(['HMGET', wire(id), 'open', ask.from]);
      const [open, text] = all as (string | null)[];
      return open ? { text: text ?? null } : { why: 'gone' };
    }
    case 'away':
      await line(['DEL', note(id)], ['DEL', copy(id)], ['DEL', wire(id)]);
      return { ok: true };
  }
}

const wrong = new Wrong();
export const answer = (request: Request, line: Line | null, house: House | null, tries = wrong): Promise<Response> =>
  knock(request, { name: 'The tube post', line, long: LONG + 1000 }, async (it, line): Promise<Reply | null> => {
    if (!isAsk(it)) return null;
    const who = addressOf(request);
    if ('proof' in it) {
      const may = await fits(house, it.proof, tries, who);
      return may === 'in' ? deal(it, line) : { why: may };
    }
    // There are more codes than anybody can try. But whoever tries them anyway should not keep the database busy.
    if (tries.slow(who)) return { why: 'slow' };
    const said = await deal(it, line);
    if ('why' in said && said.why === 'gone') tries.add(who);
    return said;
  });
