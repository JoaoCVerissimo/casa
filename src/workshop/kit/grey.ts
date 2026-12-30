/**
 * Writes a JPEG with nothing but grey in it. Browsers can only write coloured ones, and a scan of a letter does not
 * need three colours: this one is smaller, and it says the same kind of numbers as the picture it was made from,
 * so that a PDF can go on treating it as grey.
 *
 * All of it is as plain as the format allows, with the tables that its own standard suggests.
 */

/** The order in which the numbers of a block are written down: along the diagonals. */
const ZIG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
/** How coarse every one of them may be, when nobody has asked for better. Row by row. */
const COARSE = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];

/** How many codes there are of every length, and what they mean. */
const FIRST = { many: [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], means: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
const REST = {
  many: [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d],
  means: [
    0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
  ],
};
/** The code for everything, and how long it is. */
function codes({ many, means }: { many: number[]; means: number[] }): { code: Uint16Array; long: Uint8Array } {
  const [code, long] = [new Uint16Array(256), new Uint8Array(256)];
  let [next, k] = [0, 0];
  many.forEach((n, i) => {
    for (let j = 0; j < n; j++) {
      code[means[k]!] = next++;
      long[means[k++]!] = i + 1;
    }
    next <<= 1;
  });
  return { code, long };
}
const [DC, AC] = [codes(FIRST), codes(REST)];

/** How much of every wave there is in eight points, for all of them at once. */
const WAVES = Float32Array.from({ length: 64 }, (_, i) => {
  const [u, x] = [i >> 3, i & 7];
  return (u ? 0.5 : Math.SQRT1_2 / 2) * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
});

/** `quality` goes from 1 to 100, and means the same as everywhere else. */
export function greyJpeg(pixels: Uint8Array | Uint8ClampedArray, wide: number, high: number, quality: number): Uint8Array<ArrayBuffer> {
  const scale = quality < 50 ? 5000 / quality : 200 - 2 * quality;
  const table = COARSE.map((n) => Math.min(255, Math.max(1, Math.floor((n * scale + 50) / 100))));
  const fine = Float32Array.from(table, (n) => 1 / n);

  let out = new Uint8Array(Math.max(1024, (wide * high) >> 2));
  let at = 0;
  const put = (...all: number[]) => {
    for (const b of all) out[at++] = b;
  };
  const segment = (marker: number, all: number[]) => put(0xff, marker, (all.length + 2) >> 8, (all.length + 2) & 255, ...all);
  put(0xff, 0xd8);
  segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  segment(0xdb, [0, ...ZIG.map((i) => table[i]!)]);
  segment(0xc0, [8, high >> 8, high & 255, wide >> 8, wide & 255, 1, 1, 0x11, 0]);
  segment(0xc4, [0x00, ...FIRST.many, ...FIRST.means]);
  segment(0xc4, [0x10, ...REST.many, ...REST.means]);
  segment(0xda, [1, 1, 0, 0, 63, 0]);

  let [held, count] = [0, 0];
  const bits = (value: number, long: number) => {
    held = (held << long) | value;
    count += long;
    while (count >= 8) {
      const b = (held >> (count - 8)) & 255;
      out[at++] = b;
      // This would mean something else, so a zero follows it.
      if (b === 255) out[at++] = 0;
      count -= 8;
    }
    held &= (1 << count) - 1;
  };
  /** A number, after saying how many bits it has. */
  const size = (n: number) => 32 - Math.clz32(Math.abs(n));
  const number = (n: number, long: number) => bits(n < 0 ? n + (1 << long) - 1 : n, long);

  const [rows, block] = [new Float32Array(64), new Float32Array(64)];
  let last = 0;
  for (let y = 0; y < high; y += 8)
    for (let x = 0; x < wide; x += 8) {
      if (at + 1024 > out.length) {
        const more = new Uint8Array(out.length * 2);
        more.set(out);
        out = more;
      }
      // First along the rows, then down the columns. Beyond the edge, the last point goes on.
      for (let j = 0; j < 8; j++) {
        const from = Math.min(high - 1, y + j) * wide;
        for (let u = 0; u < 8; u++) {
          let sum = 0;
          for (let i = 0; i < 8; i++) sum += (pixels[from + Math.min(wide - 1, x + i)]! - 128) * WAVES[u * 8 + i]!;
          rows[j * 8 + u] = sum;
        }
      }
      for (let u = 0; u < 8; u++)
        for (let v = 0; v < 8; v++) {
          let sum = 0;
          for (let j = 0; j < 8; j++) sum += rows[j * 8 + u]! * WAVES[v * 8 + j]!;
          block[v * 8 + u] = sum;
        }
      const first = Math.round(block[0]! * fine[0]!);
      const step = first - last;
      last = first;
      bits(DC.code[size(step)]!, DC.long[size(step)]!);
      if (step) number(step, size(step));
      let none = 0;
      for (let k = 1; k < 64; k++) {
        const n = Math.round(block[ZIG[k]!]! * fine[ZIG[k]!]!);
        if (!n) {
          none++;
          continue;
        }
        for (; none > 15; none -= 16) bits(AC.code[0xf0]!, AC.long[0xf0]!);
        const long = size(n);
        bits(AC.code[(none << 4) | long]!, AC.long[(none << 4) | long]!);
        number(n, long);
        none = 0;
      }
      if (none) bits(AC.code[0]!, AC.long[0]!);
    }
  if (count) bits((1 << (8 - count)) - 1, 8 - count);
  put(0xff, 0xd9);
  return out.slice(0, at);
}
