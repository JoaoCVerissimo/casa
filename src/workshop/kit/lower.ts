import { sized, taller, type Find } from './xray';

/** Whether a JPEG goes on below its edge. The browser has to draw it to find out. */
export async function lower(b: Uint8Array): Promise<Find | null> {
  const it = taller(b);
  if (!it) return null;
  let all: ImageBitmap;
  try {
    all = await createImageBitmap(new Blob([it.data], { type: 'image/jpeg' }));
  } catch {
    return null;
  }
  // The last block may end below the edge. What is in there is nothing to talk about.
  const top = Math.ceil(it.height / 32) * 32;
  const [wide, rows] = [all.width, all.height - top];
  const w = Math.min(240, wide);
  if (rows < 1) return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: rows });
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(all, 0, top, wide, rows, 0, 0, w, rows);
  all.close();
  const { data } = g.getImageData(0, 0, w, rows);
  // After the last block there may be a few bits left over, and they draw one more, all the way to the left.
  const skip = Math.ceil((16 * w) / wide) + 1;
  // Where there is nothing, everything has the same colour, down to the last corner.
  const none = data.subarray(-4);
  const drawn = (y: number) => data.subarray((y * w + skip) * 4, (y + 1) * w * 4).some((v, i) => Math.abs(v - none[i & 3]!) > 12);
  let last = rows - 1;
  while (last >= 0 && !drawn(last)) last--;
  // The colours of the last row run into the one or two after it.
  if (last < 8) return null;
  const height = top + last + 1;
  return { where: 'below', kind: 'jpeg', data: sized(b, height), how: String(height - it.height) };
}
