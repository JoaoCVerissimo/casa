/**
 * A list that only comes along once somebody needs it, and that gets asked for again if it did not arrive. It comes as
 * what it is, and not as a script: an older Safari never asks twice for a script that got lost on the way, so whoever
 * was without a connection for a moment would not get it until they left the page.
 */
export function sent<T>(at: () => string, read: (answer: Response) => Promise<T>): () => Promise<T> {
  let coming: Promise<T> | undefined;
  return () => {
    coming ??= fetch(at(), { signal: AbortSignal.timeout(10_000) }).then((it) => {
      if (!it.ok) throw new Error(`${it.status}`);
      return read(it);
    });
    coming.catch(() => (coming = undefined));
    return coming;
  };
}
