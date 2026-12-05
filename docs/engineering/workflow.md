# Engineering workflow

## Increments

Work lands as small pull requests against `main`. Each one should be understandable on its own and verifiable with `pnpm ci` plus, when the change is visual, a look at the running app.

## Local gate

```bash
pnpm install
pnpm ci
```

pnpm is pinned to 7.33.7. Later pnpm releases reserve `ci` as a package-manager command and refuse to run a script of that name. Do not bump the pin unless the gate command is changed in the same pull request.

`pnpm ci` runs, in order:

1. `pnpm format:check` — Prettier
2. `pnpm lint` — ESLint
3. `pnpm typecheck` — `tsc -b`
4. `pnpm test` — Vitest
5. `pnpm build` — `tsc -b` and the Vite production build

Do not skip a step, weaken a rule, or delete a test to get a green run. If a check fails, fix the cause. If the cause is a real blocker after a serious look, escalate instead of papering over it.

## Continuous integration

`.github/workflows/ci.yml` runs `pnpm ci` on pull requests and on pushes to `main`, with a frozen lockfile. The remote gate and the local gate are the same command.

`.github/workflows/deploy.yml` builds with `VITE_BASE_PATH=/macro-dash/` and publishes the static site to GitHub Pages on pushes to `main`. It can also be called with a commit SHA. A push made with `GITHUB_TOKEN` does not start the push trigger, so the Treasury refresh calls the deploy workflow directly.

`.github/workflows/refresh-treasury.yml` runs on weekday evenings, after Treasury's usual 6:00 p.m. Eastern publication, and from `workflow_dispatch`. It appends new par-yield business days, runs `pnpm ci`, and commits `public/data/treasury-par-yields-daily.json` to `main` only when the file changed and the gate passed. A failed run leaves the previous file in place and is visible in the Actions tab. The runbook is in [the yield-curve note](../data/treasury-yield-curve.md).

## Review

Use the pull request template. Note how the change was verified and whether provenance, units, or an encoding changed. Independent review from another harness is welcome and is recorded in the [experiment log](../experiments/README.md) when it happens. GitHub remains the record of what shipped.

## Data changes

A change to anchors, interpolation, spreads, colors, or mesh layout updates the unit tests in the same pull request. The synthetic badge stays. New real-world series need a provenance string, a license review, and `isSynthetic: false` only when that review says the data may be shipped.
