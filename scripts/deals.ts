/**
 * Finds out which deals of patience can be won, and writes them down for the games room: `node --experimental-strip-types scripts/deals.ts`.
 * It takes about a minute, and only has to run again if somebody changes how the cards are shuffled.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deal } from '../src/games/patience/rules.ts';
import { solve } from '../src/games/patience/solve.ts';

/** So many of each, which should be enough for one a day. */
const MANY = 366;
const DRAWS = [1, 3] as const;

if (isMainThread) {
  const workers = Math.max(1, availableParallelism() - 2);
  const all: Record<number, number[]> = { 1: [], 3: [] };
  await Promise.all(
    Array.from({ length: workers }, (_, first) => new Promise<void>((done, fail) => {
      const it = new Worker(new URL(import.meta.url), { workerData: { first, workers }, execArgv: ['--experimental-strip-types', '--no-warnings'] });
      it.on('message', ({ draw, seeds }: { draw: number; seeds: number[] }) => all[draw]!.push(...seeds));
      it.on('error', fail);
      it.on('exit', () => done());
    })),
  );
  const list = (draw: number) => all[draw]!.sort((a, b) => a - b).slice(0, MANY).join(' ');
  writeFileSync(
    new URL('../src/games/patience/deals.ts', import.meta.url),
    `/** Deals that can be won, with one card at a time and with three. Written by \`scripts/deals.ts\`. */\nexport const DEALS = {\n${DRAWS.map((d) => `  ${d}: '${list(d)}',\n`).join('')}} as const;\n`,
  );
  console.log(DRAWS.map((d) => `${d} at a time: ${Math.min(MANY, all[d]!.length)} deals`).join(', '));
} else {
  const { first, workers } = workerData as { first: number; workers: number };
  for (const draw of DRAWS) {
    const seeds: number[] = [];
    // Everybody looks at every so many-th one, and finds a few more than their share.
    for (let seed = 1 + first; seeds.length < (MANY / workers) * 1.2; seed += workers) if (solve(deal(seed, draw), 700)) seeds.push(seed);
    parentPort!.postMessage({ draw, seeds });
  }
}
