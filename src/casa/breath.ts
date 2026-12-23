/** Whoever waits for their turn. A timer would do as well, but browsers make every one of them wait for at least 4 ms. */
const waiting: (() => void)[] = [];
let bell: MessagePort | undefined;
function next(): Promise<void> {
  if (!bell) {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => waiting.shift()?.();
    bell = port2;
  }
  return new Promise((go) => {
    waiting.push(go);
    bell!.postMessage(0);
  });
}

/**
 * Building a room takes a moment, and all of it at once would be long enough to see a door get stuck.
 * So whoever builds takes a breath in between, and the browser draws what is due.
 */
export function breather(most = 9): () => Promise<void> {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < most) return;
    await next();
    since = performance.now();
  };
}
