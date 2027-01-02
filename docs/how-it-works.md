# How the house works

The files say what they do at the top. This is what one has to know before opening any of them.

## One page, one house

Every address is a page of its own, made by Astro, and every page contains the whole house: the HTML of all rooms, and one `<canvas>`. Walking around changes the address, but it never loads another page. So whatever has an address can be linked to, printed, and read without JavaScript.

An address is an id: `''` is the library, `rules` is something in it, `workshop` is the room behind one of its doors, and `workshop/crop` is a tool in there. `casa.go('workshop/crop')` in the console walks there.

`src/casa/casa.ts` runs all of it: who is where, what time it is, and when there is something to draw. The first room comes with the page. The others are only loaded when somebody is about to walk in.

## A room

A room is a folder in `src/`, and `src/<room>/room.ts` puts it together. Its `open(casa)` returns a `Room` (see `src/casa/room.ts`): a stage, a place to stand, a door, a clock, and things. A thing is anything you can touch, and a place is a thing you can walk up to.

| File | What is in it |
| --- | --- |
| `plan.ts` | The walls and the furniture, in metres. Nothing in here needs a browser. |
| `stuff.ts` | What the materials of this room have in common. |
| `<room>.ts` | Builds what is in the plan. |
| `room.ts` | Puts the things in it, and opens the door. |
| `<Room>.astro`, `style.css` | What there is to read, and how it looks. |
| `light.webp`, `light.json` | How light settles in here. `pnpm bake` makes them. |

A room can also lie behind another one that is not the library, like the back room behind the games room. Then its way in is a line in `FURTHER` instead of `DOORS`, and the room in front of it has a thing with the same id that opens. `casa.ts` finds the way through all of them, and never draws more than two at a time.

Whatever can be touched has something invisible on top of it for the mouse and the finger, see `src/casa/hall.ts`. For a finger it is at least 48 pixels wide and high. Where that would lie over something else, `spared` in `src/casa/rect.ts` takes some of it away again, so people get what they touch, and not what is next to it.

A new one also needs a door in `src/casa/house.ts`, a line in `rooms` in `src/casa/main.ts`, its page in `src/casa/Casa.astro` and in `src/pages/`, and postcards. `src/finance/` is the best one to copy. Its walls, doors and cornices are three lines, thanks to `src/casa/joinery.ts`.

All rooms share x (east) and z (south), so that a door in one is a door in the other. But in every room the floor you stand on is y = 0, upstairs as well. `Room.floor` says how high that is.

While somebody reaches for a door, the library and the room behind it get drawn one after the other. A room is larger than its walls: there is a sky around it, and the sun shines through its windows and out on the other side. So from the library a room only gets drawn in the opening of its door (`opening` in `src/casa/casa.ts`), and nothing of it can end up between the bookshelves. A hand can rest on a door for an hour, so that is no reason to draw everything all the time: once the door stands still, only what moves is drawn, in both rooms.

## Light

Computers can't work out in a sixtieth of a second how light bounces around in a room. So `pnpm bake` does it beforehand: it follows the light from the sky and from every lamp, a few bounces far, and writes down how much of it gets to each point. The browser looks that up. It is the largest thing a room sends, so it gets packed as small as it goes without any number in it being off by more than one of 255. What the browser does work out by itself is the sun, with real shadows, because that moves.

- `Plan.box`, `Plan.piece` and the others put something into the plan, and with it into that light. After moving any of it, `pnpm bake <room>`.
- Things that move can't be in there. They take their light from a `probe`: a spot in the plan where it was measured from all sides. Whoever walks around, like the cat, mixes a few of them (`Probe.set` in `src/casa/probe.ts`).
- `src/casa/light.ts` says how bright the sky and the lamps are at any time of day.

## Special days

On a few days a year the library is decorated. `src/library/days/calendar.ts` is the only place that knows which ones, and it works out Easter by itself. On those days `days.ts` sends for what belongs to them, on all the others for nothing.

