/** Writes down what sRGB is, the way colour profiles do (ICC 4.3). There is hardly anything in it, so nobody has to download one. */
export function srgb(): Uint8Array<ArrayBuffer> {
  const text = (t: string) => {
    const b = new Uint8Array(28 + t.length * 2);
    const v = new DataView(b.buffer);
    b.set(ascii('mluc'));
    v.setUint32(8, 1);
    v.setUint32(12, 12);
    b.set(ascii('enUS'), 16);
    v.setUint32(20, t.length * 2);
    v.setUint32(24, 28);
    for (let i = 0; i < t.length; i++) v.setUint16(28 + i * 2, t.charCodeAt(i));
    return b;
  };
  const numbers = (kind: string, list: number[], from = 8) => {
    const b = new Uint8Array(from + list.length * 4);
    const v = new DataView(b.buffer);
    b.set(ascii(kind));
    list.forEach((n, i) => v.setInt32(from + i * 4, Math.round(n * 65536)));
    return b;
  };
  const curve = numbers('para', [2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045], 12);
  curve[9] = 3;
  const tags: [string, Uint8Array][] = [
    ['desc', text('sRGB')],
    ['cprt', text('Public domain')],
    ['wtpt', numbers('XYZ ', [0.9642, 1, 0.82491])],
    ['rXYZ', numbers('XYZ ', [0.4360747, 0.2225045, 0.0139322])],
    ['gXYZ', numbers('XYZ ', [0.3850649, 0.7168786, 0.0971045])],
    ['bXYZ', numbers('XYZ ', [0.1430804, 0.0606169, 0.7141733])],
    ['rTRC', curve],
    ['gTRC', curve],
    ['bTRC', curve],
  ];
  const sizes = tags.map(([, d]) => Math.ceil(d.length / 4) * 4);
  const out = new Uint8Array(132 + tags.length * 12 + sizes.reduce((a, b) => a + b, 0));
  const v = new DataView(out.buffer);
  v.setUint32(0, out.length);
  v.setUint32(8, 0x04300000);
  out.set(ascii('mntrRGB XYZ '), 12);
  v.setUint16(24, 2026);
  v.setUint16(26, 1);
  v.setUint16(28, 1);
  out.set(ascii('acsp'), 36);
  [0.9642, 1, 0.82491].forEach((n, i) => v.setInt32(68 + i * 4, Math.round(n * 65536)));
  v.setUint32(128, tags.length);
  let at = 132 + tags.length * 12;
  tags.forEach(([name, d], i) => {
    out.set(ascii(name), 132 + i * 12);
    v.setUint32(136 + i * 12, at);
    v.setUint32(140 + i * 12, d.length);
    out.set(d, at);
    at += sizes[i]!;
  });
  return out;
}

const ascii = (t: string) => Uint8Array.from(t, (c) => c.charCodeAt(0));

/** What a profile calls itself. */
export function profileName(b: Uint8Array): string | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    for (let i = 0; i < v.getUint32(128); i++) {
      const at = 132 + i * 12;
      if (v.getUint32(at) !== 0x64657363) continue;
      const [from, size] = [v.getUint32(at + 4), v.getUint32(at + 8)];
      const kind = String.fromCharCode(...b.subarray(from, from + 4));
      if (kind === 'desc') return new TextDecoder('latin1').decode(b.subarray(from + 12, from + 12 + v.getUint32(from + 8) - 1));
      if (kind !== 'mluc') return null;
      const [long, off] = [v.getUint32(from + 20), v.getUint32(from + 24)];
      return new TextDecoder('utf-16be').decode(b.subarray(from + off, Math.min(from + size, from + off + long))).replace(/\0+$/, '');
    }
  } catch {
    // Cut off somewhere. Then it has no name.
  }
  return null;
}
