# Architecture

Macro Dash is a static client. The prototype has no server, no database, and no LLM in the request path.

```text
src/data/types.ts                 records, units, provenance, source flags
src/data/syntheticYieldCurve.ts   authored anchors and monthly interpolation
src/data/treasuryParYield.ts      official daily par yields, nulls kept
src/data/curveMath.ts             2s10s, 3m10y, inversion
src/data/surface.ts               pure mesh: positions, colors, filament weights
src/scene/                        React Three Fiber landscape, shader, cameras
src/components/                   HTML instrument: HUD, scrubber, cross-section
src/prototypes/                   switch (`?prototype=landscape|ribbon|heatmap`)
src/prototypes/temporal-ribbon/   Temporal Current trail, playback, SVG field
src/prototypes/topographic-heatmap/  hypsometric plan: grid, contours, inspection
```

The mesh math does not import Three.js. Tests run in Node and check the numbers the renderer will draw. The shader adds light, integer contours, the inversion filament, and the selected-month glow. It does not invent a second yield scale.

## Prototypes

The client has three views over one `YieldCurveDataset`. The top bar selects them. An absent or unknown `prototype` stays on the landscape.

- **Yield Landscape** (`?prototype=landscape`) is the terrain in `src/scene/`.
- **Temporal Current** (`?prototype=ribbon`) is the trail in `src/prototypes/temporal-ribbon/`. Logarithmic maturity, yield as height, and the same luminous yield ramp repeated as color. The bright thread is the selected month. Magenta-coral uses the landscape filament rule (`segmentInversion`): only the part of an inverted curve at or inside the 10-year that sits above the 10-year. Fainter curves are earlier months. Playback steps whole months and does not tween yields between them.
- **Hypsometric Plan** (`?prototype=heatmap`) is the plan in `src/prototypes/topographic-heatmap/`. Its color ramp encodes yield on a fixed 0–16% domain. Contours repeat that yield every 100 basis points. Inversion is a hatch on the inverted segment plus the 2s10s strip, and it does not change the yield values or their colors.

`prototypeFromSearch` reads the query. Switching writes `prototype` and keeps every other parameter.

## Data

`YieldCurveDataset` carries `provenance`, `units`, and `isSynthetic`. Each observation carries `date`, `maturityMonths`, `yieldPct`, and `sourceType` (`observed` or `interpolated`).

The prototypes still ship `synthetic-us-treasury-regimes-v1`. Official daily par yields live beside that series. They share `YieldDatasetIdentity` (`provenance`, `units`, `isSynthetic: false`, the tenor grid) and add an explicit `null` where Treasury did not print a tenor. The static file is `public/data/treasury-par-yields-daily.json`, written by `pnpm fetch:treasury`. See [the yield-curve note](../data/treasury-yield-curve.md). The prototypes do not read it yet. Swapping them onto the official series is a later change, and it must not zero-fill a null or treat a fitted surface between tenors as an official print.

## Build and hosting

Vite builds a static `dist/`. GitHub Actions runs `pnpm ci` on pull requests and on `main`. A second workflow publishes `dist/` to GitHub Pages on pushes to `main`, with `VITE_BASE_PATH=/macro-dash/`. Local builds use base `/`. No other host is required.

## What is deliberately absent

- A runtime fetch of Treasury (the official series is a committed snapshot, not a live request)
- A database or API
- User accounts
- Any runtime call to an LLM provider

Those can be proposed later. Adding one is an architecture change and, if it binds the project to a vendor or a paid meter, an escalation.
