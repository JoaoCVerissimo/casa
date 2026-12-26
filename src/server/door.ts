import type { Line } from './line.ts';

/**
 * What every door to the server has in common. It only opens for pages of this house, only takes what fits through it,
 * and whatever goes wrong behind it, whoever has knocked hears no more than that it is closed.
 */

export const CLOSED = { why: 'closed' } as const;
export const json = (it: unknown, status = 200, cache = 'no-store'): Response => new Response(JSON.stringify(it), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

export interface Door {
  /** What it is called, for whoever looks after the house. */
  name: string;
  line: Line | null;
  /** So many letters fit through it. */
  long: number;
}

/** Hands on what somebody has brought. `deal` says null if that makes no sense: it comes from outside, so it could be anything. */
export async function answer(request: Request, { name, line, long }: Door, deal: (it: unknown, line: Line) => Promise<object | null>): Promise<Response> {
  if (request.method !== 'POST') return json(CLOSED, 405);
  // Browsers say where somebody asks from, and a page can't make them say something else.
  if ((request.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') return json(CLOSED, 403);
  let it: unknown = null;
  try {
    const text = await request.text();
    it = text.length <= long ? JSON.parse(text) : null;
  } catch {
    // Then it was nothing.
  }
  if (typeof it !== 'object' || it === null) return json(CLOSED, 400);
  if (!line) return json(CLOSED);
  try {
    const said = await deal(it, line);
    return said ? json(said) : json(CLOSED, 400);
  } catch (e) {
    // Without a word about who has asked for what.
    console.error(`${name}:`, e instanceof Error ? e.message : e);
    return json(CLOSED);
  }
}
