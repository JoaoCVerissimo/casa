import { strToU8, zipSync } from 'fflate';
import sharp, { type Sharp } from 'sharp';
import { describe, expect, it } from 'vitest';
import { dice } from '../../lib/dice';
import { join } from './jpeg';
import { KINDS, type KindName } from './kind';
import { chunks, crc, encodePng, pngInfo } from './png';
import { tuck } from './stash';
import { facts } from './facts';
import { faint, filesIn, inner, layer, lookAt, lookInto, noise, readable, readBits, sensible, sized, spell, taller, under, type Find } from './xray';

const [WIDE, HIGH] = [400, 300];
const bytes = (b: Buffer) => new Uint8Array(b);

/** Something like a photo: soft shapes, and the little bit of noise every camera adds. */
function photo(seed = 1, wide = WIDE, high = HIGH): Uint8Array {
  const random = dice(seed);
  const [a, b, c, left, top] = [random() * 3 + 1, random() * 3 + 1, random() * 6, 0.3 + random() * 0.4, 0.3 + random() * 0.4];
  const out = new Uint8Array(wide * high * 4).fill(255);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++)
      for (let k = 0; k < 3; k++) {
        const soft = 128 + 60 * Math.sin((x / wide) * a * 3 + k + c) + 45 * Math.cos((y / high) * b * 4 - k * 0.7) + (Math.hypot(x - wide * left, y - high * top) < 60 ? 26 : 0);
        out[(y * wide + x) * 4 + k] = Math.min(255, Math.max(0, Math.round(soft + (random() + random() + random() - 1.5) * 5)));
      }
  return out;
}
const file = (px: Uint8Array, to: 'png' | 'jpeg' | 'webp' | 'gif' = 'png') => sharp(px, { raw: { width: WIDE, height: HIGH, channels: 4 } }).removeAlpha()[to]().toBuffer().then(bytes);
const said = (f: Find) => new TextDecoder().decode(f.data);
const zip = zipSync({ 'plan.txt': strToU8('Turn left at the oak. '.repeat(9)), 'empty.txt': new Uint8Array(0) });

/** Writes bits into the lowest ones of a picture, the way other programs do. */
function write(px: Uint8Array, bits: number[], { take = [0, 1, 2], wide = 1, down = false } = {}): Uint8Array {
  let k = 0;
  for (let p = 0; k < bits.length; p++) {
    const at = (down ? (p % HIGH) * WIDE + Math.floor(p / HIGH) : p) * 4;
    for (const c of take) {
      let v = 0;
      for (let i = 0; i < wide; i++) v = (v << 1) | (bits[k++] ?? 0);
      px[at + c] = ((px[at + c]! >> wide) << wide) | v;
    }
  }
  return px;
}
const bitsOf = (b: Uint8Array) => [...b].flatMap((v) => Array.from({ length: 8 }, (_, i) => (v >> (7 - i)) & 1));
const number = (n: number, size: number, little = false) => Uint8Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** (little ? i : size - 1 - i)) & 255);
const MESSAGE = 'Meet me at the old library at nine. Bring the map.';
const NOTE = strToU8(MESSAGE);

describe('words', () => {
  it('knows them when it sees them, in any language', () => {
    for (const s of [MESSAGE, 'Encontramo-nos na biblioteca às nove.', 'Συνάντησέ με στη βιβλιοθήκη', 'Встретимся в библиотеке в девять', '九時に古い図書館で会いましょう', 'pass: hunter2', 'aGVsbG8gd29ybGQsIHRoaXMgaXMgYSB0ZXN0']) {
      const b = strToU8(s);
      expect(readable(b), s).toBe(b.length);
      expect(sensible(s), s).toBe(true);
    }
  });

  it('does not take the sky for one', () => {
    for (const s of ['DDC33433334DDDDDC3EDDDDC34', 'UUUUUUUUUUUUUUUU', 'TETEUUTUEUUUUUUDUUUUUe', '!33CDD4DCDDDDDDDDT', '\n\n\n    \n\n', '#$%&/()=?#$%&/()']) expect(sensible(s), s).toBe(false);
    expect(readable(Uint8Array.from([0x41, 0x42, 0, 0x43]))).toBe(2);
    expect(readable(Uint8Array.from([0xff, 0xfe]))).toBe(0);
  });
});

