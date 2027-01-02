# Adding something to the house

Everybody who can open a pull request is welcome to. This is how, from the smallest thing to the largest.

```bash
pnpm install && pnpm dev    # then look at http://localhost:4321
pnpm test                   # before you open the pull request
```

If you changed how something looks or works, run `pnpm test:site` as well. It needs Chrome and a quarter of an hour. Once the pull request is open, GitHub only tries every page and the most important features. It can't be merged before that has gone through.

## A record

A record is a folder in `src/music/records/`. The name of the folder is its address: `quiet-please` is at `/music/player/#quiet-please`.

```
src/music/records/quiet-please/
  record.json
  cover.webp            square, 600 pixels or more, less than 0.4 MB. Your own
  gymnopedie.mp3        mp3, m4a, ogg, opus, flac or wav, less than 20 MB
  prelude-in-c.mp3
```

```json
{
  "title": "Quiet, Please",
  "artist": "The house piano",
  "year": "2026",
  "added": "2026-12-23",
  "text": "What there is to say about it, in a sentence or two.",
  "speed": 33,
  "vinyl": "#14110f",
  "label": "#e7d6ad",
  "ink": "#3a2317",
  "sides": [
    [{ "title": "Gymnopédie No. 1", "seconds": 209.7, "file": "gymnopedie.mp3" }],
    [{ "title": "Prelude in C", "seconds": 135.8, "file": "prelude-in-c.mp3" }]
  ],
  "from": "Your name",
  "rights": "Why this music may be here.",
  "source": "https://where-it-comes-from.example"
}
```

- `speed` is 33 or 45. One side can hold up to 12 pieces and 35 minutes. A record can also have only one side.
- `vinyl` is what the record is made of, and the label is printed on `label` with `ink`.
- `added` decides where it stands. The newest one is at the front of the crate.
- `pnpm test` looks at the folder and says what is missing or wrong, down to how long each piece really takes.
- Run `pnpm postcards music` in the end, because the new cover can be seen in the room.

