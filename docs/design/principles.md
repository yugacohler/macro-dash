# Design principles

## Integrity before decoration

The picture has to be readable as data, even when it is also an object.

- Yield is encoded first as **height**, linear in percent per annum.
- Surface **color** repeats yield. It does not mean inversion, provenance, or a second variable.
- **Contour lines** repeat integer yield levels, so the scale is not carried by hue alone.
- The **inversion filament** means one thing: on a date where the 2-year yield is above the 10-year, the part of the curve at or inside the 10-year that sits above the 10-year yield. Longer maturities are not painted with that ink just because the date is inverted. On Yield Landscape the ink is the study accent (vermilion, burgundy, or crimson). Temporal Current and Hypsometric Plan still use magenta.
- The **bright thread** is the selected month. Its color does not encode inversion. The HUD does, in words.
- The maturity axis is **logarithmic** so the standard tenors (3M through 30Y) stay separable. The scale is stated in the interface. Yield values are not warped to fit it.
- Spreads use the market sign: longer tenor minus shorter tenor. Negative means inverted. The ribbon is labeled.

If a new channel is added, name what it encodes and check that the name is the only reading a careful viewer would make.

## Synthetic data stays synthetic

The prototype scenario is illustrative. The interface carries an unmistakable **SYNTHETIC / ILLUSTRATIVE DATA** badge, and anchor months are labeled as model anchors rather than as market observations. The field `sourceType: "observed"` in the data model means "authored anchor," and the UI says so.

Do not drop the badge to make a screenshot cleaner.

## Founding visual direction

The prototype's direction is **Luminous Observatory**: a dark instrument, warm paper-white type, a serif for names and dates, mono figures for readings, and a terrain of light rather than a panel of cards. Amber marks the synthetic badge. Magenta is reserved for inversion. Gold-to-copper is high yield. Abyssal blue is low yield.

This is the founding direction of the prototype, commissioned with the charter. Replacing the flagship identity later is an escalation (see AGENTS.md), not a casual restyle. Small craft adjustments that keep this direction — spacing, a camera, a contour width — are ordinary engineering.

## Yield Landscape studies

On 2026-12-02 the founder directed three white-and-green studies of Yield Landscape, the flagship view, in place of the navy observatory palette on that view only. They switch with `?theme=intaglio|alabaster|editorial` (default `intaglio`) and with a pill control on the Yield Landscape header. Banknote Intaglio, Alabaster & Emerald, and Reserve Editorial are studies for the founder to choose among. They are not a recorded replacement of the flagship identity. Temporal Current and Hypsometric Plan keep the Luminous Observatory palette until that choice is made.

Surface color still repeats yield on a fixed 0–16% per annum ramp. Height remains the primary encoding. The inversion filament keeps the meaning above. Brass, where a study uses it, marks a prominent yield crest and the selected-day frame, and the caption says so.

## Inspiration and how the three prototypes are compared

The research brief is [inspiration.md](inspiration.md). It records the Luminous Observatory direction and a ten-point framework for comparing Yield Landscape, Temporal Current, and Hypsometric Plan: a shareable still, tactile interaction, mathematical honesty, scale, inversion, color-vision survival, restraint, camera and time, a narrow viewport, and originality. That framework is how a later review compares the three. It does not replace the founding direction above.

## Craft

- Typography does the work that boxes would do in a dashboard. Avoid KPI tiles, decorative gradients, and chartjunk.
- The 2D curve is drawn directly, with its scale and its 10-year reference line visible.
- Motion is optional. Playback is user-started. `prefers-reduced-motion` snaps the camera instead of flying it.
- The layout has to remain readable on a phone: the badge, the date, the spread, the inversion state, and the curve stay on screen.
