import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rise } from './dom';

/** A page that goes up 100 pixels in a tenth of a second, and may be stopped on its way. */
class Page extends EventTarget {
  scrollTop = 400;
  asked: string[] = [];
  private way = 0;
  constructor(private deaf = 0) {
    super();
  }
  scrollTo({ behavior }: { behavior: string }): void {
    this.asked.push(behavior);
    clearInterval(this.way);
    if (behavior === 'auto') this.scrollTop = 0;
    else if (this.asked.length > this.deaf) this.way = setInterval(() => (this.scrollTop = Math.max(0, this.scrollTop - 100)), 100) as unknown as number;
  }
  /** What Firefox does when the page gets shorter. */
  shrink(end: number): void {
    clearInterval(this.way);
    this.scrollTop = Math.min(this.scrollTop, end);
  }
}
const go = (page: Page) => rise(page as unknown as Element);

describe('back up to where a page begins', () => {
  let still = false;
  beforeEach(() => {
    still = false;
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: still }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('asks once, if nothing gets in the way', () => {
    const page = new Page();
    go(page);
    vi.advanceTimersByTime(2500);
    expect(page.scrollTop).toBe(0);
    expect(page.asked).toEqual(['smooth']);
  });
  it('arrives even if the page gets shorter on the way, and the browser forgets the rest', () => {
    const page = new Page();
    go(page);
    page.shrink(174.15);
    vi.advanceTimersByTime(2500);
    expect(page.scrollTop).toBe(0);
    expect(page.asked).toEqual(['smooth', 'smooth']);
  });
  it('arrives in one jump if a browser does not listen any more', () => {
    const page = new Page(Infinity);
    go(page);
    page.shrink(174.15);
    vi.advanceTimersByTime(2500);
    expect(page.scrollTop).toBe(0);
    expect(page.asked.at(-1)).toBe('auto');
  });
  it('leaves whoever scrolls by themselves alone', () => {
    for (const how of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      const page = new Page();
      go(page);
      page.shrink(174.15);
      page.dispatchEvent(new Event(how));
      vi.advanceTimersByTime(2500);
      expect(page.scrollTop, how).toBe(174.15);
    }
  });
  it('is there at once for whoever does not want things to move', () => {
    still = true;
    const page = new Page();
    go(page);
    expect(page.scrollTop).toBe(0);
    expect(page.asked).toEqual(['auto']);
  });
});
