import { comeIn, knock } from './knock';

/** What a sheet of paper gets when somebody wants to read it. */
export interface Desk<N = unknown> {
  /** The free part of it. */
  body: HTMLElement;
  /** Something the thing it belongs to may react to. True if it is there, and going to move. */
  tell(news: N): boolean;
}

/** What it may want to know afterwards. */
export interface Hand {
  /** Somebody is here, or has left. */
  here?(on: boolean): void;
}

/** Loads what goes onto a sheet. */
export type Load<N, H extends Hand> = () => Promise<{ mount(desk: Desk<N>): H | void }>;

interface Bench<H> {
  root: HTMLElement;
  coming?: Promise<void>;
  hand?: H;
  /** Somebody is reading it right now. */
  held?: boolean;
  /** What was said before anything was there to hear it. */
  said: unknown[];
  hear?: (news: unknown) => boolean;
}

/** Sheets of paper that do something. Each is only sent for when somebody goes there, and none of them needs the room around it. */
export class Desks<News extends object, H extends Hand = Hand> {
  /** The one somebody is looking at. */
  current: keyof News | null = null;
  private benches = new Map<keyof News, Bench<H>>();

  constructor(
    private load: { [K in keyof News]: Load<News[K], H> },
    private find: (id: keyof News) => HTMLElement,
    private sorry: string,
  ) {}

  private bench(id: keyof News): Bench<H> {
    let it = this.benches.get(id);
    if (!it) this.benches.set(id, (it = { root: this.find(id), said: [] }));
    return it;
  }

  get hand(): H | undefined {
    return this.current === null ? undefined : this.bench(this.current).hand;
  }

  /** Somebody goes there, or tries it `again`. */
  pickUp = async (id: keyof News, again = false): Promise<void> => {
    this.current = id;
    const it = this.bench(id);
    const body = it.root.querySelector<HTMLElement>('.body')!;
    it.coming ??= (this.load[id] as Load<unknown, H>)().then(({ mount }) => {
      body.replaceChildren();
      const tell = (news: unknown) => {
        if (it.hear) return it.hear(news);
        // Without a room nobody ever listens. Then only the latest is worth keeping.
        it.said = [...it.said.slice(-40), news];
        return false;
      };
      it.hand = mount({ body, tell }) ?? ({} as H);
    });
    try {
      await it.coming;
      if (this.current !== id || it.held) return;
      it.held = true;
      it.hand?.here?.(true);
    } catch (e) {
      console.error(e);
      it.coming = undefined;
      const house = await knock();
      // That may have taken a while, and by now somebody has come back to it.
      if (it.coming) return;
      // Within one visit, Safari never asks twice for the same script. So whoever has tried it again comes in again, if they are still here.
      if (again && house === 'same' && this.current === id) return comeIn();
      // Otherwise it is up to them. Whatever else is going on in the house ends when they leave it.
      const key = document.createElement('button');
      key.className = 'key';
      key.textContent = house === 'new' ? 'Come in again' : 'Try again';
      key.onclick = () => void (house === 'new' ? comeIn() : this.pickUp(id, true));
      body.replaceChildren(house === 'new' ? 'The house has been rebuilt since you came in, and this is only in the new one. ' : this.sorry, key);
    }
  };

  /** And leaves again. Whatever was on the sheet stays there. */
  putDown = (id: keyof News): void => {
    if (this.current === id) this.current = null;
    const it = this.bench(id);
    if (it.held) it.hand?.here?.(false);
    it.held = false;
  };

  /** The thing it belongs to wants to know what the sheet has to say. */
  listen = <K extends keyof News>(id: K, hear: (news: News[K]) => boolean): void => {
    const it = this.bench(id);
    it.hear = hear as (news: unknown) => boolean;
    for (const news of it.said.splice(0)) it.hear(news);
  };
}
