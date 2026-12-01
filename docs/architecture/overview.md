# Architecture

Macro Dash is a static client. The prototype has no server, no database, and no LLM in the request path.

```text
src/data/types.ts                 records, units, provenance, source flags
src/data/syntheticYieldCurve.ts   authored anchors and monthly interpolation
src/data/curveMath.ts             2s10s, 3m10y, inversion
src/data/surface.ts               pure mesh: positions, colors, filament weights
src/scene/                        React Three Fiber landscape, shader, cameras
src/components/                   HTML instrument: HUD, scrubber, cross-section
src/prototypes/                   prototype switch (`?prototype=landscape|heatmap`)
src/prototypes/topographic-heatmap/  hypsometric plan: grid, contours, inspection
```

The mesh math does not import Three.js. Tests run in Node and check the numbers the renderer will draw. The shader adds light, integer contours, the inversion filament, and the selected-month glow. It does not invent a second yield scale.

The hypsometric plan is a second view of the same `YieldCurveDataset`. Its color ramp encodes yield on a fixed 0–16% domain. Contours repeat that yield every 100 basis points. Inversion is a hatch on the inverted segment plus the 2s10s strip, and it does not change the yield values or their colors. Yield Landscape remains the default (`?prototype=landscape` or no query). `?prototype=heatmap` opens the plan.

## Data

`YieldCurveDataset` carries `provenance`, `units`, and `isSynthetic`. Each observation carries `date`, `maturityMonths`, `yieldPct`, and `sourceType` (`observed` or `interpolated`).

The shipped dataset is `synthetic-us-treasury-regimes-v1`. A future official series can use the same interfaces with `isSynthetic: false` and a real provenance string. That series is not a prerequisite for the visualization.

## Build and hosting

Vite builds a static `dist/`. GitHub Actions runs `pnpm ci` on pull requests and on `main`. A second workflow publishes `dist/` to GitHub Pages on pushes to `main`, with `VITE_BASE_PATH=/macro-dash/`. Local builds use base `/`. No other host is required.

## What is deliberately absent

- Live Treasury ingestion
- A database or API
- User accounts
- Any runtime call to an LLM provider

Those can be proposed later. Adding one is an architecture change and, if it binds the project to a vendor or a paid meter, an escalation.
