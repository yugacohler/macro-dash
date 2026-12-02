# ADR 0002 — Flagship identity: Yield Landscape in Alabaster & Emerald

- Status: Accepted
- Date: 2026-12-02
- Decided by: Founder, closing [#13](https://github.com/yugacohler/macro-dash/issues/13)

## Context

Issue #13 asked for a flagship aesthetic. Three prototypes were already on `main`, sharing one labeled dataset and the Luminous Observatory palette (obsidian-indigo field, warm paper type, magenta inversion):

- **Yield Landscape**, a 3D terrain of date × maturity × yield.
- **Temporal Current**, an animated trail through regimes.
- **Hypsometric Plan**, a 2D topographic heatmap.

The founder then directed three white-and-green studies of Yield Landscape only — Banknote Intaglio, Alabaster & Emerald, and Reserve Editorial — in place of the navy field on that view. Those studies shipped behind `?theme=` so the choice could be made against the official 1990–2026 Treasury series. The navy palette stayed on Temporal Current and Hypsometric Plan.

The explorer needs one default object, not a gallery of studies. Exact reading, historical comparison, and recession context have to sit on that object without inventing a second meaning for color.

## Decision

**Yield Landscape is the flagship view. Alabaster & Emerald is its visual identity.** An absent `theme` parameter resolves to `alabaster`. The default screen does not show the study pills (`INTAGLIO / ALABASTER / EDITORIAL`) or the prototype tabs (`YIELD LANDSCAPE / TEMPORAL CURRENT / HYPSOMETRIC PLAN`).

Archive links keep working:

- `?theme=intaglio` and `?theme=editorial` still paint those studies.
- `?prototype=ribbon` and `?prototype=heatmap` still open Temporal Current and Hypsometric Plan, on the Luminous Observatory palette.

The production instrument adds camera presets (Isometric, Front Curve, Topographic, Reset), keyboard time and pin controls, up to two pinned comparison dates, and NBER contraction bands. Those are part of the explorer, not a new aesthetic.

### Why this object

The whole 1990–2026 curve is one sculpture: time along the length, log maturity across the width, yield as height. A still of that object carries the macro horizon that Temporal Current only reveals by playing, and it has the shareable relief Hypsometric Plan trades for a plan view. The 2D cross-section, the tenor readings, and the pinned deltas keep the exact numbers the perspective view cannot.

Alabaster & Emerald puts that sculpture in a gallery rather than on a dark terminal. The ground is paper-white, the plinth is an architectural grid, and the relief runs from porcelain to emerald. Cards are museum placards. Burgundy is reserved for one fact.

### Palette and light

Tokens live on the `alabaster` study in `src/scene/landscapeTheme.ts`. Color repeats yield on a fixed 0–16% per annum ramp. It does not encode inversion, provenance, or a comparison.

| Token                    | Value     | Role                                    |
| ------------------------ | --------- | --------------------------------------- |
| Ground                   | `#FAFBF9` | Page and gallery field                  |
| Ground deep, card, clear | `#FFFFFF` | Placard cards and the WebGL clear color |
| Ink                      | `#062E1D` | Type, the selected-day thread, axes     |
| Emerald                  | `#115E3B` | Mid-to-high yield and positive 2s10s    |
| Muted                    | `#3A5648` | Secondary type                          |
| Scaffold                 | `#8AA394` | Plinth grid                             |
| Burgundy accent          | `#9E1F47` | Inversion filament only                 |
| Fog                      | `#F7F8F6` | Distance fade into the gallery          |

Yield ramp, smoothstep between stops: `0% #F7FAF8`, `4% #C7E8D4`, `8% #4CA678`, `12% #115E3B`, `16% #062E1D`. White and emerald bands mark each 1% of yield. Height stays linear in percent per annum. Maturity stays logarithmic. Tone mapping is off, so the gallery white is not crushed.

Light, in the same study record: fog from 22 to 50; ambient 0.42; key 0.72 from the upper left, direction normalized from `(−0.62, 0.74, 0.22)`; fill 0.08 from `(0.35, 0.25, −0.55)`; wrap 0.55; relief 0.62. The synthetic badge stays amber (`#E6B15A` on `#3A2508`) and is not part of the yield ramp.

### Burgundy inversion

On a date where the 2-year yield is above the 10-year, burgundy paints only the part of the curve at or inside the 10-year that sits above the 10-year yield. Longer maturities are not painted burgundy just because the date is inverted. The same accent marks 2s10s below zero on the timeline. The HUD says the spread in basis points.

A pinned comparison is a muted emerald-slate thread (`#5C7A6E`, then `#3E5964` for a second pin), dashed in the cross-section. It is never burgundy, including when the pinned curve itself is inverted. Burgundy remains one reading: inversion of the active curve.

### NBER bands are not the filament

Shaded bands are the NBER Business Cycle Dating Committee's U.S. contractions inside 1990–2026 (Jul 1990–Mar 1991, Mar 2001–Nov 2001, Dec 2007–Jun 2009, Feb 2020–Apr 2020). They are a separate, quiet channel on the timeline and, when enabled, on the plinth. They are not drawn in burgundy, and the caption does not treat them as caused by the curve. A 2s10s inversion episode is computed from the loaded series: consecutive observations with 10-year minus 2-year strictly negative. An unpublished 2-year or 10-year ends the run. That episode is not an NBER date.

## Alternatives considered

- **Luminous Observatory (dark navy) as the flagship field.** It was the founding prototype direction: obsidian ground, magenta inversion, gold-to-copper highs. Rejected for the flagship. A gallery-white ground makes the relief readable as an object in a room, and burgundy on white is the inversion signal the founder locked. Navy remains the archive palette of Temporal Current and Hypsometric Plan only.
- **Temporal Current as the primary view.** Best for watching a regime arrive, and it cannot show the full horizon without playback. Kept at `?prototype=ribbon`.
- **Hypsometric Plan as the primary view.** Strongest fixed plan for brushing a window. Less of a single sculptural object. Its comparison idea is absorbed here as pinned curves. Kept at `?prototype=heatmap`.
- **Banknote Intaglio.** Engraved cotton paper and a vermilion filament. A finished study, not the identity. Kept at `?theme=intaglio`.
- **Reserve Editorial.** Flat 1% hypsometric steps, a brass crest, a printed plate. The flagship is a lit porcelain-to-emerald relief, and brass would compete with the inversion accent. Kept at `?theme=editorial`.

## Consequences

- Replacing Alabaster & Emerald, or promoting a different view to the flagship, is an escalation under `AGENTS.md`. Spacing, a camera, and a contour width inside this identity are ordinary engineering.
- `docs/design/principles.md` records this identity. The Luminous Observatory section remains as the history of the prototype palette.
- Comparison deltas are Active minus Pinned, in basis points. A tenor missing on either date is an em dash, not zero.
- No new paid service, credential, or data vendor is required by this decision.
