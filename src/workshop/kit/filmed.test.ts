import { readFileSync } from 'node:fs';
import { EncodedPacketSink } from 'mediabunny';
import { describe, expect, it } from 'vitest';
import { readNotes, type FilmNotes } from './film';
import { filmSections, filmStory, knowFilm, tellingFilm } from './filmed';
import { clean, lookAt, notes, openFilm } from './films';
import { boxed, xmp } from './labels';

const kept = (name: string) => new File([readFileSync(new URL(`../../../test/files/${name}`, import.meta.url))], name);
/** Everything the page says about it, in one line. */
const said = (it: FilmNotes, size = 1e6) => {
  const known = knowFilm(it);
  return [...filmStory(it, known), ...filmSections(it, known, size).flatMap(({ name, rows }) => [name, ...rows.map((r) => `${r.name}: ${r.value}${r.why ? ` (${r.why})` : ''}`)])].join('\n');
};

/* A film made by hand, because no phone is going to send me one. ------------------------------------- */

const b = (...parts: (string | number[] | Uint8Array)[]) => Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : [...p])));
const u16 = (n: number) => [(n >> 8) & 255, n & 255];
const u32 = (n: number) => [...u16(n >>> 16), ...u16(n & 0xffff)];
const box = (type: string, ...parts: (string | number[] | Uint8Array)[]) => {
  const inside = b(...parts);
  return b(u32(inside.length + 8), type, inside);
};
const words = (type: string, text: string) => box(type, u16(text.length), [0x15, 0xc7], text);
const film = (...moov: Uint8Array[]) => new File([b(box('ftyp', 'qt  ', u32(0))), box('mdat', 'nothing'), box('moov', ...moov)], 'made.mov');
/** A track that is neither picture nor sound. */
const track = (id: string, more: string) => box('trak', box('mdia', box('hdlr', u32(0), u32(0), 'meta', u32(0)), box('minf', box('stbl', box('stsd', u32(0), u32(1), box(id, [0, 0, 0, 0, 0, 0, 0, 1], more))))));
const empty: FilmNotes = { facts: { seconds: 65, width: 1920, height: 1080, tracks: [], hdr: false, old: false }, labels: [], beside: [], ready: null, signed: null, usual: {}, made: null, cover: null, chapters: [], strands: [{ sort: 'video', codec: 'hevc', exact: 'hvc1.2.4.L123', language: null, width: 1920, height: 1080, turned: 90, rate: 29.97, steady: false, bright: 'HLG' }] };

