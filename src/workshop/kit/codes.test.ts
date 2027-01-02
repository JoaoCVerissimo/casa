import { expect, test } from 'vitest';
import { dice } from '../../lib/dice';
import { decode64, decodeUrl, encode64, encodeFile, encodeUrl, SLICE, words } from './codes';

const utf8 = (text: string) => new TextEncoder().encode(text);
const ascii = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

/** https://www.rfc-editor.org/rfc/rfc4648#section-10 */
const RFC: [string, string][] = [['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']];

test('writes Base64 the way the standard does, and reads it', () => {
  for (const [plain, coded] of RFC) {
    expect(ascii(encode64(utf8(plain)))).toBe(coded);
    expect(ascii(decode64(coded).bytes)).toBe(plain);
    // Some programs leave out the end.
    expect(ascii(decode64(coded.replace(/=+$/, '')).bytes)).toBe(plain);
  }
});

test('agrees with Node about any bytes, in both kinds of letters', () => {
  const roll = dice(3);
  for (let n = 0; n < 300; n++) {
    const bytes = Uint8Array.from({ length: n }, () => roll() * 256);
    const coded = ascii(encode64(bytes));
    expect(coded).toBe(Buffer.from(bytes).toString('base64'));
    expect(decode64(coded).bytes).toEqual(bytes);
    const safe = ascii(encode64(bytes, true));
    expect(safe).toBe(Buffer.from(bytes).toString('base64url'));
    expect(decode64(safe).bytes).toEqual(bytes);
    expect(decode64(coded.replace(/.{1,76}/g, '$&\r\n')).bytes).toEqual(bytes);
  }
});

test('brings every letter there is through it and back', () => {
  const text = 'João, 東京, Ελλάδα, 👩‍🚀 and \u0000 as well';
  expect(new TextDecoder().decode(decode64(ascii(encode64(utf8(text)))).bytes)).toBe(text);
  expect(words(utf8('João 👩‍🚀\n'))).toBe('João 👩‍🚀\n');
  // The mark at the beginning of some files is part of them.
  expect(words(utf8('\ufeffa'))).toBe('\ufeffa');
  expect(words(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10))).toBeNull();
  expect(words(Uint8Array.of(0x4a, 0x6f, 0xe3, 0x6f))).toBeNull();
});

test('a large file comes out like a small one', async () => {
  const bytes = Uint8Array.from({ length: SLICE + 1000 }, (_, i) => (i * 7) % 251);
  const shares: number[] = [];
  const made = await encodeFile(new Blob([bytes]), false, (share) => shares.push(share));
  expect(await made.text()).toBe(Buffer.from(bytes).toString('base64'));
  expect(shares).toEqual([expect.any(Number), 1]);
});

test('takes the data out of an address, and says what it is', () => {
  expect(decode64('data:image/png;base64,Zm9v')).toMatchObject({ type: 'image/png', bytes: utf8('foo') });
  expect(() => decode64('data:text/plain,foo')).toThrow('not as Base64');
});

test('says what is wrong with Base64, and where', () => {
  expect(() => decode64('Zm9v\nZm!v')).toThrow('! is not a letter of Base64. It is in line 2, letter 3.');
  expect(() => decode64('Zm9vé')).toThrow('é is not a letter of Base64. It is at letter 5.');
  expect(() => decode64('Zm9vY')).toThrow('One letter is missing, or there is one too many.');
  expect(() => decode64('Zg==Zg==')).toThrow('It ends with a = at letter 3, but something comes after that.');
});

test('writes addresses the way the standard does', () => {
  // https://www.rfc-editor.org/rfc/rfc3986#section-2.5 has the first two.
  expect(encodeUrl('À', 'part')).toBe('%C3%80');
  expect(encodeUrl('ア', 'part')).toBe('%E3%82%A2');
  // And section 2.2 has all the signs that mean something.
  expect(encodeUrl(":/?#[]@!$&'()*+,;=", 'part')).toBe('%3A%2F%3F%23%5B%5D%40%21%24%26%27%28%29%2A%2B%2C%3B%3D');
  expect(encodeUrl('AZaz09-._~', 'part')).toBe('AZaz09-._~');
  expect(encodeUrl('https://example.com/a b/ção?q=é&r=[1]#x', 'whole')).toBe('https://example.com/a%20b/%C3%A7%C3%A3o?q=%C3%A9&r=[1]#x');
  // Nothing gets written twice.
  expect(encodeUrl('https://example.com/a%20b c', 'whole')).toBe('https://example.com/a%20b%20c');
  expect(() => encodeUrl('ab\ud83c', 'part')).toThrow('only half of a letter at letter 3');
});

test('reads addresses, and says where they are wrong', () => {
  const text = 'João & 東京 = 100 % 👩‍🚀';
  expect(decodeUrl(encodeUrl(text, 'part'), false)).toBe(text);
  expect(decodeUrl('a+b%2Bc', false)).toBe('a+b+c');
  expect(decodeUrl('a+b%2Bc', true)).toBe('a b+c');
  expect(() => decodeUrl('100%', false)).toThrow('There is a % at letter 4, and no two digits after it.');
  expect(() => decodeUrl('a%zz', false)).toThrow('at letter 2');
  expect(() => decodeUrl('caf%E9', false)).toThrow('%E9 is not UTF-8. It is at letter 4.');
});
