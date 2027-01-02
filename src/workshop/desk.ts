import { Desks, type Desk as Any, type Hand as Reader } from '../casa/desk';
import { h, type Kid } from '../casa/dom';
import { catching } from '../casa/drops';
import type { News } from './things';
import type { ToolId } from './tools';

/** What a tool gets when somebody picks it up. */
export type Desk<N = unknown> = Any<N>;

/** What a tool may want to know afterwards. */
export interface Hand extends Reader {
  /** Files were dropped somewhere on the page, or pasted. */
  take?(files: File[]): void;
  /** Files came along from another tool, if that means something else. */
  bring?(files: File[]): void;
}

/** What the tools do. Each is only sent for when somebody picks it up. */
const desks = new Desks<News, Hand>(
  {
    random: () => import('./tools/random'),
    pdf: () => import('./tools/pdf'),
    crop: () => import('./tools/crop'),
    convert: () => import('./tools/convert'),
    metadata: () => import('./tools/metadata'),
    hide: () => import('./tools/hide'),
    xray: () => import('./tools/xray'),
    lock: () => import('./tools/lock'),
    cut: () => import('./tools/cut'),
    pages: () => import('./tools/pages'),
    qr: () => import('./tools/qr'),
    sign: () => import('./tools/sign'),
    slim: () => import('./tools/slim'),
    post: () => import('./tools/post'),
    trunk: () => import('./tools/trunk'),
    drawer: () => import('./tools/drawer'),
    recorder: () => import('./tools/recorder'),
    scan: () => import('./tools/scan'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-tool="${id}"]`)!,
  'This tool did not arrive. Are you online? ',
);
export const { putDown, listen } = desks;

/** What somebody has with them on the way to another tool. */
const carried = new Map<ToolId, File[]>();

/** A link to another tool, which gets the same files when it is there. */
export const carry = (to: ToolId, files: File[], text: Kid): HTMLAnchorElement =>
  h('a', {
    href: document.querySelector<HTMLAnchorElement>(`[data-to="workshop/${to}"]`)!.href,
    onclick: (e: MouseEvent) => {
      // In another tab there would be nobody to take them.
      if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) carried.set(to, files);
    },
  }, text);

export async function pickUp(id: ToolId): Promise<void> {
  await desks.pickUp(id);
  const files = carried.get(id);
  if (!files || desks.current !== id) return;
  carried.delete(id);
  (desks.hand?.bring ?? desks.hand?.take)?.(files);
}

catching(() => desks.hand?.take);
