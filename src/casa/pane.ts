const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;

/**
 * A piece of the room that can be bigger than the window.
 *
 * The browser does the scrolling, so it feels like scrolling does everywhere. But what moves is
 * moved by hand, in the same frame as the camera, so that buttons stay exactly on top of the things
 * they belong to in the picture behind them.
 */
export class Pane {
  private scroll: HTMLElement;
  private span: HTMLElement;
  private wall: HTMLElement;
  /** Where the wall starts, in pixels from the top left. */
  left = 0;
  top = 0;

  constructor(root: HTMLElement, private moved: () => void) {
    this.scroll = $('.scroll', root);
    this.span = $('.span', root);
    this.wall = $('.wall', root);
    this.scroll.addEventListener('scroll', () => this.follow(), { passive: true });
  }

  /** How far it has been scrolled. */
  get x(): number {
    return this.scroll.scrollLeft;
  }
  get y(): number {
    return this.scroll.scrollTop;
  }

  size(width: number, height: number, left = 0, top = 0): void {
    this.span.style.width = `${width}px`;
    this.span.style.height = `${height}px`;
    this.left = left;
    this.top = top;
    this.follow();
  }

  to(x: number, y: number): void {
    this.scroll.scrollLeft = x;
    this.scroll.scrollTop = y;
    this.follow();
  }

  private follow(): void {
    this.wall.style.transform = `translate(${this.left - this.x}px, ${this.top - this.y}px)`;
    this.moved();
  }
}
