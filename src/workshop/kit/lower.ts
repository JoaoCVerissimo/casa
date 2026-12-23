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
  let last = -1;
  for (let y = 0; y < rows; y++) {
    let [low, high] = [255, 0];
    for (let i = (y * w + skip) * 4 + 1; i < (y + 1) * w * 4; i += 4) [low, high] = [Math.min(low, data[i]!), Math.max(high, data[i]!)];
    // Where there is nothing, all of a row has the same colour.
    if (high - low > 12) last = y;
  }
  if (last < 8) return null;
  const height = top + last + 1;
  return { where: 'below', kind: 'jpeg', data: sized(b, height), how: String(height - it.height) };
}
