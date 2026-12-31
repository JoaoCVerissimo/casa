/** Breaks a text into lines, and leaves out what there is no room for. */
export function wrapped(g: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, wide: number, most: number): string[] {
  const all: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (g.measureText(longer).width <= wide) line = longer;
    else {
      if (line) all.push(line);
      line = word;
    }
  }
  all.push(line);
  if (all.length <= most) return all;
  let last = all[most - 1]!;
  while (g.measureText(`${last}…`).width > wide) last = last.replace(/\s*\S+$/, '');
  return [...all.slice(0, most - 1), `${last.replace(/[,.;:]$/, '')}…`];
}
