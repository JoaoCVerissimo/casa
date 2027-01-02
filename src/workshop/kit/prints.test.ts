import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { bare, printsOf, which } from './prints';

/**
 * What the people say who have thought of them: RFC 1321 (appendix A.5) for MD5, and the examples of NIST for the others,
 * https://csrc.nist.gov/projects/cryptographic-standards-and-guidelines/example-values
 */
const KNOWN = {
  '': { MD5: 'd41d8cd98f00b204e9800998ecf8427e' },
  abc: {
    MD5: '900150983cd24fb0d6963f7d28e17f72',
    'SHA-1': 'a9993e364706816aba3e25717850c26c9cd0d89d',
    'SHA-256': 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'SHA-384': 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
    'SHA-512': 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  },
  'message digest': { MD5: 'f96b697d7cb7938d525a2f31aaf161d0' },
  abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq: {
    'SHA-1': '84983e441c3bd26ebaae4aa1f95129e5e54670f1',
    'SHA-256': '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  },
};

test('makes the fingerprints that are printed in the standards', async () => {
  for (const [text, prints] of Object.entries(KNOWN)) expect(await printsOf(new Blob([text]))).toMatchObject(prints);
});

test('makes the same of a large file as Node does, which reads it in one go', async () => {
  const bytes = Uint8Array.from({ length: 9_000_001 }, (_, i) => (i * 31) % 253);
  const all = await printsOf(new Blob([bytes]));
  for (const [name, print] of Object.entries(all)) expect(print, name).toBe(createHash(name.replace('-', '').toLowerCase()).update(bytes).digest('hex'));
});

test('recognises a fingerprint, however somebody has written it', async () => {
  const prints = await printsOf(new Blob(['abc']));
  const print = prints['SHA-256'];
  for (const it of [print, print.toUpperCase(), ` ${print}\n`, `sha256:${print}`, `SHA-256: ${print}`, `${print}  some file.zip`, `${print} *b.zip`, print.replace(/..(?!$)/g, '$&:'), print.replace(/.{8}/g, '$& ')]) expect(which(it, prints), it).toBe('SHA-256');
  expect(which(prints.MD5, prints)).toBe('MD5');
  expect(which(print.replace('b', 'c'), prints)).toBeNull();
  for (const it of ['', 'abc', `${print}0`, `g${print.slice(1)}`]) expect(which(it, prints), it).toBeUndefined();
  expect(bare(' AB:cd ')).toBe('abcd');
});
