# casa

João Veríssimo's home on the web: the portfolio, and the place where the next things get built, so that they don't each need a repo of their own.

It is an old library in walnut and brass. A few things in it are João's and can be touched. The thousands of other books are still waiting for a title.

| Page | What it is |
| --- | --- |
| `/` | The room. Daylight comes through the roof the way it does in Lisbon at that moment. |
| `/shelf/` | A shelf whose spines draw a price chart. Every job and project is a volume. |
| `/book/` | A paper pop-up book on the table. Each chapter folds up as the page turns. |
| `/tv/` | A tube television with a teletext channel, remote included. It is off until somebody walks up to it, and stays on if they leave it on. |

## Running it

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm test
pnpm build     # checks the types, then writes the site to dist/
pnpm bake      # works out the light again, after something in a room was moved
pnpm refresh   # fetches the latest GitHub activity, using the gh CLI you are signed in to
```

It needs Node 22.12 or newer. The result is static files, so any static host will do.

Add `?at=2026-06-21T12:00` to any address to see the room at another moment. A click on the clock plays a whole day.

## Where things are

- `src/data/profile.ts` holds every fact: jobs, projects, writing, reading, links. The shelf, the book and the television all read from it.
- `src/data/contributions.json` holds the GitHub activity, one number per day. `src/lib/market.ts` turns it into a price: the contributions of the last twelve months, on every day since October 2019.
- `src/casa/` is the building: the camera and its walks, the time of day, the light, the page around it all. It knows how to run a room, not what is in one.
- `src/library/` is the room. `plan.ts` has the walls and the furniture, `library.ts` builds it, and `shelf/`, `book/` and `tv/` are the things in it.
- `src/casa/skins.ts` is what things are made of: walnut, oak, brass, leather. A new colour of wood starts there, and the light follows it.
- `scripts/bake.ts` follows the light around a room, bounce by bounce, and writes the result to `light.webp`. The browser only looks it up, which is why it runs on a phone.
- `test/growth.test.ts` pretends the site has a few more years of jobs, projects and books in it, and checks that everything still finds a place.

## Adding to it

**A project, a job or an article:** add it to `projects`, `chapters` or `writing` in `profile.ts`. It turns up on the shelf and on the television by itself, and a job gets a page in the book too.

**Books you have read:** fill in `reading`. They get a shelf of their own as soon as there is one.

**A scene for a new job:** until it is drawn, its page in the book is blank paper. Draw it in `src/library/book/scenes.ts`, under the same `id`, and add it to `drawn`.

**A teletext page:** add a `page(...)` call in `src/library/tv/pages.ts`. Numbers 701 to 799 are free.

**Something new in the room:** make a folder next to `shelf/`, `book/` and `tv/` with a function that returns a `Place` (see `src/casa/casa.ts`): where to stand, what to touch, and what happens on arrival. Add it to `src/casa/main.ts`, to `things` in `src/casa/Casa.astro`, and give it a page in `src/pages/`.

**Moving furniture:** change `src/library/plan.ts` and run `pnpm bake library`.

Only what is already public belongs in `profile.ts`. Client names and private repositories stay out.

## The five that came before

This started as five separate versions, and the library is made of three of them. All five still run at commit `bfa24d6`:

```bash
git worktree add ../casa-five bfa24d6 && cd ../casa-five && pnpm install && pnpm dev
```
