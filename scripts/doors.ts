import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AstroIntegration } from 'astro';
import { answer as bisca } from '../src/backroom/bisca/service.ts';
import { answer as poker } from '../src/backroom/poker/service.ts';
import { answer as sueca } from '../src/backroom/sueca/service.ts';
import { answer as scores } from '../src/games/scores/service.ts';
import { answer as table } from '../src/games/together/service.ts';
import { answer as mine } from '../src/mine/service.ts';
import { answer as post } from '../src/post/service.ts';
import { memory, type Line } from '../src/server/line.ts';
import { houseOf } from '../src/server/lock.ts';

/** The lock somebody has given this copy of the house: `HOUSE_LOCK=… pnpm dev`. Without one, the trunk offers to make one. */
const house = houseOf(process.env);
/** Everything that needs a server. At Vercel, the files of the same names in `api/` are what answers there. */
const DOORS = {
  poker,
  sueca,
  bisca,
  scores,
  table,
  mine: (ask: Request, line: Line) => mine(ask, line, house),
  post: (ask: Request, line: Line) => post(ask, line, house),
};
/** What they remember here is only kept for as long as this runs. */
const line = memory();

/** Whether somebody wants to go through one of the doors. Then they are answered, and nobody else has to. */
export function opens(ask: IncomingMessage, reply: ServerResponse): boolean {
  const [, name = ''] = /^\/api\/([a-z]+)\/?(?:\?|$)/.exec(ask.url ?? '') ?? [];
  if (!Object.hasOwn(DOORS, name)) return false;
  through(DOORS[name as keyof typeof DOORS], ask, reply).catch((why: unknown) => {
    // Somebody has hung up before they were done. Nobody is there any more to be told, and the next one should still find somebody here.
    if (!ask.complete) return void reply.destroy();
    console.error(why);
    if (reply.headersSent) reply.destroy();
    else reply.writeHead(500).end();
  });
  return true;
}
async function through(door: (typeof DOORS)[keyof typeof DOORS], ask: IncomingMessage, reply: ServerResponse): Promise<void> {
  const parts: Buffer[] = [];
  for await (const part of ask) parts.push(part as Buffer);
  const headers = Object.entries(ask.headers).filter((it): it is [string, string] => typeof it[1] === 'string');
  const body = ask.method === 'GET' || ask.method === 'HEAD' ? undefined : Buffer.concat(parts);
  const it = await door(new Request(`http://${ask.headers.host}${ask.url}`, { method: ask.method ?? 'GET', headers, ...(body && { body }) }), line);
  reply.writeHead(it.status, Object.fromEntries(it.headers)).end(await it.text());
}

/** For `pnpm dev`. */
export const doors: AstroIntegration = {
  name: 'doors',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((ask, reply, next) => void (opens(ask, reply) || next()));
    },
  },
};
