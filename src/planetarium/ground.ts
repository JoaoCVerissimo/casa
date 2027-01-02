import { field, fill, h } from '../casa/dom';
import { keep } from '../casa/keep';
import { dated } from '../lib/written';
import { type Ground, LISBON } from './sky/heaven';

/** Somewhere to look at the sky from, and what the clocks say there. */
export interface Spot extends Ground {
  name: string;
  zone?: string;
}
export const SPOTS: Spot[] = [
  { name: 'Lisbon', ...LISBON, zone: 'Europe/Lisbon' },
  { name: 'Porto', lat: 41.1496, lon: -8.611, zone: 'Europe/Lisbon' },
  { name: 'Faro', lat: 37.0194, lon: -7.9304, zone: 'Europe/Lisbon' },
  { name: 'Funchal', lat: 32.6669, lon: -16.9241, zone: 'Atlantic/Madeira' },
  { name: 'Ponta Delgada', lat: 37.7412, lon: -25.6756, zone: 'Atlantic/Azores' },
  { name: 'Reykjavik', lat: 64.1466, lon: -21.9426, zone: 'Atlantic/Reykjavik' },
  { name: 'London', lat: 51.5074, lon: -0.1278, zone: 'Europe/London' },
  { name: 'Paris', lat: 48.8566, lon: 2.3522, zone: 'Europe/Paris' },
  { name: 'Berlin', lat: 52.52, lon: 13.405, zone: 'Europe/Berlin' },
  { name: 'New York', lat: 40.7128, lon: -74.006, zone: 'America/New_York' },
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194, zone: 'America/Los_Angeles' },
  { name: 'São Paulo', lat: -23.5505, lon: -46.6333, zone: 'America/Sao_Paulo' },
  { name: 'Quito, on the equator', lat: -0.1807, lon: -78.4678, zone: 'America/Guayaquil' },
  { name: 'Cape Town', lat: -33.9249, lon: 18.4241, zone: 'Africa/Johannesburg' },
  { name: 'Nairobi', lat: -1.2921, lon: 36.8219, zone: 'Africa/Nairobi' },
  { name: 'Dubai', lat: 25.2048, lon: 55.2708, zone: 'Asia/Dubai' },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198, zone: 'Asia/Singapore' },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503, zone: 'Asia/Tokyo' },
  { name: 'Sydney', lat: -33.8688, lon: 151.2093, zone: 'Australia/Sydney' },
  { name: 'The South Pole', lat: -89.99, lon: 0, zone: 'Pacific/Auckland' },
];
export const HERE = 'Where I am';

const my = keep('ground', { name: 'Lisbon', lat: NaN as number | null, lon: NaN as number | null }, 'planetarium');
const own = (): Spot | null => (typeof my.lat === 'number' && typeof my.lon === 'number' ? { name: HERE, lat: my.lat, lon: my.lon } : null);
let on: Spot = (my.name === HERE ? own() : SPOTS.find((s) => s.name === my.name)) ?? SPOTS[0]!;
/** Where somebody wants to look from. */
export const spot = (): Spot => on;
const ears = new Set<(it: Spot) => void>();
export const onSpot = (hear: (it: Spot) => void): void => void ears.add(hear);
function go(to: Spot): void {
  on = to;
  my.name = to.name;
  for (const hear of ears) hear(to);
}

/** In a sentence: "over Lisbon", "over the South Pole", "over where you are". */
export const named = ({ name }: Spot): string => (name === HERE ? 'where you are' : name.replace(/^The /, 'the ').replace(/,.*/, ''));

/** What the clocks say there. */
export const local = (ms: number, how: Intl.DateTimeFormatOptions): string => dated(ms, on.zone ? { ...how, timeZone: on.zone } : how);

/** Goes to where somebody is. The browser asks them first. False if it would rather not say. */
export const goHere = (): Promise<boolean> => new Promise((done) => {
  if (!navigator.geolocation) return done(false);
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      // A tenth of a degree is plenty, so that is all that gets kept.
      [my.lat, my.lon] = [Math.round(coords.latitude * 10) / 10, Math.round(coords.longitude * 10) / 10];
      go(own()!);
      done(true);
    },
    () => done(false),
    { maximumAge: 3_600_000, timeout: 20_000 },
  );
});

/** Lets somebody pick a place. The one they are at stays on their own computer. */
export function picker(label = 'Looking up from'): HTMLElement {
  const list = h('select', { onchange: () => void pick(list.value) });
  const says = h('small', { role: 'status', hidden: true });
  const names = () => {
    fill(list, [...SPOTS.map((s) => s.name), HERE].map((n) => h('option', { value: n }, n)));
    list.value = on.name;
  };
  const say = (text: string) => {
    says.textContent = text;
    says.hidden = !text;
  };
  async function pick(name: string): Promise<void> {
    say('');
    if (name !== HERE) return go(SPOTS.find((s) => s.name === name)!);
    say('Your browser asks you first. Nobody else gets to know.');
    const may = await goHere();
    say(may ? '' : 'Your browser would rather not say. Here is the list again.');
    if (!may) list.value = on.name;
  }
  names();
  onSpot(names);
  return h('div', null, field(label, list), says);
}

