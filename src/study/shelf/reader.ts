import { swiped } from '../../casa/dom';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;
const copy = (el: Node) => [...el.childNodes].map((n) => n.cloneNode(true));

interface Shelf {
  /** Called when a volume leaves the shelf, and with null once it is back. */
  out(volume: number | null): void;
  /** The number of the one so many places further along. */
  next(volume: number, by: number): number;
  /** Brings its place into view. */
  show(volume: number): void;
}

/** The book you take from the shelf: it comes out by its spine, turns, and opens. */
export class Reader {
  busy = false;
  /** Somebody wants to put it back, but it has not stopped moving yet. */
  private enough = false;
  /** So many volumes further along is where somebody wants to go, but the same goes for that. */
  private more = 0;
  /** Counts how often it has been put away, so that nothing goes on moving a book that is back on the shelf. */
  private times = 0;
  private out: number | null = null;
  private tome: HTMLElement;
  private cover: HTMLElement;
  private leaf: HTMLElement;

  constructor(private box: HTMLDialogElement, private slots: HTMLElement[], private still: boolean, private shelf: Shelf) {
    this.tome = $('.tome', box);
    this.cover = $('.cover', box);
    this.leaf = $('.leaf', box);
    for (const b of box.querySelectorAll<HTMLElement>('[data-go]')) {
      b.addEventListener('click', () => void (Number(b.dataset.go) ? this.turn(Number(b.dataset.go)) : this.putBack()));
    }
    box.addEventListener('cancel', (e) => {
      e.preventDefault();
      void this.putBack();
    });
    // Whoever presses Escape twice does not want to watch. The browser closes it then, whatever anybody else says.
    box.addEventListener('close', () => this.close());
    box.addEventListener('click', (e) => {
      const at = e.target as HTMLElement;
      if (at === box || at.classList.contains('desk')) void this.putBack();
    });
    swiped(box, (way) => void this.turn(way));
    box.addEventListener('keydown', (e) => {
      // Whoever holds the key down goes from one to the next, and stops when they let go of it.
      if (e.repeat && this.busy) return;
      if (e.key === 'ArrowRight') void this.turn(1);
      if (e.key === 'ArrowLeft') void this.turn(-1);
    });
  }

  /** Copies a volume's own words into the book in front of you. */
  private print(slot: HTMLElement): void {
    const article = $('article', slot);
    const { tome, cover, leaf } = this;
    for (const k of ['--c', '--k']) tome.style.setProperty(k, slot.style.getPropertyValue(k));
    leaf.replaceChildren(...copy(article));
    $('h3', leaf).id = 'open-title';
    leaf.scrollTop = 0;
    $('.heading', cover).textContent = $('h3', article).textContent;
    $('.stamp', cover).textContent = slot.dataset.from!.slice(0, 4);
    $('.backbone span', tome).textContent = $('.spine', slot).textContent;
    $('.number', cover).replaceChildren(...copy($('.figure', article)));
    // The stretch of the top shelf this volume covers, in miniature.
    const bars = (slot.dataset.bars ?? '').split(' ').filter(Boolean);
    $('.slice', cover).replaceChildren(
      ...(bars.length > 2 ? bars : []).map((h) => {
        const bar = document.createElement('i');
        bar.style.height = `${h}%`;
        return bar;
      }),
    );
    history.replaceState(null, '', `${location.pathname}${location.search}#${slot.id}`);
  }

  private async play(el: HTMLElement, frames: Keyframe[], duration: number, easing = 'cubic-bezier(.4,0,.2,1)') {
    await el.animate(frames, { duration: this.still ? 1 : duration, easing, fill: 'forwards' }).finished;
  }

