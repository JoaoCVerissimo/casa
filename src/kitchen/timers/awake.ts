/** Keeps the screen on while somebody cooks, because nobody wants to touch it with dough on their fingers. */

const whom = new Set<string>();
let lock: WakeLockSentinel | undefined;

async function look(): Promise<void> {
  if (!whom.size) {
    void lock?.release().catch(() => undefined);
    lock = undefined;
    return;
  }
  if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    if (!whom.size) void look();
  } catch {
    // Too old for that, or the battery is nearly empty.
  }
}
/** Somebody wants it to stay on, or does not any more. It goes off again once nobody does. */
export function awake(who: string, on: boolean): void {
  if (on) whom.add(who);
  else whom.delete(who);
  void look();
}
/** Whether this browser can do that at all. */
export const canStay = (): boolean => 'wakeLock' in navigator;
// Browsers let go of it as soon as somebody looks at something else.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => void look());
