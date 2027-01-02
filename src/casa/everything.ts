/**
 * Everything in the house that has an address, for whoever looks for it by name. The rooms say what is in them, so
 * whatever gets added to one of their lists is in here as well. This gets written down when the site is built, and
 * `things.ts` looks through it.
 */
import { sheets as backroom } from '../backroom/pages';
import { chapters, projects, writing } from '../data/profile';
import { sheets as finance } from '../finance/pages';
import { sheets as games, TITLES } from '../games/pages';
import { sheets as gym } from '../gym/sheets';
import { EXERCISES } from '../gym/training/exercises';
import { sheets as kitchen } from '../kitchen/pages';
import { HOUSE } from '../kitchen/recipes/house';
import { things as library } from '../library/pages';
import { texts } from '../library/texts';
import { plainly } from '../lib/search';
import { ALBUMS } from '../music/records';
import { sheets as music } from '../music/pages';
import { LESSONS } from '../music/piano/course/lessons.ts';
import { PIECES } from '../music/piano/pieces';
import { sheets as planetarium } from '../planetarium/pages';
import { BOOKS } from '../reading/books';
import { sheets as reading } from '../reading/pages';
import { things as study } from '../study/pages';
import { tools } from '../workshop/tools';
import type { Line } from './things';

/** What people call things that have another name in here. */
export const ALSO: Record<string, string> = {
  '': 'home entrance hall lobby start tardis',
  'workshop/': 'tools files',
  'gym/': 'sport fitness training',
  'music/': 'songs sound',
  'finance/': 'money prices',
  'planetarium/': 'space astronomy dome',
  'reading/': 'ebooks audiobooks',
  'games/': 'play',
  'study/': 'office about me portfolio joao verissimo',
  'rules/': 'privacy cookies data licences settings dizzy motion sickness movement less animation walk eyes',
  'rules/#pace': 'speed fast slow smooth fps frames pictures second performance lag stutter test measure benchmark graphics',
  'key/': 'app install android iphone phone offline without internet download pwa pocket take along',
  'paper/': 'news newspaper today daily front page headlines sunrise sunset',
  'workshop/random/': 'dice lottery generator coin toss',
  'workshop/pdf/': 'image photo jpg png scan document',
  'workshop/crop/': 'trim resize image photo cut square',
  'workshop/convert/': 'image photo video audio jpg jpeg png webp avif heic gif mp4 mov avi wmv mp3 wav flac compress format',
  'workshop/metadata/': 'exif gps location camera id3 tags remove clean image photo video',
  'workshop/hide/': 'steganography secret image photo',
  'workshop/xray/': 'steganography secret hidden image photo',
  'workshop/lock/': 'encrypt decrypt encryption password protect age',
  'workshop/cut/': 'trim shorten video movie audio clip mp4 mp3',
  'workshop/pages/': 'merge join split combine rotate reorder document',
  'workshop/sign/': 'signature form contract fill',
  'workshop/slim/': 'compress shrink reduce size',
  'workshop/qr/': 'barcode scan scanner wifi link generator',
  'workshop/post/': 'send share transfer airdrop secret message note code',
  'workshop/scan/': 'ocr text recognition read scan scanner photo image page extract letters copy transcribe receipt',
  'workshop/trunk/': 'sync backup devices password',
  'workshop/drawer/': 'json format formatter pretty print validate minify compare diff difference text base64 url encode decode percent hash checksum sha256 sha sha1 sha512 md5 unix timestamp epoch date time zone converter developer',
  'workshop/recorder/': 'record recording screen screencast capture webcam camera video film yourself voice memo microphone mic audio dictaphone',
  'gym/workout/': 'training plan timer coach push pull legs exercise hands wrist',
  'gym/exercises/': 'muscles list training',
  'gym/diary/': 'history progress weights sets log',
  'music/player/': 'turntable vinyl youtube mp3 listen gramophone',
  'music/records/': 'vinyl albums crate',
  'music/piano/': 'learn lessons teacher course keyboard keys notes sheet music midi instrument practise beginner grand',
  'finance/stocks/': 'shares etf funds indices currencies ticker quotes exchange rate euro dollar tradingview',
  'finance/markets/': 'stock exchanges open hours clocks new york london tokyo lisbon',
  'finance/gold/': 'metals ounce coins',
  'finance/bitcoin/': 'btc crypto coin',
  'finance/cycles/': 'btc crypto realized balanced terminal price',
  'finance/savings/': 'invest investment compound interest calculator inflation money coins',
  'finance/vault/': 'video film movie youtube watch this is financial advice andrei jikh important reminder safe',
  'planetarium/sky/': 'stars planets constellations moon night map point hold up phone compass augmented what is that star',
  'planetarium/missions/': 'probes voyager mars nasa esa spacecraft solar system',
  'planetarium/launches/': 'rockets spacex nasa esa start',
  'planetarium/orbit/': 'iss space station satellites starlink hubble',
  'planetarium/news/': 'articles astronomy',
  'reading/books/': 'library epub pdf ebooks upload own',
  'reading/book/': 'read page dictionary dicionario meaning definition look up word',
  'reading/radio/': 'audiobook listen aloud voice podcast',
  'reading/bindery/': 'convert converter epub pdf ebook kindle print press scan ocr',
  'games/chess/': 'board computer friend link analysis analyse review mistakes blunders',
  'games/pool/': 'billiards snooker balls friend link',
  'games/patience/': 'solitaire klondike cards',
  'games/pinball/': 'flipper arcade',
  'games/books/': 'rules learn teach tutorial',
  'backroom/': 'secret hidden bookcase bar',
  'backroom/poker/': 'cards texas holdem hold em chips friends link bluff casino',
  'backroom/sueca/': 'cards portuguese portugal tricks trumps partners friends link',
  'backroom/bisca/': 'briscola brisca cards portuguese portugal tricks trumps for two friend link',
  'kitchen/': 'cook cooking food cozinha receitas',
  'kitchen/recipes/': 'cook cooking food dish meal portuguese receitas ingredients servings scale convert cups grams ounces',
  'kitchen/list/': 'groceries supermarket buy basket lista compras',
  'kitchen/timers/': 'countdown alarm minutes cook boil kitchen timer stopwatch',
  'study/cv/': 'resume curriculum vitae print pdf jobs experience work hire',
  'study/shelf/': 'projects portfolio github work chart',
  'study/book/': 'story life career path',
  'study/tv/': 'teletext ceefax tv remote',
};

