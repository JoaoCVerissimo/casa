# casa

A house of rooms drawn with three.js, at https://biggerontheinside.dev. Astro and TypeScript, plain CSS, no framework. `pnpm build` makes nothing but files, and next to them there are a few small functions, `api/`, for whatever two browsers have to know about each other.

- [docs/how-it-works.md](docs/how-it-works.md) says why things are the way they are. Read the part about what you are going to change, before you change it.
- [CONTRIBUTING.md](CONTRIBUTING.md) says step by step how to add a record, a book, a tool, a mission, an exercise or a room. Follow it to the letter.
- Nearly every file says at the top what it does.

## Commands

```bash
pnpm dev                 # http://localhost:4321
pnpm test                # sums, facts and folders, ten seconds. After every change
pnpm build               # checks the types and builds into dist/
pnpm test:core           # every page and the most important features, a few minutes. Before a pull request
pnpm bake <room>         # the light, after something in a plan.ts was moved, added or resized
pnpm postcards <room>    # the first pictures, after a room looks different
```

One browser test by itself, in seconds instead of a quarter of an hour:

```bash
pnpm exec astro build && pnpm exec playwright test --project=works --no-deps test/site/workshop.spec.ts -g "a film"
```

- The browser tests look at `dist/`, not at `src/`. Build again after every change, and never while tests are running.
- `postcards` and `test:speed` need a graphics card, and nothing else going on. What `bake` and `postcards` write belongs in the commit.
- `pnpm dev` doesn't have the guard that keeps strangers out (`src/lib/guard.ts`). Try anything that asks somebody on the internet with `pnpm build && pnpm preview` as well.

## Getting something online

- Nothing goes straight to `main`. A branch, a pull request, a green check, and then it is online about a minute after the merge.
- The rule on `main` knows the check by its name, "The most important things" in `.github/workflows/check.yml`. Don't rename that job.
- **Never ask biggerontheinside.dev again and again, and never run the tests against it from a computer at home.** Vercel takes that for an attack and locks out everybody on that connection for ten minutes. To see whether something is online, ask GitHub for the status of the commit.
- “Going back” in the README says what to do if a merge has broken something. After a rollback at Vercel, nothing from `main` goes online until somebody has pressed “Manage” there.

## What goes wrong most often

- **A gap in a wall.** Behind every door is the next room, already drawn, so it shines through any gap. A box only has the sides that its line in the plan names, and one that sticks out by two centimetres needs an underside as well. `the walls` in `test/site/house.spec.ts` looks for holes, and for anything of that room outside of its door.
- **The wood changes everywhere.** `shell()` in `src/casa/shell.ts` picks the grain of one side after the other with the same dice. Whatever is new comes last, or every board after it looks different.
- **Light in the wrong places.** The size of a box, and which sides of it can be seen, decide where its light is on the sheet. Change either, and it has to be baked again.
- **A slow first visit.** Every new shader costs a tenth of a second. Use `made()` with the skins there are. `test/site/thrift.spec.ts` counts shaders and bytes: if it complains, change your code, not its numbers.
- **A room that never sleeps.** `update` returns `false` when it is done, or the box it moved in. `true` draws everything again and is only for the light of a whole room.
- **A worker that starts twice.** Never import the file a worker starts with. Safari then runs every job two times.

## How it is written

- Types are strict: no `@ts-ignore`, and no `any`. No new package if thirty lines do the same. If there has to be one and it isn't MIT, it gets a line in the README, under "Other people's work in here".
- Pages are made with `h()` from `src/casa/dom.ts`. Never `innerHTML`: names in files, prices and headlines come from strangers.
- Every rule in a room's style sheet begins with the name of that room, because all of them are on every page.
- Whatever moves asks `casa.still` first, for people who want less movement. Everything works with a keyboard and a screen reader.
- What arithmetic can be done without a browser is in a file of its own, with a `.test.ts` next to it.
- It looks classic and warm: wood, brass, leather, paper. Nothing white, nothing flat, nothing that glows for no reason.

**Words**, on the page as well as in comments, tests and commits: first person, plain, a little dry. Short sentences, British spelling. No exclamation marks and no advertising. Comments say why, not what.

## Tests

- Whatever is new has one, and whatever was broken gets one that fails without the repair. Try that before you believe it.
- The name of a test is a sentence about what should be true. If it fails on a Monday, that sentence is what the e-mail says.
- `test/site/` asks nobody on the internet, and makes no sound that anybody can hear. A new neighbour needs an answer that is made up, and one test in `test/live/` that asks for the real one.
- On GitHub nothing gets drawn unless a test says `test.use({ drawn: true })`. Wait for what should happen. A fixed number of seconds is only for showing that nothing does.

## What may be in here

- **This repository is public, for good.** No keys, no private addresses, nothing about anybody that isn't already public. `src/data/profile.ts` only has what can be checked somewhere else.
- **Nothing is made up:** no numbers, reviews, clients or books that nobody has read.
- **Music and books** only with a reason in `rights` and a link in `source`. CONTRIBUTING.md says which reasons count.
- **Files never leave the computer** of whoever opens them, in any tool but the tube post, which is there to send them. Whatever goes to `api/mine.ts` or `api/post.ts` is locked before that, in the browser. Nothing here is advice about money.

These are made by scripts and too long to be read. Change the script, not the file: `src/planetarium/live/paths.json`, `src/planetarium/sky/*.json`, `src/finance/market/names.txt`, `src/reading/books/*/heard.json`, `src/reading/words/en/*.json`, `src/reading/words/pt/*.json`, and every `light.json`.