describe('files in a file', () => {
  it('finds each of them, and where it is over', async () => {
    const parts = [await file(photo()), zip, await file(photo(), 'jpeg'), await file(photo(), 'gif'), await file(photo(), 'webp'), strToU8('%PDF-1.4\n1 0 obj\nendobj\n%%EOF\n')];
    const gap = new Uint8Array(7).fill(1);
    const all = join(parts.flatMap((p) => [gap, p]));
    const found = filesIn(all);
    expect(found.map((f) => f.kind.id)).toEqual(['png', 'zip', 'jpeg', 'gif', 'webp', 'pdf']);
    found.forEach((f, i) => expect(f.to - f.from, f.kind.id).toBe(parts[i]!.length));
  });

  it('is not fooled by a few bytes that look like a beginning', () => {
    const random = dice(5);
    const junk = Uint8Array.from({ length: 200_000 }, () => random() * 256);
    // Whatever chance does not come up with by itself.
    [[0xff, 0xd8, 0xff, 0xe0], [0x50, 0x4b, 3, 4], [0x89, 0x50, 0x4e, 0x47, 13, 10], [0x47, 0x49, 0x46, 0x38], [0x1f, 0x8b, 8, 0x77], [0x4d, 0x5a], [0x49, 0x44, 0x33, 0xf0]].forEach((s, i) => junk.set(s, 1000 + i * 5000));
    expect(filesIn(junk)).toEqual([]);
  });
});

