import type { News } from './things';
import type { ToolId } from './tools';

/** What a tool gets when somebody picks it up. */
export interface Desk<N = unknown> {
  /** The free part of its sheet of paper. */
  body: HTMLElement;
  /** Something the thing on the bench may react to. True if it is there, and going to move. */
  tell(news: N): boolean;
}

/** What a tool may want to know afterwards. */
export interface Hand {
  /** Somebody is here, or has left. */
  here?(on: boolean): void;
  /** Files were dropped somewhere on the page, or pasted. */
  take?(files: File[]): void;
}

type Load<N> = () => Promise<{ mount(desk: Desk<N>): Hand | void }>;

/** What the tools do. Each is only sent for when somebody picks it up. */
const load: { [K in ToolId]: Load<News[K]> } = {
  gold: () => import('./tools/gold'),
  bitcoin: () => import('./tools/bitcoin'),
  cycles: () => import('./tools/cycles'),
  random: () => import('./tools/random'),
  pdf: () => import('./tools/pdf'),
  crop: () => import('./tools/crop'),
  convert: () => import('./tools/convert'),
  metadata: () => import('./tools/metadata'),
  hide: () => import('./tools/hide'),
  lock: () => import('./tools/lock'),
};

interface Bench {
  root: HTMLElement;
  coming?: Promise<void>;
  hand?: Hand;
  /** Somebody holds it right now. */
  held?: boolean;
  /** What was said before the thing was there to hear it. */
  said: unknown[];
  hear?: (news: unknown) => boolean;
}

const benches = new Map<ToolId, Bench>();
let current: ToolId | null = null;

function bench(id: ToolId): Bench {
  let it = benches.get(id);
  if (!it) benches.set(id, (it = { root: document.querySelector<HTMLElement>(`[data-tool="${id}"]`)!, said: [] }));
  return it;
}

/** Somebody picks a tool up. */
export async function pickUp(id: ToolId): Promise<void> {
  current = id;
  const it = bench(id);
  const body = it.root.querySelector<HTMLElement>('.body')!;
  it.coming ??= (load[id] as Load<unknown>)().then(({ mount }) => {
    body.replaceChildren();
    const tell = (news: unknown) => {
      if (it.hear) return it.hear(news);
      it.said.push(news);
      return false;
    };
    it.hand = mount({ body, tell }) ?? {};
  });
  try {
    await it.coming;
    if (current !== id || it.held) return;
    it.held = true;
    it.hand?.here?.(true);
  } catch (e) {
    console.error(e);
    it.coming = undefined;
    body.replaceChildren('This tool did not arrive. Are you online? ');
    const again = document.createElement('button');
    again.className = 'key';
    again.textContent = 'Try again';
    again.onclick = () => void pickUp(id);
    body.append(again);
  }
}

/** And puts it back on the bench. Whatever was on its sheet stays there. */
export function putDown(id: ToolId): void {
  if (current === id) current = null;
  const it = bench(id);
  if (it.held) it.hand?.here?.(false);
  it.held = false;
}

/** The thing on the bench wants to know what its tool has to say. */
export function listen(id: ToolId, hear: (news: unknown) => boolean): void {
  const it = bench(id);
  it.hear = hear;
  for (const news of it.said.splice(0)) hear(news);
}

/* Files can be dropped anywhere, not only on the box that says so. ---------------------------- */

const files = (data: DataTransfer | null): File[] => [...(data?.files ?? [])];
const carries = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
let depth = 0;
const over = (on: boolean) => {
  if (!on) depth = 0;
  document.documentElement.classList.toggle('dropping', on && !!current && !!bench(current).hand?.take);
};

addEventListener('dragenter', (e) => {
  if (!carries(e)) return;
  depth++;
  over(true);
});
addEventListener('dragleave', (e) => {
  if (carries(e) && --depth <= 0) over(false);
});
addEventListener('dragover', (e) => {
  // Without this the browser would leave the house and open the file.
  if (carries(e)) e.preventDefault();
});
addEventListener('drop', (e) => {
  if (!carries(e)) return;
  e.preventDefault();
  over(false);
  if (current) bench(current).hand?.take?.(files(e.dataTransfer));
});
addEventListener('paste', (e) => {
  const got = files(e.clipboardData);
  const take = current && bench(current).hand?.take;
  if (!got.length || !take) return;
  e.preventDefault();
  take(got);
});
