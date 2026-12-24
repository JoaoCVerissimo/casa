import { Equator, Illumination, JupiterMoons, MakeTime, RotationAxis } from 'astronomy-engine';
import { plain } from '../../lib/numbers';
import { coin } from '../words';
import { BODY, type Ground, observer, type Wanderer, type Xyz } from './heaven';
import { axes, darkSide, MOON, MoonPicture, seenBy, shadow } from './moon';
import { covered } from './tonight';

/**
 * What a small telescope shows at some moment. All of it is where it should be: the moons of Jupiter, the rings of
 * Saturn, and which part of Venus gets any light. Each of them is turned so that its own north is up.
 */

const AU = 149_597_870.7;
const NORTH: Xyz = [0, 0, 1];
/** Half as wide as each of them is, in kilometres, and as high. */
const SIZES: Record<Wanderer, [wide: number, high: number]> = {
  sun: [695_700, 695_700], moon: [MOON, MOON], mercury: [2440, 2440], venus: [6052, 6052], mars: [3396, 3376],
  jupiter: [71_492, 66_854], saturn: [60_268, 54_364], uranus: [25_559, 24_973], neptune: [24_764, 24_341],
};

export interface View {
  /** As wide as it looks, in seconds of arc. */
  across: number;
  /** How much of it is lit, from 0 to 1. */
  lit: number;
  /** Where the light comes from: to the right, up, and towards us. */
  light: Xyz;
  /** How far its north pole leans towards us, from -1 to 1, and which way that is in the sky, from the north by the east. In radians. */
  lean: number;
  angle: number;
}
const flat = ({ x, y, z }: { x: number; y: number; z: number }): Xyz => [x, y, z];
const unit = (a: Xyz): Xyz => a.map((v) => v / Math.hypot(...a)) as Xyz;

export function view(id: Exclude<Wanderer, 'sun'>, ms: number, ground: Ground): View {
  const t = MakeTime(new Date(ms));
  const { vec, dist } = Equator(BODY[id], t, observer(ground), false, true);
  const way = unit(flat(vec));
  const { phase_fraction: lit, hc } = Illumination(BODY[id], t);
  const north = flat(RotationAxis(BODY[id], t).north);
  const [x, y, lean] = seenBy(axes(way, NORTH), north);
  return { across: (2 * SIZES[id][0]) / (dist * AU) / (Math.PI / 648_000), lit, light: seenBy(axes(way, north), unit(flat(hc)).map((v) => -v) as Xyz), lean, angle: Math.atan2(-x, y) };
}

export const MOONS = ['io', 'europa', 'ganymede', 'callisto'] as const;
export interface Moonlet {
  id: (typeof MOONS)[number];
  /** How far from the middle of Jupiter, along its equator and towards its north. One is half as wide as Jupiter. */
  x: number;
  y: number;
  /** In front of it, behind it, or in its shadow, where nobody sees it either. */
  is: 'beside' | 'before' | 'behind' | 'dark';
}
export function moonsOfJupiter(ms: number): Moonlet[] {
  const t = MakeTime(new Date(ms));
  const { gc, hc, geo_dist: far } = Illumination(BODY.jupiter, t);
  const some = axes(unit(flat(gc)), flat(RotationAxis(BODY.jupiter, t).north));
  const away = unit(flat(hc));
  const [wide, high] = SIZES.jupiter;
  // What gets here now has set out more than half an hour ago.
  const them = JupiterMoons(t.AddDays((-far * 499.005) / 86_400));
  return MOONS.map((id) => {
    const p = flat(them[id]).map((v) => (v * AU) / wide) as Xyz;
    const [x, y, near] = seenBy(some, p);
    const over = Math.hypot(x, (y * wide) / high) < 1;
    const along = p[0] * away[0] + p[1] * away[1] + p[2] * away[2];
    const off = Math.hypot(...p.map((v, i) => v - along * away[i]!));
    return { id, x, y, is: over ? (near > 0 ? 'before' : 'behind') : along > 0 && off < 1 ? 'dark' : 'beside' };
  });
}

