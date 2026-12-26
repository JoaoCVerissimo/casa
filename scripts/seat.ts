import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AstroIntegration } from 'astro';
import { answer } from '../src/games/together/service.ts';
import { memory } from '../src/games/together/store.ts';

/** Where people find a table for two. At Vercel, `api/table.ts` is what answers there. */
export const DOOR = /^\/api\/table\/?$/;

const store = memory();
/** The same at home, where the tables are only kept for as long as this runs. */
export async function seat(ask: IncomingMessage, reply: ServerResponse): Promise<void> {
  const parts: Buffer[] = [];
  for await (const part of ask) parts.push(part as Buffer);
  const headers = Object.entries(ask.headers).filter((it): it is [string, string] => typeof it[1] === 'string');
  const body = ask.method === 'GET' || ask.method === 'HEAD' ? undefined : Buffer.concat(parts);
  const it = await answer(new Request(`http://${ask.headers.host}${ask.url}`, { method: ask.method ?? 'GET', headers, ...(body && { body }) }), store);
  reply.writeHead(it.status, Object.fromEntries(it.headers)).end(await it.text());
}

/** For `pnpm dev`. */
export const seated: AstroIntegration = {
  name: 'seated',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((ask, reply, next) => (DOOR.test((ask.url ?? '').split('?')[0]!) ? void seat(ask, reply) : next()));
    },
  },
};
