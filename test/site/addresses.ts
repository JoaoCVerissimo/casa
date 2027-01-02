import { sheets as backroom } from '../../src/backroom/pages';
import { sheets as finance } from '../../src/finance/pages';
import { sheets as games } from '../../src/games/pages';
import { sheets as gym } from '../../src/gym/sheets';
import { sheets as kitchen } from '../../src/kitchen/pages';
import { sheets as music } from '../../src/music/pages';
import { sheets as planetarium } from '../../src/planetarium/pages';
import { sheets as reading } from '../../src/reading/pages';
import { things as study } from '../../src/study/pages';
import { FURTHER } from '../../src/casa/house';
import { tools } from '../../src/workshop/tools';

/** What there is in every room, apart from the library. Whatever gets added to one of these lists is in here by itself. */
export const inside = { workshop: tools, gym, music, finance, planetarium, reading, games, study, kitchen, backroom };
export type Room = '' | keyof typeof inside;
/** Every room. The library has no name in its address, because everybody comes in there. */
export const rooms = ['', ...Object.keys(inside)] as Room[];
/** The ones with a door in the library. */
export const doors = rooms.filter((it) => it && !(it in FURTHER));

/** Every address in the house. */
export const pages = ['', 'rules', 'key', 'paper', ...Object.entries(inside).flatMap(([room, all]) => [room, ...all.map((it) => `${room}/${it.id}`)])];