describe('what a film says', () => {
  it('reads what an iPhone writes', async () => {
    const it = (await notes(kept('phone.mov')))!;
    const known = knowFilm(it);
    expect(known).toMatchObject({ camera: 'iPhone 15 Pro', software: 'iOS 18.1', place: { lat: 38.71, lon: -9.1333 }, height: 12.345, taken: { zone: '+01:00', exact: true } });
    // The clock where it was filmed, wherever somebody reads this.
    expect(known.taken!.at.toISOString()).toBe('2026-03-21T15:00:00.000Z');
    const text = said(it);
    expect(text).toContain('Filmed with an iPhone 15 Pro on Saturday, 21 March 2026 at 15:00.');
    expect(text).toContain('It knows exactly where that was.');
    expect(text).toContain('To within 5 metres');
    expect(text).toContain('Pictures a second: 30');
  });
  it('reads what an Android phone writes, and an old one', async () => {
    const pixel = await boxed(film(box('udta', words('\u00a9xyz', '+38.7100-009.1333/')), box('meta', box('hdlr', u32(0), u32(0), 'mdta', u32(0)), box('keys', u32(0), u32(2), box('mdta', 'com.android.version'), box('mdta', 'com.android.capture.fps')), box('ilst', box('\0\0\0\u0001', box('data', u32(1), u32(0), '16')), box('\0\0\0\u0002', box('data', u32(23), u32(0), [0x43, 0x70, 0, 0]))))));
    const it = { ...empty, ...pixel, signed: null, made: new Date('2026-03-21T14:00:05Z') };
    expect(knowFilm(it)).toMatchObject({ software: 'Android 16', place: { lat: 38.71, lon: -9.1333 } });
    const text = said(it);
    expect(text).toContain('This file was finished on Saturday, 21 March 2026 at 14:00 (UTC).');
    expect(text).toContain('The camera took 240. That is why it is so slow');
    const nokia = await boxed(film(box('udta', box('loci', u32(0), [0x15, 0xc7], 'Lisbon\0', [0], u32(-9.5 * 65536), u32(38.25 * 65536), u32(100 * 65536), 'earth\0', '\0'))));
    expect(knowFilm({ ...empty, ...nokia, signed: null })).toMatchObject({ place: { lat: 38.25, lon: -9.5 }, height: 100 });
  });
  it('finds what a GoPro says about itself, and what runs alongside', async () => {
    const klv = (name: string, text: string) => b(name, 'c', [1], u16(text.length), text, new Uint8Array((4 - (text.length % 4)) % 4));
    const go = await boxed(film(box('udta', box('GPMF', 'DEVC', [0, 1, 0, 0], klv('MINF', 'HERO9 Black'), klv('CASN', 'C3441325'))), track('gpmd', ''), track('mebx', 'keydmdtacom.apple.quicktime.detected-face\0\0keydmdtacom.apple.quicktime.scene-illuminance\0')));
    const it = { ...empty, ...go, signed: null };
    expect(knowFilm(it)).toMatchObject({ camera: 'GoPro HERO9 Black', serial: 'C3441325' });
    const text = said(it);
    expect(text).toContain('how it moved, and often where it was');
    expect(text).toContain('Notes of the phone: Where it saw a face, how bright it was');
  });
  it('reads the notes of a program, and a signature', async () => {
    const tree = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF><rdf:Description xmp:CreatorTool="Adobe Premiere Pro 2026" xmp:CreateDate="2026-03-21T15:00:00+01:00"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">Fish &amp; chips</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta>';
    expect(xmp(tree)).toEqual([{ group: 'XMP', name: 'CreatorTool', value: 'Adobe Premiere Pro 2026' }, { group: 'XMP', name: 'CreateDate', value: '2026-03-21T15:00:00+01:00' }, { group: 'XMP', name: 'title', value: 'Fish & chips' }]);
    const id = (hex: string) => hex.match(/../g)!.map((v) => parseInt(v, 16));
    const it = await boxed(new File([box('uuid', id('d8fec3d61b0e483c92975828877ec481'), 'trainedAlgorithmicMedia'), box('uuid', id('be7acfcb97a942e89c71999491e3afac'), tree), film() as unknown as Uint8Array<ArrayBuffer>], 'a.mp4'));
    expect(it.signed).toContain('trainedAlgorithmicMedia');
    expect(it.labels).toHaveLength(3);
  });
  it('explains what is unusual', () => {
    const text = said(empty, 65e6);
    expect(text).toContain('Length: 1:05');
    expect(text).toContain('1,920 × 1,080 pixels (Full HD)');
    expect(text).toContain('Lies on its side');
    expect(text).toContain('About 29.97, but not always the same');
    expect(text).toContain('HDR (HLG)');
    expect(text).toContain('8 megabits a second (60 MB for every minute)');
    expect(text).toContain('Sound: None');
    expect(text).toContain('It keeps everything to itself');
  });
  it('does not believe a phone that does not know where it is', () => {
    for (const value of ['+00.0000+000.0000/', '+91.0000+000.1000/', 'Lisbon']) expect(knowFilm({ ...empty, labels: [{ group: 'File', name: '©xyz', value }] }).place).toBe(null);
  });
  it('does not mind when half of it is missing', async () => {
    const all = new Uint8Array(await kept('phone.mov').arrayBuffer());
    for (let n = 8; n < all.length; n += 397) await expect(boxed(new File([all.subarray(0, n)], 'a.mov'))).resolves.toBeTruthy();
  });
  it('reads what ffmpeg says about old films', () => {
    const it = readNotes(`Input #0, asf, from '/in/film':
  Metadata:
    creation_time   : 1970-01-01T00:00:00.000000Z
    title           : A day out
    artist          : Nobody
    encoder         : Lavf63.1.101
  Duration: 00:00:01.09, start: 0.000000, bitrate: 738 kb/s
  Stream #0:0: Video: wmv2 (WMV2 / 0x32564D57), yuv420p, 320x180, SAR 1:1 DAR 16:9, 30 fps, 30 tbr, 1k tbn
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 49152 vbv_delay: N/A
  Stream #0:1: Audio: wmav2 (a[1][0][0] / 0x0161), 48000 Hz, mono, fltp, 128 kb/s
At least one output file must be specified`)!;
    // 1970 is when its clock begins, not when somebody filmed this. So that is no note about it, either.
    expect(it).toMatchObject({ made: null, usual: { title: 'A day out', artist: 'Nobody' }, strands: [{ codec: 'wmv2', rate: 30, width: 320 }, { codec: 'wmav2' }] });
    expect(it.labels.map((l) => l.name)).toEqual(['title', 'artist', 'encoder']);
    expect(readNotes('  Metadata:\n    creation_time   : 2009-07-04T15:20:11.000000Z\n  Stream #0:0: Video: wmv2, yuv420p, 320x180')).toMatchObject({ made: new Date('2009-07-04T15:20:11Z'), labels: [{ name: 'creation_time' }] });
    expect(said(it)).toContain('It is called “A day out”.');
  });
});

