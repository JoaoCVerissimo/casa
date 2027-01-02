import { Text, type Answers } from './kit';

/** Everybody the planetarium asks, played by somebody who always says the same. Only the shapes of the answers are real, and the paths of the satellites. */

/** The night all of these answers are about: 24 December 2026, at one in the morning. */
export const NIGHT = '2026-12-24T01:00';
const MINUTE = 60_000;
const DAY = 1440 * MINUTE;

const film = (id: string, by: string) => ({ priority: 1, url: `https://www.youtube.com/watch?v=${id}`, type: { name: by } });
const pads = {
  cape: { name: 'Space Launch Complex 40', latitude: 28.56194, longitude: -80.57736, location: { name: 'Cape Canaveral SFS, FL, USA' } },
  jiuquan: { name: 'Site 95A', latitude: 40.969117, longitude: 100.343333, location: { name: "Jiuquan Satellite Launch Center, People's Republic of China" } },
  wenchang: { name: 'Commercial LC-1', latitude: 19.597275, longitude: 110.930753, location: { name: "Wenchang Space Launch Site, People's Republic of China" } },
  taiyuan: { name: 'Launch Complex 9A', latitude: 38.8583, longitude: 111.5802, location: { name: "Taiyuan Satellite Launch Center, People's Republic of China" } },
  texas: { name: 'Orbital Launch Pad 2', latitude: 25.99677, longitude: -97.15799, location: { name: 'SpaceX Starbase, TX, USA' } },
};
const LEO = { name: 'Low Earth Orbit', abbrev: 'LEO' };
const spacex = { name: 'SpaceX', abbrev: 'SpX' };
const nasa = { name: 'National Aeronautics and Space Administration', abbrev: 'NASA' };

