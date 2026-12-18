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

The client has three views over one `YieldCurveDataset`. Yield Landscape in Alabaster & Emerald is the flagship ([ADR 0002](decisions/0002-flagship-alabaster-emerald.md)). An absent or unknown `prototype` stays on that landscape, and the default screen does not show a prototype switcher. `?prototype=ribbon` and `?prototype=heatmap` still open the archive views.

- **Yield Landscape** (`?prototype=landscape`) is the terrain in `src/scene/`. The mesh is the whole sample: date along its length, log maturity across its width, yield as height. The date selects one slice. On the official series the mesh is the last business day of each month, and play steps those prints while the 2D curve shows the same row. That chart's yield axis stays at 0–10% per annum for every official frame. Scrubbing still selects any business day. Yields are not tweened, and a missing tenor stays a gap. Axis titles sit on the date lip, the maturity edge, and the yield staff.
- **Temporal Current** (`?prototype=ribbon`) is the trail in `src/prototypes/temporal-ribbon/`. Logarithmic maturity, yield as height, and the same luminous yield ramp repeated as color. The bright thread is the selected observation. Magenta-coral uses the landscape filament rule (`segmentInversion`): only the part of an inverted curve at or inside the 10-year that sits above the 10-year. On the synthetic series, fainter curves are earlier months. On the official series they are earlier business days, about one per month, and a missing tenor is a break. Playback steps whole observations and does not tween yields between them.
- **Hypsometric Plan** (`?prototype=heatmap`) is the plan in `src/prototypes/topographic-heatmap/`. Its color ramp encodes yield on a fixed 0–16% domain. Contours repeat that yield every 100 basis points. Inversion is a hatch on the inverted segment plus the 2s10s strip, and it does not change the yield values or their colors.

`prototypeFromSearch` reads the query. Switching writes `prototype` and keeps every other parameter.

## Data

`YieldCurveDataset` carries `provenance`, `units`, and `isSynthetic`. Each observation carries `date`, `maturityMonths`, `yieldPct`, and `sourceType` (`observed` or `interpolated`).

The prototypes default to the official daily par yields. `?data=synthetic` still loads `synthetic-us-treasury-regimes-v1`. Official rows share `YieldDatasetIdentity` (`provenance`, `units`, `isSynthetic: false`, the tenor grid). A tenor Treasury did not print is omitted, not stored as zero. The static file is `public/data/treasury-par-yields-daily.json`, written by `pnpm fetch:treasury` and extended by `pnpm refresh:treasury`. See [the yield-curve note](../data/treasury-yield-curve.md). A log-linear bridge between two adjacent published tenors is a picture. It is not an official print, and it does not cross a missing tenor.

## Build and hosting

Vite builds a static `dist/`. GitHub Actions runs `pnpm ci` on pull requests and on `main`. A second workflow publishes `dist/` to GitHub Pages on pushes to `main`, with `VITE_BASE_PATH=/macro-dash/`. Local builds use base `/`. No other host is required.

## What is deliberately absent

- A runtime fetch of Treasury (the official series is a committed snapshot, not a live request; a scheduled job updates that file)
- A database or API
- User accounts
- Any runtime call to an LLM provider

Those can be proposed later. Adding one is an architecture change and, if it binds the project to a vendor or a paid meter, an escalation.
