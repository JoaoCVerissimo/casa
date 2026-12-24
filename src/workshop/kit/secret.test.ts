import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { armor } from 'age-encryption';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { lock, unlock } from './secret';
import { bitsOf, invent, strength } from './strength';
import { WRONG } from './wrong';
import { readZip, writeZip } from './zip';

const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
const noise = (n: number, seed = 7) => Uint8Array.from({ length: n }, () => (seed = (seed * 48_271) % 2_147_483_647) & 255);
const FILES = [
  { name: 'notes.txt', blob: new Blob(['Good evening. '.repeat(500)]), date: Date.UTC(2025, 5, 12, 12, 0, 0) },
  { name: 'fotografia de João ❤.jpg', blob: new Blob([noise(30_000)]) },
  { name: 'empty', blob: new Blob([]) },
  { name: 'folder/random.bin', blob: new Blob([noise(5000, 3)]) },
];

describe('ZIP files', () => {
  it('writes what others can read', async () => {
    const seen: number[] = [];
    const zip = await bytes(await writeZip(FILES, (s) => seen.push(s)));
    const out = unzipSync(zip);
    expect(Object.keys(out)).toEqual(FILES.map((f) => f.name));
    for (const f of FILES) expect(out[f.name]).toEqual(await bytes(f.blob));
    expect(zip.length).toBeLessThan(37_000);
    expect(seen.at(-1)).toBe(1);
  });
  it('writes what the computer can read', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'casa-'));
    writeFileSync(join(dir, 'a.zip'), await bytes(await writeZip(FILES)));
    expect(execFileSync('unzip', ['-t', join(dir, 'a.zip')]).toString()).toContain('No errors detected');
    expect(new Uint8Array(execFileSync('unzip', ['-p', join(dir, 'a.zip'), 'folder/random.bin']))).toEqual(await bytes(FILES[3]!.blob));
  });
  it('reads what it wrote, and what others wrote', async () => {
    for (const zip of [await writeZip(FILES), new Blob([zipSync({ 'notes.txt': strToU8('Good evening. '.repeat(500)), 'folder/': new Uint8Array(0), 'folder/random.bin': [noise(5000, 3), { level: 0 }] }) as BlobPart])]) {
      const list = await readZip(zip);
      expect(list.every((e) => !e.name.endsWith('/'))).toBe(true);
      for (const e of list) expect(await bytes(await e.blob())).toEqual(await bytes(FILES.find((f) => f.name === e.name)!.blob));
    }
    await expect(readZip(new Blob([noise(900)]))).rejects.toThrow('damaged');
  });
});

describe('locked files', () => {
  const secret = new Blob([noise(200_000)]);
  it('opens with the password, and with nothing else', async () => {
    const shut = await lock(secret, 'correct horse', undefined, 10);
    expect(await shut.slice(0, 21).text()).toBe('age-encryption.org/v1');
    expect(await bytes(await unlock(shut, 'correct horse'))).toEqual(await bytes(secret));
    await expect(unlock(shut, 'correct horses')).rejects.toThrow(WRONG);
    // The same letters from another keyboard.
    const other = await lock(secret, 'coração', undefined, 10);
    expect((await unlock(other, 'coração'.normalize('NFD'))).size).toBe(secret.size);
  });
  it('notices when something is missing or changed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const shut = await lock(secret, 'x', undefined, 10);
    await expect(unlock(shut.slice(0, shut.size - 90_000), 'x')).rejects.toThrow('damaged');
    const other = await bytes(shut);
    other[other.length - 5]! ^= 1;
    await expect(unlock(new Blob([other]), 'x')).rejects.toThrow('damaged');
    await expect(unlock(new Blob(['age-encryption.org/v1\n-> X25519 abc\nabc\n--- abc\n']), 'x')).rejects.toThrow('with a key');
  });
  it('reads locked files that are written in letters', async () => {
    const text = armor.encode(await bytes(await lock(new Blob(['hello']), 'x', undefined, 10)));
    expect(await (await unlock(new Blob([text]), 'x')).text()).toBe('hello');
  });
});

describe('passwords', () => {
  it('knows what is easy to guess', () => {
    for (const p of ['password', 'P4ssw0rd1', 'benfica1904', 'aaaaaaaaaaaa', 'qwertyuiop', 'maria1985', '12345678901234']) expect([p, strength(p).level]).toEqual([p, 1]);
    expect(strength('correct horse battery staple').level).toBe(3);
    for (const p of ['k7mf-p3xq-w9ba-t4hc', 'xK9$vQ2!mZ7&pL']) expect([p, strength(p).level]).toEqual([p, 4]);
    expect(bitsOf('uma casa com livros')).toBeGreaterThan(28);
  });
  it('invents good ones', () => {
    const all = Array.from({ length: 200 }, () => invent());
    for (const p of all) expect(p).toMatch(/^([a-hjkmnp-z2-9]{4}-){3}[a-hjkmnp-z2-9]{4}$/);
    expect(new Set(all).size).toBe(200);
    expect(all.every((p) => strength(p).level >= 2)).toBe(true);
  });
});