/** The Launch Library, seen from that moment. */
const coming = (now: number): unknown[] => [
  // The library still counts this one as "upcoming", an hour after everybody has seen it fly.
  { id: '00000000-0000-4000-8000-000000000000', name: 'Electron | An Early One', net: now - 74 * MINUTE, net_precision: { abbrev: 'SEC' }, status: { id: 3 }, launch_service_provider: { name: 'Rocket Lab', abbrev: 'RL' }, rocket: { configuration: { name: 'Electron' } }, mission: { name: 'An Early One', type: 'Communications', description: 'It is up there.', orbit: LEO }, pad: pads.cape },
  {
    id: '00000000-0000-4000-8000-000000000001', name: 'Falcon 9 Block 5 | A Telescope', net: now + 83 * MINUTE, net_precision: { abbrev: 'SEC' }, status: { id: 1 }, launch_service_provider: spacex,
    rocket: { configuration: { name: 'Falcon 9 Block 5' }, launcher_stage: [{ launcher: { serial_number: 'B1095' }, launcher_flight_number: 10, landing: { attempt: true, success: null, landing_location: { name: 'A Ship' } } }] },
    mission: { name: 'A Telescope', type: 'Astrophysics', description: 'It looks at the stars. It has never been up there before.', orbit: LEO, agencies: [nasa] }, pad: pads.cape,
    timeline: [{ type: { abbrev: 'Prop Load', description: 'Start of loading' }, relative_time: '-PT35M' }, { type: { abbrev: 'Liftoff', description: '' }, relative_time: 'P0D' }, { type: { abbrev: 'MECO', description: 'The main engines stop' }, relative_time: 'PT2M26S' }],
    vid_urls: [film('film-ofnasa', 'Official Webcast')],
  },
  { id: '00000000-0000-4000-8000-000000000002', name: 'Long March 2C | Unknown Payload', net: now + 2 * DAY, net_precision: { abbrev: 'DAY' }, status: { id: 2 }, launch_service_provider: { name: 'China Aerospace Science and Technology Corporation', abbrev: 'CASC' }, rocket: { configuration: { name: 'Long March 2C' } }, mission: { name: 'Unknown Payload', type: 'Unknown', description: 'Details TBD.', orbit: { name: 'Unknown' }, agencies: [] }, pad: pads.jiuquan },
  { id: '00000000-0000-4000-8000-000000000003', name: 'Starship | Many Satellites', net: now + 9 * DAY, net_precision: { abbrev: 'HR' }, status: { id: 5 }, launch_service_provider: spacex, rocket: { configuration: { name: 'Starship V3' } }, mission: { name: 'Many Satellites', type: 'Communications', description: 'Sixty of them.', orbit: LEO, agencies: [spacex] }, pad: pads.texas },
];
type Done = [name: string, rocket: string, who: { name: string; abbrev: string }, net: string, pad: object, number: string | null, more?: object];
const DONE: Done[] = [
  // Nobody has written down yet how this one went.
  ['A Late One', 'Electron', { name: 'Rocket Lab', abbrev: 'RL' }, '2026-12-23T04:45:00Z', { name: 'Launch Complex 1A', latitude: -39.262833, longitude: 177.864469, location: { name: 'Mahia Peninsula, New Zealand' } }, null, { status: { id: 1 } }],
  // The library takes its satellites for number 291. They are somebody else's.
  ['A Large One', 'Starship V3', spacex, '2026-12-21T21:13:57Z', pads.texas, '2026-291', {
    rocket: { configuration: { name: 'Starship V3' }, launcher_stage: [{ launcher: { serial_number: 'Booster 23' }, launcher_flight_number: 1, landing: { attempt: true, success: true, landing_location: { name: 'The Tower' } } }] },
    vid_urls: [film('film-ofcopy', 'Unofficial Re-stream'), film('film-offans', 'Unofficial Webcast'), { priority: 9, url: 'https://x.com/i/broadcasts/1', type: { name: 'Official Webcast' } }],
  }],
  ['A Small One', 'Kuaizhou 1A', { name: 'ExPace', abbrev: 'ExP' }, '2026-12-21T18:37:00Z', pads.jiuquan, null],
  ['A Dozen', 'Long March 8A', { name: 'China Aerospace Science and Technology Corporation', abbrev: 'CASC' }, '2026-12-21T00:46:00Z', pads.wenchang, '2026-290'],
  ['A Parcel', 'Falcon 9 Block 5', spacex, '2026-12-19T11:18:00Z', pads.cape, '2026-289'],
];
/** One from before those. Only whoever asks for a longer list, without all of the details, gets to hear of it. */
const OLDER: Done = ['An Older One', 'Long March 6A', { name: 'China Aerospace Science and Technology Corporation', abbrev: 'CASC' }, '2026-12-18T17:12:00Z', pads.taiyuan, '2026-288'];
const flown = (long: boolean): unknown[] => (long ? [...DONE, OLDER] : DONE).map(([name, rocket, who, net, pad, number, more], i) => ({
  id: `00000000-0000-4000-8000-00000000010${i}`, name: `${rocket} | ${name}`, net, net_precision: { abbrev: 'SEC' }, status: { id: 3 }, launch_designator: number, launch_service_provider: who, rocket: { configuration: { name: rocket } },
  mission: { name, type: 'Communications', description: `${name} went up.`, orbit: LEO, agencies: [who] }, pad, ...more,
  ...(long && { rocket: { configuration: { name: rocket } }, vid_urls: undefined }),
}));