**Which music may be in here.** Your own, music under a licence that allows it, such as [CC BY](https://creativecommons.org/licenses/by/4.0/), and recordings nobody owns any more. An old composition is not enough: the recording has an owner too, and that is usually younger. Say in `rights` which of these it is, and link to where it says so in `source`. Everything else stays on your own computer: whoever wants to hear it can drop the files into the crate, and they stay where they are.

Every version of a file stays in the repo for good, so please don't try out ten versions of an mp3 in ten commits. 128 to 192 kbit/s are plenty.

**Music from YouTube.** A record can also be played by YouTube, and then nothing of it is stored here. Instead of `file`, every piece says which film it is, with the end of its address (`youtube.com/watch?v=…`):

```json
"sides": [
  [{ "title": "The Fourth Doctor", "seconds": 47, "youtube": "1fnzcAFy8d8" }]
]
```

- Only films that are on the channel of whoever owns the music. Say in `rights` whose channel that is, and link to it in `source`.
- Either all pieces of a record come from YouTube, or none.
- It doesn't need a cover, the house draws one. Please don't use the one of the real record, because it belongs to somebody.
- Try it at `localhost`, not at `127.0.0.1`: YouTube doesn't play most music for an address that is made of numbers. Some films may only be played on YouTube itself, and the player says so then.

`src/music/records/doctor-who/` is one of these.

## A piece for the piano

A piece is a folder in `src/music/piano/pieces/` with one file in it. The name of the folder is its address: `ode-to-joy` is at `/music/piano/#ode-to-joy`.

```json
{
  "title": "Hänschen klein",
  "composer": "Traditional",
  "lived": null,
  "year": "printed 1807",
  "level": 1,
  "added": "2027-01-02",
  "text": "What there is to say about it, in a sentence or two.",
  "key": "C major",
  "time": "4/4",
  "speed": 96,
  "right": ["G4:q=5 E4=3 E4:h=3 | F4:q=4 D4=2 D4:h=2"],
  "left": ["C3:w=5 | G3:w=1"],
  "from": "What it is taken from.",
  "rights": "Why it may be here.",
  "source": "https://where-it-says-so.example"
}
```

- **A note** is its name, its length and its finger: `G4:q=5` is a quarter on the G above the middle C, with the little finger. `F#4` has a sharp, and `Bb3` a flat.
- **Lengths** are `w`, `h`, `q`, `e` and `s`, from a whole note to a sixteenth. `q.` has a dot. Whatever has no length is as long as the one before.
- **More than one note** at once is `C3+E3+G3:h=5.3.1`. A rest is `-:q`. A `~` at the end ties a note to the next one.
- **Bars** have `|` between them. One string can hold as many as you like, and both hands need the same number.
- **Fingers** go from 1, the thumb, to 5, on both hands. Only a note that gets repeated straight away can go without.
- `upbeat` says how long the beginning is, if it isn’t a whole bar: `"q"`. The last bar is then shorter by that much.
- `pedal` says how long the foot stays down each time, bar by bar: `["w | w | h h"]`. With a `-` in front it is up.
- `speed` is in beats a minute, `lived` is when the composer was born and died, and `level` goes from 1 to 5. The easiest ones are on top.
- `pnpm test` counts every bar and says which one doesn’t add up, and which hand would have to do something impossible.

**Which pieces may be in here.** Only those whose composer has been dead for more than seventy years, or that are certainly traditional, like `"composer": "Traditional"` and `"lived": null`. The arrangement has to be your own, because somebody else’s has an owner too. Look up who made it and when, and link to that in `source`.

## A book

A book is a folder in `src/reading/books/`. The name of the folder is its address: `the-time-machine` is at `/reading/book/#the-time-machine`.

```
src/reading/books/the-time-machine/
  book.epub     nothing but the words, less than 1 MB
  book.json
  heard.json    only if somebody has recorded it
```

```bash
pnpm bind the-file-you-have.epub the-time-machine
```

makes the first two out of an EPUB, a web page or a plain text. The cover, the page numbers and the pictures stay behind. Then fill in what is still empty in `book.json`:

```json
{
  "title": "The Time Machine",
  "author": "H. G. Wells",
  "year": "1895",
  "lang": "en-GB",
  "added": "2026-12-24",
  "text": "What there is to say about it, in a sentence or two.",
  "cloth": "#234a55",
  "foil": "#d8a45a",
  "stamp": "M50 12A38 38 0 1 1 49.9 12M50 50L50 24",
  "letters": 178975,
  "from": "Your name",
  "rights": "Why this book may be here.",
  "source": "https://where-it-comes-from.example"
}
```

- `cloth` is what it is bound in. The title and the `stamp` are printed on it with `foil`. The stamp is a drawing made of a few lines, in a square of 100 by 100, written like the `d` of a path in SVG.
- `lang` decides which voice reads it aloud.
- `more` is a second title, `by` is who translated it, and `short` is for the back of the book, if the title is too long for it.
- `letters` is counted by `pnpm bind`, and `pnpm test` looks at everything else.

**Which books may be in here.** Those that belong to nobody any more. In Europe that takes seventy years after the death of whoever wrote it, and of whoever translated it. In the United States it takes ninety-five years after it was printed. It has to be both. [Standard Ebooks](https://standardebooks.org) and [Project Gutenberg](https://www.gutenberg.org) have thousands of them. If it comes from Project Gutenberg, their name and their small print have to go: they ask for that, and `pnpm bind` does it for their plain texts.

A book that still belongs to somebody can have a place on the shelf, but there can't be a copy of it in here. Write `"bring": true` instead of `letters`, and leave the `book.epub` out. Whoever has the book can put their own copy there, and it stays in their browser. `the-snowball` is one of these.

**A person who reads it.** [LibriVox](https://librivox.org) has recordings of thousands of old books. `heard.json` says which file belongs to which part of the text, and `pnpm hear` writes it, see the top of `scripts/hear.ts`. If a computer has listened to the recording once, it also knows when each line is said, and the book marks them like it does for the computer's own voice.

## A tool

A tool is something on a bench in the workshop, and a sheet of paper next to it that does the work.

1. **Its name.** Give it a line in `src/workshop/tools.ts`. That gives it a page, `/workshop/<id>/`, and a link in the workshop. What search engines show of that page says that nothing leaves the computer. If sending something is what the tool is for, its name belongs in `SENDS` in the same file, and then it doesn't.
2. **What it does.** `src/workshop/tools/<id>.ts` exports `mount({ body, tell })` and fills the sheet. It only gets loaded when somebody picks the tool up. Tell `src/workshop/desk.ts` where it is.
3. **What it looks like.** `src/workshop/things/<id>.ts` builds the thing. Its place is in `SPOTS` in `src/workshop/plan.ts`, and `src/workshop/things/index.ts` has to know it.
4. **The light on it.** `pnpm bake workshop`, then `pnpm postcards workshop`.
5. **Other words for it.** People look for “trim” when they mean “crop”. A line in `ALSO` in `src/casa/everything.ts` helps them.
6. **A test.** `test/site/workshop.spec.ts` has one for what every tool promises. The most important one gets the tag `@core`. Then somebody tries it with every change, and every Monday in the house that is online. All the others get their turn once a month.

`random.ts` is the smallest one, in both folders, and a good one to copy.

What helps: `src/casa/dom.ts` makes elements, buttons, choices and fields, and `amiss` in there says in words what is wrong with one. `src/casa/chart.ts` draws a chart. `src/casa/drops.ts` takes files, however somebody brings them. `src/workshop/kit/` has a progress bar, password fields, workers, and everything about pictures and films.

A tool about money works the same way, but it belongs in `src/finance/`: its name is in `pages.ts`, the sheet in `sheets/`, the thing in `things/`, and prices come from `market/`.

**Three promises every tool keeps.** Files never leave the computer, unless sending them is what the tool is for, like the tube post. When something gets lost or could go wrong, it says so before, not after. And if it asks somebody on the internet, it is a source that works without a key, and there is a link to it on the sheet.

**If it needs somebody new,** it begins with a line in `src/data/neighbours.ts`. Browsers let nobody through who is not on that list, and the house rules show it to everybody. Then it needs an answer that is made up, for `test/site/`, and a test in `test/live/neighbours.spec.ts` that asks for the real one. What that test is called is what the e-mail says on the day they stop answering.

## A share, a fund or an index

If the search in the finance room doesn't find it: add a line to `scripts/names.txt` and run `node scripts/refresh-market.mjs`. It checks that it is traded there, and finds out whether there is a live price. Then look it up in the room: not every exchange lets TradingView show its prices on other pages. London, Tokyo and Hong Kong don't.

## A mission

The table in the planetarium knows where everything we have sent to other worlds is, and where it was on any day since it left.

1. Its path: a line in `SUN`, `EARTH` or `BEHIND` in `scripts/refresh-space.mjs`, with its number at [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) and the days that are known there. If it goes to an asteroid, that needs a path as well, in `GOALS`. Then run the script.
2. Its story: an entry with the same id in `src/planetarium/missions.ts`, with what happened when. Horizons has notes about most of them. Please don't write down what you only remember.

`pnpm test` compares the two: whoever is supposed to fly past Venus on some day has to be there on that day.

## An exercise

1. How it moves: a move in `src/gym/coach/moves/`, made of poses. The bones know how long they are, so hands and feet end up where they belong.
2. What it is called and what it is good for: a line in `EXERCISES` in `src/gym/training/exercises.ts`, under the same id.
3. When the coach picks it: its id in `BEST`, further down in the same file. The best ones come first, because whoever has little time only gets those. `easy` is the order for those who go easy on their joints, and `spare` is what only steps in when something else does not fit.

`pnpm test` checks that no joint bends further than it goes, that nobody ends up in the floor, that the exercise has what it says it needs, and that every workout there can be still fits into its time, trains what it says, and never the same muscle twice in a row. `works` is what gets tired first, and `helps` what else does something, so please look that up. Please be careful with `rough` and `impact`: people with loose joints rely on them.

## A game

1. **Its rules**, in a folder of its own in `src/games/`, in a file that knows nothing about the page. The test next to it compares them with something from outside: chess counts all positions after a few moves, and the numbers are known.
2. **The game somebody plays**, in the same folder: a class that extends `Heard` from `src/casa/heard.ts`. It keeps what has happened so far, so that it is still there the next day, and it tells everybody when something has changed.
3. **What it looks like**, in `set.ts`, and where it stands, in `src/games/plan.ts`. `table()` makes a place out of both.
4. **What there is to read and to press**, in `src/games/sheets/`. Its name goes into `src/games/pages.ts`.
5. **A book on how to play it**, in `src/games/books/`, for whoever has never done it. On the left there are words, and on the right a picture that moves. Nobody draws what happens in there: a page only says how things stand and what somebody does, and the game itself works out the rest. If it is not allowed, or does not end the way the page says, a test complains.
6. **The light and a test**: `pnpm bake games`, `pnpm postcards games`, and `test/site/games.spec.ts`.
7. **Somebody else to play with**, if it is a game for two. The server has to know whose turn it is and what is allowed: that is a few lines in `src/games/together/referee.ts`, made of the rules from step 1. The game then needs a list of moves written as short words, and takes it from a `Shared` instead of from this browser, the way `src/games/chess/match.ts` does. Nobody can take back what is on that list.
8. **A list of the best**, if somebody can be good at it alone. `src/games/scores/service.ts` has to be able to play the whole game again from what the browser sends, so keep that while somebody plays, and `honours()` in `src/games/sheets/best.ts` does the rest.

**A game for more than two,** or one where somebody has something to hide, belongs in the back room, `src/backroom/`, next to the tables for poker, Sueca and Bisca. There the server knows the rules and keeps the secrets, and each browser only gets told what its owner may know. It needs its name in `pages.ts`, a place in `places.ts`, a folder like `poker/` or `sueca/` that builds on what is in `table/`, and a function in `api/` that `scripts/doors.ts` knows as well. If it is a game with tricks, `table/tricks.ts` shows one card after the other, and `table/papers.ts` moves them.

Everything that can be done with a mouse can also be done with a keyboard and with a finger, and whoever has their screen read to them hears about each move. The names of games often belong to somebody, so please use the plain one.

## A recipe

One that only you need goes into the box in the kitchen, and stays in your browser. One that everybody should find when they come in goes into `HOUSE` in `src/kitchen/recipes/house.ts`.

- `lines` are the ingredients the way somebody would write them, one in each line: `600 g floury potatoes, peeled`. The house works out the amount, the unit and what it is from that, see `src/kitchen/sums/read.ts`. A line that ends with a colon is a heading. A word it does not know yet belongs in `GOODS` in `words.ts`, and then the shopping list also knows in which aisle it is.
- `steps` say how long something takes the way people say it, “simmer for 20 minutes”, and a timer comes out of that.
- `from` has at least two pages that agree on the amounts and the times. Write all of it in your own words: an amount belongs to nobody, but a text belongs to whoever wrote it.
- `safe` has an official page for anything that could make somebody ill, like the temperature in the middle of a chicken. Without one it can't be in here.

**How much a cup of something weighs** is in `src/kitchen/sums/dense.ts`, with the number under which the source has it. What is not on that list stays in cups: better no weight than one that is made up.

## A special day

On a few days a year there is something in the library that is not there on the others: a tree, carnations, chestnuts.

1. **When**: a line in `DAYS` in `src/library/days/calendar.ts`, with the first day and the last, the places it needs, and a sentence for whoever does not see it. Days that move with Easter count from there.
2. **What**: a file with the same name in `src/library/days/`, and a line in `SETS` in `days.ts`. The others show how it goes: `party.table('left')` is a free place on the table, `party.floor(…)` one that the cat walks around, and `heap` and `many` give everything the light of the place where it is.
3. **Look at it**: every address takes a day, so [localhost:4321/?at=2027-05-20T19:00](http://localhost:4321/?at=2027-05-20T19:00) is the 20th of May. Please look at it on a phone as well.

Nobody has to wait for the day to find out whether it still works. `pnpm test` builds every one of them on every run, in a wide window and on a phone. It checks that nothing hides a door, that the cat still gets everywhere, and that no two days want the same place before the year 2100. If you move something in the library, that is where you hear about it.

It should stay something for a few days. If the library looked different half of the year, nobody would notice any more.

## A room

Rooms are more work, so please ask first. A room is a folder in `src/` like the others, and [docs/how-it-works.md](docs/how-it-works.md) goes through what is in it.

## The rest

**Whose it is.** Code that you send is under the [MIT licence](LICENSE), like the rest of it. Your music stays yours, and `rights` says what others may do with it.

**How it should look.** Classic and warm: wood, brass, leather, paper. Nothing white, nothing that glows for no reason. New materials go into `src/casa/skins.ts`.

**How it should sound.** First person, plain and dry. No exclamation marks, and nothing made up: no invented numbers, reviews or clients.

**How it should move.** Only what moves gets drawn again, so a thing's `update` returns a box whenever it can, and `false` when it is done. Whoever has asked their computer for less motion gets there without any.

**For everybody.** Everything works with a keyboard and with a screen reader, and there is something to read without JavaScript. The tests check that on every page.

**Style sheets.** All rooms are on every page. So every rule in a room's sheet begins with the name of that room, and what several rooms share is in `src/casa/sheet.css`.
