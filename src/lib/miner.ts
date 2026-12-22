import { compress, digest, initial } from './sha256';

const swap = (n: number) =>
  ((n >>> 24) | ((n >>> 8) & 0xff00) | ((n << 8) & 0xff0000) | (n << 24)) >>> 0;

/**
 * Tries nonces on an 80-byte header.
 *
 * Only the last 16 bytes change between tries, so the first 64 are hashed once and reused.
 * Real miners do the same and call it the midstate.
 */
export function miner(header: Uint8Array, bits: number) {
  const view = new DataView(header.buffer, header.byteOffset, 80);
  const first = new Uint32Array(16);
  for (let i = 0; i < 16; i++) first[i] = view.getUint32(i * 4);
  const mid = initial();
  compress(mid, first);

  const tail = new Uint32Array(16);
  for (let i = 0; i < 3; i++) tail[i] = view.getUint32(64 + i * 4);
  tail[4] = 0x80000000;
  tail[15] = 640; // message length in bits

  const again = new Uint32Array(16);
  again[8] = 0x80000000;
  again[15] = 256;

  const inner = new Uint32Array(8);
  const outer = new Uint32Array(8);
  const start = initial();

  return {
    /** Tries up to `count` nonces from `nonce`. Returns the winner, or -1. */
    run(nonce: number, count: number): number {
      for (let n = nonce, end = nonce + count; n < end; n++) {
        tail[3] = swap(n);
        inner.set(mid);
        compress(inner, tail);
        again.set(inner);
        outer.set(start);
        compress(outer, again);
        // The hash is read back to front, so its first digits are the last word, reversed.
        if (Math.clz32(swap(outer[7]!)) >= bits) return n;
      }
      return -1;
    },
    /** The hash of the last nonce tried. */
    hash: () => digest(outer),
  };
}