describe('a clean copy', () => {
  /** Every piece of picture and sound, as it is in the file, and how long after the first one it comes. */
  const pieces = async (file: Blob) => {
    const input = openFilm(file);
    const out: string[] = [];
    const first = await input.getFirstTimestamp();
    for (const track of await input.getTracks()) for await (const p of new EncodedPacketSink(track).packets()) out.push(`${track.type} ${(p.timestamp - first).toFixed(3)} ${Buffer.from(p.data).toString('base64')}`);
    return out;
  };
  it.each([['phone.mov', 'mov'], ['film.mp4', 'mp4'], ['chapters.m4b', 'm4a'], ['chapters.mp3', 'mp3'], ['chapters.opus', 'ogg']] as const)('of %s knows nothing, and is the same film', async (name, kind) => {
    const file = kept(name);
    const copy = (await clean(file, kind, () => {}))!;
    const left = (await notes(new File([copy], name)))!;
    expect(tellingFilm(left.labels)).toEqual([]);
    expect(left).toMatchObject({ made: null, chapters: [], beside: [] });
    expect(await copy.text()).not.toMatch(/iPhone|38\.71/);
    expect(await pieces(copy)).toEqual(await pieces(file));
  });
  it('takes nothing off an MP3 but its notes', async () => {
    const all = new Uint8Array(await kept('chapters.mp3').arrayBuffer());
    const bare = all.subarray(10 + (all[8]! << 7) + all[9]!);
    const ape = (more: number) => b('APETAGEX', [0xd0, 7, 0, 0], [32 + more, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, more ? 0x80 : 0], new Uint8Array(8));
    const old = b('TAG', new Uint8Array(125));
    for (const behind of [b(), old, b(ape(0), old), b(ape(5), 'notes', ape(5), old), b('LYRICSBEGINwords', '000016', 'LYRICS200', old)]) {
      const copy = (await clean(new File([all, behind as Uint8Array<ArrayBuffer>], 'a.mp3'), 'mp3', () => {}))!;
      expect(Buffer.from(await copy.arrayBuffer()).equals(bare)).toBe(true);
    }
  });
  it('leaves old formats to somebody who knows them', async () => {
    for (const [name, kind] of [['old.avi', 'avi'], ['old.wmv', 'wmv']] as const) {
      expect(await lookAt(kept(name))).toBe(null);
      expect(await clean(kept(name), kind, () => {})).toBe(null);
    }
  });
  it('does not take an old film for a song', async () => {
    // The beginning of an MPEG film, and somewhere in it something that looks like an MP3.
    const mp3 = new Uint8Array(await kept('chapters.mp3').arrayBuffer());
    expect(await lookAt(new File([Uint8Array.from([0, 0, 1, 0xba]), mp3], 'old.mpg'))).toBe(null);
  });
});
