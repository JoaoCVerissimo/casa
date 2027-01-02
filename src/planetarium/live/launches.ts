import { ask, type Kept, sparing } from '../../lib/ask';
import { shortened } from '../../lib/written';

/** What flies next, and what has just flown. The Launch Library of The Space Devs knows, and answers fifteen times an hour. */
const HOST = 'https://ll.thespacedevs.com/2.3.0/launches/';

export type Status = 'go' | 'open' | 'hold' | 'flying' | 'worked' | 'partly' | 'failed';
export interface Booster {
  name: string;
  /** The how manieth flight this is for it. */
  flight?: number;
  /** Whether it came back, once somebody knows. Nothing at all if nobody wanted it to. */
  back?: boolean | null;
  where?: string;
}
export interface Launch {
  id: string;
  /** What flies, with what, and whose that is. */
  name: string;
  rocket: string;
  who: string;
  /** The same in a few letters, if it is a long name. */
  letters: string;
  /** Who else has a hand in it, in a few letters: "NASA". */
  also: string[];
  /** When, in milliseconds, and how well anybody knows that. */
  net: number;
  sure: 'time' | 'day' | 'later';
  status: Status;
  /** What it is good for, in a word and in a few sentences, and where it goes. */
  kind?: string;
  what?: string;
  orbit?: string;
  pad: string;
  place: string;
  lat: number;
  lon: number;
  boosters: Booster[];
  /** What happens when, in seconds before and after it lifts off. */
  steps: [name: string, at: number, what: string][];
  /** A film of it on YouTube, and whether it is their own. */
  film?: { id: string; own: boolean };
  /** Their own film, if it is somewhere else. */
  link?: string;
  live: boolean;
  /** The year and the number it gets once it is up there. Satellites have the same one. */
  number?: string;
}

/* What they answer, as far as anybody here needs it. */
interface Named {
  name?: string;
  abbrev?: string;
}
export interface Theirs {
  id: string;
  name: string;
  net: string;
  net_precision?: Named | null;
  status?: { id?: number } | null;
  launch_designator?: string | null;
  launch_service_provider?: Named | null;
  rocket?: {
    configuration?: { name?: string; full_name?: string } | null;
    launcher_stage?: { launcher?: { serial_number?: string | null } | null; launcher_flight_number?: number | null; landing?: { attempt?: boolean | null; success?: boolean | null; landing_location?: Named | null } | null }[] | null;
  } | null;
  mission?: { name?: string; type?: string; description?: string | null; orbit?: Named | null; agencies?: Named[] | null } | null;
  pad?: { name?: string; latitude?: number | string | null; longitude?: number | string | null; location?: Named | null } | null;
  webcast_live?: boolean | null;
  timeline?: { type?: { abbrev?: string; description?: string } | null; relative_time?: string | null }[] | null;
  vid_urls?: { priority?: number | null; url?: string | null; type?: Named | null }[] | null;
}

const STATUS: Record<number, Status> = { 1: 'go', 2: 'open', 3: 'worked', 4: 'failed', 5: 'hold', 6: 'flying', 7: 'partly', 8: 'open', 9: 'worked' };

/** How long that is, in seconds. They write "-PT1H2M3S" for an hour, two minutes and three seconds before. */
export function span(text: string): number {
  const found = /^(-)?P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/.exec(text);
  if (!found) return NaN;
  const [, minus, d = 0, h = 0, m = 0, s = 0] = found;
  return (minus ? -1 : 1) * (+d * 86400 + +h * 3600 + +m * 60 + +s) + 0;
}

/** What something is called that nobody wants to talk about. */
export const SECRET = 'Nobody says what it is';

/** The name of a film on YouTube, from its address. */
const filmIn = (url: string): string | undefined => /^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#]|$)/.exec(url)?.[1];

/** Rockets have a name for engineers and one for everybody else. */
const plain = (name: string): string => name.replace(/ Block \d+$/, '').replace(/^Starship V\d.*$/, 'Starship').trim();