const HEAD = 'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT';
/** What CelesTrak said on 23 December 2026. */
const PATHS: Record<string, string[]> = {
  stations: [
    'ISS (ZARYA),1998-067A,2026-12-23T12:15:03.526272,15.4996445,.0006747,51.6328,83.0428,159.0065,201.1202,0,U,25544,999,60110,.81399E-4,.4187E-4,0',
    'CSS (TIANHE),2021-035A,2026-12-23T04:02:43.157184,15.59395813,.00053751,41.4694,253.5119,111.1292,249.0121,0,U,48274,999,32268,.97873401E-4,.763E-4,0',
  ],
  hubble: ['HST,1990-037B,2026-12-23T09:42:38.108928,15.32095407,.0001764,28.4679,137.9431,304.8463,55.2075,0,U,20580,999,82650,.17E-3,.5E-4,0'],
  new: [
    'YAOGAN-50 05,2026-288A,2026-12-22T20:38:51.431136,14.08348034,.01127002,141.9765,227.0499,133.8685,227.1407,0,U,101715,999,59,.39442899E-4,.272E-5,0',
    'KUIPER-00736,2026-289A,2026-12-22T16:00:01.999584,15.40836150,.00048991,51.8955,137.5868,187.3064,294.6242,0,U,101717,999,130,-.2519149E-3,-.10898E-3,0',
    'HULIANWANG DIGUI-259,2026-290A,2026-12-22T11:27:09.757728,13.56546104,.00124998,49.9984,45.8145,254.0795,105.8711,0,U,101741,999,20,-.160411E-6,-.134E-5,0',
    'CENTISPACE-7 01,2026-291A,2026-12-22T23:23:41.910432,13.88872233,.00123548,55.0864,322.2524,288.3616,71.6002,0,U,101751,999,17,.13183484E-4,-.127E-5,0',
    'CENTISPACE-7 02,2026-291B,2026-12-22T23:23:41.910432,13.88892142,.00123548,55.0895,322.2524,288.3616,75.6002,0,U,101752,999,17,.13183484E-4,-.127E-5,0',
  ],
};

const STORIES = ['A rocket lands on its tail', 'Somebody finds a planet', 'The space station gets a new kitchen', 'A telescope opens its eye', 'Four people pack their bags', 'A comet comes back', 'A probe says hello'];
/** They look for letters and not for words, so whoever asks for a star gets a Starship as well. */
const TOPIC: Record<string, string[]> = { telescope: ['Another Starship on the tower', 'A galaxy far away', 'A startup has a plan'], spacex: ['Another ship on the tower'], nasa: ['A walk on the Moon'] };

/** All of them, seen from that moment. Every answer is about the same December, but the news and the countdown are always fresh. */
export const space = (at = NIGHT): Answers => {
  const now = Date.parse(at.length > 16 ? at : `${at}:00Z`);
  return {
    'll.thespacedevs.com': ({ pathname, searchParams }) => {
      const at = (all: unknown[]) => ({ results: all.map((l) => ({ ...(l as object), net: new Date((l as { net: number | string }).net).toISOString() })) });
      if (pathname.includes('/upcoming/')) return at(coming(now));
      if (pathname.includes('/previous/')) return at(flown(searchParams.get('mode') === 'normal'));
      return { results: [{ name: 'Somebody Else', agency: { abbrev: 'ESA' }, last_flight: '2026-10-01T10:00:00Z' }, { name: 'Somebody', agency: { abbrev: 'NASA' }, last_flight: '2026-07-14T10:00:00Z' }, { name: 'A Doll', type: { name: 'Non-Human' } }] };
    },
    'celestrak.org': ({ searchParams }) => {
      const group = searchParams.get('CATNR') === '20580' ? 'hubble' : { stations: 'stations', 'last-30-days': 'new' }[searchParams.get('GROUP') ?? ''];
      return group && new Text('text/plain', [HEAD, ...PATHS[group]!].join('\r\n'));
    },
    'api.spaceflightnewsapi.net': ({ searchParams }) => {
      const about = searchParams.get('title_contains_one')?.split(',')[0];
      const all = about ? TOPIC[about]! : STORIES;
      return { results: all.map((title, i) => ({ title, summary: `This is what happened, number ${i + 1}.`, news_site: 'The Daily Orbit', url: `https://example.com/${i + 1}`, published_at: new Date(now - (i * 3 + 1) * 3_600_000).toISOString() })) };
    },
  };
};
/** The same, but some of them do not answer. */
export const silent = (...gone: string[]): Answers => ({ ...space(), ...Object.fromEntries(gone.map((host) => [host, () => null])) });
