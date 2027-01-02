# What to look for in a review

CONTRIBUTING.md and CLAUDE.md have the rules. This is what matters most, and what doesn't.

## Important

Only these, each with the file and line, and with what a visitor would see or lose:

- Somebody's file, or anything about it, leaves their computer, and not because they have put it into the tube post. Or something gets to `api/mine.ts` or `api/post.ts` that is not locked. Also its name, in an address or an error message.
- A script or a stranger's text gets into the page as HTML, or `src/lib/guard.ts` or `src/data/neighbours.ts` lets somebody through who isn't needed.
- A key, a private address, or something about a person that isn't public yet. In code, tests, pictures and what is written inside pictures.
- Music, a book, a picture or data without a good `rights` and a `source` that really says so. An old composition doesn't make a recording free. Neither does being on YouTube.
- A tool that loses something without saying so before, or says something about a file that isn't true.
- A sum about time, money or the sky that is wrong, or that nothing outside of this repository has been compared with.
- A price that doesn't say whether it is live, late or old.
- Something that gets onto a table for two (`src/games/together/`) without the referee having looked at it, a question without an end, or a name, an address or a key that gets written down there.
- A card that gets sent to somebody who may not see it (`seen` in the `service.ts` of poker, Sueca and Bisca, all in `src/backroom/`), a house that knows more about them than its chair does, or anything about real money in that room.
- A room that keeps drawing while nothing moves, or a listener, a sound or a worker that stays behind when somebody leaves.
- `.github/`: more permissions, another trigger, an action from somebody new, or another name for the job "The most important things".
- A new package, or a new version of `three` together with anything else.

## Always check

- Whatever was repaired has a test that fails without the repair.
- New things work with a keyboard, without animations, and on a small phone.
- A budget in `test/site/thrift.spec.ts` was only raised if the description says why.
- If a `plan.ts` has changed, so have the `light.webp` and `light.json` next to it.

## Leave out

- Everything `pnpm test` and `pnpm build` already say: types, circles of imports, style sheets, folders of records and books.
- `pnpm-lock.yaml`, `light.*`, `src/casa/postcards/`, `*.json` made by scripts, and `src/finance/market/names.txt`.
- Matters of taste in names and comments. They sound unusual on purpose.
- Everything beyond five nits. Say how many more there are, and stop.

If there is nothing important, begin with that.
