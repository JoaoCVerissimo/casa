import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

/** The door in `public/favicon.svg`, so many pixels wide, for browsers that cannot draw it themselves. */
export const icon = async (size: number, back?: string): Promise<Buffer> => {
  const picture = sharp(await readFile('public/favicon.svg'), { density: (72 * size) / 32 }).resize(size, size);
  return (back ? picture.flatten({ background: back }) : picture).png().toBuffer();
};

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