  /** Where the closed book has to be so that its spine sits exactly in its place on the shelf. */
  private shelved(slot: HTMLElement): { rest: string; lifted: string } {
    const { tome } = this;
    const r = $('.spine', slot).getBoundingClientRect();
    const height = tome.offsetHeight;
    const scale = r.height / height;
    tome.style.setProperty('--t', `${r.width / scale}px`);
    const x = r.right - innerWidth / 2;
    const y = r.top + r.height / 2 - (tome.offsetTop + height / 2);
    const at = (up: number, k: number) => `translate(${x}px, ${y - up}px) scale(${scale * k}) rotateY(90deg)`;
    return { rest: at(0, 1), lifted: at(56, 1.12) };
  }
  private shut = () => `translate(${-this.tome.offsetWidth / 2}px, 0) scale(1) rotateY(0deg)`;
  private open = () => (innerWidth > 860 ? 'translate(0, 0) scale(1) rotateY(0deg)' : this.shut());

  async take(volume: number, fly = true): Promise<void> {
    if (this.busy) return;
    const { times } = this;
    this.busy = true;
    this.out = volume;
    const slot = this.slots[volume]!;
    this.shelf.show(volume);
    this.print(slot);
    this.box.showModal();
    this.box.classList.add('opening');
    if (fly && !this.still) {
      const { rest, lifted } = this.shelved(slot);
      this.cover.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)' }], { duration: 1, fill: 'forwards' });
      this.shelf.out(volume);
      await this.play(this.tome, [{ transform: rest }, { transform: lifted }], 260, 'cubic-bezier(.3,0,.5,1)');
      if (times === this.times) await this.play(this.tome, [{ transform: lifted }, { transform: this.shut() }], 640);
    } else this.shelf.out(volume);
    if (times !== this.times) return;
    this.box.classList.remove('opening');
    await this.spread();
    if (times === this.times) this.lies();
  }

  /** The book lies open. */
  private lies(): void {
    const { enough, more } = this;
    this.busy = false;
    this.more = 0;
    if (enough) void this.putBack();
    else if (more) void this.turn(more);
  }

  private async spread(): Promise<void> {
    await Promise.all([
      this.play(this.cover, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], 620),
      this.play(this.tome, [{ transform: this.shut() }, { transform: this.open() }], 620),
    ]);
  }
  private async fold(): Promise<void> {
    await Promise.all([
      this.play(this.cover, [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], 360),
      this.play(this.tome, [{ transform: this.open() }, { transform: this.shut() }], 360),
    ]);
  }

  async putBack(): Promise<void> {
    if (this.out === null) return;
    this.enough = this.busy;
    if (this.busy) return;
    const { times, out } = this;
    this.busy = true;
    const slot = this.slots[out]!;
    await this.fold();
    if (times !== this.times) return;
    this.box.classList.add('opening');
    if (!this.still) {
      this.shelf.show(out);
      await new Promise(requestAnimationFrame);
      const { rest, lifted } = this.shelved(slot);
      await this.play(this.tome, [{ transform: this.shut() }, { transform: lifted }], 460);
      await this.play(this.tome, [{ transform: lifted }, { transform: rest }], 190, 'cubic-bezier(.5,0,.9,.6)');
    }
    if (times !== this.times) return;
    this.close();
    $('.spine', slot).focus({ preventScroll: true });
  }

  /** Puts the book away without any ceremony. */
  close(): void {
    if (this.out === null) return;
    this.times++;
    this.shelf.out(null);
    this.box.close();
    this.box.classList.remove('opening');
    this.out = null;
    this.busy = this.enough = false;
    this.more = 0;
    // Whoever goes back in the browser is somewhere else already, and what is in the address there is not from here.
    if (location.hash && /\/shelf\/?$/.test(location.pathname)) history.replaceState(null, '', location.pathname + location.search);
  }

  private async turn(by: number): Promise<void> {
    if (this.out === null) return;
    if (this.busy) {
      this.more += by;
      return;
    }
    const { times } = this;
    this.busy = true;
    const next = this.shelf.next(this.out, by);
    await this.fold();
    if (times !== this.times) return;
    this.out = next;
    this.shelf.out(next);
    this.print(this.slots[next]!);
    await this.spread();
    if (times === this.times) this.lies();
  }
}
