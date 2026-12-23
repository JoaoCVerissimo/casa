import { Plainly } from './plainly';

/** The half that sits in a worker: does one job after the other, and sends back what comes out. */

type Job = (...args: never[]) => unknown;

/** Everything in an answer that can be handed over, instead of being copied. */
function handover(value: unknown, deep = 0): Transferable[] {
  if (ArrayBuffer.isView(value)) return value.buffer instanceof ArrayBuffer ? [value.buffer] : [];
  if (value && typeof value === 'object' && deep < 2 && !(value instanceof Blob)) return [...new Set(Object.values(value).flatMap((v) => handover(v, deep + 1)))];
  return [];
}

let current = 0;
/** Says how far the job is, from 0 to 1. */
export const report = (done: number): void => postMessage({ id: current, done });

export function serve(jobs: Record<string, Job>, ready: Promise<unknown> = Promise.resolve()): void {
  let last = ready.catch(() => {});
  addEventListener('message', ({ data: { id, job, args } }: MessageEvent<{ id: number; job: string; args: never[] }>) => {
    last = last.then(async () => {
      current = id;
      try {
        await ready;
        const value = await jobs[job]!(...args);
        (postMessage as (m: unknown, t: Transferable[]) => void)({ id, value }, handover(value));
      } catch (e) {
        postMessage({ id, error: e instanceof Error ? e.message : String(e), plainly: e instanceof Plainly });
      }
    });
  });
}
