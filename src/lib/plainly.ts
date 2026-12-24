/** Something went wrong, and whoever is waiting should read exactly this. */
export class Plainly extends Error {}

/** What to write on the page when something went wrong. */
export function told(e: unknown): string {
  if (e instanceof Plainly) return e.message;
  console.error(e);
  const text = e instanceof Error ? e.message : String(e);
  if (/memory|allocation/i.test(text)) return 'That was too much for the memory of this browser. A smaller file may work.';
  // Every browser has its own words for that.
  if (/module script failed|dynamically imported module/i.test(text)) return 'The part that does this did not arrive. Are you online? If you are, reload the page.';
  return `That did not work. The computer says: ${text.split('\n')[0]!.slice(0, 160)}`;
}
