import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

/** The door in `public/favicon.svg`, so many pixels wide, for browsers that cannot draw it themselves. */
export const icon = async (size: number, back?: string): Promise<Buffer> => {
  const picture = sharp(await readFile('public/favicon.svg'), { density: (72 * size) / 32 }).resize(size, size);
  return (back ? picture.flatten({ background: back }) : picture).png().toBuffer();
};

/**
 * The same door for a phone that cuts icons into whatever shape it likes: a circle, a drop, a square with soft corners.
 * Only the middle is safe from that, so the door is smaller, stands on a floor, and its light falls onto it.
 */
export async function shaped(size: number): Promise<Buffer> {
  const door = (await readFile('public/favicon.svg', 'utf8')).match(/<path d="M4 32[^]+(?=<\/g>)/)?.[0];
  if (!door) throw new Error('There is no door in the icon any more.');
  const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
    <path d="M0 0h32v32H0z" fill="#3b2415"/><path d="M0 23h32v9H0z" fill="#2a180d"/><path d="M13.800 23h6.200l5.500 9H11.500z" fill="#ffd479" opacity=".32"/>
    <g transform="translate(6.400 4) scale(.6 .59375)">${door}</g></svg>`;
  return sharp(Buffer.from(picture)).png().toBuffer();
}

/** Several pictures in one file, the way Windows has always kept them: a list of what is in it, and then the pictures. */
export function ico(pictures: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pictures.length, 4);
  let at = head.length;
  pictures.forEach(({ size, data }, i) => {
    const line = 6 + 16 * i;
    head.writeUInt8(size, line);
    head.writeUInt8(size, line + 1);
    head.writeUInt16LE(1, line + 4);
    head.writeUInt16LE(32, line + 6);
    head.writeUInt32LE(data.length, line + 8);
    head.writeUInt32LE(at, line + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...pictures.map((p) => p.data)]);
}