const thing = (to: string, name: string, where: string, more = '', text = ''): Line => {
  const words = `${ALSO[to] ?? ''} ${more}`.trim();
  return text ? [to, name, where, words, text] : [to, name, where, words];
};
/** A name in plain letters, to be found by. */
const plain = (...names: (string | undefined)[]) => plainly(names.join(' '));

const rooms = { workshop: tools, gym, music, finance, planetarium, reading, games, study, kitchen, backroom };
const called: Record<string, string> = { ...Object.fromEntries(library.map(({ id, label }) => [id, label.replace(/^The /, 'the ')])), backroom: 'the back room' };

export const EVERYTHING: readonly Line[] = [
  // What is well known comes first. That counts when two of them fit equally well.
  ...library.map((it) => ('out' in it ? thing(it.out, it.label, 'another house') : thing(`${it.id}/`, it.label, ['rules', 'key', 'paper'].includes(it.id) ? 'the library' : 'a room', '', (texts as Record<string, string>)[it.id]))),
  thing('', 'The library', 'a room'),
  thing('rules/#pace', 'How well it runs', 'the house rules'),
  // Nobody finds this one by looking around in the library. Whoever knows its name may as well be let in.
  thing('backroom/', 'The back room', 'behind the games room'),
  ...Object.entries(rooms).flatMap(([room, all]) => all.map(({ id, name, text }) => thing(`${room}/${id}/`, name, called[room]!, plain(id), text))),
  ...BOOKS.map((b) => thing(`reading/book/#${b.id}`, b.title, `a book by ${b.author}`, plain(b.author, b.by, b.more))),
  ...ALBUMS.map((a) => thing(`music/player/#${a.id}`, a.title, 'a record', plain(a.artist))),
  ...PIECES.map((p) => thing(`music/piano/#${p.id}`, p.title, 'a piece for the piano', plain(p.composer, 'piano'))),
  ...LESSONS.map((l) => thing(`music/piano/#${l.id}`, l.title, 'a piano lesson', 'piano')),
  ...Object.entries(TITLES).map(([id, { title }]) => thing(`games/books/#${id}`, title, 'a book about a game')),
  ...HOUSE.map((r) => thing(`kitchen/recipes/#${r.id}`, r.title, 'a recipe', plain(r.about, ...r.words))),
  ...chapters.map((c) => thing(`study/book/#${c.id}`, c.title, 'the pop-up book', plain(c.org, c.place))),
  ...projects.map((p) => thing(`study/shelf/#${p.id}`, p.name, 'a project on the shelf', plain(p.language, 'project'))),
  ...writing.map((w) => thing(`study/shelf/#${w.id}`, w.title, 'an article on the shelf', plain(w.short, 'article'))),
  thing('gym/workout/#hands', 'A workout that is easy on the hands', 'a tab of today’s workout', 'wrist palm thumb grip sore pain injury rest plan training'),
  ...Object.entries(EXERCISES).map(([id, { name }]) => thing(`gym/exercises/#${id}`, name, 'an exercise')),
];