describe('what a file holds besides its picture', () => {
  it('finds what follows after the end, in every format that has one', async () => {
    for (const to of ['png', 'jpeg', 'webp', 'gif'] as const) {
      const b = await file(photo(), to);
      expect(await lookInto(b, KINDS[to]), to).toEqual([]);
      const found = await lookInto(join([b, zip, strToU8('\nThat was all.')]), KINDS[to]);
      expect(found.map((f) => [f.where, f.kind, f.at]), to).toEqual([['behind', 'zip', b.length], ['behind', 'text', b.length + zip.length + 1]]);
      expect(found[0]!.data).toEqual(zip);
      expect(said(found[1]!)).toBe('That was all.');
    }
  });

  it('does not mind a few zeros', async () => {
    const b = await file(photo(), 'jpeg');
    expect(await lookInto(join([b, new Uint8Array(512)]), KINDS.jpeg)).toEqual([]);
    expect(await lookInto(join([b, strToU8('\r\n \n')]), KINDS.jpeg)).toEqual([]);
  });

  it('knows what phones and cameras do', async () => {
    const b = await file(photo(), 'jpeg');
    const small = bytes(await sharp(photo(), { raw: { width: WIDE, height: HIGH, channels: 4 } }).resize(80).jpeg().toBuffer());
    const part = (marker: number, data: Uint8Array) => join([Uint8Array.from([0xff, marker]), number(data.length + 2, 2), data]);
    // A preview among the notes.
    const [preview] = await lookInto(join([b.subarray(0, 2), part(0xe1, join([strToU8('Exif\0\0'), new Uint8Array(40), small])), b.subarray(2)]), KINDS.jpeg);
    expect(preview).toMatchObject({ where: 'within', kind: 'jpeg', part: 'APP1', usual: 'preview' });
    expect(preview!.data).toEqual(small);
    // A brighter twin, and the film of a moving photo.
    const twins = join([b.subarray(0, 2), part(0xe2, join([strToU8('MPF\0'), new Uint8Array(60)])), b.subarray(2), small]);
    expect(await lookInto(twins, KINDS.jpeg)).toMatchObject([{ where: 'behind', kind: 'jpeg', usual: 'twin' }]);
    const film = join([number(20, 4), strToU8('ftypmp42'), new Uint8Array(8), number(16, 4), strToU8('mdat'), new Uint8Array(8)]);
    expect(await lookInto(join([b, film]), KINDS.jpeg)).toMatchObject([{ where: 'behind', kind: 'mp4', usual: 'film' }]);
    // The same picture behind another one, and nobody says why.
    expect((await lookInto(join([b, small]), KINDS.jpeg))[0]).not.toHaveProperty('usual');
  });

  it('reads the notes', async () => {
    const b = await file(photo());
    const at = chunks(b).list[1]!.at;
    const chunk = (name: string, data: Uint8Array) => {
      const it = join([strToU8(name), data]);
      return join([number(data.length, 4), it, number(crc(it), 4)]);
    };
    const with_ = (...parts: Uint8Array[]) => lookInto(join([b.subarray(0, at), ...parts, b.subarray(at)]), KINDS.png);
    expect(await with_(chunk('tEXt', strToU8('Software\0Some program')), chunk('pHYs', new Uint8Array(9)))).toEqual([]);
    expect(await with_(chunk('tEXt', strToU8('Comment\0Created with GIMP')))).toMatchObject([{ usual: 'maker' }]);
    const [note] = await with_(chunk('tEXt', strToU8('Comment\0Look below the edge')));
    expect(note).toMatchObject({ where: 'within', kind: 'text', part: 'Comment' });
    expect(said(note!)).toBe('Look below the edge');
    // Packed, and in another language.
    const packed = bytes(Buffer.from(await new Response(new Blob([strToU8('Debaixo do terceiro livro, à esquerda') as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()));
    expect(said((await with_(chunk('iTXt', join([strToU8('Comment\0'), Uint8Array.from([1, 0]), strToU8('pt\0Nota\0'), packed]))))[0]!)).toBe('Debaixo do terceiro livro, à esquerda');
    // Written down in letters.
    expect(await with_(chunk('tEXt', strToU8(`Comment\0${Buffer.from(zip).toString('base64')}`)))).toMatchObject([{ kind: 'zip', letters: 'base64' }]);
    const [hex] = await with_(chunk('tEXt', strToU8(`Comment\0${Buffer.from(NOTE).toString('hex')}`)));
    expect(hex).toMatchObject({ kind: 'text', letters: 'hex' });
    expect(said(hex!)).toBe(MESSAGE);
    // A part with a name nobody knows.
    expect(await with_(chunk('sEcr', Uint8Array.from({ length: 40 }, (_, i) => i * 37)))).toMatchObject([{ where: 'within', kind: 'file', part: 'sEcr' }]);
  });

  it('finds the rows below the edge', async () => {
    const whole = await file(photo());
    const low = whole.slice();
    new DataView(low.buffer).setUint32(20, 200);
    new DataView(low.buffer).setUint32(29, crc(low.subarray(12, 29)));
    expect(pngInfo(low)!.height).toBe(200);
    const [found] = await lookInto(low, KINDS.png);
    expect(found).toMatchObject({ where: 'below', kind: 'png', how: '100' });
    expect(await sharp(found!.data).raw().toBuffer()).toEqual(await sharp(whole).raw().toBuffer());
  });

  it('makes a JPEG say it is higher than it is', async () => {
    const b = bytes(await sharp(photo(), { raw: { width: WIDE, height: HIGH, channels: 4 } }).removeAlpha().withMetadata({ orientation: 6 }).jpeg().toBuffer());
    const it = taller(b)!;
    expect(it.height).toBe(HIGH);
    expect(facts(it.data, KINDS.jpeg)).toMatchObject({ width: WIDE, height: HIGH * 2 });
    // Nothing in it says that it has to be turned.
    expect((await sharp(it.data, { failOn: 'none' }).metadata()).orientation).toBeUndefined();
    expect(facts(sized(b, 123), KINDS.jpeg).height).toBe(123);
    expect(taller(await file(photo()))).toBeNull();
  });
});

describe('what somebody has written into the colours', () => {
  const nine = [...NOTE].flatMap((v, i) => [...bitsOf(Uint8Array.of(v)), Number(i === NOTE.length - 1)]);
  const logo = encodePng(photo(9, 40, 30), 40, 30).then(async (b) => new Uint8Array(await b.arrayBuffer()));
  const ways: [name: string, bits: number[] | (() => Promise<number[]>), more: Parameters<typeof write>[2], kind: KindName, how: RegExp][] = [
    ['words, and then zeros', bitsOf(join([NOTE, new Uint8Array(6)])), {}, 'text', /lowest bit of red, green and blue, row by row/],
    ['how long it is, in letters', bitsOf(strToU8(`${NOTE.length}:${MESSAGE}`)), {}, 'text', /row by row/],
    ['how long it is, in two bytes', bitsOf(join([number(NOTE.length, 2), NOTE])), { take: [2, 1, 0] }, 'text', /blue, green and red/],
    ['how long it is, in four bytes, backwards', bitsOf(join([number(NOTE.length, 4, true), NOTE])), {}, 'text', /row by row/],
    ['a sign after every letter', nine, {}, 'text', /a sign after every letter/],
    ['only one colour, column by column', bitsOf(join([NOTE, new Uint8Array(6)])), { take: [0], down: true }, 'text', /lowest bit of red, column by column/],
    ['a ZIP', bitsOf(zip), {}, 'zip', /lowest bit of/],
    ['a ZIP, and how long it is before it', bitsOf(join([number(zip.length, 8), zip])), { take: [2, 1, 0] }, 'zip', /blue, green and red/],
    ['a picture in two bits', async () => bitsOf(await logo), { wide: 2 }, 'png', /two lowest bits/],
  ];
  for (const [name, bits, more, kind, how] of ways)
    it(`reads ${name}`, async () => {
      const found = spell(write(photo(), typeof bits === 'function' ? await bits() : bits, more), WIDE, HIGH);
      expect(found.map((f) => f.kind)).toEqual([kind]);
      expect(found[0]!.how).toMatch(how);
      if (kind === 'text') expect(said(found[0]!)).toBe(MESSAGE);
      else expect(found[0]!.data).toEqual(kind === 'zip' ? zip : await logo);
    });

  it('reads nothing where there is nothing', async () => {
    for (let seed = 1; seed < 9; seed++) expect(spell(photo(seed), WIDE, HIGH), `photo ${seed}`).toEqual([]);
    // Plain colours, and a pattern.
    expect(spell(new Uint8Array(WIDE * HIGH * 4).fill(255), WIDE, HIGH)).toEqual([]);
    expect(spell(Uint8Array.from({ length: WIDE * HIGH * 4 }, (_, i) => (i % 4 === 3 ? 255 : ((i >> 2) % 7) * 21)), WIDE, HIGH)).toEqual([]);
  });

  it('takes the bits in the order somebody asks for', () => {
    const px = write(new Uint8Array(WIDE * HIGH * 4), bitsOf(NOTE), { take: [1, 2], wide: 2 });
    expect(readBits(px, WIDE, HIGH, { take: [1, 2], wide: 2, high: true, down: false }, NOTE.length)).toEqual(NOTE);
  });
});

/** Writes over some of the lowest bits with whatever comes up. */
const over = (px: Uint8Array, share: number, rows = 1) => {
  const random = dice(7);
  for (let i = 0; i < px.length * rows; i++) if (i % 4 < 3 && random() < share) px[i] = (px[i]! & 254) | Number(random() < 0.5);
  return px;
};

describe('something nobody can read', () => {
  it('stands out, even if it is only in a part of the picture', () => {
    const all = noise(over(photo(), 1), WIDE, HIGH)!;
    expect(all).toMatchObject({ from: 0, to: HIGH });
    expect(all.share).toBeGreaterThan(0.85);
    const upper = noise(over(photo(2), 1, 0.4), WIDE, HIGH)!;
    expect(upper.from).toBe(0);
    expect(Math.abs(upper.to - HIGH * 0.4)).toBeLessThan(HIGH * 0.08);
    // The more there is of it, the easier it is to tell.
    const some = noise(over(photo(3, 1000, 750), 0.3), 1000, 750)!;
    expect(some).toMatchObject({ from: 0, to: 750 });
    expect(some.share).toBeCloseTo(0.3, 1);
  });

  it('is not there in a photo, no matter what was done to it', async () => {
    const done: Record<string, (s: Sharp) => Sharp> = {
      nothing: (s) => s, brighter: (s) => s.linear(1.25, 6), darker: (s) => s.linear(0.8, 0), 'more contrast': (s) => s.linear(1.4, -40), sharper: (s) => s.sharpen({ sigma: 1.4 }), soft: (s) => s.blur(1.5), grey: (s) => s.grayscale(), larger: (s) => s.resize(700, 525), smaller: (s) => s.resize(240, 180),
    };
    for (const [name, how] of Object.entries(done))
      for (const seed of [1, 4])
        for (const quality of [0, 70]) {
          let b = await how(sharp(photo(seed), { raw: { width: WIDE, height: HIGH, channels: 4 } }).removeAlpha()).png().toBuffer();
          if (quality) b = await sharp(b).jpeg({ quality }).toBuffer();
          const { data, info } = await sharp(b).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
          const px = bytes(data);
          expect(noise(px, info.width, info.height), `${name}, photo ${seed}, ${quality || 'as PNG'}`).toBeNull();
          expect(inner(px, info.width, info.height), name).toBeNull();
          expect(spell(px, info.width, info.height), name).toEqual([]);
        }
  });
});

describe('one picture in another', () => {
  const both = (bits: number, only?: number) => {
    const [a, b] = [photo(1), photo(6)];
    for (let i = 0; i < a.length; i++) if (i % 4 < 3 && (only === undefined || i % 4 === only)) a[i] = ((a[i]! >> bits) << bits) | (b[i]! >> (8 - bits));
    return a;
  };

  it('is found, and in how many bits it is', () => {
    for (const bits of [1, 2, 3, 4]) expect(inner(both(bits), WIDE, HIGH), `${bits} bits`).toEqual({ bits });
    expect(inner(both(2, 1), WIDE, HIGH)).toEqual({ bits: 2, only: 1 });
  });

  it('can be taken out again', async () => {
    const { finds, inner: hidden } = await lookAt(both(4), WIDE, HIGH, true);
    expect(hidden).toEqual({ bits: 4 });
    const it = finds.find((f) => f.how?.includes('four lowest bits'))!;
    const out = bytes(await sharp(it.data).ensureAlpha().raw().toBuffer());
    // Half of the shades are gone. What is left is close.
    const b = photo(6);
    let far = 0;
    for (let i = 0; i < b.length; i++) far = Math.max(far, Math.abs(out[i]! - b[i]!));
    expect(far).toBeLessThan(17);
  });

  it('is not a picture with few shades', () => {
    // Seven of a colour, 32 of them, every second one, only the odd ones, and 64 the way old phones did it.
    for (const shade of [(v: number) => Math.round(v / 36) * 36, (v: number) => v & 248, (v: number) => v & 254, (v: number) => v | 1, (v: number) => ((v >> 2) << 2) | (v >> 6)]) {
      const px = photo();
      for (let i = 0; i < px.length; i++) if (i % 4 < 3) px[i] = shade(px[i]!);
      expect(inner(px, WIDE, HIGH), String(shade)).toBeNull();
    }
  });

  it('may be black and white', () => {
    for (const bits of [1, 2, 3, 4]) {
      const px = photo();
      for (let i = 0; i < px.length; i++) if (i % 4 < 3) px[i] = ((px[i]! >> bits) << bits) | (Math.floor(i / 4 / 23) % 3 ? 0 : (1 << bits) - 1);
      expect(inner(px, WIDE, HIGH), `${bits} bits`).toEqual({ bits });
    }
  });

  it('may be one that is dark, and mostly blue', () => {
    const [a, b] = [photo(1), photo(6)];
    for (let i = 0; i < a.length; i++) if (i % 4 < 3) a[i] = ((a[i]! >> 4) << 4) | ((b[i]! >> (i % 4 === 2 ? 1 : 0)) >> 4);
    expect(inner(a, WIDE, HIGH)).toEqual({ bits: 4 });
  });
});

describe('what is see-through', () => {
  const cut = (paint: (px: Uint8Array, i: number) => void) => {
    const px = photo();
    for (let i = 0; i < px.length; i += 4) if ((i >> 2) % WIDE > 150) {
      px[i + 3] = 0;
      paint(px, i);
    }
    return px;
  };

  it('may still have a picture under it', async () => {
    const found = (await under(cut(() => {}), WIDE, HIGH))!;
    expect(found).toMatchObject({ where: 'under', kind: 'png', how: '62' });
    expect(bytes(await sharp(found.data).ensureAlpha().raw().toBuffer())).toEqual(photo());
  });

  it('mostly has nothing under it', async () => {
    expect(await under(cut((px, i) => px.fill(0, i, i + 3)), WIDE, HIGH)).toBeNull();
    expect(await under(cut((px, i) => px.set([255, 255, 255], i)), WIDE, HIGH)).toBeNull();
    expect(await under(photo(), WIDE, HIGH)).toBeNull();
  });
});

describe('what is very faint', () => {
  const page = async (paper: string, ink: string, more = '') =>
    bytes(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${HIGH}"><rect width="100%" height="100%" fill="${paper}"/><g stroke="${ink}" stroke-width="2" fill="none">${Array.from({ length: 11 }, (_, i) => `<path d="M${60 + i * 24} 200v-24l12 24v-24"/>`).join('')}</g>${more}</svg>`)).ensureAlpha().raw().toBuffer());

  it('is found where it was drawn', async () => {
    for (const [paper, ink] of [['#ffffff', '#fefefe'], ['#f4f1ea', '#f2efe8'], ['#000000', '#040404'], ['#2050a0', '#2050a4']] as const) {
      const it = faint(await page(paper, ink), WIDE, HIGH)!;
      expect(it, paper).not.toBeNull();
      expect(it.top).toBeGreaterThan(145);
      expect(it.top + it.high).toBeLessThan(230);
      expect(it.left).toBeLessThan(60);
      expect(it.left + it.wide).toBeGreaterThan(300);
    }
  });

  it('is not what everybody can see, nor a photo', async () => {
    expect(faint(await page('#ffffff', '#444444'), WIDE, HIGH)).toBeNull();
    for (let seed = 1; seed < 6; seed++) expect(faint(photo(seed), WIDE, HIGH)).toBeNull();
    // A photo without its noise is as smooth as a clear sky.
    expect(faint(bytes(await sharp(photo(), { raw: { width: WIDE, height: HIGH, channels: 4 } }).blur(9).ensureAlpha().raw().toBuffer()), WIDE, HIGH)).toBeNull();
  });
});

describe('a picture on the light box', () => {
  const px = Uint8Array.from([0b10110101, 0b01000010, 255, 128]);

  it('shows the lowest bits, bright enough to be seen', () => {
    expect([...layer(px, 1, 1, { deep: 0 })]).toEqual([0b10110101, 0b01000010, 255, 128]);
    expect([...layer(px, 1, 1, { deep: 7 })]).toEqual([255, 0, 255, 255]);
    expect([...layer(px, 1, 1, { deep: 6 })]).toEqual([85, 170, 255, 255]);
    expect([...layer(px, 1, 1, { deep: 0, only: 1 })]).toEqual([66, 66, 66, 255]);
    expect([...layer(px, 1, 1, { deep: 0, only: 3 })]).toEqual([128, 128, 128, 255]);
  });

  it('makes faint things strong', () => {
    const plain = new Uint8Array(60 * 60 * 4).fill(200);
    plain[(30 * 60 + 30) * 4] = 203;
    const seen = layer(plain, 60, 60, { deep: 0, strong: true });
    expect(seen[0]).toBe(128);
    expect(seen[(30 * 60 + 30) * 4]).toBeGreaterThan(190);
  });

  it('knows what was hidden with the tool next to it, and calls that by its name', async () => {
    const own = photo();
    tuck(own, zip, 1);
    const { finds } = await lookAt(own, WIDE, HIGH, true);
    expect(finds).toMatchObject([{ where: 'bits', kind: 'zip', how: 'in its colours, the way “Files in a picture” does it' }]);
    expect(finds[0]!.data).toEqual(zip);
  });

  it('does not read the bits of a picture that has lost them', async () => {
    const own = photo();
    tuck(own, zip, 1);
    expect(await lookAt(own, WIDE, HIGH, false)).toEqual({ finds: [], noise: null, inner: null });
  });
});