/** Where the moon is in front of the sun: from its middle, to the right and up, and how large it is. One is half as wide as the sun. */
export function before(ms: number, ground: Ground): { x: number; y: number; r: number } | null {
  const [t, eye] = [MakeTime(new Date(ms)), observer(ground)];
  const [sun, moon] = [BODY.sun, BODY.moon].map((b) => Equator(b, t, eye, false, true)) as [ReturnType<typeof Equator>, ReturnType<typeof Equator>];
  const [R, r] = [695_700 / (sun.dist * AU), MOON / (moon.dist * AU)];
  const [x, y, near] = seenBy(axes(unit(flat(sun.vec)), NORTH), unit(flat(moon.vec)));
  return near > 0 || Math.hypot(x, y) > R + r ? null : { x: x / R, y: y / R, r: r / R };
}

const NAMES: Record<Moonlet['id'], string> = { io: 'Io', europa: 'Europa', ganymede: 'Ganymede', callisto: 'Callisto' };
const list = (all: string[]): string => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);

type Draw = CanvasRenderingContext2D;
let moon: MoonPicture | undefined;

/** A ball with a bit less light towards its edge, and none where the sun does not get to. */
function ball(g: Draw, r: number, flatter: number, light: Xyz, tones: readonly [middle: string, edge: string], more?: () => void): void {
  g.save();
  g.scale(1, flatter);
  const paint = g.createRadialGradient(0, 0, 0, 0, 0, r);
  paint.addColorStop(0, tones[0]);
  paint.addColorStop(0.6, tones[0]);
  paint.addColorStop(1, tones[1]);
  g.fillStyle = paint;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.clip();
  more?.();
  g.restore();
  g.save();
  g.scale(1, flatter);
  darkSide(g, r + 0.6, light);
  g.fillStyle = 'rgb(9 14 27 / .96)';
  g.fill();
  g.restore();
}
/** Draws it, and says in words what there is to see. Nothing if a telescope would not show any more than that. */
export function look(g: Draw, wide: number, high: number, id: Wanderer, ms: number, ground: Ground): string | null {
  g.clearRect(0, 0, wide, high);
  g.save();
  g.translate(wide / 2, high / 2);
  const says = draw(g, wide, high, id, ms, ground);
  g.restore();
  return says;
}
function draw(g: Draw, wide: number, high: number, id: Wanderer, ms: number, ground: Ground): string | null {
  if (id === 'sun') {
    const it = before(ms, ground);
    if (!it) return null;
    const r = high * 0.36;
    ball(g, r, 1, [0, 0, 1], ['#fff3cf', '#f0b04a']);
    g.fillStyle = '#0b1220';
    g.beginPath();
    g.arc(it.x * r, -it.y * r, it.r * r, 0, Math.PI * 2);
    g.fill();
    return `The moon covers ${plain(covered(ms, ground) * 100, 0)} % of it. Never look at that without a filter that is made for it.`;
  }
  const it = view(id, ms, ground);
  const [w, h] = SIZES[id];
  if (id === 'moon') {
    moon ??= new MoonPicture(320);
    const r = high * 0.44;
    const { vec, dist } = Equator(BODY.moon, MakeTime(new Date(ms)), observer(ground), false, true);
    const { hc } = Illumination(BODY.moon, MakeTime(new Date(ms)));
    const dark = shadow(ms);
    moon.draw([vec.x / dist, vec.y / dist, vec.z / dist], flat(RotationAxis(BODY.moon, MakeTime(new Date(ms))).north), unit(flat(hc)).map((v) => -v) as Xyz, dark);
    g.drawImage(moon.canvas, -r, -r, r * 2, r * 2);
    const says = !dark ? `${plain(it.lit * 100, 0)} % of it is lit.` : Math.hypot(...dark.off) + MOON < dark.wide ? 'It is in the shadow of the earth. What light there still is has come through our air.' : 'The shadow of the earth covers a part of it.';
    return `${says} From here, it looks ${coin(it.across)}.`;
  }
  const small = `From here, it looks ${coin(it.across)}.`;
  if (id === 'jupiter') {
    // As far out as Callisto ever gets, and a bit of dark on both sides.
    const r = wide / 2 / 28.4;
    const them = moonsOfJupiter(ms);
    const dot = (m: Moonlet) => {
      const size = Math.max(1.1, r * (m.id === 'ganymede' ? 0.2 : m.id === 'callisto' ? 0.17 : 0.16));
      g.fillStyle = m.id === 'callisto' ? '#c9c2b4' : m.id === 'io' ? '#ffeab8' : '#fbf4e4';
      g.beginPath();
      g.arc(m.x * r, -m.y * r, size, 0, Math.PI * 2);
      g.fill();
    };
    for (const m of them) if (m.is === 'beside') dot(m);
    ball(g, r, h / w, it.light, ['#f3e3c4', '#c9a87a'], () => {
      for (const [y, thick, tone] of [[0.22, 0.17, 'rgb(150 92 54 / .62)'], [-0.2, 0.2, 'rgb(142 84 50 / .66)'], [0.62, 0.1, 'rgb(150 104 70 / .36)'], [-0.6, 0.12, 'rgb(150 104 70 / .36)']] as const) {
        g.fillStyle = tone;
        g.fillRect(-r, -(y + thick / 2) * r, r * 2, thick * r);
      }
    });
    for (const m of them) if (m.is === 'before') dot(m);
    const row = [...them.filter((m) => m.is === 'beside').map((m) => [m.x, NAMES[m.id]] as const), [0, 'Jupiter'] as const].sort((a, b) => a[0] - b[0]).map(([, name]) => name);
    const rest = [['before', 'in front of it'], ['behind', 'behind it'], ['dark', 'in its shadow']].flatMap(([is, where]) => {
      const some = them.filter((m) => m.is === is).map((m) => NAMES[m.id]);
      return some.length ? `${list(some)} ${some.length > 1 ? 'are' : 'is'} ${where}` : [];
    });
    return `${row.length > 1 ? `From left to right: ${list(row)}.` : ''} ${rest.length ? `${list(rest)}. ` : ''}${small.replace('it looks', 'Jupiter looks')}`.trim();
  }
  if (id === 'saturn') {
    const r = high * 0.21;
    // How far the rings are open, and which side of them we see.
    const { lean } = it;
    const half = (from: number) => {
      for (const [inner, outer, tone] of [[1.24, 1.52, 'rgb(150 134 108 / .4)'], [1.53, 1.95, '#e8d6ac'], [2.03, 2.27, '#c2ad84']] as const) {
        const [a, b] = [inner * r, outer * r];
        g.fillStyle = tone;
        g.beginPath();
        g.ellipse(0, 0, b, Math.max(0.5, b * Math.abs(lean)), 0, from, from + Math.PI);
        g.ellipse(0, 0, a, Math.max(0.1, a * Math.abs(lean)), 0, from + Math.PI, from, true);
        g.closePath();
        g.fill();
      }
    };
    // The far half goes behind it.
    half(lean > 0 ? Math.PI : 0);
    ball(g, r, h / w, it.light, ['#f0dcae', '#bf9b62'], () => {
      for (const [y, thick] of [[0.24, 0.16], [-0.24, 0.16], [0.7, 0.16]] as const) {
        g.fillStyle = 'rgb(170 126 74 / .3)';
        g.fillRect(-r, -(y + thick / 2) * r, r * 2, thick * r);
      }
    });
    half(lean > 0 ? 0 : Math.PI);
    const deg = (Math.asin(Math.abs(lean)) * 180) / Math.PI;
    return `${deg < 2.5 ? 'We see the rings right from the side, so there is hardly anything left of them.' : `The rings lean ${plain(deg, 0)} degrees. They are never further open than 27.`} ${small.replace('it looks', 'Saturn looks')}`;
  }
  // The others grow and shrink while they get closer and move away again, so each of them has a scale of its own.
  const r = (it.across / 2) * (high / { venus: 74, mercury: 17, mars: 32, uranus: 13, neptune: 10 }[id]);
  const tones = { venus: ['#fbf6e6', '#e2d3a8'], mercury: ['#d5c8b6', '#9d8f7c'], mars: ['#e2945a', '#a9552b'], uranus: ['#bfe3e3', '#7fb4ba'], neptune: ['#8fb0ee', '#5474bd'] } as const;
  ball(g, r, h / w, it.light, tones[id], () => {
    if (id !== 'mars') return;
    // The end that leans towards us has ice on it.
    g.fillStyle = 'rgb(255 250 240 / .85)';
    g.beginPath();
    g.ellipse(0, -Math.sign(it.lean) * r * Math.sqrt(1 - it.lean ** 2), r * 0.3, r * 0.1, 0, 0, Math.PI * 2);
    g.fill();
  });
  const lit = id === 'venus' || id === 'mercury' ? `${plain(it.lit * 100, 0)} % of it is lit, like a small moon. ` : id === 'uranus' || id === 'neptune' ? 'A small disc, and not a dot like the stars. ' : '';
  return lit + small;
}
