import { hex, sha256d } from './sha256';

/** A block of the CV: real header, real Merkle root, real (small) difficulty. */
export interface Block {
  height: number;
  /** Unix seconds. */
  time: number;
  prev: Uint8Array;
  txs: string[];
  nonce: number;
}

const utf8 = new TextEncoder();

export function merkleRoot(txs: string[]): Uint8Array {
  let level = txs.map((t) => sha256d(utf8.encode(t)));
  if (level.length === 0) return new Uint8Array(32);
  while (level.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const pair = new Uint8Array(64);
      pair.set(level[i]!);
      pair.set(level[i + 1] ?? level[i]!, 32); // an odd one out is paired with itself
      next.push(sha256d(pair));
    }
    level = next;
  }
  return level[0]!;
}

/** 80 bytes, laid out like Bitcoin's: version, previous hash, Merkle root, time, bits, nonce. */
export function header(block: Block, bits: number): Uint8Array {
  const bytes = new Uint8Array(80);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 1, true);
  bytes.set(block.prev, 4);
  bytes.set(merkleRoot(block.txs), 36);
  view.setUint32(68, block.time, true);
  view.setUint32(72, bits, true);
  view.setUint32(76, block.nonce, true);
  return bytes;
}

export function setNonce(bytes: Uint8Array, nonce: number): void {
  bytes[76] = nonce;
  bytes[77] = nonce >>> 8;
  bytes[78] = nonce >>> 16;
  bytes[79] = nonce >>> 24;
}

/** Hashes are read back to front by convention, so the work shows up as leading zeros. */
export const display = (hash: Uint8Array): string => hex(hash.slice().reverse());

/** Does the hash, read as a number, start with this many zero bits? */
export function meets(hash: Uint8Array, bits: number): boolean {
  let left = bits;
  for (let i = 31; i >= 0 && left > 0; i--, left -= 8) {
    const byte = hash[i]!;
    if (left >= 8 ? byte !== 0 : byte >>> (8 - left) !== 0) return false;
  }
  return true;
}
