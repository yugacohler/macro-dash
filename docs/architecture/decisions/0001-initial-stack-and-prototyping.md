# ADR 0001 — Initial stack and synthetic-first prototyping

- Status: Accepted
- Date: 2026-12-01

## Context

The charter asks for a working yield-curve visualization early, without waiting on a database or a live feed. It also caps monthly spend below $150 and requires the production app to run without an LLM provider or a coding harness. The flagship view is spatial: date, maturity, and yield at once.

## Decision

Build a static single-page client:

- TypeScript in strict mode
- React and Vite
- Tailwind CSS for the instrument chrome
- Three.js via React Three Fiber and drei for the terrain
- Vitest for unit tests of data and mesh math
- ESLint and Prettier
- A deterministic synthetic scenario committed in the repository
- GitHub Actions for CI (`pnpm ci`) and GitHub Pages for static hosting

The app reads no secrets and calls no model API. Asset paths honor `VITE_BASE_PATH` so the same build serves locally (`/`) and on the project Pages site (`/macro-dash/`).

`sourceType` distinguishes authored anchors from interpolated months inside the synthetic model. The UI labels anchors as model anchors and keeps a synthetic badge on screen.

## Consequences

- The first pictures are illustrative. They must not be cited as Treasury observations. The badge and provenance string are part of the feature, not a disclaimer to hide.
- WebGL is required for the terrain. The cross-section and the tenor readings are plain SVG and HTML so a missing GPU still leaves the scenario readable.
- Swapping this client for a backend-rendered or vendor-hosted stack, or connecting a paid data or model API, is a later decision under the escalation rules.
- The mesh and spread functions stay pure so a reviewer can check them without a browser.

## Alternatives considered

- A chart-library dashboard. Faster, and it would look like every other rates page. Rejected for the flagship view.
- Blocking the UI on official data ingestion. Conflicts with the rapid-prototyping rule and with licensing caution.
- Server-side rendering or a container host. Unnecessary for a static prototype, and it spends infrastructure budget for no present need.
