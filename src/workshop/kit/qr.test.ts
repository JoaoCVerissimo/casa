import sharp, { type Sharp } from 'sharp';
import { describe, expect, it } from 'vitest';
import { HOUSE } from '../things/card';
import { about, drawing, FRAME, path, pixels, reads, squares, wifi, type Guard } from './qr';

const GUARDS: Guard[] = ['low', 'medium', 'quartile', 'high'];
const seen = async (file: Sharp) => {
  const { data, info } = await file.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return reads({ width: info.width, height: info.height, data: new Uint8ClampedArray(data) });
};

describe('a QR code', () => {
  it.each(['https://example.org', '0123456789', 'HELLO WORLD', 'Olá, João! São 3 € às 10h.', '日本語と 🙂', 'two\nlines', 'x'.repeat(900)])('says what somebody has written: %s', async (text) => {
    for (const guard of GUARDS) {
      const code = squares(text, guard)!;
      expect(reads(pixels(code, 3)), guard).toBe(text);
      // The drawing is the same one.
      expect(await seen(sharp(Buffer.from(drawing(code)))), guard).toBe(text);
    }
  });

  it('is as large as it has to be, and has three corners to find it by', () => {
    const code = squares('HTTPS://EXAMPLE.ORG', 'low')!;
    expect(code.length).toBe(21);
    const corner = (x: number, y: number) => code.slice(y, y + 7).map((row) => row.slice(x, x + 7).map(Number).join(''));
    const eye = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
    for (const [x, y] of [[0, 0], [14, 0], [0, 14]] as const) expect(corner(x, y)).toEqual(eye);
    // More words, more squares, and never more than a phone can count.
    expect(squares('x'.repeat(2953), 'low')!.length).toBe(177);
    expect(squares('x'.repeat(2954), 'low')).toBeNull();
    expect(squares('x'.repeat(1274), 'high')).toBeNull();
  });

  it('may lose as much as it promises', async () => {
    const text = 'https://example.org/a-coffee-stain';
    const code = squares(text, 'high')!;
    const { width, data } = pixels(code, 8);
    // Right in the middle, where nothing else is.
    const stain = Math.round((code.length * 0.3) * 8);
    const at = Math.round((width - stain) / 2);
    const dirty = sharp(Buffer.from(data), { raw: { width, height: width, channels: 4 } }).composite([{ input: { create: { width: stain, height: stain, channels: 4, background: '#6b4423' } }, left: at, top: at }]);
    expect(await seen(sharp(await dirty.png().toBuffer()))).toBe(text);
  });

  it('can be read from a bad photo as well', async () => {
    const text = 'https://example.org/on-the-door?of=a-cafe';
    const { width, data } = pixels(squares(text, 'medium')!, 9);
    const flat = await sharp(Buffer.from(data), { raw: { width, height: width, channels: 4 } }).png().toBuffer();
    expect(await seen(sharp(await sharp(flat).rotate(17, { background: '#888' }).png().toBuffer())), 'crooked').toBe(text);
    expect(await seen(sharp(await sharp(flat).blur(3).jpeg({ quality: 20 }).toBuffer())), 'out of focus').toBe(text);
    expect(await seen(sharp(flat).negate({ alpha: false })), 'white on black').toBe(text);
    expect(await seen(sharp(flat).flop()), 'in a mirror').toBe(text);
    expect(await seen(sharp(await sharp(flat).affine([[1, 0.22], [0.1, 0.8]], { background: '#777' }).png().toBuffer())), 'from the side').toBe(text);
  });

  it('on the card on the bench leads to the house', () => {
    expect(HOUSE).toEqual(squares('HTTPS://BIGGERONTHEINSIDE.DEV', 'quartile'));
    expect(reads(pixels(HOUSE, 4))).toBe('HTTPS://BIGGERONTHEINSIDE.DEV');
  });

  it('is not in a picture without one', async () => {
    expect(await seen(sharp({ create: { width: 300, height: 200, channels: 3, background: '#c96' } }))).toBeNull();
    expect(await seen(sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }))).toBeNull();
  });

  it('has a white frame around it, and every dark square once', () => {
    const code = squares('hello', 'medium')!;
    const all = [...path(code).matchAll(/M(\d+) (\d+)h(\d+)/g)].map(([, x, y, long]) => [Number(x), Number(y), Number(long)] as const);
    expect(Math.min(...all.map(([x]) => x))).toBe(FRAME);
    expect(all.reduce((sum, [, , long]) => sum + long, 0)).toBe(code.flat().filter(Boolean).length);
  });
});

describe('a Wi-Fi in a code', () => {
  it('is written the way phones expect it', () => {
    expect(wifi({ name: 'Casa', password: 'segredo123', hidden: false })).toBe('WIFI:T:WPA;S:Casa;P:segredo123;;');
    expect(wifi({ name: 'Café do Largo', password: '', hidden: true })).toBe('WIFI:T:nopass;S:Café do Largo;H:true;;');
    expect(wifi({ name: 'a;b,c:d"e\\f', password: ';;', hidden: false })).toBe('WIFI:T:WPA;S:a\\;b\\,c\\:d\\"e\\\\f;P:\\;\\;;;');
  });
  it.each([{ name: 'Casa', password: 'a;b\\:"c",', hidden: true }, { name: '\\;', password: '', hidden: false }, { name: 'P:x;', password: 'S:y;', hidden: false }])('comes out the way it went in: %o', (it) => expect(about(wifi(it))).toEqual({ kind: 'wifi', ...it }));
  it('may have its parts in any order', () => {
    expect(about('wifi:P:pw;T:WPA2;H:false;S:Guests;;')).toEqual({ kind: 'wifi', name: 'Guests', password: 'pw', hidden: false });
    expect(about('WIFI:nonsense')).toEqual({ kind: 'text' });
  });
});

describe('what a code is about', () => {
  it('is a link, if it leads to a page', () => {
    expect(about('HTTPS://EXAMPLE.ORG/Menu')).toEqual({ kind: 'link', to: 'https://example.org/Menu', host: 'example.org' });
    // This only looks like a well-known name. Whoever wants to go there should see that.
    expect(about('https://аpple.com')).toMatchObject({ host: 'xn--pple-43d.com' });
    expect(about('https://bank.example@evil.example/')).toMatchObject({ host: 'evil.example' });
  });
  it.each(['javascript:alert(1)', 'data:text/html,x', 'tel:+351210000000', 'example.org', 'see https://example.org', 'https://'])('is nothing to press otherwise: %s', (text) => expect(about(text)).toEqual({ kind: 'text' }));
});
