# Design principles

## Integrity before decoration

The picture has to be readable as data, even when it is also an object.

- Yield is encoded first as **height**, linear in percent per annum.
- Surface **color** repeats yield. It does not mean inversion, provenance, or a second variable.
- **Contour lines** repeat integer yield levels, so the scale is not carried by hue alone.
- The **inversion filament** means one thing: on a date where the 2-year yield is above the 10-year, the part of the curve at or inside the 10-year that sits above the 10-year yield. Longer maturities are not painted with that ink just because the date is inverted. On the flagship Yield Landscape the ink is deep burgundy `#9E1F47`. Archive studies keep their own accent (vermilion or crimson). Temporal Current and Hypsometric Plan still use magenta. A pinned comparison is a muted emerald-slate thread, never burgundy, so it cannot be read as the filament.
- A pinned comparison is **Active minus Pinned**, in basis points. A tenor missing on either date is blank, not zero.
- The **bright thread** is the selected month. Its color does not encode inversion. The HUD does, in words.
- The maturity axis is **logarithmic** so the standard tenors (3M through 30Y) stay separable. The scale is stated in the interface. Yield values are not warped to fit it.
- Spreads use the market sign: longer tenor minus shorter tenor. Negative means inverted. The ribbon is labeled.

If a new channel is added, name what it encodes and check that the name is the only reading a careful viewer would make.

## Synthetic data stays synthetic

The prototype scenario is illustrative. The interface carries an unmistakable **SYNTHETIC / ILLUSTRATIVE DATA** badge, and anchor months are labeled as model anchors rather than as market observations. The field `sourceType: "observed"` in the data model means "authored anchor," and the UI says so.

Do not drop the badge to make a screenshot cleaner.

## Founding visual direction

The prototype's direction is **Luminous Observatory**: a dark instrument, warm paper-white type, a serif for names and dates, mono figures for readings, and a terrain of light rather than a panel of cards. Amber marks the synthetic badge. Magenta is reserved for inversion. Gold-to-copper is high yield. Abyssal blue is low yield.

This is the founding direction of the prototype, commissioned with the charter. The flagship identity that replaced it for Yield Landscape is recorded below and in [ADR 0002](../architecture/decisions/0002-flagship-alabaster-emerald.md). Replacing that flagship identity later is an escalation (see AGENTS.md), not a casual restyle. Small craft adjustments that keep the flagship direction — spacing, a camera, a contour width — are ordinary engineering.

## Flagship identity

On 2026-12-02 the founder closed #13 by selecting **Yield Landscape** as the flagship view and **Alabaster & Emerald** as its visual identity.

- The ground is gallery white (`#FAFBF9` / `#FFFFFF`). The terrain sits on an architectural grid plinth.
- Height is still yield. Color still repeats yield, porcelain at low yields to emerald at high yields, on the fixed 0–16% ramp. White and emerald bands mark each 1%.
- The inversion filament is deep burgundy `#9E1F47`, and only the inverted segment described above. Burgundy is not a comparison color.
- Cards are museum placards: white, a quiet shadow, serif dates, mono figures.
- An absent `theme` is Alabaster & Emerald. `?theme=intaglio` and `?theme=editorial` remain archive studies. The default view does not show a study switcher.
- Temporal Current (`?prototype=ribbon`) and Hypsometric Plan (`?prototype=heatmap`) stay available for archive links. They are not the flagship, and they keep the Luminous Observatory palette. The default view does not show prototype tabs.

Surface color still repeats yield. Height remains the primary encoding. Brass, where an archive study uses it, marks a prominent yield crest and the selected-day frame, and the caption says so. NBER contraction bands are a separate shade, named in the interface, and they are not drawn as the cause of anything.

## Inspiration and how the three prototypes are compared

The research brief is [inspiration.md](inspiration.md). It records the Luminous Observatory direction and a ten-point framework for comparing Yield Landscape, Temporal Current, and Hypsometric Plan: a shareable still, tactile interaction, mathematical honesty, scale, inversion, color-vision survival, restraint, camera and time, a narrow viewport, and originality. That framework is how a later review compares the three. It does not replace the founding direction above.

## Craft

- Typography does the work that boxes would do in a dashboard. Avoid KPI tiles, decorative gradients, and chartjunk.
- The 2D curve is drawn directly, with its scale and its 10-year reference line visible. On the flagship it is the selected slice of the terrain. Play walks that curve from one terrain column to the next — a published print, not a blend — and the thread on the surface moves with it. On the official series that chart's yield axis is fixed at 0–10% per annum, the round ceiling above the committed prints (the high is 9.18%, the 30-year on 24 Sep 1990). It does not rescale from frame to frame. The synthetic series keeps 0–18% so the authored high-yield anchors stay on the chart. The terrain color ramp stays 0–16%.
- The terrain axes are titled on the object: date, logarithmic maturity, and yield in percent per annum. Each title sits on its axis — date along the near lip, maturity along the recent edge, yield on the height staff — in the isometric view and in the other camera presets. Yield ticks use the same percent scale as the height.
- Motion is optional. Playback is user-started. `prefers-reduced-motion` snaps the camera instead of flying it, and slows the slice steps without interpolating them.
- The layout has to remain readable on a phone: the badge, the date, the spread, the inversion state, and the curve stay on screen.