What has been put there for a few days is not in the light that `pnpm bake` works out. So it takes its own from the probes that the cat uses on the floor, and from the ones along the railings and on the table. It throws a soft shadow that is only painted on. The picture that is there before the room is (see [Arriving](#arriving)) shows the library without any of it.

## Materials

`made({ skin, ... })` in a room's `stuff.ts` makes a material, and `src/casa/skins.ts` has the skins: walnut, oak, brass, leather. `Bright` is for what glows by itself or has its light painted on already. `stage.solid(it)` puts something into the room and has it throw a shadow, and `stage.large(it)` has it show up in whatever is polished.

**There are very few shaders, on purpose.** A shader is a small program for the graphics card, and the card translates each one the first time it sees it. That takes a tenth of a second or more, and nobody notices on their own computer, because it remembers. Whoever comes for the first time waits for all of them. The library alone once had 32 of them, and a first visit took up to seven seconds in Safari's engine. Now nearly everything shares three versions of one text, in `src/casa/lit.ts`, and materials only differ in the numbers they hand over.

- If something needs a trick of its own, `made({ also: { ... } })` adds a few lines to that text. That makes a new shader, so several tricks share one, as in `src/music/special.ts`.
- `ahead` in `src/casa/shaders.ts` hands the shared ones over before the room is even there.
- A corner can't bring more than 16 lists of numbers, and those are taken.
- `test/site/thrift.spec.ts` counts the shaders, and complains when there are too many, or when touching something needs a new one.

## Drawing

Nothing is drawn while nothing moves. When something does, `update` says so:

- `false`: I'm done.
- a `Box3`: I moved in here, so draw this part again. That is what a cat or a clock says.
- a number: nothing to see for so many seconds.
- `true`: everything has to be drawn again. That is only for whoever changes the light of a whole room.

After something has changed from outside, `casa.next()` has everybody asked once. `casa.wake()` draws all of it, which is rarely necessary.

The sun moves on every 15 seconds, and then the whole room is drawn, unless the light is exactly the same as before, as it is for most of the night. Where the time itself can be seen, like under the stars of the planetarium, a room says `timely`.

`src/casa/sharp.ts` takes care of slow graphics cards: on the way from one place to another every picture is a new one, and if they keep coming late, they get half as many dots until somebody arrives. That is one step and never more, because a house that falls apart on the way makes people dizzy. If even that is too slow, nobody walks any more: `casa.blinks` is true, the picture fades out, and it comes back where they wanted to go. The same happens for whoever has asked for less movement, or ticked the box in the house rules. Whatever moves the camera asks `casa.blinks`, and whatever only moves asks `casa.still`. `src/casa/patience.ts` takes care of computers without any: if a single picture takes long, everything waits for it, so that nobody misses anything, but if all of them do, time goes on.

`casa.spare(chore)` is for what can wait until nobody is moving, such as getting something ready that is far away.

The open pop-up book moves all the time, and it covers half the window. `src/casa/backdrop.ts` keeps a picture of the room behind it, so that only the book gets drawn.

## Arriving

What somebody waits for has a budget: `SENT` in `test/site/thrift.spec.ts`. Until the room is there, they see a postcard of it (`src/casa/postcards/`), taken at about that time of the day and the year. `pnpm postcards` takes them again. The sun and whoever is alive are left out, because they would never fit.

The light of the first room is what takes longest, so the page asks for it before any script is there. `bring` in `src/lib/bring.ts` picks it up from there. (A `<link rel="preload">` would do the same, but Safari then loads it twice.)

If a file gets lost on the way, `bring` asks for it again, a few times. If a script gets lost, the page loads once more, and if that doesn't help, it becomes a plain page with everything there is to read.

What is on a sheet of paper is only sent for when somebody goes there (`src/casa/desk.ts`). If it needs a style sheet that nobody else needs, it asks for that with `?inline` and puts it on with `dress` from `src/casa/dom.ts`. With a plain `import`, Astro would link it on every page, and everybody would wait for it. If that gets lost, the sheet says so and has a key to try again. Safari never asks twice for the same script within one visit, so if it still doesn't come, the key leaves the house and comes in again, right to the same sheet.

The same thing happens when a new version goes online while somebody is inside: every script is called after what is in it, so the old ones that have changed are gone. `src/casa/knock.ts` finds out by looking at the page once more. Then the sheet says that the house has been rebuilt, and asks them to come in again. It doesn't do that by itself, because the music would stop and files on the other sheets would be gone. Walking into a room that is only in the new house simply opens its address.

## Neighbours

`src/data/neighbours.ts` is everybody the house asks for something, and three things go by that list:

- The house rules, on the brass stand in the library, show it to whoever wants to know.
- Every page tells the browser to let nobody else through, see `src/lib/guard.ts`. So when a sheet says that a file doesn't leave the computer, it can't, not even by mistake. Two things are not covered by that rule: a line straight to another device, and only the tube post lays one, and a voice that lives on the internet, because the browser talks to that one by itself. No book gets read by one of those before somebody has agreed, see [Books](#books). The gym takes whichever voice the browser gives it, but all it says is what comes next. The finished site has this and `pnpm dev` doesn't, so anything new has to be tried with `pnpm preview` as well.
- Every Monday somebody looks whether they all still answer, see `test/live/`.

`ask` in `src/lib/ask.ts` is how to ask them. It gives up after a while, and it doesn't come back at once to somebody who has said that this is too much. If there are two who know the same thing, the second one is only asked when the first one doesn't answer.

What the browser gets told by the server is in `vercel.json`, for the real one as well as for the one in `scripts/serve.ts`.

## Sheets of paper

Tools, workouts and records have a sheet next to them, and what is on it gets loaded when somebody goes there, before the room is ready if need be. `Desks` in `src/casa/desk.ts` does that: a sheet exports `mount({ body, tell })`, and `tell` has the thing on the bench react to what happens on the paper.

Escape leads back to the room, and the house listens for it on `window`. Whatever wants that key first, like a card that lies on top of something, has to listen on `document`. Two listeners on `window` are asked in the order they were added, and that depends on what got loaded first.

`keep(name, first, room)` remembers what somebody has picked, in their own browser. `carry(to, files, text)` in `src/workshop/desk.ts` is a link to another tool that takes the files along.

## Finding something

In the library, the search is a piece of furniture: the card catalogue between two of the doors. It is a thing like any other, but it leads nowhere, so in front of it there is a button instead of a link. It has a line of its own in `src/library/pages.ts`, because everything in `things` is a page. In all the other rooms there is a magnifying glass next to the way back. `/` does the same everywhere, and so does Ctrl+K, or Command+K on a Mac. All of that is in `src/casa/seek.ts`, and `casa.seeking` keeps the drawer open for as long as somebody is looking.

**The morning paper** is in `src/library/paper/`. `edition.ts` writes it: one story from each room, made of what that room knows anyway, so there is nothing in it that could be out of date, and nobody has to write anything. The sheet next to it (`sheet.ts`) gathers what it needs once somebody goes there. Until then the paper on the table only has its name, the date and grey lines, because nobody can read more than that from the door, and no neighbour gets asked for somebody who only walks past. Then the sheet tells the paper what to print (`print.ts`). It asks for prices once, and not every 15 seconds like the board in the finance room: a paper does not change after it has been printed. The cards are those of the real day even if somebody looks at the house at another moment, because the games room deals those.

`src/casa/everything.ts` is a list of everything that has an address: rooms, tools, games, books, records, projects, exercises. It is made of the lists that the rooms have anyway, so whatever is added to one of them can be found without anybody thinking of it. `ALSO` in there has the words that people use for something with another name, like “resume” for the CV or “solitaire” for patience. A test complains if a page is missing, or has no other words.

The list gets written down when the site is built, in `src/pages/everything.json.ts`, and only comes along once somebody looks for something (`src/casa/things.ts`). It travels as a list and not as a script, because of `sent` in `src/lib/sent.ts`: an older Safari never asks twice for a script that got lost, and whoever was without a connection for a moment would find nothing any more. How close two words have to be is up to `src/lib/search.ts`, which the finance room and the planetarium use as well.

**Whoever doesn't know what to write** leafs through the drawers below the empty field: one for each room, and one for the exercises. They are made of the same list (`drawers` in `src/casa/things.ts`), and a new room brings its own. What a card says is the sentence on the page it leads to. The back room has no drawer, because it wants to be found. Everything that can be pressed there is in `src/casa/drawers.ts`, and `finder.ts` knows nothing about it, since the finance room and the planetarium use that as well.

Whoever gets to an address that isn't there sees what comes closest to its last word, if anything does. That page looks through the same list.

What is found gets opened like any other link. If it is only a part of a page, that is what comes after the `#`, and the page has to listen to `hashchange` as well, because somebody may be there already.

## On a phone

`casa.stacked` is true when there is no room for a sheet next to the thing it belongs to, and `STACKED` in `src/casa/dom.ts` is the same question for whoever has no `casa`. A few things are only like that on a phone, and most of them only on an iPhone:

- **Not all of the library fits into the window**, so all of its doors are written down at the bottom, the way they stand: one floor above the other. On a computer nobody sees that, because there they see the doors. `FLOORS` in `src/casa/house.ts` puts them in order.
- **Whoever turns their phone** changes the size of the window first, and only a moment later does Safari say whether that makes it a narrow one. So the house asks where to stand both times.
- **A finger that goes sideways turns a page**, in every book. `swiped` in `src/casa/dom.ts` does that, and what it happens on needs `touch-action: pan-y pinch-zoom`.
- **A finger that stays where it is** begins to select words, however far away they are. Whatever somebody holds on to lies under something with the class `touch`, which says that it is not to be read.
- **Slides, dates and menus look like Apple’s own** unless somebody has dressed them: white, round and with a shadow. A slide is a `level`, and `test/styles.test.ts` complains about any that is not.
- **A finger needs more room than a mouse.** Where there is one, keys, choices and ticks on a sheet are 44 pixels high, see `pointer: coarse` in `src/casa/sheet.css`. And on its side, a phone has its camera or a round corner where the sheet ends, so the words keep away from there. `test/site/everybody.spec.ts` measures both, on every sheet.
- **A photo may know less than the one on the phone.** Android hides the place from apps unless they ask for it, and Safari [loses it](https://bugs.webkit.org/show_bug.cgi?id=263192) when the photo is taken straight from a page. Nobody tells the page. So if there is no place in a photo, the metadata tool says that the original may still know it, see `doubt` in `src/workshop/kit/notes.ts`. This is what others have written about it. I have not tried it with real phones yet.
- **Safari adds a little noise to every gradient on a canvas**, to each colour on its own. Where something fades until almost nothing is left, that comes out as red and green dots. `spot` in `src/casa/spot.ts` works out such a thing pixel by pixel.

How well the house runs on somebody’s phone is something I can’t find out, because nobody gets counted. So the house rules have a place where they can find out by themselves, at `/rules/#pace`, and tell me if they like. `pace.ts` in `src/library/rules/` walks through four doors with them and counts the pictures on the way, and `stroll.ts` says what the numbers mean. Nothing gets sent.

## Workouts

`plan()` in `src/gym/training/session.ts` makes a workout out of a few wishes. It never leaves anything to chance that somebody would notice:

- **What to train** gets most of it. `ORDER` says which muscles get their turn, and how often, for every kind of day.
- **The first three exercises stay the same** from one time to the next, because nobody gets better at something they do once. The others take turns.
- **Nobody trains the same muscle twice in a row.** It would still be tired, and the second exercise would bring less. If the order cannot be changed so that it fits, a different exercise steps in, and for that there is `spare`.
- **There is one exercise with jumps at most**, and none for whoever does not want any. The warm-up walks before it jumps.
- **Whatever somebody swaps** gets replaced by something for the same muscles, and all of the above still counts.
- **Whatever has a left and a right, or goes two ways round,** says when to change. The sides are two steps of the plan (`side`), and so are the two ways round (`turns` in `exercises.ts`, `back` in the plan), and the coach shows the one it is about. Only what goes one after the other, left, right, left, needs no such word.
- **What somebody leaves out doesn't count.** It is not in the diary, however much of it was done, and its other side gets left out as well. One side without the other is half a set, and half a set is none.

There are not many possible wishes, so `test/training.test.ts` simply goes through all of them, sixty workouts in a row and every single swap. If a new exercise breaks one of these rules, that is where it shows.

**Easy on the hands** is a plan of its own, for hands and wrists that need a rest. Nothing in it puts weight on a palm, needs a grip or bends a wrist back, and nothing jumps, because whoever falls lands on the hands. An exercise only gets in if it has `hands`, a sentence that says what they do meanwhile, and `BEST` has a list of its own for every part of the body. What looks harmless on paper often isn't, a plank on straight arms for example, so nobody has to take the word of that list: `test/hands.test.ts` asks the coach. It looks at both hands at forty moments of every exercise, and sees whether they hold something, make a fist, bend, or lean on something without the elbow. The plan doesn't ask why somebody needs it, and the house only remembers that they do on the device they said it on, or in the trunk. Its address is `/gym/workout/#hands`.

## Sound

A browser only makes a sound after somebody has touched the page, and starting the loudspeakers takes a moment. `loudspeakers()` in `src/casa/loud.ts` gets them ready early, and everybody shares them. The record player's needle, the platter and the pitch of the music are one piece of arithmetic in `src/music/player/works.ts`, and it runs right where the sound is made, see `worklet.ts`. While nothing moves, that thread sleeps, and the page does the arithmetic itself. Both count the words between them, so that nothing gets lost when one takes over from the other.

## The piano

The grand piano in the music room teaches how to play. Everything that is arithmetic is in files without a browser in them, so nearly all of it can be tested without making a sound: `notes.ts` knows the keys, `score.ts` reads a piece, `follow.ts` judges, `reach.ts` knows what a hand can do, `print/staff.ts` says where every dot goes, and `sound/` makes and recognises notes. What does need a browser is in `practise.ts`, `stand.ts` and the sheet.

- **It waits first, and counts later.** `Patient` stands still until the right key is down, and says where that is from the wrong one. `Timed` goes on with the beat. Somebody who still looks for the keys learns nothing from being late, so a lesson only begins with the beat if it is about time.
- **Everything that can be played goes through `hub.ts`**: the mouse, fingers, the keys of the computer, the keys in the room, a cable and the microphone. Whoever judges doesn’t know where a note comes from.
- **The sound is made here, not recorded.** An organ has partials that are exactly two and three times as high as the lowest one. Strings are stiff, so theirs are a bit too high, and they fade, the high ones sooner, fast at first and then slowly. `strings.ts` works that out for thirty notes, in a worker, and the keys in between borrow one and turn it a little. Recordings of a whole piano would be many megabytes.
- **Time has one clock**, and that is the one of the loudspeakers. Sounds are handed over a seventh of a second ahead, so a busy page doesn’t stumble. `heardAt` says when a note really leaves the loudspeakers, and that is what somebody gets compared with. Otherwise everybody with wireless headphones would be late.
- **The notes are drawn as they are needed.** `engrave` says where everything goes and `draw` makes an SVG of it, so a phone gets fewer bars in a line instead of a smaller picture. Below it, all of it is also there in words.
- **On a phone each hand gets a keyboard of its own**, one above the other, as soon as a white key would be narrower than 27 pixels.
- **The pedal is explained but not judged.** With a mouse there is no foot, and the microphone can’t hear one.
- **What somebody has done travels in the trunk**: which lessons, how fast a piece went, and which bars need another look. How they like the page stays on the device. Nobody counts days in a row.

**The microphone hears one note at a time.** `pitch.ts` looks for the time after which a sound repeats itself. A chord doesn’t repeat itself in a way that says what is in it, so of a chord one right note is enough, and the sheet says so. A note that still sounds gets taken away before the next one is named, because a C and an E together repeat themselves like a much lower C. I measured that with 116 pairs of notes from `strings.ts` where the first was held a tenth of a second too long, with a bit of hiss: 75 were wrong before, and 13 are now. All of those are an octave or a twelfth above a note that hasn’t gone yet, and there it says nothing, or hears the old one again. With the pedal down it is not to be relied on. All of this was measured with notes that the house has made, not with a real piano in a real room. While it listens the house keeps quiet, or it would hear itself.

**A cable** needs Web MIDI, which Safari doesn’t have. The sheet says so instead of showing a button that does nothing. The browser only asks for either of them after somebody has pressed the button, and both are let go as soon as they leave the piano. `vercel.json` allows the microphone to this site and nobody else. It doesn’t name `midi`, because whatever isn’t named there is allowed to the site itself anyway.

## Prices

Nobody gives away the prices of a stock exchange to be shown on a page. So there are two kinds in the finance room, and everything says which one it is.

- **Live ones** come from Binance, where contracts follow shares, funds, metals and currencies around the clock. They need no key, and they are at most a few cents away from the exchange while it is open. At night they are what people expect. `src/finance/market/live.ts` asks for them every 15 seconds, once for everybody who wants to know, and only while somebody is there. A contract that has ended still answers, with its last price. So whatever nobody has traded for six hours has no live price any more, and TradingView steps in. In some countries, like the United States, Binance answers nobody, and a page is not even told why. Then the sheet shows what TradingView says, and the board stays empty. GitHub's computers stand there as well, so the daily check leaves out what only Binance knows.
- **Official ones** are what TradingView lets everybody put on their page: charts, indices and the numbers of a company, some of them a quarter of an hour late. They draw themselves, and [the rules](https://www.tradingview.com/policies/) say that nobody else may touch what is in them. Nothing goes to TradingView before somebody has picked something. See `src/finance/market/widgets.ts`.

`src/finance/market/names.txt` is what the search knows. `scripts/refresh-market.mjs` makes it out of the lists of the exchanges and of Wikidata, and adds which of them have a live price. It also brings the holidays of Hong Kong. All other holidays are worked out in `hours.ts`, so the clocks are right in years nobody has printed a calendar for.

## The sky

Everything in the planetarium is where it really is, and most of that gets worked out in the browser.

- **Stars** don't move, so they are a file: 5,044 of them in 30 KB, made by `scripts/sky.mjs`. `Dome` turns them to where they are at that moment.
- **The sun, the moon and the planets** come from Astronomy Engine, see `src/planetarium/sky/heaven.ts`. `tonight.ts` finds out what comes next: nightfall, eclipses, shooting stars.
- **The sky behind a phone** follows what the phone says about how it is held. `src/planetarium/held/aim.ts` turns that into a way to look, and its test puts it back together the long way. Android counts from the north. An iPhone counts from wherever it was and has a compass next to that, which only means something while the phone is fairly flat, so that is when `phone.ts` listens to it, and the rest of the time the phone knows better how far somebody has turned. Compasses point to the magnetic north, and that is off by a degree or two in Lisbon and by more than ten in New York. Instead of guessing, the sky can be pushed to the side until it fits.
- **Missions** follow paths by JPL. A browser can't ask for those, so `scripts/refresh-space.mjs` does, and keeps only as many points as it takes to stay within a millimetre on the table. Things in the future change now and then, so it is worth running once in a while.
- **Satellites** come from CelesTrak as a handful of numbers each, and satellite.js knows where that puts them. After a few weeks these numbers are worth nothing, so nobody gets shown a place that is only guessed.
- **Launches** come from the Launch Library. It allows 15 questions an hour, so `sparing` in `src/lib/ask.ts` keeps every answer for a while, and shows an old one rather than none. Around a start that while is short, because somebody may stop the countdown, and then the clock in here has to stop as well. It also guesses the catalogue number of something that has only just been launched, and is wrong at times. `src/planetarium/live/whose.ts` notices, because a satellite has to fly over the place it was launched from.

Sums like these are easy to get wrong without anybody noticing. So the tests compare them with what others have worked out: JPL for planets and paths, the Naval Observatory for the times of the sun and the moon, and the International Meteor Organization for shooting stars.

## Books

An e-book, a web page, a PDF and a plain text all become the same thing: chapters, made of blocks, made of letters. `src/reading/text/` does that, and it needs no browser. **Letters are counted from the beginning of a book to its end, and everything else is one of these numbers:** where somebody has stopped, where a note leads, what the search has found, and which word is being said right now.

**The open book.** The browser itself breaks the lines and fills the pages, because it knows how: a chapter is laid out in columns, and every column is a page, see `src/reading/book/laid.ts`. So it is real text that can be marked, searched and read by a screen reader. Real text can't bend, though. When a page turns, `paint.ts` paints the same letters in the same places, and that picture goes around the paper. A test compares the two, and nobody should be able to tell which is which.

**Reading aloud.** `teller` in `src/reading/tell/` is whoever reads, and it only knows letters as well. There are two kinds:

- `Voice` is the computer. It uses the voices that come with it, so nothing gets loaded and the text stays where it is. Some browsers also have voices that live on the internet (`localService` is false), and those get the text. So the teller only picks one by itself if it lives in the computer. If there is none for that language, it says so and waits until somebody agrees, and that is the same as picking the voice by hand: it is remembered for the language. The ones from the internet can be on the list a moment before the others, so nobody gets asked in the first few seconds. And nothing gets read before there is a list, because without a voice the browser takes one of its own choice. `Voice` always hands over two lines at a time, or there would be a gap after each of them. Voices fall silent for no reason now and then, so somebody keeps watch and asks again.
- `Tape` is a person, recorded by [LibriVox](https://librivox.org) and played from the Internet Archive, once somebody presses Listen. `heard.json` says when each line is said, if a computer has listened to that recording before. If not, it is only known roughly where they are, and nothing gets marked.

While somebody reads, or the film in the vault is on, `talk.on` in `src/casa/talk.ts` is true, and everything else that makes a sound gets softer.

**What a word means** is on a slip of paper, see `src/reading/book/slip.ts`. Both dictionaries belong to the house, `src/reading/words/`, so nobody else ever hears which word it was. There are some 130,000 words in the English one and 170,000 in the Portuguese one, about 4.7 MB each. They are cut into 160 pieces of 30 KB, and only the piece with the word in it gets sent for. `scripts/words.ts` makes them out of four open dictionaries, two new ones and two of 1913 for what the new ones have forgotten, which is a lot of what old books are made of. The slip says which one is speaking.

- **Where to touch.** On a phone the outer thirds of a page turn it, and that stays so, because nobody should have to aim to turn a page. A touch in the middle looks a word up, and so does holding any word, wherever it is, until it is marked. The slip has arrows that go to the word before and after. With a mouse a click is enough, unless somebody is being read to. Then a click still means “read from here”. With a keyboard there is a button, and then the arrows.
- **From “went” to “go”.** `bases.ts` knows how words change, in both languages, and only offers guesses. What counts is whether the dictionary has one of them. A word that is broken across two lines or two pages is one word, because letters are counted and lines are not.
- **If it isn't in there, the slip says so.** I let it read four books from the shelf, and it knew all but about one in a hundred of the words on a page. Most of the rest were names.

**What somebody brings along** gets opened by a worker of its own and is kept in their browser, see `src/reading/own/`. An audiobook can be many files or a single one, and if there are chapters inside of it, `src/lib/chaptered.ts` finds them. Nothing of all that leaves the computer, unless somebody lets a voice from the internet read it. A private window may refuse to keep it. Then it is gone when the page closes, and the card says so.

**The bindery** makes a PDF out of an e-book, and an e-book out of a PDF, in a worker of its own, see `src/reading/bindery/`. It opens a book the same way the shelf does, so whatever the reading room understands can be bound:

- **To paper.** `pages.ts` sets the pages itself, because a browser can only print through its own window. `lines.ts` looks at a whole paragraph before it breaks its first line, so that no line ends up full of holes. A page doesn't end with a heading, or with a single line of a paragraph. What comes out has real letters that can be searched and copied, a table of contents, and links that work. The fonts in `letters/` have Latin, Greek and Cyrillic. Everything else, like Chinese, Arabic or a cat, gets drawn by the browser and goes in as a small picture of itself, with the letter behind it, so it can still be searched.
- **To an e-book.** A PDF doesn't know what a paragraph is. It only knows where each letter is. `src/reading/text/print.ts` and `pdf.ts` work out the rest: paragraphs that go on across pages, headings, what is a footer and not part of the story, and where the pictures were. `write.ts` puts it into an EPUB. `pnpm bind` uses the same one.
- **A scan** has no letters at all, only photographs of them. Somebody has to read those first, see “Reading what was scanned”. What comes out of that goes the same way as the letters of any other PDF, so it ends up with paragraphs and chapters (`src/reading/text/scan.ts`). Such a book is a guess, and in ten years nobody will know that any more. So it says so itself, on its first page, with the number of words it was not sure of. A page nobody can read goes in as a picture. Whoever doesn't trust all this gets pictures of all the pages, as before.

Making a book there and back again should change nothing, so a test does just that with two whole books. What is in them has to be the same, letter for letter.

**The fire and the rain** are noise that has been shaped, see `src/reading/noise.ts`. There is no recording, so they belong to nobody.

## Films

`Film` in `src/casa/film.ts` is a place where a film from YouTube can be seen. It is YouTube's own player, because nobody else may play them, and [YouTube has rules for it](https://developers.google.com/youtube/terms/required-minimum-functionality): large enough, nothing on top of it, and it only starts where somebody can see it. That is why a film stops when somebody leaves the room, while a record goes on. For the same reason nobody can take just the sound out of it.

Nothing comes from YouTube, and nothing goes there, before somebody has asked for a film. An address with a film in it isn't enough, it only offers the link.

A record that YouTube plays has nothing in its groove. `Pair` in `src/music/player/pair.ts` keeps the needle and the film together, whoever of the two gets moved.

On an address made of numbers, like `127.0.0.1`, YouTube refuses to play most music. On `localhost`, and on a real domain, it plays.

**The vault** in the finance room shows one film and no other, see `src/finance/film.ts`. YouTube's player always offers more of them, in a corner of its own, and its rules say that nobody may cover that. What somebody picks there opens on YouTube, in a new tab. If the player ever starts it in here instead, `src/finance/sheets/vault.ts` puts the right one back on. At the end it takes the player away, before it can fill up with others. How far somebody was is kept in their browser.

The door is part of the plan, but it has tags, see `MOVES`. So `vault.ts` can take it off the wall and have it swing. The light has only been measured with the door closed. That is close enough: it is dark steel in front of dark stone.

## What a film knows about itself

Every program and every phone has its own name for the same thing, and its own place for it. `labels.ts` in `src/workshop/kit` collects whatever is written in a file, as it is written there. `filmed.ts` knows what those names mean, and says it in plain words. It never reads a file itself, so a test can hand it anything.

A clean copy holds the same picture and the same sound, bit by bit, in a new box. An MP3 doesn't even get that: its notes are glued on in front and behind, and packing it again would lose the note about how much silence to skip. Transport streams (`.ts`, `.mts`) don't get one, because cameras write the date in between the pictures there, and nobody should be told that it is gone.

Nor is a picture packed again for that, if it can be helped. ImageMagick only keeps 8 bits for every colour in here, and a good scan has 16. `tiff.ts` in `src/workshop/kit` takes over what belongs to the picture, byte by byte, and nothing else. A TIFF with something in it that it does not know goes to ImageMagick, and then the sheet says what that costs.

Cutting a picture, turning it into another format or putting it into a PDF is often the last thing somebody does before they send it. So these leave out where it was taken, and the first two ask, with a tick that is there from the start. `place.ts` empties what the satellites said, and the names of towns, and leaves the date and the camera alone. Afterwards the sheet reads its own file once more, and does not hand it over if the place is still in there.

The ffmpeg that is there for old formats has a mistake in it: half the time, it never finishes writing a JPEG. So it writes PNGs. `old.wmv` in `test/files` is a film it happens with every time.

## Cutting without saving again

Saving a film again makes it a little worse every time. So **Cut a film** takes the same bits, only fewer of them, see `cuts.ts` in `src/workshop/kit`. There is a catch: most pictures in a film only say what is different from the one before, and only every few seconds there is a whole one. A film can only begin at one of those, so the sheet says where that is. Whoever wants another moment can have the picture saved again, and the sound still stays as it is.

What gets lost on the way depends on the file, and there is no list of it. So `terms` cuts off a tenth of a second, compares what it says about itself with the original, and the sheet says what is missing before anybody presses the button.

**PDF pages** works the same way. PDF.js, which the reading room has as well (`src/lib/mozilla.ts`), copies whatever belongs to a page, and nothing gets drawn again. If all pages come from one file, its password stays. If they come from several, it is gone, and so are their titles and authors. The sheet says so beforehand, and afterwards it opens what came out and counts the pages.

## Writing on a PDF, and making it smaller

PDF.js reads PDFs, and it can fill in a form. It can't put a signature on a page, and it can't make a picture on it smaller. So there is a small reader and writer of our own, `objects.ts` in `src/workshop/kit`. It knows what a PDF is made of, and nothing about how it looks. A file it does not understand completely, it doesn't touch: then PDF.js has to write it anew first (`tidy.ts`), and whatever that loses, like a password, the sheet says beforehand.

**Sign a PDF** puts whatever is new behind the end of the file, the way PDFs are meant to be changed (`append`). All that was there before stays as it is, byte by byte. Signatures are lines and no picture, as long as somebody has drawn them, so they are sharp on paper. Letters that not every program has go in as a picture (`onto.ts`). A signature stays in the browser only if somebody has ticked that, and the trunk never takes it along.

**Smaller PDF** writes the whole file anew (`write`): packed better, with everything that is in there twice only once, and without what nothing points at. Then it looks at the pictures (`slim.ts`). It follows the drawing of every page to know how large each of them really is on the paper, and only takes away dots that are too many for that. It leaves a picture alone if the result would hardly be smaller, if somebody has been through it before, or if it is of a kind where I can't be sure about its colours. A browser can only write JPEGs with colour in them, so the ones for grey pictures come from `grey.ts`. In the end it draws a few pages from before and after, and if they don't look the same, nobody gets the file.

`test/paper.ts` makes PDFs out of a few lines, for tests that need one with something special in it.

## Reading what was scanned

`src/lib/scan/` reads the words on a picture of a page. The workshop uses it, and so does the bindery. What reads is [Tesseract](https://github.com/tesseract-ocr/tesseract), in a worker. I only took its core, and not the package that most people use with it: that one sends for its parts somewhere else unless it is told not to, and brings eight more packages along, to do what `scan.worker.ts` does by itself. The core, and what it knows about a language, come from the house: 4 MB for English, 2.5 MB for Portuguese, 5.5 MB for both. Nobody sends for that before there is a page to read, and it only goes into the pocket together with the other large engines.

**Nearly everything is decided before it starts reading.** Tesseract learned from clean and level pages, and somebody with a phone has neither. So `light.ts` does three things first:

- **The grain goes.** In the dark, a camera sees dots that are not there. With too many of them, Tesseract takes the whole page for a photo of something, and reads nothing.
- **The light becomes even.** The brightest dots around a place say how much light there is, and everything gets measured against that. So a shadow is gone, and so is the yellow of old paper.
- **The lines get level.** It tries some hundred angles, and takes the one where the feet of the letters lie in the neatest rows. That also tells whether a page lies on its side. Upside down looks just as neat, so there it has to read the page both ways, and it only does that if it understood next to nothing.

I have drawn the same two pages, one in English and one in Portuguese, the way a camera would see them in thirteen situations, and counted the wrong letters:

| The page is | As it is | Only level | Level, and even light |
| --- | --- | --- | --- |
| clean | 0 % | 0 % | 0 % |
| crooked by 5 degrees | 0.2 % and 48 % | 0 % | 0 % |
| crooked by 9 degrees | 100 % | 0 % | 0 % |
| half in the shadow | 9 % and 6 % | 9 % and 6 % | 0 % |
| a photo: crooked, a shadow, little light | 79 % and 72 % | 100 % | 0 % and 0.1 % |
| a bad photo: the same, and darker | 100 % and 96 % | 100 % | 0.4 % |
| on a dark table | 92 % and 100 % | 0.4 % | 0.4 % |

So neither of them is enough on its own. Real pages are worse than mine: they are bent, and printed on bad paper. What it can't do is flatten a page that is curved, or one that was photographed from the side.

**It expects English and Portuguese at once**, unless somebody says otherwise. Reading Portuguese as English gets every accent wrong, and Tesseract is quite sure of it. Expecting both gave the same results on my pages as expecting the right one, in about the same time. If a page looks like another language, the sheet says so after the first one.

**How sure it is** comes from Tesseract, for each word. Below 80 of 100 a word gets underlined, and the sheet leads from one to the next. Whoever changes a word has taken care of it. A line below 35 is a stain or a drawing, and it stays out, but the sheet says how many there were. It can also be quite sure and wrong, and the sheet says that as well.

**Two hundred pages** go one after the other. While one is being read, the next one gets drawn, and nobody keeps more than these two. Whoever stops keeps what has been read until then. Stopping ends the worker, and that gives all of its memory back. I have read twenty-four pages in one go, and from the sixth one on Tesseract had 36 MB and did not ask for more. I have not read two hundred.

## QR codes

`qr.ts` in `src/workshop/kit` makes a code, and before anybody gets it, it reads its own code back. The camera and a photo go through the same reader. What it finds is only shown: an address never opens by itself, because nobody can see where a code leads before reading it.

## A developer’s drawers

Five small tools on one page, because whoever needs one of them usually needs the next one a minute later. Each has its own file in `src/workshop/tools/drawer`, and its sums are in `kit`. All the work is done in a worker. An answer that comes after the next question is thrown away, and a long one only shows its beginning. Copying and saving still take all of it.

`json.ts` reads JSON itself, and never makes anything out of it. A browser would turn `12345678901234567890` into another number, and if a name is there twice, it would throw one away. Here every number, name and string stays as somebody has written it, and only the space between them changes. It also knows what it was expecting when something goes wrong. What browsers say then is different in each of them, and some don't say where.

`compare.ts` looks for the shortest way from one text to the other, which is what Myers wrote down in 1986. With two long texts that have nothing in common that takes forever. So it gives up at some point, and holds on to the lines that are there exactly once on both sides. The answer is still right then, only not always the shortest. A changed line says so with a sign and a word, and what is different in it is crossed out or underlined. Red and green are only on top of that.

`stamps.ts` gets the other way around from a browser, because browsers only know what time it is somewhere at a given moment, and not which moment that was. So it tries every offset there is around that day. Once a year nothing fits, because the clocks skipped that hour, and once a year two do. The sheet says both.

MD5 and SHA-1 are only in there to check old files with. They are labelled, because somebody can make a second file with the same one.

## Recording

`recorder.ts` asks for nothing before somebody has pressed the key, and switches everything off as soon as they stop, leave the sheet or close the page. Whoever takes too long to say yes may find that nobody is there any more, and then what comes is switched off right away. While it goes on, a lamp is lit on the thing in the room, there is a sign on the sheet, and a dot in the title for whoever looks at another tab.

A browser writes a recording as it goes, and at its beginning it can't know how long it is going to be. What comes out often has no length, and many players can't wind it forward. So the same picture and the same sound go into a new box afterwards, the same way as in a clean copy. Nothing gets saved a second time. If that fails, the sheet hands over the first one and says so.

It takes an MP4 if the browser can write one, because that plays nearly everywhere. A window can be made larger in the middle of a recording, though, and a phone can be turned around, and an MP4 then has pictures of two sizes in it. So those two become a WebM where that is possible.

`Permissions-Policy` in `vercel.json` allows this house the camera and the microphone, and nobody it shows in a frame. If it says `camera=()`, a browser says no before it asks anybody. `pnpm dev` doesn't send it, so try that with `pnpm build && pnpm preview`.

## Games

In the games room, three look at the same game: the table, the sheet next to it, and the keyboard. None of them knows about the others. Each game is one object (`match.ts`, `game.ts` or `play.ts`), and whoever wants to know when something has changed asks it with `hear`.

- **Chess** thinks in a worker, so that nothing stutters meanwhile (`chess/think.ts`). It looks a number of moves ahead, and how many depends on what somebody has asked for. The gentler it plays, the more often it takes a move that is only nearly the best one.
- **Looking back at a game of chess** is the same engine, and it has to be careful with what it says (`chess/hindsight.ts`). It begins with the last position and goes back to the first one, because whatever it has found out about the end helps with what came before. After that, it takes a second and longer look at the few moves that seem to matter, at the one that was played just as long as at the one it likes better. It only calls something a mistake if the scales have clearly tipped, and by more than that if it can't say what was lost. Moving from 9 to 11 pawns ahead is no mistake, so it counts what somebody's chances were, and not pawns. Long sacrifices are beyond it: in one of the most famous games there are, it takes a brilliant move for a bad one, and the sheet says that this can happen. A slow phone looks less closely, and at fewer moves a second time. So a game of eighty moves takes about half a minute, and less than a whole one on a computer that is eight times slower than mine. It misses more there.
- **Nobody gets help.** There is nothing to look back at before the game is over. It happens on a copy of the moves (`chess/lookback.ts`), so the game itself never knows about it, and if somebody takes their last move back, all of it is gone.
- **Pool and pinball** calculate a thousand steps a second or more, no matter how many pictures the screen shows. So the same shot ends in the same way on a slow screen and on a fast one. On the billiard table the balls really slide, roll and spin, and the tests compare that with what physics says about them: whoever is hit in the middle rolls with five sevenths of its speed in the end.
- **Patience** can't always be won, and nobody can tell from looking at it. So `scripts/deals.ts` has played thousands of deals to the end, and `patience/deals.ts` only has those that can be won, a year of them for each way to play. If the way of shuffling changes, the script has to run again. A test would notice. A hint comes from the same search (`patience/solve.ts`), in a worker. It only says that a game is lost if it has tried everything that is left, and that includes taking cards back from home. If there is too much to try, it gives a plain hint and says nothing. Nobody hears about it without asking, unless they have been through the whole stock twice and done nothing. With the cards of the day, a hint never shows the way, because there everybody wants to need the fewest moves.
- **Where to stand** is not written down anywhere. `fit.ts` goes as close as it can while the whole board stays in the free part of the window, and that is a different spot on every phone.
- While somebody plays, what they see of the rest of the room is a picture of it. Only what is on the table gets drawn.
- **The books on how to play** (`books/`) are not films that somebody has recorded. A page says how the board stands and what somebody does, `books/films/` has the game play that, and `books/draw/` draws it. So a book can't show a move that the game would not allow, and when the rules change, the pictures change as well, or a test says which page is not true any more. Browsers don't all round the last digit the same way. That is why the tests also play every shot a hair to the side, and nothing may come out differently.

### With somebody else

Two people play at a table that lies on a server, see `src/games/together/`. The files in `api/` are the only things in this house that don't run in somebody's browser.

- **Slips of paper.** On a table there are slips, each with a name: who sits where, the first move, the second one. Once a slip is there, nobody can change it (`store.ts`). So it doesn't matter who is faster when two do something at the same moment, or when a browser sends the same move twice because it has not heard an answer.
- **The server knows the rules.** It is the same file that the browser has, so nobody can put anything on a table that the game wouldn't allow. That is also why the imports in there end in `.ts`: Vercel and Node read them the way they are.
- **Whoever has the link** can take the free chair or watch, and nobody can guess one. A browser makes up a key for its own chair and keeps it. The server only writes down a fingerprint of that key, and neither a name nor an address.
- **Asking again and again** is less elegant than a line that stays open, but two moves a minute don't need one, and Vercel would cut it after five minutes anyway. `pace.ts` says how often: every two seconds right after a move, once a minute when somebody thinks for long, and not at all when nobody is there.
- **Pool sends the shot, and not where the balls end up.** Three computers work that out: both players' and the server. They have to agree to the last digit, or the next shot would be a different one. Browsers may round a sine as they like, but adding, multiplying and square roots are the same everywhere. So the balls only use those, and `games/exact.ts` makes the rest out of them. A test reads the files and complains about any other sum.
- **There is an end to everything**: 100 new tables a day, 600 moves in a game of chess and 200 shots at pool, and a week until a table that nobody touches gets cleared away.

### The back room

Up to six people sit at the table for poker, four at the one for Sueca, and two at the one for Bisca, see `src/backroom/`. All of them borrow from the other tables how often to ask (`Asker` in `games/together/asker.ts`). The rest is different, because here somebody has secrets. What they have in common is in `table/`: how somebody gets a chair and keeps it, and how a slip gets written.

- **The server is the dealer.** `game.ts` in each of the folders has the rules, and only runs there. It shuffles with dice that nobody can predict, and `seen` in the `service.ts` next to it is the only place that decides who gets sent which card. A browser never gets one that its owner may not see, so there is nothing to find for whoever looks behind the scenes. A test listens to everything that both of them are told.
- **One slip at a time.** There is no list of moves, because that would give the cards away. The whole table is one slip with a number, and whoever does something writes the next one (`write`). If two do so at the same moment, one of them finds that number taken, and looks again.
- **Nothing happens by itself.** No clock runs on the server between two questions. Whoever asks next makes up for what should have happened meanwhile (`tick`): somebody was too slow, or it is time for the next hand.
- **Everybody sees the table from their own chair.** `layout.ts` turns it around, and has two sizes: the whole table, and a closer one for a phone. A test makes sure that nothing in there lies on top of anything else.
- **`hands.ts` says which hand of poker wins.** The tests go through all 2,598,960 hands of five cards and compare how many there are of each kind with the numbers everybody can look up.
- **There is an end to everything** here as well: 45 seconds to decide, ten minutes until the chair of somebody who does not answer is free again, 60 new tables a day, and a day until one that nobody touches gets cleared away.
- **At poker, what somebody had waits for them** (`former`), or getting up would be a way to get new chips. And whoever gets up right after a hand keeps the chair until the next one, because it still says there who has won.
- **One bad answer is not the end.** The server says that it is closed whenever something goes wrong behind it, and that may only have been this one question. So a browser in the middle of a game asks a few more times before it believes it (`STUMBLES` in `asker.ts`).

Sueca has a few things of its own:

- **The house takes every chair that is free.** Four people are hard to find, so one is enough. Whoever comes later takes over from the house, cards and all, and whoever leaves gives them back. But nobody gets to see two hands in one round: until it is over, somebody can only come back to the chair they had (`bound`).
- **The house doesn't cheat.** `house.ts` gets what somebody on that chair could know, and nothing else. It imagines ways the other cards could lie that fit everything that has been played, a few dozen of them, plays each to the end, and takes the card that does best. A test gives it other cards behind its back and expects the same answer. It wins about two games out of three against somebody who follows good habits without counting cards.
- **The server is ahead of everybody.** It plays for the house as soon as somebody has put down a card, and sends all of it at once. `table/tricks.ts` in the browser puts one card after the other on the table, with a moment to look at each trick. The time that takes is in `round.ts`, because the server has to know it as well: it is not taken off the 45 seconds of whoever comes next.
- **There is no clock for whoever is alone.** It only runs if somebody else would have to wait.
- **A hand is held above the edge of the table.** The table is small, so the cards reach over the edge of the cloth, and the wood around it is a bit higher. Lying lower than that, part of a hand would be gone whenever the whole room gets drawn. `HELD` in `sueca/layout.ts` says how high.

Bisca does all of that the same way, and with the same cards. What is different:

- **The server keeps the pack, and nothing else.** Who has got which card follows from who has won which trick (`gets` in `bisca/round.ts`), so there is no second list that could say something else. A test plays thousands of rounds with real piles next to it, and looks after every card where all forty of them are.
- **A card can be there before somebody has drawn it.** The server sends it along with the end of the trick, and the browser keeps it to itself until that trick is gone. What is still in the stock never gets sent at all.
- **The house counts.** As long as there is a stock, it has to guess like at Sueca. After that, whoever has watched knows what the other one holds, so it goes through everything that can still happen in the last three tricks. It wins about two rounds out of three against somebody who follows good habits without thinking ahead, and about nine out of ten against somebody who plays anything.
- **There are as many rules as there are cafés.** `bisca/round.ts` says which ones these are, and where they come from. The sheet says what is different at other tables, because whoever has learned it from their grandmother will look for that first.

### The lists of the best

- **Nobody is believed.** Whoever wants to be on a list sends what they have done: every shot, every move of a card, or at which step of the machine which flipper went up. The server plays all of that once more, and only takes the number that comes out (`games/scores/service.ts`). None of it is kept, only three letters and the number.
- **Among equals, whoever was first stays ahead.** So a list also knows how many were there before somebody with the same result, and nothing about when that was (`rank` in the same file).
- **What does not get onto the list costs nothing.** The server looks at that first, and plays the game again only if it would be good enough.
- **The tests only ask.** Every Monday they go through the real house, and nobody in them is real. So there they put a question mark behind their three letters: the server plays the game again like any other, says what comes out, and writes nothing down. `onlyAsks` in `test/site/house.ts` sees to that for everybody who comes in by `visit`, whatever the test is about.
- **The cards of the day** come from the same deals as all the others, which can all be won, one after the other. A day ends at midnight in Greenwich, so everybody has the same one, and whoever has begun before midnight may still finish.
- **A browser doesn't ask often**, and Vercel remembers each list for a minute, so a hundred visitors are one question to the database.

## Cooking

Everything the kitchen knows about a recipe it reads from plain lines, see `src/kitchen/`. What is kept is what somebody has written, and the sums are done again every time somebody looks. So when the house learns a new word, it also understands all the recipes that are in the box already, and a line it does not understand is never lost: it stays as it is.

- **Reading a line** (`sums/read.ts`) takes it apart into an amount, a unit and a thing, in English and in Portuguese. “3–4 cloves of garlic” is from three to four, and “salt to taste” has no amount, so nobody multiplies it.
- **Writing an amount** (`sums/write.ts`) is the other way round. Nobody has a spoon for 0.4999, so it rounds to what can be measured, and the larger something is, the more coarsely. Eggs and bay leaves only come whole. If that is off by much, there is a note.
- **From a cup to grams** only works for things of which the US Department of Agriculture says how much a cup of them weighs (`sums/dense.ts`). Everything else stays in cups.
- **Twice as much does not take twice as long.** `advice` in `sums/times.ts` says in a few words what somebody has to look out for when they change a recipe by much: the tin, the pot and the time. It does no sums about that, because those would be made up.
- **The shopping list** (`sums/gather.ts`) adds up whatever is the same thing, and turns units into each other where that is honest. A tick also remembers how much it was for. If one more recipe needs more of it, the tick is gone.
- **The timers** (`timers/`) don't count. Each one knows at what time it is over, so it is right no matter how long a phone has slept. A page that nobody looks at may sleep, but a worker may not, so that one does the waiting. As long as there is a timer, every room loads `bell.ts`, and that rings for three minutes, or until somebody has heard it. After that it only says so. A phone with a dark screen can't be woken by any page, and the sheet says so.
- **In and out** it goes as JSON-LD in the words of [schema.org/Recipe](https://schema.org/Recipe) (`recipes/ld.ts`). Most pages with recipes have that in them, for search engines. So a page that somebody has saved can be read, and nobody has to ask a server for it, which would then know what people eat.

## Without the internet

Whoever takes the key from the table in the library has the whole house in their browser from then on. It is all in `src/pocket/`.

- **Only for whoever takes the key.** Nobody else gets a keeper (browsers call it a service worker) or sends for anything they don't look at. The one exception is whoever installs the house as an app, because an app that needs the internet to open is a strange one.
- **The list writes itself.** `listed` in `scripts/finish.ts` looks at what has been built, and puts everything on it. A new page or tool comes along without anybody doing anything, and a test walks through every page with the server switched off. The records, the converter's two engines, what reads scans, and the dictionaries are large, so there somebody has to choose. A new file of more than three megabytes should be one of those as well, see `bundleOf` in `list.ts`.
- **With internet, a page is always the newest one.** The keeper only steps in when nobody answers within three seconds. The same goes for the list of what can be found in the house, because that one keeps its address too. Everything else is called after what is in it, so what is in the pocket is the right one, and doesn't have to travel again.
- **All of a version, or nothing.** A new keeper first gets everything that has changed, and only begins once nobody is in the old house any more. So nobody without internet is ever in a house that is half of each.
- **Every browser is offline in its own way.** Safari reads `house.webmanifest` with every page, and as long as nobody answers, the page doesn't count as loaded. So that one comes along. When there is nobody at the other end, Chrome gives the keeper nothing, and Firefox gives it an answer that says `error`, see `answered` in `list.ts`. The quick checks on a pull request only use Chrome, so whoever changes the keeper should run a whole round.
- **What can't come along says so by itself**, because it always had to: prices, launches, films, everything with somebody else. A new neighbour needs a sentence for when they don't answer.
- **Putting the key back leaves nothing behind.** What somebody has done in the house, like their workouts, lies somewhere else and stays.

`pnpm dev` has no list and no keeper. `pnpm build && pnpm preview` has both.

## What is only for whoever lives here

There are no accounts, only one password. It belongs to the house, and the house doesn't know it.

- **The password stays in the browser.** `mine/secret.ts` stirs it a million times, and makes two things out of what comes out: a key that locks and unlocks, and a proof to show at the door. The server only has a fingerprint of the proof, `HOUSE_LOCK` (`server/lock.ts`). Whoever steals that, or the whole database, can still neither open the door nor read anything.
- **Twelve wrong passwords an hour** are enough from one address. That is only kept in memory, for about an hour, and it is there to keep the curious from costing anything. What keeps them out is a good password, so the trunk doesn't accept a weak one.
- **A device keeps the key, and not the password.** The key lies in the browser's own store (`mine/held.ts`), in a form that no script can read out, not even one of ours.

### The trunk

- **One out of two.** Two devices may both have changed something before they hear of each other. So each one remembers what was in the trunk the last time, and `mine/things.ts` has a rule for everything that goes along: workouts of both go into the same diary, a book is where somebody has read last, the better record stays. A game that was not finished on either of them can only be one of the two, and that is the one somebody has touched last. When a device is new, that is the one in the trunk.
- **Only what is on the list goes along.** A room that keeps something new stays on its device until somebody writes a rule for it.
- **Nobody writes over anybody.** Every version has a number, and the server only takes the next one. Whoever comes too late gets the newer one first, and tries again.
- **Rooms don't know about it.** They keep things with `keep()`, as always, and the trunk hears of it. When something comes in, it looks to them as if another window had changed it, and `whenever()` tells them.
- Nobody who has no key loads more than a line of all this.

### The tube post

- **A code is a name and a key.** Twelve letters and digits, and out of them the browser makes both (`post/code.ts`). The server only hears the name. It can't make the code out of that, so it has no idea what it is keeping.
- **Reading is deleting.** `GETDEL` does both in one go, so there is no moment in which two could have the same note. That is also why somebody has to press a button first: programs that open every link in a chat, to show a preview, would read it before the person does.
- **An answer can get lost.** By then the note is deleted, and nobody has read it. So a page makes up a random word before it opens a note, and sends it along. The server puts the locked text down once more, for two minutes, together with a fingerprint of that word, and only whoever comes with the same word gets it again. Everybody else hears that it is gone, so there is still only one reader. As soon as the page has unlocked the note, it has the copy deleted. What remains is the moment between deleting the note and putting down the copy: if the server stops right there, or does not hear what the database says, the note is lost.
- **Files don't come by here.** Two browsers can talk to each other directly, over WebRTC, as soon as each knows where the other one is. They leave that for each other under the name of the code, locked, and ask Cloudflare's server what their address looks like from outside. Everything else goes from one to the other. Some networks let nobody through like that, for example in offices. Then the sheet says so. A server that passes the files on would help, and it would cost something for every gigabyte.
- **The one who comes begins.** A browser's way in from outside closes after half a minute if nobody uses it, and by then hardly anybody has typed a code.

## Other browsers

All of this was made in Chrome, and GitHub also tries it in Safari's engine and in Firefox. What to look out for:

- **Browsers promise too much.** Safari says that it can read FLAC, and then can't. So whoever converts or plays something looks at the first piece of it before believing that, and there is always somebody else who can do it (`ffmpeg` in the workshop, the browser's own player in the music room).
- **A file has to say what it is.** Safari only plays an audiobook if its type is `audio/mp4`, whatever is in it. `tagged` in `src/lib/tagged.ts` takes care of that.
- **Nobody imports the file a worker starts with.** Safari then starts it a second time, and every job is done twice. What a worker shares with others gets a file of its own. A test looks at the finished site for that.
- **Not everybody can write everything.** Safari writes no FLAC and no MP3 by itself, for example. The sheets fetch what is missing, and say so.
- **A sound may never begin.** On a computer without a loudspeaker, Firefox neither plays nor says why. So the record player only hopes for eight seconds, and then turns in silence until there is one.
- **Loudspeakers take their time.** The clock of an `AudioContext` stands still until they have begun, and on a slow computer that can take Firefox two seconds. So nobody works out beforehand when a sound is going to be heard. The piano asks what could be heard when a key goes down (`heard` in `src/music/piano/sound/grand.ts`), and the recorder waits until there is something to record.
- **An iPhone does not scroll what is not there for fingers.** If something that scrolls has `pointer-events: none`, a finger cannot move it, not even on something inside of it that has `auto`. That is [a mistake in Safari](https://bugs.webkit.org/show_bug.cgi?id=183870) from 2018, and every browser on an iPhone is Safari underneath. No browser of the tests shows it, only a real iPhone or the one that comes with Xcode, so `test/site/everybody.spec.ts` looks for the combination on every page.
- **Firefox gives up on its way when a page gets shorter.** Whoever is being scrolled up in the same moment ends up at the new end of the page, and stays there. So nothing calls `scrollTo` for that by itself: `rise()` in `src/casa/dom.ts` looks whether somebody has arrived, and sends them on if not.
- **On a Mac, Tab passes by links in Safari**, unless somebody holds Option down. So the tests do.

## Whether it all still works

Most of the tests never ask anybody on the internet anything, because then they would fail whenever somebody else has a bad day. `test/site/kit.ts` stands between the browser and everybody else, and whatever has no answer that is made up fails the test.

GitHub's computers have no graphics card, so there the browser works out every picture by itself. That takes nearly all of the time, and most tests never look at a room. So there nothing gets drawn, unless a test says `test.use({ drawn: true })`, and everybody gets more time. If something only fails there, `BY_HAND=1 CI=1 pnpm exec playwright test` does it the same way here.

They have no screen and no loudspeaker either. Chrome and Safari's engine don't mind, but Firefox gets made-up ones, see `.github/actions/ready`. There is a screen for everybody who works at the same time, because a window that is covered by another one hardly gets any pictures.

`test/live/` is the other way around. It asks everybody for real, once, and as a visitor would: one page after the other, and with everything kept that the house keeps. If somebody says that this was enough for today, that is no mistake, so the check only says that nobody could look at it. It also shuts out one neighbour after the other, to see whether the second one steps in.

`scripts/letter.ts` reads what came out of that and writes the issue. The names of the tests are what it says, so they are sentences about what should be true. Whatever fails gets a second chance. If it works then, nobody has to do anything about it today, so there is no issue. But it gets said, folded away in the issue if there is one, and on the page of the round if not, because something that comes and goes is easiest to find while it is small.

What this house is built with sometimes holds on to something with a known hole in it. Then `overrides` in `package.json` puts the repaired version in its place. Once whoever holds on to it has let go, so can we: take the lines out, `pnpm install`, and `pnpm audit` should still find nothing.
