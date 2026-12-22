export type State = 'waiting' | 'mining' | 'sealed' | 'broken' | 'forged';

/** Where the camera looks: a height on the tower, where that lands on screen, and how close. */
export interface Pose {
  focus: number;
  x: number;
  y: number;
  scale: number;
}

const PITCH = (22 * Math.PI) / 180;
const REST = -34;
export const RISE = Math.cos(PITCH);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const blend = (a: Pose, b: Pose, t: number): Pose => ({
  focus: mix(a.focus, b.focus, t),
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  scale: a.scale * (b.scale / a.scale) ** t,
});

/** The stack of boxes on the right. Plain CSS 3D, so the lettering stays sharp and real. */
export class Tower {
  target: Pose;
  private pose: Pose;
  private yaw = REST;
  private spin = 0;
  private held: number | null = null;
  private letGo = 0;
  private readonly world: HTMLElement;
  private readonly tower: HTMLElement;
  private readonly blocks: HTMLElement[];
  private readonly digits: HTMLElement[];
  private dragged = 0;

  constructor(
    root: HTMLElement,
    private readonly still: boolean,
    start: Pose,
    private readonly wake: () => void,
    onPick: (block: number) => void,
  ) {
    this.world = root.querySelector('.world')!;
    this.tower = root.querySelector('.tower')!;
    this.blocks = [...root.querySelectorAll<HTMLElement>('.block')];
    this.digits = this.blocks.map((b) => b.querySelector<HTMLElement>('[data-digits]')!);
    this.pose = this.target = start;

    this.tower.addEventListener('pointerdown', (e) => {
      this.held = e.clientX;
      this.dragged = 0;
      this.tower.setPointerCapture(e.pointerId);
    });
    this.tower.addEventListener('pointermove', (e) => {
      if (this.held === null) return;
      const by = e.clientX - this.held;
      this.held = e.clientX;
      this.dragged += Math.abs(by);
      this.yaw += by * 0.4;
      this.spin = by * 0.4;
      this.wake();
    });
    const drop = (e: PointerEvent) => {
      if (this.held === null) return;
      this.held = null;
      this.letGo = performance.now();
      this.wake();
      if (e.type === 'pointerup' && this.dragged < 5) {
        const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.block');
        if (under) onPick(Number(under.dataset.block));
      }
    };
    this.tower.addEventListener('pointerup', drop);
    this.tower.addEventListener('pointercancel', drop);
  }

  state(i: number): State {
    return this.blocks[i]!.dataset.state as State;
  }

  set(i: number, state: State): void {
    const block = this.blocks[i]!;
    const was = block.dataset.state;
    if (was === state) return;
    block.dataset.state = state;
    block.classList.remove('waiting', 'mining', 'sealed', 'broken', 'forged');
    block.classList.add(state);
    if (was === 'mining' && !this.still) this.thud(i);
  }

  /** Only the block that was tampered with is cracked. The rest are just resting on nothing. */
  crack(i: number, on: boolean): void {
    this.blocks[i]!.classList.toggle('cracked', on);
  }

  /** Which way a loose block has slipped. Comes from its hash, so the same edit always looks the same. */
  slip(i: number, hash: Uint8Array): void {
    const at = (n: number, range: number) => ((hash[n]! - 127.5) / 127.5) * range;
    const turn = at(3, 20) + Math.sign(at(3, 1)) * 7;
    const s = this.blocks[i]!.style;
    s.setProperty('--turn', `${turn.toFixed(1)}deg`);
    s.setProperty('--dx', `${at(7, 34).toFixed(1)}px`);
    s.setProperty('--dz', `${at(11, 34).toFixed(1)}px`);
  }

  show(i: number, hash: string, zeros: number): void {
    const lead = document.createElement('b');
    lead.textContent = hash.slice(0, zeros);
    this.digits[i]!.replaceChildren(lead, hash.slice(zeros));
  }

  private thud(i: number): void {
    setTimeout(() => {
      this.tower.animate(
        [{ scale: '1 1' }, { scale: `1.012 ${1 - 0.05 / (1 + i * 0.35)}`, easing: 'ease-out' }, { scale: '1 1.006' }, { scale: '1 1' }],
        { duration: 420 },
      );
    }, 190);
  }

  /** Moves things one frame along. Returns whether there is more to do. */
  frame(dt: number, now: number): boolean {
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 7);
    const { pose, target } = this;
    this.pose = blend(pose, target, ease);

    if (this.held === null) {
      this.yaw += this.spin;
      this.spin *= Math.exp(-dt * 3.2);
      // Left alone for a moment, it turns back round to face you.
      if (now - this.letGo > 1800) {
        const off = ((((this.yaw - REST + 180) % 360) + 360) % 360) - 180;
        this.yaw = REST + off * Math.exp(-dt * 4);
      }
    } else {
      this.spin *= Math.exp(-dt * 12);
    }

    const { focus, x, y, scale } = this.pose;
    const ground = y + focus * RISE * scale;
    this.world.style.transform = `translate3d(${x.toFixed(2)}px, ${ground.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    this.tower.style.transform = `rotateX(${-(PITCH * 180) / Math.PI}deg) rotateY(${this.yaw.toFixed(2)}deg)`;

    const far = Math.abs(focus - target.focus) * scale + Math.abs(x - target.x) + Math.abs(y - target.y);
    const settled = far < 0.3 && Math.abs(scale / target.scale - 1) < 0.0005;
    return !settled || this.held !== null || Math.abs(this.spin) > 0.02 || Math.abs(this.yaw - REST) > 0.05;
  }
}
