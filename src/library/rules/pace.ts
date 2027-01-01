import type { Casa } from '../../casa/casa';
import { copier, fill, h, key } from '../../casa/dom';
import { browserOf, graphicsOf, linesOf, strollOf, textOf, verdict, type Leg, type Machine } from './stroll';

/** Where the walk leads: next door, then into a room two doors away, and back here. */
const WAY = [['', 'the library'], ['gym', 'the gym'], ['games', 'the games room'], ['rules', 'the house rules']] as const;
/** How long somebody stands still in between, in milliseconds. */
const REST = 500;

const frame = () => new Promise<number>(requestAnimationFrame);

/** How long the screen takes from one picture to the next while nothing else is going on. The one in the middle of a few. */
async function beat(): Promise<number> {
  const took: number[] = [];
  let before = await frame();
  for (let i = 0; i < 31; i++) {
    const t = await frame();
    took.push(t - before);
    before = t;
  }
  return took.sort((a, b) => a - b)[15]!;
}

/** One way, picture by picture. */
async function leg(casa: Casa, to: string, name: string): Promise<Leg> {
  const took: number[] = [];
  const from = performance.now();
  let [before, waited, set] = [0, 0, false];
  void casa.go(to, false).then(() => (set = true));
  while (!set || casa.flying) {
    const t = await frame();
    if (!casa.flying) continue;
    if (before) took.push(t - before);
    else waited = Math.max(0, t - from);
    before = t;
  }
  return { to: name, took, waited };
}

/** What the browser knows about itself, and about how the house came to be here. */
function machine(casa: Casa): Machine {
  const gl = casa.renderer.getContext();
  const plain = String(gl.getParameter(gl.RENDERER));
  // Some browsers say what it is right away. The others want to be asked in another way.
  const more = /^WebKit/.test(plain) && gl.getExtension('WEBGL_debug_renderer_info');
  const open = performance.getEntriesByName('open')[0]?.startTime ?? null;
  const files = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')] as PerformanceResourceTiming[];
  return {
    open: open === null ? null : open / 1000,
    // Older browsers know how long something took, but not how large it was.
    sent: 'transferSize' in PerformanceResourceTiming.prototype ? files.filter((it) => it.responseEnd <= (open ?? Infinity)).reduce((sum, it) => sum + it.transferSize, 0) : null,
    wide: innerWidth,
    high: innerHeight,
    dots: devicePixelRatio,
    drawn: casa.renderer.domElement.width / innerWidth,
    halved: casa.halved,
    graphics: graphicsOf(more ? String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL)) : plain),
    browser: browserOf(navigator.userAgent),
  };
}

/** Takes somebody through the house and back here, and counts the pictures on the way. True once there is something to tell. */
async function walk(casa: Casa): Promise<{ legs: Leg[]; beat: number } | null> {
  let missed = document.hidden;
  const away = () => void (missed ||= document.hidden);
  document.addEventListener('visibilitychange', away);
  try {
    const legs: Leg[] = [];
    const shows = await beat();
    let at = casa.heading;
    for (const [to, name] of WAY) {
      // The house may have found out on the way that it is too slow for this. Then there is only the way back.
      if (casa.blinks && to !== WAY.at(-1)![0]) continue;
      if (legs.length) await new Promise((go) => setTimeout(go, REST));
      // Somebody would rather go somewhere else.
      if (casa.heading !== at) return null;
      legs.push(await leg(casa, (at = to), name));
      if (casa.heading !== at) return null;
    }
    // A browser that nobody looks at shows nothing.
    return missed ? null : { legs, beat: shows };
  } finally {
    document.removeEventListener('visibilitychange', away);
  }
}

/** The button has been pressed. Everything there is to say about it goes into the two elements next to it. */
export async function pace(casa: Casa, says: HTMLElement, out: HTMLElement): Promise<void> {
  // Whoever has their eyes closed has nothing to count. But everything else is still worth knowing.
  const shut = casa.blinks && !casa.slow;
  const seen = casa.blinks ? { legs: [], beat: 0 } : await walk(casa);
  if (!seen) return void (says.textContent = 'Something came in between, so that does not count.');
  const it = strollOf(seen);
  says.textContent = shut ? 'You walk with your eyes closed, so there were no pictures to count.' : verdict(it, casa.slow);
  const lines = linesOf(machine(casa), it);
  const text = () => textOf(lines, new Date());
  fill(out,
    h('table', { class: 'facts' }, h('tbody', null, lines.map(([what, much]) => h('tr', null, h('th', { scope: 'row' }, what), h('td', null, much))))),
    h('div', { class: 'row' }, copier(text, 'Copy all of it'), 'share' in navigator && key('Send it', () => void navigator.share({ text: text() }).catch(() => undefined), true)));
}
