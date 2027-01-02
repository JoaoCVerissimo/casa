import type { Craft } from './things/craft';
import type { Planet } from './sky/orbits';

/**
 * Who we have sent out there, and what became of them. Nearly all of the dates are from the notes that JPL keeps for each
 * of them in Horizons (https://ssd.jpl.nasa.gov/horizons/), and so are the paths, see `scripts/refresh-space.mjs`.
 */

/** When, what it is called, how things are from then on, and what there is to say about it. A date can be as short as a year, if nobody knows more. */
export type Stop = readonly [when: string, name: string, then: string, what?: string];
/** What stands in the middle of the table: the sun, the earth, or the earth with the sun always on the left. */
export type World = 'sun' | 'earth' | 'behind';

export interface Mission {
  /** The same as in `live/paths.json`. */
  id: string;
  name: string;
  /** Whose it is, and what took it up there from where. */
  whose: string;
  rocket: string;
  pad: string;
  what: string;
  /** What it looks like, as far as four centimetres allow for it. */
  craft: Craft;
  world?: World;
  stops: readonly Stop[];
  /** When it has arrived. Until then, it is on its way. */
  there?: string;
  /** Whom it stays with, once its own path ends. */
  stays?: Planet;
  /** The same, if that is one of the small ones that have a path of their own. */
  beside?: string;
  /** Where it wants to go, if nobody knows its path for as long as that. */
  aims?: Planet;
  /** When it was over, or will be. */
  end?: string;
  /** It leaves for good, and the table has to show more and more to keep up with it. */
  leaves?: true;
  /** It goes south, so the table shows the other side. */
  south?: true;
  /** The best moment to look at, if now is not one. */
  best?: string;
  /** It goes around in circles, so only so many days of its way are drawn: back, and ahead. */
  trail?: readonly [back: number, ahead: number];
  /** What else there is to know about its path. */
  note?: string;
  page: string;
}

const FLORIDA = 'Kennedy Space Center, Florida';
const CAPE = 'Cape Canaveral, Florida';
const KOUROU = 'Kourou, French Guiana';

