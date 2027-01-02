/** Keeps the screen on for as long as somebody looks at it without touching it. */
export class Awake {
  private lock: WakeLockSentinel | null = null;
  private wanted = false;

  /** Whether this browser can do that at all. */
  static get possible(): boolean {
    return 'wakeLock' in navigator;
  }

  constructor() {
    // Whoever looks at something else for a moment gets it back. The browser has let go of it by then.
    document.addEventListener('visibilitychange', () => !document.hidden && this.wanted && void this.ask());
  }

  set on(is: boolean) {
    this.wanted = is;
    if (is) void this.ask();
    else void this.lock?.release().catch(() => undefined);
  }

  private async ask(): Promise<void> {
    if (this.lock && !this.lock.released) return;
    try {
      this.lock = await navigator.wakeLock.request('screen');
      if (!this.wanted) await this.lock.release();
    } catch {
      // Too old for that, or the battery is nearly empty.
    }
  }
}
