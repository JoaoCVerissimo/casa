/**
 * What makes a key out of a password, and locks something with it. All of it happens here in the browser, and with what
 * every browser has built in. Whoever keeps the result for somebody can't read it, and neither can this house.
 */

/** Bytes as letters that can be part of an address. */
export function letters(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export const bytes = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

export const chance = (many: number): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(many));
const said = (text: string) => new TextEncoder().encode(text);
export const hashed = async (what: Uint8Array<ArrayBuffer>): Promise<string> => letters(new Uint8Array(await crypto.subtle.digest('SHA-256', what)));

/** Two things that have nothing to do with each other, out of one secret: a name to show somebody, and a key that nobody ever gets to see. */
export interface Keys {
  shown: string;
  key: CryptoKey;
}

/**
 * Making a key takes a moment, on purpose. Whoever has the password does it once. Whoever wants to try a million of them
 * has to do it a million times. `rounds` says how long that moment is, and with the same `salt` it always gets the same.
 */
export async function keysOf(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number): Promise<Keys> {
  const { subtle } = crypto;
  // The same letters come out differently on different keyboards, unless somebody puts them in order.
  const typed = await subtle.importKey('raw', said(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const slow = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, typed, 256);
  const root = await subtle.importKey('raw', slow, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const of = (what: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: said(what) });
  return {
    shown: letters(new Uint8Array(await subtle.deriveBits(of('casa: show'), root, 256))),
    key: await subtle.deriveKey(of('casa: lock'), root, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
  };
}

const through = async (what: Uint8Array<ArrayBuffer>, pipe: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob([what]).stream().pipeThrough(pipe as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer());

/** Packs something, and locks it. `about` says what it is, and it only opens for somebody who expects the same. So nobody can hand out an old one as the newest. */
export async function lock(key: CryptoKey, what: unknown, about: string): Promise<string> {
  const iv = chance(12);
  const packed = await through(said(JSON.stringify(what)), new CompressionStream('gzip'));
  const shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: said(about) }, key, packed));
  const all = new Uint8Array(iv.length + shut.length);
  all.set(iv);
  all.set(shut, iv.length);
  return letters(all);
}
/** Fails if this is not the key, or if anybody has changed anything. */
export async function unlock(key: CryptoKey, text: string, about: string): Promise<unknown> {
  const all = bytes(text);
  const packed = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: said(about) }, key, all.subarray(12));
  return JSON.parse(new TextDecoder().decode(await through(new Uint8Array(packed), new DecompressionStream('gzip'))));
}