export const missions: readonly Mission[] = [
  {
    id: 'clipper',
    name: 'Europa Clipper',
    whose: 'NASA',
    rocket: 'Falcon Heavy, SpaceX',
    pad: FLORIDA,
    what: 'It wants to know whether anything could live in the ocean below the ice of Europa, one of Jupiter’s moons. With its wings open it is thirty metres wide. NASA has never sent anything larger to another planet.',
    craft: 'wings',
    stops: [
      ['2024-10-14T16:06Z', 'Launch', 'On the way to Mars'],
      ['2025-03-01', 'Past Mars', 'On the way back to the Earth', 'Mars is not where it wants to go. It only bends its way.'],
      ['2026-12-03', 'Past the Earth', 'On the way to Jupiter', 'Home once more, for a last push.'],
      ['2030-04-11', 'At Jupiter', 'Around Jupiter', 'It flies past Europa 49 times, and only 25 kilometres above the ice.'],
    ],
    there: '2030-04-11',
    stays: 'jupiter',
    end: '2034-09',
    page: 'https://science.nasa.gov/mission/europa-clipper/',
  },
  {
    id: 'psyche',
    name: 'Psyche',
    whose: 'NASA',
    rocket: 'Falcon Heavy, SpaceX',
    pad: FLORIDA,
    what: 'On the way to an asteroid of the same name, 280 kilometres long and full of metal. Nobody has ever been to one like that. A thin stream of xenon pushes it along for years.',
    craft: 'wings',
    stops: [
      ['2023-10-13T14:19Z', 'Launch', 'On the way to Mars'],
      ['2026-05-15', 'Past Mars', 'On the way to Psyche'],
      ['2029-07', 'At Psyche', 'Around Psyche', 'For two years, and closer and closer to it.'],
    ],
    there: '2029-07',
    beside: 'psyche',
    note: 'JPL has only worked out its path until February 2029. The last few months are my guess.',
    page: 'https://science.nasa.gov/mission/psyche/',
  },
  {
    id: 'starman',
    name: 'Starman',
    whose: 'SpaceX',
    rocket: 'Falcon Heavy, SpaceX',
    pad: FLORIDA,
    what: 'A red car with a dummy in a spacesuit at the wheel. The first Falcon Heavy needed something to carry, and Elon Musk gave his own Tesla. Since then it goes around the sun, once in a year and a half.',
    craft: 'car',
    stops: [
      ['2018-02-06T20:45Z', 'Launch', 'Around the sun', 'On its dashboard there is a toy of the same car, with a toy of the same driver.'],
      ['2020-10-07', 'Past Mars', 'Around the sun', 'Seven million kilometres away from it.'],
      ['2035-04-22', 'Past Mars', 'Around the sun', 'Closer than ever, at two and a half million kilometres.'],
      ['2047-01-11', 'Past the Earth', 'Around the sun', 'It comes home for a visit, but not closer than five million kilometres.'],
    ],
    there: '2018-02-07',
    trail: [900, 640],
    note: 'Nobody has reported seeing it since March 2018. Its path has been worked out from the few weeks before.',
    page: 'https://en.wikipedia.org/wiki/Elon_Musk%27s_Tesla_Roadster',
  },
  {
    id: 'escapade',
    name: 'ESCAPADE',
    whose: 'NASA and the University of California, Berkeley',
    rocket: 'New Glenn, Blue Origin',
    pad: CAPE,
    what: 'Two small twins, called Blue and Gold. They want to see how the wind from the sun carries off the air of Mars. The path is the one of Blue.',
    craft: 'wings',
    stops: [
      ['2025-11-13T20:55Z', 'Launch', 'Waiting behind the Earth', 'Mars was on the wrong side of the sun, so they waited nearby for a year.'],
      ['2026-11', 'Off to Mars', 'On the way to Mars'],
      ['2027-09', 'At Mars', 'Around Mars'],
    ],
    there: '2027-09',
    stays: 'mars',
    page: 'https://science.nasa.gov/mission/escapade/',
  },
  {
    id: 'mmx',
    name: 'MMX',
    whose: 'JAXA, Japan',
    rocket: 'H3',
    pad: 'Tanegashima, Japan',
    what: 'It wants to land on Phobos, a moon of Mars, and bring home a few grams of it. That would tell where Mars has its moons from.',
    craft: 'wings',
    stops: [
      ['2026-10-19T19:41Z', 'Launch', 'On the way to Mars'],
      ['2027-08', 'At Mars', 'Around Mars and next to Phobos'],
      ['2030', 'Off home', 'On the way home'],
      ['2031', 'Back on Earth', 'Back home'],
    ],
    there: '2027-08',
    aims: 'mars',
    note: 'JAXA only says where it is going to be for the next few weeks.',
    page: 'https://www.mmx.jaxa.jp/en/',
  },
  {
    id: 'lucy',
    name: 'Lucy',
    whose: 'NASA',
    rocket: 'Atlas V',
    pad: CAPE,
    what: 'It visits the Trojans, two crowds of asteroids that go around the sun together with Jupiter, one ahead of it and one behind. They are left over from when the planets were made, and nobody else has ever been there.',
    craft: 'wings',
    stops: [
      ['2021-10-16T09:34Z', 'Launch', 'Around the sun, to pick up speed'],
      ['2022-10-16', 'Past the Earth', 'Around the sun, to pick up speed', 'Only 360 kilometres above it. That is lower than the space station.'],
      ['2023-11-01', 'Past Dinkinesh', 'Back to the Earth', 'An asteroid that was in the way, 700 metres across.'],
      ['2024-12-13', 'Past the Earth', 'On the way to the Trojans'],
      ['2025-04-20', 'Past Donaldjohanson', 'On the way to the Trojans', 'An asteroid called after the one who found the first Lucy, a skeleton three million years old.'],
      ['2027-08-11', 'Past Eurybates', 'Among the Trojans'],
      ['2027-09-15', 'Past Polymele', 'Among the Trojans'],
      ['2028-04-18', 'Past Leucus', 'Among the Trojans'],
      ['2028-11-11', 'Past Orus', 'All the way back, and to the other side'],
      ['2030-12-26', 'Past the Earth', 'On the way to the other Trojans'],
      ['2033-02-27', 'Past Patroclus', 'Around the sun, for good', 'Two of them, going around each other.'],
    ],
    there: '2027-08-11',
    page: 'https://science.nasa.gov/mission/lucy/',
  },
  {
    id: 'juice',
    name: 'JUICE',
    whose: 'ESA, Europe',
    rocket: 'Ariane 5',
    pad: KOUROU,
    what: 'Three of Jupiter’s moons may have an ocean below their ice, and it is going to look at all of them. In the end it stays with Ganymede. Nobody has ever gone around a moon that is not ours.',
    craft: 'wings',
    stops: [
      ['2023-04-14T12:14Z', 'Launch', 'Around the sun, to pick up speed'],
      ['2024-08-20', 'Past the Moon and the Earth', 'On the way to Venus', 'Both of them within a day. That had never been done.'],
      ['2025-08-31', 'Past Venus', 'On the way back to the Earth'],
      ['2026-09-28', 'Past the Earth', 'Around the sun once more'],
      ['2029-01', 'Past the Earth', 'On the way to Jupiter'],
      ['2031-07', 'At Jupiter', 'Around Jupiter'],
      ['2034-12', 'Around Ganymede', 'Around Ganymede'],
    ],
    there: '2031-07',
    stays: 'jupiter',
    page: 'https://www.esa.int/missions/about-us/directorates/science/juice',
  },
  {
    id: 'osiris',
    name: 'OSIRIS-APEX',
    whose: 'NASA',
    rocket: 'Atlas V',
    pad: CAPE,
    what: 'It has already brought home a piece of an asteroid, Bennu. It was not tired, so now it is on the way to another one: Apophis, which comes very close to us in April 2029.',
    craft: 'wings',
    stops: [
      ['2016-09-08T23:05Z', 'Launch', 'On the way to Bennu', 'Back then it was called OSIRIS-REx.'],
      ['2017-09-22', 'Past the Earth', 'On the way to Bennu'],
      ['2018-12-03', 'At Bennu', 'Around Bennu'],
      ['2020-10-20', 'Takes a handful of it', 'Around Bennu'],
      ['2021-05-10', 'Off home', 'On the way home'],
      ['2023-09-24', 'Drops it off', 'On the way to Apophis', 'A capsule with the stones lands on the Earth. The rest flies on.'],
      ['2025-09-23', 'Past the Earth', 'On the way to Apophis', '3,400 kilometres above it.'],
      ['2027-03-16', 'Past the Earth', 'On the way to Apophis', 'Once more, and about 4,200 kilometres above it.'],
      ['2029-04', 'At Apophis', 'Next to Apophis'],
    ],
    there: '2029-04',
    page: 'https://science.nasa.gov/mission/osiris-apex/',
  },
  {
    id: 'parker',
    name: 'Parker Solar Probe',
    whose: 'NASA',
    rocket: 'Delta IV Heavy',
    pad: CAPE,
    what: 'It flies through the outermost part of the sun, behind a shield that gets almost 1,400 degrees hot. Nothing that people have made was ever faster.',
    craft: 'cone',
    stops: [
      ['2018-08-12T07:31Z', 'Launch', 'On the way to Venus'],
      ['2018-10-03', 'Past Venus', 'Around the sun, and closer every time', 'Venus slows it down, so that it falls further towards the sun. It takes seven visits.'],
      ['2018-11-06', 'Past the sun', 'Around the sun, and closer every time', 'For the first of many times.'],
      ['2024-11-06', 'Past Venus', 'Around the sun, and closer every time', 'The seventh and last time.'],
      ['2024-12-24', 'As close as it gets', 'Around the sun, once in 88 days', 'Six million kilometres above it, on Christmas Eve.'],
    ],
    there: '2018-11-06',
    trail: [420, 110],
    page: 'https://science.nasa.gov/mission/parker-solar-probe/',
  },
  {
    id: 'bepicolombo',
    name: 'BepiColombo',
    whose: 'ESA and JAXA, Europe and Japan',
    rocket: 'Ariane 5',
    pad: KOUROU,
    what: 'Two in one, a European one and a Japanese one. To get to Mercury somebody has to slow down a lot, or else they fall past it into the sun. So it flew past three planets nine times, for eight years.',
    craft: 'wings',
    stops: [
      ['2018-10-20T01:45Z', 'Launch', 'Around the sun, to slow down'],
      ['2020-04-10', 'Past the Earth', 'On the way to Venus'],
      ['2020-10-15', 'Past Venus', 'Around the sun, to slow down'],
      ['2021-08', 'Past Venus', 'On the way to Mercury'],
      ['2021-10-01', 'Past Mercury', 'Past Mercury, again and again', 'For the first of six times.'],
      ['2025-01-08', 'Past Mercury', 'Almost there', 'For the last time without staying.'],
      ['2026-11-21T18:24Z', 'At Mercury', 'Around Mercury'],
      ['2026-12-09T22:47Z', 'The two of them part', 'Around Mercury', 'Mio, the Japanese one, goes its own way.'],
    ],
    there: '2026-11-21',
    stays: 'mercury',
    page: 'https://www.esa.int/missions/about-us/directorates/science/bepicolombo',
  },
  {
    id: 'hera',
    name: 'Hera',
    whose: 'ESA, Europe',
    rocket: 'Falcon 9, SpaceX',
    pad: CAPE,
    what: 'It looks at what DART has done to a small asteroid in 2022. Should one of them ever come our way, somebody will want to know how hard to push.',
    craft: 'wings',
    stops: [
      ['2024-10-07T14:52Z', 'Launch', 'On the way to Mars'],
      ['2025-03', 'Past Mars', 'On the way to Didymos', 'And past Deimos, one of its moons.'],
      ['2026-11-04', 'At Didymos', 'Next to Didymos and its small moon'],
    ],
    there: '2026-11-04',
    beside: 'didymos',
    page: 'https://www.heramission.space/',
  },
  {
    id: 'juno',
    name: 'Juno',
    whose: 'NASA',
    rocket: 'Atlas V',
    pad: CAPE,
    what: 'It sees Jupiter from above and below, where nobody had looked before. So far from the sun, it takes three wings of nine metres each to run a few instruments.',
    craft: 'wings',
    stops: [
      ['2011-08-05T16:25Z', 'Launch', 'Around the sun, to pick up speed'],
      ['2013-10-09', 'Past the Earth', 'On the way to Jupiter', 'Only 560 kilometres above it.'],
      ['2016-07-05', 'At Jupiter', 'Around Jupiter, over its poles'],
      ['2021-06-07', 'Past Ganymede', 'Around Jupiter, over its poles', 'A moon, and larger than Mercury.'],
      ['2022-09-29', 'Past Europa', 'Around Jupiter, over its poles'],
      ['2023-12-30', 'Past Io', 'Around Jupiter, over its poles', 'The one with the volcanoes.'],
    ],
    there: '2016-07-05',
    stays: 'jupiter',
    page: 'https://science.nasa.gov/mission/juno/',
  },
  {
    id: 'perseverance',
    name: 'Perseverance',
    whose: 'NASA',
    rocket: 'Atlas V',
    pad: CAPE,
    what: 'A rover, as large as a car. It drives through what used to be a lake, looks for traces of anything that may have lived there, and leaves samples lying around for somebody to pick up.',
    craft: 'capsule',
    stops: [
      ['2020-07-30T11:50Z', 'Launch', 'On the way to Mars'],
      ['2021-02-18', 'Lands on Mars', 'Driving around on Mars', 'A crane lowers it to the ground. It even had a small helicopter with it.'],
      ['2026-10-11', 'Further than anybody', 'Driving around on Mars', 'No other car has ever driven that far on another world: 45 kilometres.'],
    ],
    there: '2021-02-18',
    stays: 'mars',
    page: 'https://science.nasa.gov/mission/mars-2020-perseverance/',
  },
  {
    id: 'voyager-1',
    name: 'Voyager 1',
    whose: 'NASA',
    rocket: 'Titan IIIE',
    pad: CAPE,
    what: 'Nothing that people have made is further away. There is a golden record on board, with music and with greetings in 55 languages, in case anybody finds it.',
    craft: 'dish',
    stops: [
      ['1977-09-05', 'Launch', 'On the way to Jupiter', 'Sixteen days after Voyager 2, but on a faster way.'],
      ['1979-03-05', 'Past Jupiter', 'On the way to Saturn', 'It finds volcanoes on Io.'],
      ['1980-11-12', 'Past Saturn', 'Up, and out', 'A look at the moon Titan costs it all of the other planets: from here on, it only goes up.'],
      ['1990-02-14', 'Looks back', 'Up, and out', 'Its last pictures: the planets, and the Earth as a pale blue dot.'],
      ['1998-02-17', 'Further away than anybody', 'Up, and out', 'It overtakes Pioneer 10.'],
      ['2012-08-25', 'Between the stars', 'Between the stars', 'The wind from the sun stops here.'],
      ['2026-11-18', 'A whole light-day away', 'Between the stars', 'Whatever somebody tells it gets there a day later, and the answer takes another day.'],
    ],
    there: '1980-11-12',
    leaves: true,
    page: 'https://science.nasa.gov/mission/voyager/',
  },
  {
    id: 'voyager-2',
    name: 'Voyager 2',
    whose: 'NASA',
    rocket: 'Titan IIIE',
    pad: CAPE,
    what: 'The only one that has ever been to Uranus and Neptune. Neptune threw it out towards the south, so the table shows everything from below, the other way around.',
    craft: 'dish',
    stops: [
      ['1977-08-20T14:29Z', 'Launch', 'On the way to Jupiter'],
      ['1979-07-09', 'Past Jupiter', 'On the way to Saturn'],
      ['1981-08-25', 'Past Saturn', 'On the way to Uranus'],
      ['1986-01-24', 'Past Uranus', 'On the way to Neptune'],
      ['1989-08-25', 'Past Neptune', 'Down, and out'],
      ['2018-11-05', 'Between the stars', 'Between the stars', 'The wind from the sun stops here.'],
    ],
    there: '1989-08-25',
    leaves: true,
    south: true,
    page: 'https://science.nasa.gov/mission/voyager/',
  },
  {
    id: 'new-horizons',
    name: 'New Horizons',
    whose: 'NASA',
    rocket: 'Atlas V',
    pad: CAPE,
    what: 'The only one that has ever been to Pluto. It was on its way for nine and a half years, and flew past within a day.',
    craft: 'dish',
    stops: [
      ['2006-01-19', 'Launch', 'On the way to Jupiter'],
      ['2007-02-28', 'Past Jupiter', 'On the way to Pluto'],
      ['2015-07-14T11:49Z', 'Past Pluto', 'On its way out'],
      ['2019-01-01', 'Past Arrokoth', 'On its way out', 'Two lumps of ice that stick together. Nobody has ever visited anything further away.'],
    ],
    there: '2015-07-14',
    leaves: true,
    page: 'https://science.nasa.gov/mission/new-horizons/',
  },
  {
    id: 'webb',
    name: 'Webb',
    whose: 'NASA, ESA and CSA',
    rocket: 'Ariane 5',
    pad: KOUROU,
    what: 'It sees the first galaxies, in the cold and the dark behind the Earth. It goes around a point where there is nothing at all, but where it can stay without much effort.',
    craft: 'mirror',
    world: 'behind',
    stops: [
      ['2021-12-25T12:20Z', 'Launch', 'On the way out'],
      ['2022-01-24', 'There', 'Behind the Earth, looking away from the sun'],
    ],
    there: '2022-01-24',
    trail: [220, 200],
    page: 'https://science.nasa.gov/mission/webb/',
  },
  {
    id: 'roman',
    name: 'Roman',
    whose: 'NASA',
    rocket: 'Falcon Heavy, SpaceX',
    pad: FLORIDA,
    what: 'A telescope with a mirror as large as the one of Hubble, but it sees a hundred times as much of the sky at once. It is called after Nancy Grace Roman, who got Hubble started.',
    craft: 'mirror',
    world: 'behind',
    stops: [['2026-08-30T11:26Z', 'Launch', 'Behind the Earth, looking away from the sun']],
    there: '2026-08-30',
    trail: [220, 200],
    page: 'https://science.nasa.gov/mission/roman-space-telescope/',
  },
  {
    id: 'artemis-2',
    name: 'Artemis II',
    whose: 'NASA and CSA',
    rocket: 'SLS',
    pad: FLORIDA,
    what: 'Around the Moon and back, with four people: Reid Wiseman, Victor Glover, Christina Koch and Jeremy Hansen. Nobody had been there since 1972.',
    craft: 'capsule',
    world: 'earth',
    stops: [
      ['2026-04-01T22:35Z', 'Launch', 'Around the Earth, to try everything out'],
      ['2026-04-02T23:49Z', 'Off to the Moon', 'On the way to the Moon', 'An engine burns for almost six minutes. That is enough to get there and back.'],
      ['2026-04-06T23:01Z', 'Around the Moon', 'On the way home', '6,545 kilometres above it. Four minutes later the Earth is 406,775 kilometres away, and nobody has ever been further from home.'],
      ['2026-04-11T00:07Z', 'Splashdown', 'Back home', 'In the Pacific, after nine days and an hour and a half.'],
    ],
    end: '2026-04-11T00:07Z',
    best: '2026-04-06T23:01Z',
    page: 'https://www.nasa.gov/mission/artemis-ii/',
  },
  {
    id: 'artemis-1',
    name: 'Artemis I',
    whose: 'NASA',
    rocket: 'SLS',
    pad: FLORIDA,
    what: 'The rehearsal, with three dummies on board: Commander Moonikin Campos, Helga and Zohar.',
    craft: 'capsule',
    world: 'earth',
    stops: [
      ['2022-11-16T06:47Z', 'Launch', 'On the way to the Moon'],
      ['2022-11-21', 'Past the Moon', 'Far around the Moon', '130 kilometres above it.'],
      ['2022-12-05', 'Past the Moon', 'On the way home'],
      ['2022-12-11T17:40Z', 'Splashdown', 'Back home', 'In the Pacific, after 25 days and eleven hours.'],
    ],
    end: '2022-12-11T17:40Z',
    best: '2022-11-28T12:00Z',
    page: 'https://www.nasa.gov/mission/artemis-i/',
  },
  {
    id: 'dart',
    name: 'DART',
    whose: 'NASA',
    rocket: 'Falcon 9, SpaceX',
    pad: 'Vandenberg, California',
    what: 'It flew into an asteroid on purpose, to see whether one could be pushed out of the way. It can: the small moon that it hit used to go around in 11 hours and 55 minutes. Now it takes 11 hours and 22 minutes.',
    craft: 'wings',
    stops: [
      ['2021-11-24T06:21Z', 'Launch', 'On the way to Didymos'],
      ['2022-09-26T23:14Z', 'Hits it', 'Gone', 'At 6.14 kilometres a second.'],
    ],
    there: '2022-09-26T23:14Z',
    end: '2022-09-26T23:14Z',
    best: '2022-09-26T20:00Z',
    page: 'https://science.nasa.gov/mission/dart/',
  },
  {
    id: 'cassini',
    name: 'Cassini',
    whose: 'NASA, ESA and ASI',
    rocket: 'Titan IVB',
    pad: CAPE,
    what: 'It spent thirteen years around Saturn, with its rings and its moons. When the fuel was nearly gone, it was sent into the planet, so that it would never fall on a moon where something may live.',
    craft: 'dish',
    stops: [
      ['1997-10-15', 'Launch', 'Around the sun, to pick up speed'],
      ['1998-04-26', 'Past Venus', 'Around the sun, to pick up speed'],
      ['1999-06-24', 'Past Venus', 'On the way to the Earth'],
      ['1999-08-18', 'Past the Earth', 'On the way to Jupiter'],
      ['2000-12-30', 'Past Jupiter', 'On the way to Saturn'],
      ['2004-07-01', 'At Saturn', 'Around Saturn'],
      ['2005-01-14', 'Huygens lands on Titan', 'Around Saturn', 'A small lander from Europe that came along. Nothing has ever landed further away.'],
      ['2017-09-15T10:31Z', 'Falls into Saturn', 'Gone'],
    ],
    there: '2004-07-01',
    stays: 'saturn',
    end: '2017-09-15T10:31Z',
    best: '2004-06-28',
    page: 'https://science.nasa.gov/mission/cassini/',
  },
  {
    id: 'rosetta',
    name: 'Rosetta',
    whose: 'ESA, Europe',
    rocket: 'Ariane 5',
    pad: KOUROU,
    what: 'It ran after a comet for ten years, and then flew next to it for two. A small lander called Philae went down onto it, and in the end Rosetta did the same.',
    craft: 'wings',
    stops: [
      ['2004-03-02T07:17Z', 'Launch', 'Around the sun, to pick up speed'],
      ['2005-03-04', 'Past the Earth', 'On the way to Mars'],
      ['2007-02-25', 'Past Mars', 'Back to the Earth', 'Only 250 kilometres above it.'],
      ['2007-11-13', 'Past the Earth', 'Around the sun, to pick up speed'],
      ['2008-09-05', 'Past Steins', 'Back to the Earth', 'An asteroid.'],
      ['2009-11-13', 'Past the Earth', 'Off to the comet'],
      ['2010-07-10', 'Past Lutetia', 'Off to the comet', 'A larger asteroid.'],
      ['2014-08-06', 'At the comet', 'Next to the comet'],
      ['2014-11-12', 'Philae lands on it', 'Next to the comet', 'It bounces twice, and ends up in the shade.'],
      ['2016-09-30T10:39Z', 'Lands on it as well', 'Asleep on a comet'],
    ],
    there: '2014-08-06',
    end: '2016-09-30T10:39Z',
    best: '2014-08-06',
    page: 'https://rosetta.esa.int/',
  },
  {
    id: 'galileo',
    name: 'Galileo',
    whose: 'NASA',
    rocket: 'Space Shuttle Atlantis',
    pad: FLORIDA,
    what: 'The first to stay with Jupiter. It dropped a probe into its clouds, went around 34 times, and was sent into them itself in the end, so that it would never fall on Europa.',
    craft: 'dish',
    stops: [
      ['1989-10-18', 'Launch', 'On the way to Venus'],
      ['1990-02-10', 'Past Venus', 'On the way to the Earth'],
      ['1990-12-08', 'Past the Earth', 'Around the sun, to pick up speed'],
      ['1991-10-29', 'Past Gaspra', 'Back to the Earth', 'The first asteroid that anybody has seen from nearby.'],
      ['1992-12-08', 'Past the Earth', 'On the way to Jupiter'],
      ['1993-08-28', 'Past Ida', 'On the way to Jupiter', 'An asteroid with a moon of its own.'],
      ['1995-12-07', 'At Jupiter', 'Around Jupiter'],
      ['2003-09-21', 'Falls into Jupiter', 'Gone'],
    ],
    there: '1995-12-07',
    stays: 'jupiter',
    end: '2003-09-21',
    best: '1995-12-04',
    page: 'https://science.nasa.gov/mission/galileo/',
  },
];

/** The moment a date stands for: the middle of the day, or of the month, or of the year, if nobody knows more. */
export function moment(when: string): number {
  if (when.length === 4) return Date.UTC(Number(when), 6, 1);
  if (when.length === 7) return Date.UTC(Number(when.slice(0, 4)), Number(when.slice(5)) - 1, 15);
  return Date.parse(when.length === 10 ? `${when}T12:00Z` : when);
}

export type Group = 'fly' | 'work' | 'leave' | 'near' | 'over';
/** Where somebody would look for it, at that time. */
export function groupOf(it: Mission, now: number): Group {
  if (it.end && now > moment(it.end)) return 'over';
  if (it.world) return 'near';
  if (it.leaves) return 'leave';
  return it.there && now < moment(it.there) ? 'fly' : 'work';
}

/** What happened last, before that moment. Before all of it, that is the launch. */
export const last = (it: Mission, at: number): number => Math.max(0, it.stops.findLastIndex(([when]) => moment(when) <= at));
