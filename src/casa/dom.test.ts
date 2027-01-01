import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lettersFor, rise, swiped } from './dom';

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

describe('a finger that swipes', () => {
  /** What comes of a finger going from the middle to somewhere else. */
  const swipe = (dx: number, dy: number, { pointerType = 'touch', isPrimary = true, on = null as string | null, ends = 'pointerup' } = {}) => {
    const [page, turned] = [new EventTarget(), [] as number[]];
    swiped(page as HTMLElement, (way) => turned.push(way));
    const e = (type: string, clientX: number, clientY: number) => {
      const it = Object.assign(new Event(type), { pointerType, isPrimary, clientX, clientY });
      Object.defineProperty(it, 'target', { value: { closest: () => on } });
      page.dispatchEvent(it);
    };
    e('pointerdown', 200, 300);
    e(ends, 200 + dx, 300 + dy);
    e('pointerup', 200 + dx, 300 + dy);
    return turned;
  };

  it('turns one page, on or back', () => {
    expect(swipe(-120, 10)).toEqual([1]);
    expect(swipe(120, -10)).toEqual([-1]);
  });
  it('turns nothing if it only taps, or scrolls', () => {
    expect(swipe(-20, 0)).toEqual([]);
    expect(swipe(-90, 70)).toEqual([]);
    expect(swipe(0, 300)).toEqual([]);
  });
  it('turns nothing if it is a mouse, the second finger, or on a button', () => {
    expect(swipe(-120, 0, { pointerType: 'mouse' })).toEqual([]);
    expect(swipe(-120, 0, { isPrimary: false })).toEqual([]);
    expect(swipe(-120, 0, { on: 'a button' })).toEqual([]);
  });
  it('turns nothing if the browser takes the finger for something else', () => {
    expect(swipe(-120, 0, { ends: 'pointercancel' })).toEqual([]);
  });
});

describe('the letters somebody draws with', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('come without a space, because that is in every file of a font', () => {
    const asked: string[] = [];
    vi.stubGlobal('document', { fonts: { load: async (_: string, text?: string) => asked.push(text ?? 'nothing') } });
    void lettersFor('20px Besley', 'Doctor Who\nRon Grainer');
    void lettersFor('20px Besley');
    void lettersFor('20px Besley', '  ');
    expect(asked).toEqual(['DoctorWhoRonGrainer', 'A', 'A']);
  });

  it('are fetched here and nowhere else', () => {
    const src = new URL('../', import.meta.url);
    const all = readdirSync(src, { recursive: true }).map(String).filter((file) => /\.(ts|astro)$/.test(file) && !file.endsWith('.test.ts'));
    expect(all.length).toBeGreaterThan(200);
    expect(all.filter((file) => readFileSync(new URL(file, src), 'utf8').includes('fonts.load('))).toEqual(['casa/dom.ts']);
  });
});
