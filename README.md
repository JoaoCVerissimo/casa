# casa

João Veríssimo's home on the web: the portfolio, and the place where the next things get built, so that they don't each need a repo of their own.

It is a house, and every room in it is for something. You walk around in it, and whatever can be touched does something. Whoever is in a hurry presses `/`, or opens the card catalogue in the library, and types what they want: “crop”, “chess”, “squat”. It is at **[biggerontheinside.dev](https://biggerontheinside.dev)**.

![The library, the study, the workshop, the gym, the music room, the finance room, the planetarium, the reading room, the kitchen, the games room, the CV, an open book, the piano, the chessboard, the back room, a hand of poker, the morning paper, and a round of Sueca](docs/the-house.webp)

| Page | What it is |
| --- | --- |
| `/` | **The library**, in walnut and brass. Daylight comes through the roof the way it does in Lisbon at that moment. The cat knows the way to GitHub, and the owl knows the one to LinkedIn. The card catalogue finds everything else. On a phone, all the doors are written down at the bottom. On a few days of the year, like Christmas or Saint Martin’s day, somebody has decorated it. |
| `/study/` | **The study**, where everything about me is. A CV that fits onto two sheets of paper when it is printed, a shelf whose spines draw a price chart and where every job and project is a volume, a pop-up book whose chapters fold up as the pages turn, and a tube television with a teletext channel, remote included. |
| `/rules/` | The house rules, on a brass stand: whom the house asks for something, and what stays in the browser. Whoever wants to know how well the house runs on their phone can find out there as well. |
| `/key/` | The key to the house, on the table. Whoever takes it can open every room without the internet, and make an app out of the house. |
| `/paper/` | The morning paper, folded on the same table. It has one story from every room that has something to say today: the workout that is due, how the cards of the day lie, what flies next, which exchanges are open, and the book somebody is in the middle of. |
| `/workshop/` | **The workshop.** Every thing in it is a tool: random numbers, and everything one may want to do with pictures, videos and files. One of them says what a picture, a film or a sound knows about itself, one cuts films without making them any worse, one puts PDFs together and takes them apart, one fills them in and signs them, one makes them smaller, one makes and reads QR codes, one reads what is written on photos and scans, one records the screen, the camera or only a voice, and an X-ray shows what is hidden in a picture. A cabinet has drawers for developers: JSON, two texts next to each other, Base64, fingerprints and Unix time. Files never leave the computer, apart from the tube post, which is there to send them: straight to another device, or a note that can be read once. And a trunk takes what I keep in the house along to my other devices. |
| `/gym/` | **The gym.** A wooden coach puts a workout together out of what to train, how long there is for it, and what to go easy on, and then does all of it along. |
| `/music/` | **The music room.** A crate of records, and a player where everything works: the needle, the speed, the volume, even pushing the record with a finger. It also plays links from YouTube. The grand piano teaches how to play it, from how to sit down to pieces with both hands. It waits for the right note and says what went wrong, and it can listen to a real piano, with a cable or with the microphone. |
| `/finance/` | **The finance room.** A departures board with live prices of shares, funds, metals and currencies, and a search for a few thousand more. The clocks above it know when seven stock exchanges are open. On the table there are gold, silver, bitcoin and its cycles, and stacks of coins that show what comes of saving a little every month. Behind the round steel door is the one film I want to be reminded of. |
| `/planetarium/` | **The planetarium.** Under the dome is the sky over Lisbon as it is right now, or over any of twenty places at any other time. Whoever holds up their phone sees what is behind it. Around it: what flies into space next, where our missions are on their way, what goes around the earth and when it can be seen, and what the papers write about it. |
| `/reading/` | **The reading room**, under the roof. A bookcase, a book that opens and turns its pages, and a radio that reads it aloud: with the voice of a person, if somebody has recorded it, or with the computer's own. Whoever brings along an e-book, a PDF or a recording of their own can use it like all the others, and it stays in their browser. Touch a word and a slip of paper says what it means, in English or in Portuguese. On the table is a press that makes a PDF out of an e-book, and an e-book out of a PDF, even if that is only pictures of pages. |
| `/games/` | **The games room.** Chess against the house, which plays as well as it is asked to, or against somebody else, who only needs a link. Once a game is over, the house goes through it again and shows where it turned. A billiard table to clear with as few shots as possible, patience where every deal can be won, and a pinball machine that goes uphill through Lisbon. On the shelf there is a book on each of them that teaches how to play, with pictures that move. |
| `/kitchen/` | **The kitchen.** A box of recipes that work out their amounts for two or for nine, in grams or in cups, and go through every step in letters that can be read from the stove. Six of them came with the house, and everybody can write down their own: paste the lines, and the house reads them, in English and in Portuguese. There are as many timers as there are pots, and they ring wherever in the house somebody is. What several recipes need ends up on one shopping list, in the order of a shop. |
| `/backroom/` | **The back room.** Nobody sees it from the library: one of the books in the games room is loose, and whoever pulls it finds out what it is for. There is a table for Texas hold’em, for two to six people who each have a browser of their own. One of them opens it, and the others come by its link or its code. The chips are worth nothing. Next to it stands a small one for Sueca, two against two, the way every café in Portugal has them. The house plays wherever nobody sits, so one person is enough to begin. In the other corner, there is one for Bisca, for two people with three cards each. |

## Running it

It needs Node 26, and [pnpm](https://pnpm.io). Node no longer brings pnpm along, so a new one needs `npm install --global pnpm` once.

```bash
pnpm install
pnpm dev          # http://localhost:4321
pnpm build        # checks the types, then writes the site to dist/
pnpm preview      # shows what is in dist/, the way it is going to be online
```

Add `?at=2026-06-21T12:00` to any address to see the house at another moment. A click on a clock plays a whole day.

## Checking it

```bash
pnpm test         # sums, facts and folders. A quarter of a minute
pnpm test:core    # builds the site and tries every page and the most important features in Chrome. A few minutes
pnpm test:site    # the same with every room and every tool. A quarter of an hour
pnpm test:speed   # how long things take, and whether they move smoothly. Needs a graphics card, and nothing else going on
pnpm test:live    # goes through the house once, and asks everybody else for real. Two minutes
```

The browser tests use the Chrome that is installed on the computer. Apart from the last ones, they never ask anybody on the internet anything: prices and TradingView are made up in `test/site/market.ts`, launches, satellites and news in `test/site/space.ts`, all of YouTube in `test/site/youtube.ts`, and whoever reads aloud in `test/site/voices.ts`.

A new page, tool, record, book or exercise gets most of its tests by itself, because they go through the same lists as the site does. That includes whether everybody can use it: with a keyboard, with a screen reader, on a small phone, without animations, and without JavaScript.

With `SITE=https://…` in front, `pnpm exec playwright test --project=works` tries the house at that address, and not the one on this computer. `--project=safari` and `--project=firefox` do all of it in the other two kinds of browsers, once `pnpm exec playwright install webkit firefox` has fetched them.

### Who does it when nobody thinks of it

| When | What | Where |
| --- | --- | --- |
| For every pull request | `pnpm test`, `pnpm build` and `pnpm test:core`: all the small parts by themselves, every page, and the most important features. That takes a few minutes, and nothing gets into `main` without it. | `check.yml` |
| Every Monday | A visit to the house that is online: every page, every neighbour, what steps in when one of them does not answer, and the most important features. | `rounds.yml` |
| On the second Monday of the month | Everything, in Chrome, in Safari's engine and in Firefox. Only the tests for speed stay at home, because GitHub's computers have no graphics card. | `rounds.yml` |
| On the first of the month | Newer versions of what this is built with, as pull requests. | `dependabot.yml` |

If something does not work any more, the rounds write an issue that says what, and GitHub sends an e-mail about it. It closes itself when all is well again. What only worked the second time is no reason for an e-mail. It is on the page of the round, under Actions, with its pictures.

So what only breaks in Safari or Firefox, or in some corner of a tool, can go unnoticed for a month. Nobody has to wait that long: under Actions, Rounds, “Run workflow” starts a round right away, and with the tick it tries everything. It also takes a copy of another branch, which is a good idea before something large gets into `main`, or a new version of three.js. Then there is no issue, only a red cross.

The most important features are the tests with `@core` in their name.

The Monday round also says when something is about to run out, like the holidays in Hong Kong or the path of a mission. If nothing happens in a public repository for two months, GitHub stops the rounds. They can be switched on again under Actions.

## Keeping it up to date

```bash
pnpm refresh            # the latest GitHub activity, old prices, new shares and the paths of the missions. Needs the gh CLI
pnpm bake [room]        # works out the light again, after something in a room was moved
pnpm postcards [room]   # takes new pictures of the rooms, after they look different
pnpm press [record]     # makes the records that are made of code. Needs ffmpeg and Chrome
pnpm bind <file> <name> # makes a book for the reading room out of an e-book, a web page or a text
```

## Putting it online

The result of `pnpm build` is nothing but files, so any host for static files will do. Only playing with somebody else and the lists of the best need a bit more, see below. `vercel.json` has what Vercel needs to know, and `scripts/serve.ts` reads the same file, so `pnpm preview` behaves like the real thing.

- Vercel builds `main` by itself, and every other branch at an address of its own. What gets into `main` is online about a minute later.
- Nothing gets into `main` except by a pull request with a green check. That is a rule at GitHub, under Settings, Rules, and there are no exceptions, not even for whoever owns the house. If `main` has changed since the check, the pull request needs a click on “Update branch”, and is checked again.
- The rule knows the check by the name of its job, “The most important things”. Whoever calls it something else has to change it in the rule as well. Otherwise no pull request gets in any more.
- The house has to know where it lives, for the pictures that go along when somebody shares a link. On Vercel it finds out by itself. Elsewhere, build it with `SITE=https://…`.
- The rounds go to the address in the “Website” field of the repository.
- The domain comes from Cloudflare, which does nothing but say where Vercel is (“DNS only”). The certificate is Vercel's business.

### Going back

If a merge has broken something that can't wait:

1. On the page of the project at Vercel, press “Instant Rollback” on the tile “Production Deployment”. The version before is online again in a moment, because nothing gets built. On the free plan that only goes back by one.
2. Repair `main` the way everything gets in there, by a pull request with a green check. “Revert” on the old pull request makes one that takes it back, and so does `git revert -m 1` with the merge. That is also the way to anything older than one version.
3. **Then press “Manage” on the same tile, pick the version with the repair, and confirm.** Since the first step, nothing that gets into `main` goes online by itself any more. After this one, it does again.

The old version comes back with the settings it was built with, such as `HOUSE_LOCK`. What is in the database stays as it is.

### What needs a server

Two people who play chess or pool through a link need somewhere to put their moves, whoever plays poker, Sueca or Bisca needs somebody to deal, and so do the ten best at pinball, pool and the patience of the day. Whatever goes from one device to another needs somebody in between as well. That is `api/`, a few functions that Vercel finds and starts by itself, and a small Redis database.

| Function | What it keeps | How long |
| --- | --- | --- |
| `table.ts` | The moves of two people, and nothing about who they are | a week after the last move |
| `poker.ts` | The cards, the chips, and what everybody at the table wants to be called. It shuffles, and tells nobody what they may not see. | a day after the last card |
| `sueca.ts` | The same for four people, or for as many as there are and the house | a day after the last card |
| `bisca.ts` | The same for two people, or for one and the house | a day after the last card |
| `scores.ts` | Three letters and a number, ten times for each list. It plays every game once more before it believes anybody. | pinball and pool for good, the cards of the day for three days |
| `mine.ts` | What I keep in the house, for my other devices. It gets there locked, and nothing in there can open it. | a year after something in it has changed |
| `post.ts` | A note, locked as well, or where two devices can find each other. The files themselves never come by. | until somebody has read it, a week at most. For files, a quarter of an hour |


- The database comes from Upstash, by way of Vercel: in the project, under Storage, connect “Upstash for Redis” to Production and Preview. The free plan is enough. Switch off “Auto Upgrade”, which is on at first, so that it stays free. That sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`, and the next deployment finds them there. They belong nowhere else, and never in this repository.
- `mine.ts` and `post.ts` only let somebody put something in who has the password of the house. It is not written down anywhere. What the server knows is `HOUSE_LOCK`, a fingerprint of something that is made out of it. As long as there is none, the trunk in the workshop asks for a password, makes the line out of it, and says where at Vercel it belongs. The same goes for a new password. Everything is still on the devices then, so nothing gets lost.
- Without them everything else works. The sheets next to the boards and the tables in the back room say that nobody can play there at the moment, and the lists are not there.
- `pnpm dev`, `pnpm preview` and the tests keep all of it in memory, so nobody needs a database to work on this. `HOUSE_LOCK=… pnpm dev` gives that copy of the house a lock. The one of the tests, and its password, are in `test/lock.ts`.
- The free plans allow half a million questions a month at Upstash, and a million at Vercel. If it is ever too much, the database is the first one to stop. Then the pages stop asking, and the rest of the house stays open.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/data/profile.ts` | Every fact: jobs, projects, writing, reading, links. The CV, the shelf, the book and the television all read from it. |
| `src/data/neighbours.ts` | Everybody the house asks for something. No page gets through to anybody else. |
| `src/data/contributions.json` | The GitHub activity, one number per day. `src/lib/market.ts` turns it into a price: the contributions of the last twelve months. |
| `src/casa/` | The building: the camera and its walks, the time of day, the light, the page around it all. It knows how to run a room, not what is in one. |
| `src/library/`, `src/study/`, `src/workshop/`, `src/gym/`, `src/music/`, `src/finance/`, `src/planetarium/`, `src/reading/`, `src/games/`, `src/kitchen/`, `src/backroom/` | The rooms. |
| `src/pages/` | The addresses. |
| `api/` | The functions that run on a server, a few lines each. What they do is in `src/games/together/`, `src/backroom/poker/`, `src/backroom/sueca/`, `src/backroom/bisca/`, `src/games/scores/`, `src/mine/` and `src/post/`. |
| `src/mine/` | The trunk: what goes along from one device to the next, how it gets locked, and what happens when two devices have both changed something. |
| `src/post/` | The tube post: notes that can be read once, and the tube between two devices. |
| `src/server/` | What all of them need: the door that only lets in what makes sense, the lock of the house, and the line to the database. |
| `scripts/` | What happens before anybody visits: light, postcards, records, numbers. |
| `test/` | The tests that look at more than one file: `site/` with made-up neighbours, `live/` with the real ones. The others are next to what they test. |

[CONTRIBUTING.md](CONTRIBUTING.md) says how to add a record, a book, a tool, an exercise or a room. [docs/how-it-works.md](docs/how-it-works.md) says why things are the way they are. [CLAUDE.md](CLAUDE.md) is the short version for whoever works on this with Claude Code, and [REVIEW.md](REVIEW.md) is what its reviews look for.

## Adding to the portfolio

**A project, a job or an article:** add it to `projects`, `chapters` or `writing` in `profile.ts`. It turns up on the shelf, on the television and in the CV by itself, and the search finds it. A job gets a page in the book too.

**Books you have read:** fill in `reading`. They get a shelf of their own as soon as there is one.

**A scene for a new job:** until it is drawn, its page in the book is blank paper. Draw it in `src/study/book/scenes.ts`, under the same `id`, and add it to `drawn`.

**A teletext page:** add a `page(...)` call in `src/study/tv/pages.ts`. Numbers 701 to 799 are free.

Only what is already public somewhere else belongs in `profile.ts`: no clients that nobody has named, and no private repositories. `test/growth.test.ts` pretends the site has a few more years of jobs, projects and books in it, and checks that everything still finds a place.

## Whose is this

The code is under the [MIT licence](LICENSE): take it, change it, build a house of your own with it, and leave the note about where it comes from inside.

That doesn't go for everything in here. The records and the books say for themselves whom they belong to, and what other people have made keeps its own licence, see below. And `src/data/profile.ts` and the pictures in the pop-up book are my life, so please put yours in there.

## Other people's work in here

Most of what this is built on is under the MIT licence: [three.js](https://threejs.org), [Astro](https://astro.build), [Astronomy Engine](https://github.com/cosinekitty/astronomy), [qr](https://github.com/paulmillr/qr), satellite.js, fflate, gifenc. Some of it asks for more:

| What | Licence | For |
| --- | --- | --- |
| [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) | GPL 2.0 or later | Old video formats. It is a program of its own, and only gets loaded when nothing else can open a file. |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | MPL 2.0 | Films and sounds. Its encoders contain FFmpeg's AAC and LAME (LGPL), and libFLAC (BSD). |
| [ExifReader](https://github.com/mattiasw/ExifReader) | MPL 2.0 | What a photo knows about itself. |
| [magick-wasm](https://github.com/dlemstra/magick-wasm) | Apache 2.0 | Picture formats. |
| [PDF.js](https://github.com/mozilla/pdf.js) | Apache 2.0 | Reading somebody's PDF, filling in its forms, and bringing its pages into another order. It only gets loaded for that. |
| [Tesseract](https://github.com/tesseract-ocr/tesseract), by way of [tesseract.js-core](https://github.com/naptha/tesseract.js-core), and [what it knows](https://github.com/naptha/tessdata) about English and Portuguese | Apache 2.0 | Reading scans. It only gets loaded for that. There are eight small libraries inside of it, and their words are in `src/data/licences/tesseract-parts.txt`. |
| [age-encryption](https://github.com/FiloSottile/typage) | BSD | Locking files. |
| [d3-celestial](https://github.com/ofrohn/d3-celestial) | BSD | The stars, their names, the lines between them and the Milky Way. |
| [world-atlas](https://github.com/topojson/world-atlas) | ISC | The coasts on the globe. |
| [Open English WordNet](https://github.com/globalwordnet/english-wordnet) | CC BY 4.0 | What English words mean. What it doesn't know is from Webster's dictionary of 1913, which belongs to everybody. |
| [Wikcionário](https://pt.wiktionary.org), by way of [Wiktextract](https://kaikki.org/dictionary/rawdata.html) | CC BY-SA 4.0 | What Portuguese words mean. `src/reading/words/pt/` stays under this licence and the next one, and not under the one of the house. |
| [Dicionário Aberto](https://github.com/ambs/Dicionario-Aberto) | CC BY-SA 2.5 PT | The Portuguese words that Wikcionário doesn't have. It is Cândido de Figueiredo's dictionary of 1913. |
| EB Garamond, Besley, Archivo | OFL 1.1 | Everything there is to read. |

All of them want their own words to go along. The build puts these together at `/licences.txt`, see `src/lib/licences.ts`, and a test complains when something new comes without any.

Every record says in its `record.json` whom the music belongs to, and why it may be here. Every book does the same in its `book.json`, and every piece for the piano in its `piece.json`.

How much a cup of flour weighs is from [FoodData Central](https://fdc.nal.usda.gov) of the US Department of Agriculture, which is in the public domain (CC0). The recipes in the kitchen are in my own words, and each of them says which pages I have compared the amounts with.

## The five that came before

This started as five separate versions, and the library is made of three of them. All five still run at commit `bfa24d6`:

```bash
git worktree add ../casa-five bfa24d6 && cd ../casa-five && pnpm install && pnpm dev
```
