declare global {
  /** What the page itself has sent for, before any script was there, see `Casa.astro`. */
  var ahead: Map<string, Promise<Response | null> | null> | undefined;
}

/** How long to wait before every further try, in milliseconds. */
const PATIENCE = [250, 1000, 3000];

/**
 * Sends for a file, and asks again if it gets lost on the way: whoever sits on a train has no connection for a
 * moment every now and then. If the answer is that there is no such file, asking again does not help.
 */
export async function bring(url: string): Promise<Response> {
  // It may be on its way already. Nobody can read the same answer twice, so whoever comes next has to ask again.
  let early = globalThis.ahead?.get(url);
  globalThis.ahead?.set(url, null);
  for (let i = 0; ; i++) {
    const answer = await (early ?? fetch(url)).catch((why: Error) => why);
    early = null;
    if (answer instanceof Response && answer.ok) return answer;
    if (i === PATIENCE.length || (answer instanceof Response && answer.status < 500)) throw answer instanceof Response ? new Error(`${url} says ${answer.status}`) : answer;
    await new Promise((go) => setTimeout(go, PATIENCE[i]));
  }
}
