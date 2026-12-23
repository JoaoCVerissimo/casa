import { Plainly } from './plainly';

/**
 * Sends for one of the large parts. They travel packed, whatever the server thinks of that:
 * see `packed` in `astro.config.mjs`. While I work on the site they are not.
 */
export async function part(url: string, what: string): Promise<Uint8Array<ArrayBuffer>> {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(answer.statusText);
    bytes = new Uint8Array(await answer.arrayBuffer());
  } catch {
    throw new Plainly(`${what} did not arrive. Are you online?`);
  }
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
