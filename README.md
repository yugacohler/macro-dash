# Macro Dash

Macro Dash is an independent project in three parts: a macroeconomic research instrument, a piece of statistical and computational art, and an experiment in autonomous software engineering.

The flagship is an explorer of the US Treasury yield curve — observation date, maturity, and yield — with room for more indicators later. The first prototype, **Yield Landscape**, draws that curve as a terrain. **Temporal Current** (`?prototype=ribbon`) draws the same series as a luminous trail. **Hypsometric Plan** (`?prototype=heatmap`) draws it as a topographic heatmap with iso-yield contours. Yield Landscape stays the default (`?prototype=landscape`, or no parameter). The default series is the official daily par yield snapshot. `?data=synthetic` keeps the labeled illustrative scenario.

## Quickstart

Requires Node.js 22+. pnpm is pinned to 7.33.7 in `package.json` (Corepack will use that version). pnpm 8 and later reserve the `ci` command, so this repository stays on pnpm 7 in order for `pnpm ci` to run the project gate.

```bash
pnpm install
pnpm dev
pnpm ci
```

`pnpm dev` serves the app at `http://localhost:5173`. Yield Landscape is the default. `?prototype=landscape` selects it explicitly, `?prototype=ribbon` opens Temporal Current, and `?prototype=heatmap` opens Hypsometric Plan. Yield Landscape studies are `?theme=intaglio` (default, Banknote Intaglio), `?theme=alabaster`, and `?theme=editorial`. The theme parameter is kept when switching prototypes. `pnpm ci` is the gate: format check, lint, typecheck, unit tests, and a production build. GitHub Actions runs the same command.

## Where to read next

- [Vision](docs/product/vision.md)
- [Design principles](docs/design/principles.md)
- [Visual inspiration](docs/design/inspiration.md)
- [Architecture](docs/architecture/overview.md)
- [Treasury par yields](docs/data/treasury-yield-curve.md)
- [Redistribution](docs/data/redistribution.md)
- [ADR 0001 — stack and prototyping](docs/architecture/decisions/0001-initial-stack-and-prototyping.md)
- [Engineering workflow](docs/engineering/workflow.md)
- [Agent responsibilities](docs/engineering/agent-responsibilities.md)
- [Budget](docs/engineering/budget.md)
- [Experiment log](docs/experiments/README.md)
- [AGENTS.md](AGENTS.md) — instructions for engineering agents

## Application

The client is a static TypeScript app: React, Vite, Tailwind, and Three.js through React Three Fiber. There is no database and no model API in the production runtime.

| Path                                  | Role                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/data/`                           | Dataset types, the synthetic scenario, official Treasury par yields, spread math, terrain mesh |
| `src/scene/`                          | Landscape, shader, camera presets, and the three Yield Landscape studies                       |
| `src/components/`                     | Caption, cross-section, transport                                                              |
| `src/prototypes/`                     | Shared switcher: `landscape`, `ribbon`, or `heatmap`                                           |
| `src/prototypes/temporal-ribbon/`     | Temporal Current trail                                                                         |
| `src/prototypes/topographic-heatmap/` | Hypsometric plan: grid, contours, crosshair, comparison                                        |

The synthetic series lives in `src/data/syntheticYieldCurve.ts`. Anchor months are authored shapes for familiar monetary regimes. Other months are cosine interpolation and are flagged `interpolated`. Both kinds are model facts. With `?data=synthetic` the badge reads **SYNTHETIC / ILLUSTRATIVE DATA**.

Official daily par yields are `public/data/treasury-par-yields-daily.json`. `pnpm fetch:treasury` rebuilds it from the Treasury yearly CSVs. Missing tenors stay null. The three prototypes read that file by default. A blank cell was not published. The terrain mesh uses the last business day of each month and says so; the curve and the readings stay on the selected business day.

## Deploy

Pushes to `main` build a static site for GitHub Pages. The workflow sets `VITE_BASE_PATH=/macro-dash/` so asset URLs match a project site. Local dev and `pnpm build` leave the base at `/`. The repository's Pages source has to be **GitHub Actions** before the deploy workflow can publish.
