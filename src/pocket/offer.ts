/**
 * Some browsers can make an app out of the house, with an icon of its own. They say so once, early on, and would like to
 * put up a sign about it. Nobody gets any signs in here. The offer waits next to the key, see `sheet.ts`.
 */
interface Offer extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let made: Offer | null = null;
const ears = new Set<() => void>();
const change = (to: Offer | null) => {
  made = to;
  for (const ear of ears) ear();
};
/** Whether this is the app already. */
export const alone = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export const offer = {
  get there(): boolean {
    return !!made;
  },
  /** The browser asks once more, and then there is an app or not. It only ever asks once. */
  async take(): Promise<boolean> {
    const it = made;
    if (!it) return false;
    const { outcome } = await it.prompt();
    change(null);
    return outcome === 'accepted';
  },
  /** Somebody wants to know when that changes. */
  hear: (ear: () => void): unknown => ears.add(ear),
};

/** Listens from the beginning on, and has the house come along with the app. */
export function begin(): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    change(e as Offer);
  });
  const settle = () => void import('./app').then((it) => it.settle()).catch(() => undefined);
  addEventListener('appinstalled', settle);
  // Not right away. Whoever has just come in wants to see something first.
  if (alone()) setTimeout(settle, 6000);
}