export function tidy(l: Theirs): Launch {
  const [, after] = l.name.split(' | ');
  const time = l.net_precision?.abbrev ?? 'SEC';
  const { mission: m, pad: p } = l;
  const films = [...(l.vid_urls ?? [])].filter((v) => v.url?.startsWith('https://')).sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  const own = films.filter((v) => v.type?.name === 'Official Webcast');
  // Somebody who sends the official one again, on a channel of their own, does not get any help from here.
  const others = films.filter((v) => v.type?.name === 'Unofficial Webcast');
  const [mine, other] = [own, others].map((all) => all.map((v) => filmIn(v.url!)).filter((id) => !!id).at(-1));
  const elsewhere = own.find((v) => !filmIn(v.url!))?.url;
  const known = (text?: string | null) => (text && !/^(unknown|n\/a|(details )?tb[da])\b/i.test(text) ? text : undefined);
  return {
    id: l.id,
    name: m?.name && !/^unknown/i.test(m.name) ? m.name : (known(after) ?? SECRET),
    rocket: plain(l.rocket?.configuration?.name ?? l.name.split(' | ')[0]!),
    who: l.launch_service_provider?.name ?? '',
    letters: (l.launch_service_provider?.name ?? '').length > 28 ? l.launch_service_provider!.abbrev || l.launch_service_provider!.name! : (l.launch_service_provider?.name ?? ''),
    also: (m?.agencies ?? []).map((a) => a.abbrev ?? '').filter(Boolean),
    net: Date.parse(l.net),
    sure: ['SEC', 'MIN', 'HR'].includes(time) ? 'time' : ['AM', 'PM', 'DAY'].includes(time) ? 'day' : 'later',
    status: STATUS[l.status?.id ?? 2] ?? 'open',
    ...(known(m?.type) && { kind: m!.type! }),
    ...(known(m?.description) && { what: shortened(m!.description!.replace(/\s+/g, ' ').trim(), 480) }),
    ...(known(m?.orbit?.name) && { orbit: m!.orbit!.name! }),
    pad: known(p?.name) ?? '',
    place: p?.location?.name ?? '',
    lat: Number(p?.latitude ?? NaN),
    lon: Number(p?.longitude ?? NaN),
    boosters: (l.rocket?.launcher_stage ?? []).map((s) => ({
      name: known(s.launcher?.serial_number) ?? '',
      ...(s.launcher_flight_number && { flight: s.launcher_flight_number }),
      ...(s.landing?.attempt && { back: s.landing.success ?? null, ...(s.landing.landing_location?.name && { where: s.landing.landing_location.name }) }),
    })),
    steps: (l.timeline ?? []).map((t): [string, number, string] => [t.type?.abbrev ?? '', span(t.relative_time ?? ''), t.type?.description ?? '']).filter(([name, at]) => name && Number.isFinite(at)).sort((a, b) => a[1] - b[1]),
    ...((mine ?? other) && { film: { id: (mine ?? other)!, own: !!mine } }),
    ...(elsewhere && { link: elsewhere }),
    live: !!l.webcast_live,
    ...(l.launch_designator && { number: l.launch_designator }),
  };
}

const list = (which: string, name: string, minutes: number | ((all: Launch[]) => number)): Promise<Kept<Launch[]>> =>
  sparing(`launches ${name} 2`, minutes, async () => (await ask<{ results: Theirs[] }>(HOST + which, 20)).results.map(tidy));

/**
 * For how many minutes an answer about the next ones is good. Around a start that is not long, or nobody in here would
 * notice that somebody holds the countdown. Whoever shows them looks every five minutes, so it has to be a bit less than
 * that, or every other look would find the old answer. That makes twelve questions in an hour, and the library allows fifteen.
 */
export const good = (all: readonly Launch[], now: number): number =>
  all.some(({ net, sure }) => sure === 'time' && net - now < 30 * 60_000 && now - net < 15 * 60_000) ? 4 : 20;

/** The next dozen. */
export const coming = (): Promise<Kept<Launch[]>> => list('upcoming/?limit=12&mode=detailed', 'coming', (all) => good(all, Date.now()));
/** The last ten. */
export const flown = (): Promise<Kept<Launch[]>> => list('previous/?limit=10&mode=detailed', 'flown', 45);

/** As much as it takes to find out which of them has taken up what, see `whose.ts`. */
export type Flight = Pick<Launch, 'id' | 'name' | 'net' | 'status' | 'lat' | 'lon' | 'number'>;
export const flight = ({ id, name, net, status, lat, lon, number }: Launch): Flight => ({ id, name, net, status, lat, lon, ...(number && { number }) });
/** The last forty, and that is a good month of them. Without boosters and films, because nobody looks at those here, and it is a long answer anyway. */
export const lately = (): Promise<Kept<Flight[]>> =>
  sparing('launches lately 1', 6 * 60, async () => (await ask<{ results: Theirs[] }>(`${HOST}previous/?limit=40&mode=normal`, 20)).results.map((l) => flight(tidy(l))));

/** When somebody in here first heard that a countdown had been stopped, and for which start that was. */
const stopped = new Map<string, { net: number; at: number }>();
/**
 * What its clock says, in seconds: less than nothing before it lifts off. A clock that is on hold stands still. If its time
 * has passed by then, nobody in here knows where it has stopped, and then there is none. Neither is there without a time.
 */
export function counted({ id, net, sure, status }: Launch, now: number): number | null {
  if (sure !== 'time') return null;
  if (status !== 'hold') {
    stopped.delete(id);
    return (now - net) / 1000;
  }
  let it = stopped.get(id);
  if (it?.net !== net) stopped.set(id, (it = { net, at: now }));
  return it.at < net ? (it.at - net) / 1000 : null;
}

/** Whether its time has passed, and nobody has written down yet how it went. That can take them a day or two. */
export const quiet = ({ net, sure, status }: Launch, now: number): boolean =>
  (status === 'go' || status === 'open') && sure !== 'later' && net + (sure === 'day' ? 86_400_000 : 10 * 60_000) < now;

/**
 * What is still to come. The library calls some of them "upcoming" that have landed an hour ago. Those are on the other
 * list, and so is what nobody has said a word about for hours. Only the one that somebody is `watching` stays, so that they
 * get to see how it ends.
 */
export function ahead(all: readonly Launch[], now: number, watching?: string): Launch[] {
  const since = now - 3 * 3_600_000;
  return all.filter((l) => {
    if (l.id === watching && l.net > since) return true;
    if (['worked', 'partly', 'failed'].includes(l.status)) return false;
    // One that is held back keeps its old time until somebody finds a new one.
    return (l.net > since || ['hold', 'open'].includes(l.status)) && !quiet(l, since);
  });
}

/** The one that everybody waits for: the next one with a time, or one that has only just left. */
export function next(all: readonly Launch[], now: number): Launch | undefined {
  return all.filter((l) => l.sure === 'time' && l.net > now - 10 * 60_000 && (l.net > now || l.status !== 'hold')).sort((a, b) => a.net - b.net)[0];
}
