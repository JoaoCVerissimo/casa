/**
 * Building a room takes a moment, and all of it at once would be long enough to see a door get stuck.
 * So whoever builds takes a breath in between, and the browser draws what is due.
 */
export function breather(most = 9): () => Promise<void> {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < most) return;
    await new Promise((go) => setTimeout(go, 0));
    since = performance.now();
  };
}
