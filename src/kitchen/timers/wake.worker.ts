/** Wakes somebody up at a certain time. Browsers let a page sleep that nobody looks at, but not what runs next to it. */
let it = 0;
addEventListener('message', ({ data }: MessageEvent<number | null>) => {
  clearTimeout(it);
  if (data !== null) it = setTimeout(() => postMessage(0), Math.max(0, data)) as unknown as number;
});
