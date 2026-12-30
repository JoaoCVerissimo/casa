import encodeQR, { type ErrorCorrection } from 'qr';
import decodeQR from 'qr/decode.js';

/**
 * QR codes: the squares and what they mean. Nothing in here needs a browser. How to write a Wi-Fi into one is what
 * phones agree on: https://github.com/zxing/zxing/wiki/Barcode-Contents#wi-fi-network-config-android-ios-11
 */

/** Dark or light, row by row, without the white frame around it. */
export type Squares = boolean[][];
/** How much of it may get lost before nobody can read it any more. */
export type Guard = ErrorCorrection;
/** It needs this much white all around, in squares, or a phone does not see where it begins. */
export const FRAME = 4;

/** The squares for some words, or null if there are too many of them. */
export function squares(text: string, guard: Guard): Squares | null {
  try {
    // It never draws one without a frame, so that one comes off again.
    return encodeQR(text, 'raw', { ecc: guard, border: 1 }).slice(1, -1).map((row) => row.slice(1, -1));
  } catch (why) {
    if (why instanceof Error && /capacity/i.test(why.message)) return null;
    throw why;
  }
}

/** One path for all of the dark ones, a stretch at a time. */
export const path = (code: Squares): string =>
  code.map((row, y) => [...row.map(Number).join('').matchAll(/1+/g)].map((m) => `M${m.index + FRAME} ${y + FRAME}h${m[0].length}v1h-${m[0].length}z`).join('')).join('');

/** A drawing that can be printed at any size. */
export function drawing(code: Squares): string {
  const n = code.length + FRAME * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${n * 10}" height="${n * 10}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${path(code)}"/></svg>\n`;
}

/** As pixels, with the same number of them for every square. */
export function pixels(code: Squares, each: number): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const width = (code.length + FRAME * 2) * each;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  code.forEach((row, y) => row.forEach((dark, x) => {
    if (!dark) return;
    for (let i = 0; i < each; i++) {
      const at = (((y + FRAME) * each + i) * width + (x + FRAME) * each) * 4;
      for (let k = 0; k < each; k++) data.fill(0, at + k * 4, at + k * 4 + 3);
    }
  }));
  return { width, height: width, data };
}

/** What a picture says, if there is a code in it. */
export function reads({ width, height, data }: { width: number; height: number; data: Uint8ClampedArray }): string | null {
  // It cannot do anything with less than this.
  if (width < 21 || height < 21) return null;
  try {
    return decodeQR({ width, height, data }, { effort: 3, timeLimit: 800 });
  } catch {
    return null;
  }
}

export interface Wifi {
  name: string;
  /** Empty if there is none. */
  password: string;
  hidden: boolean;
}
const guarded = (text: string) => text.replace(/[\\;,:"]/g, '\\$&');
export const wifi = ({ name, password, hidden }: Wifi): string => `WIFI:T:${password ? 'WPA' : 'nopass'};S:${guarded(name)};${password ? `P:${guarded(password)};` : ''}${hidden ? 'H:true;' : ''};`;

export type Said = { kind: 'link'; to: string; host: string } | ({ kind: 'wifi' } & Wifi) | { kind: 'text' };
/** What it is about. The parts of a Wi-Fi may come in any order. */
export function about(text: string): Said {
  if (/^wifi:/i.test(text)) {
    const parts = new Map([...text.slice(5).matchAll(/([A-Z]):((?:\\.|[^\\;])*);/gi)].map(([, k, v]) => [k!.toUpperCase(), v!.replace(/\\(.)/g, '$1')]));
    const name = parts.get('S');
    if (name) return { kind: 'wifi', name, password: /^nopass$/i.test(parts.get('T') ?? '') ? '' : (parts.get('P') ?? ''), hidden: parts.get('H')?.toLowerCase() === 'true' };
  }
  // Only the kind that leads to a page. Others could make the browser do something.
  if (/^https?:\/\/\S+$/i.test(text) && URL.canParse(text)) {
    const { href, hostname } = new URL(text);
    return { kind: 'link', to: href, host: hostname };
  }
  return { kind: 'text' };
}
