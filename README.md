# casa

João Veríssimo's home on the web: the portfolio, and the place where the next things get built, so that they don't each need a repo of their own.

Right now it holds five candidates for the front page. The page at `/` puts them side by side; one of them, or a mix, becomes the real one.

| Page | What it is |
| --- | --- |
| `/pop-up/` | A paper pop-up book in WebGL. Each chapter folds up as the page turns. |
| `/proof-of-work/` | The CV as a real hash chain. The browser mines it, and visitors can break it or add a block. |
| `/bearer/` | An engraved share certificate, with coupons to clip and a UV lamp. |
| `/shelf/` | A bookshelf whose spines draw a price chart. Every job and project is a volume. |
| `/teletext/` | A teletext channel on a tube television, remote included. |

## Running it

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm test
pnpm build     # checks the types, then writes the site to dist/
pnpm refresh   # fetches the latest GitHub activity, using the gh CLI you are signed in to
```

It needs Node 22.12 or newer. The result is static files, so any static host will do.

## Where things are

- `src/data/profile.ts` holds every fact: jobs, projects, writing, links. All five versions read from it.
- `src/data/contributions.json` holds the GitHub activity, one number per day. `src/lib/market.ts` turns it into a price: the contributions of the last twelve months, on every day since October 2019.
- `src/pages/` has one file per page, and `src/versions/` has the styles and scripts behind each version.
- `test/growth.test.ts` pretends the site has a few more years of jobs, projects and books in it, and checks that everything still finds a place.

## Adding to it

**A project:** add it to `projects` in `profile.ts`. It turns up in all five versions.

**A job:** add it to `chapters` in `profile.ts`, and its id to the `Chapter` type. Four versions pick it up by themselves. Pop-up needs a paper scene drawn for it, in `src/versions/popup/scenes.ts`, and a place in `order` and `marks` in `src/pages/pop-up.astro`.

**An article:** add it to `writing`. It becomes a volume on The Shelf.

**Books:** fill in `reading`. The Shelf gives them a row of their own as soon as there is one.

**A new page or experiment:** add `src/pages/<name>.astro`, or a folder there if it needs several pages. Leave out the `version` prop on `<Base>` and it gets no switcher at the top. Plain TypeScript has been enough so far; if something calls for React, `pnpm astro add react` sets it up.

**A teletext page:** add a `page(...)` call in `src/versions/teletext/pages.ts`. Numbers 701 to 799 are free.

Only what is already public belongs in `profile.ts`. Client names and private repositories stay out.

## Once a version wins

1. Delete the pages in `src/pages/` and the folders in `src/versions/` that lost.
2. Delete `src/pages/index.astro`, `src/data/versions.ts`, `src/components/CompareBar.astro` and `public/stills/`, and take the switcher out of `src/layouts/Base.astro`.
3. Rename the winner's page to `src/pages/index.astro`.
