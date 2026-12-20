# Contributing

Run `pnpm install`, then `pnpm dev`. Before a pull request, run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and `pnpm test:e2e`.

Three rules hold everywhere:

1. No change may make a limit longer. A reading or an estimate can shorten the time left or leave it alone.
2. `src/engine/` takes the time as an argument. It never reads the clock, the screen or storage.
3. A number shown on a page comes from a file in `evidence/`. If it was not measured, it is not shown.

Test names start with the case they cover, such as `F3` or `Z7`. Give a new rule a new case.

One logical change per commit, with a one-line message that says what changed.
