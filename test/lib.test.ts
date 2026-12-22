/// <reference types="node" />
import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { display, header, meets, merkleRoot, setNonce } from '../src/lib/chain';
import { candles, last, total } from '../src/lib/market';
import { miner } from '../src/lib/miner';
import { fromHex, hex, sha256, sha256d } from '../src/lib/sha256';

const node = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

describe('sha256', () => {
  it('agrees with Node around every padding boundary', () => {
    for (let n = 0; n < 200; n++) {
      const bytes = new Uint8Array(randomBytes(n));
      expect(hex(sha256(bytes))).toBe(node(bytes));
    }
  });

  it('reproduces the hash of Bitcoin block 0 from its 80-byte header', () => {
    const genesis = fromHex(
      '01000000' + '00'.repeat(32) +
      '3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a' +
      '29ab5f49' + 'ffff001d' + '1dac2b7c',
    );
    expect(genesis.length).toBe(80);
    expect(display(sha256d(genesis))).toBe('000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
  });
});

describe('chain', () => {
  const block = { height: 1, time: 1_522_540_800, prev: new Uint8Array(32), txs: ['a', 'b', 'c'], nonce: 0 };

  it('changes the root when one character changes', () => {
    expect(hex(merkleRoot(['a', 'b', 'c']))).not.toBe(hex(merkleRoot(['a', 'b', 'd'])));
  });

  it('finds a nonce that meets the difficulty, and only that one passes', () => {
    const bytes = header(block, 12);
    let nonce = 0;
    for (; ; nonce++) {
      setNonce(bytes, nonce);
      if (meets(sha256d(bytes), 12)) break;
    }
    expect(display(sha256d(bytes)).startsWith('000')).toBe(true);
    expect(hex(header({ ...block, nonce }, 12))).toBe(hex(bytes));
  });

  it('counts leading zero bits, not digits', () => {
    const hash = new Uint8Array(32).fill(255);
    hash[31] = 0;
    hash[30] = 0b0001_1111;
    expect(meets(hash, 11)).toBe(true);
    expect(meets(hash, 12)).toBe(false);
  });
});

describe('market', () => {
  it('has one candle per month and loses no contribution', () => {
    expect(new Set(candles.map((c) => c.month)).size).toBe(candles.length);
    expect(candles.reduce((a, c) => a + c.volume, 0)).toBe(total);
  });

  it('opens each month where the last one closed, inside its own range', () => {
    candles.forEach((c, i) => {
      if (i) expect(c.open).toBe(candles[i - 1]!.close);
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
    });
    expect(last.month).toBe('2026-12');
  });
});

describe('miner', () => {
  it('finds a nonce the slow path agrees with, and it is the first one that works', () => {
    const block = { height: 3, time: 1_647_734_400, prev: new Uint8Array(32).fill(7), txs: ['x', 'y'], nonce: 0 };
    const bytes = header(block, 10);
    const m = miner(bytes, 10);
    const nonce = m.run(0, 1e6);
    expect(nonce).toBeGreaterThanOrEqual(0);
    for (let n = 0; n <= nonce; n++) {
      setNonce(bytes, n);
      expect(meets(sha256d(bytes), 10)).toBe(n === nonce);
    }
    expect(hex(m.hash())).toBe(hex(sha256d(bytes)));
  });

  it('confirms the nonce that won Bitcoin block 0', () => {
    const genesis = fromHex(
      '01000000' + '00'.repeat(32) +
      '3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a' +
      '29ab5f49' + 'ffff001d' + '1dac2b7c',
    );
    const m = miner(genesis, 32);
    expect(m.run(2_083_236_890, 10)).toBe(2_083_236_893);
  });
});
