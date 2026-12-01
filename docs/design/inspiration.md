# Visual inspiration

Research for the three prototypes. Verified 2026-12-01 against the primary sources linked below.

This brief proposes an original Macro Dash identity, **Luminous Observatory**. It does not copy Ciechanowski's essay chrome, Bremer's astronomical motifs, Anadol's generative "hallucination" look, or NASA's globe-and-colorbar house style. It takes principles: physically honest light and direct manipulation; a layout and palette made for this dataset; luminous motion only when it encodes real data; cinematic camera paths with a scale that stays legible.

The shared feeling should be a precision instrument that is also worth looking at. Warmer and more material than a generic rates dashboard. Stricter about numbers than data art.

The brief guides Yield Landscape, Temporal Current, and Hypsometric Plan. It does not replace the founding direction recorded in [principles.md](principles.md). Choosing a flagship among the three prototypes is a later review, using the framework at the end of this note.

## What to take from each source

### Bartosz Ciechanowski — mechanics, light, and the hand on the object

Primary works:

- [Moon](https://ciechanow.ski/moon/) (17 Dec 2024). Drag to orbit a physically lit body. A date and time slider is a camera-equivalent control. Explanation tightens degrees of freedom (free orbit, then a locked zoom) instead of adding chrome.
- [Lights and Shadows](https://ciechanow.ski/lights-and-shadows/) (1 Jul 2020). Brightness is power, not a decoration slider. Shading comes from incidence, distance, and occlusion. The unlit side is allowed to go dark.
- [Curves and Surfaces](https://ciechanow.ski/curves-and-surfaces/) (2 Nov 2021). Shape is edited by dragging control points in place. Connecting frames show the parameterization. Influence of a point is local. This is the closest analogue to a yield surface built from tenor knots.
- [Cameras and Lenses](https://ciechanow.ski/cameras-and-lenses/) (7 Dec 2020) and [Color Spaces](https://ciechanow.ski/color-spaces/) (24 Feb 2019). Camera, exposure, and color are physical parameters, not unnamed presets.
- Index: [ciechanow.ski](https://ciechanow.ski/) and the [archives](https://ciechanow.ski/archives/).

Take one key light, believable materials, and controls that sit on the object. Sliders map to real quantities: date, tenor, camera. Do not hide the curve behind tooltip-only inspection.

### Nadieh Bremer — a layout and palette made for the data

Primary works and statements:

- [Figures in the Sky](https://figuresinthesky.visualcinnamon.com/). A custom atlas, not a default chart. Color is categorical and cultural. The viewer can choose a culture or a star instead of following one path.
- [Royal Constellations](https://royalconstellations.visualcinnamon.com/). A genealogy laid out as a star field. Astronomy is the layout metaphor. Hover and click reveal precise relational facts.
- [The Art of Data, Communication Arts](https://www.commarts.com/columns/bremer). Astronomy is a recurring formal influence. Color is a data channel, so near-indistinguishable hues are rejected. Red–green color blindness is called out as a common failure.
- Studio: [visualcinnamon.com](https://www.visualcinnamon.com/).

Take a layout that belongs to date × maturity × yield. Build a project palette and iterate it. Beauty follows the encoding. It is not a skin.

### Refik Anadol — time as a current, not as invented geometry

Primary works, from the artist's site:

- [Machine Hallucinations — Nature Dreams](https://refikanadol.com/works/machine-hallucinations-nature-dreams/). Large-scale data sculpture. Fluid motion. Datasets turned into luminous fields.
- [Machine Hallucinations — Sphere](https://refikanadol.com/works/machine-hallucinations-sphere/). A choreographed cycle of light and movement at architectural scale.
- [ISS Dreams](https://refikanadol.com/works/machinehallucinations-iss/). A latent walk through an observational archive. Time is a continuous drift rather than a slideshow.

Take time as a luminous current, emissive material, and a slow camera or time path that someone might watch.

Do not take unsupervised generative geometry, noise, or invented yields. Macro Dash may not invent a par yield. Anadol is a source for motion and light, not for the numbers. Synthetic or interpolated geometry stays labeled and visually distinct from an official tenor print.

### NASA Scientific Visualization Studio — a path, and a colorbar that survives the beauty pass

Primary works and color guidance:

- [Perpetual Ocean 2: Western Boundary Currents](https://svs.gsfc.nasa.gov/5425/) (released 27 Feb 2025). A storyboarded path: global rotate, then Kuroshio, Agulhas, and the Gulf Stream. Separate beauty and scientific grades, each with a published colorbar and numeric range. Dates are their own layer. Particle trails encode speed and depth.
- [DYAMOND Global Carbon Dioxide](https://svs.gsfc.nasa.gov/5196/). An experimental fly-through. Opacity transfer functions are documented with the colorbar so sparse and dense regions stay interpretable.
- [Internal Tides: Global Views](https://svs.gsfc.nasa.gov/4879/). Colorbar and timestamp are first-class overlays. Transparency suppresses near-zero values, and the transfer function is disclosed.
- [Galaxy Collision Simulation (Dome Version)](https://svs.gsfc.nasa.gov/14656/). The camera path is designed for a known audience. Slow dolly, tilt, and roll. No jitter.
- Robert Simmon, NASA Earth Observatory: [The "Perfect" Palette](https://science.nasa.gov/blogs/earth-matters/2013/08/06/subtleties-of-color-part-2-of-6/) and [Different Data, Different Colors](https://science.nasa.gov/blogs/earth-matters/2013/08/12/subtleties-of-color-part-3-of-6/). Reject uneven rainbows. A sequential scale needs monotonic lightness. A divergent scale needs a neutral midpoint and must remain readable under deuteranopia. Do not rely on red against green alone.

Storyboard the camera. Always show a labeled colorbar, the unit, and the date. If a beauty grade and an analysis grade differ, publish both. Do not hide the scale to make a still prettier.

## Luminous Observatory

### Color and materials

- Canvas: deep slate, neither pure black nor a navy dashboard. A working pair is canvas `#0B1014` and ink `#EDE6D9`.
- Sequential yield scale: perceptually even lightness from deep teal-blue through muted sea-green and sand to amber, for example `#123A4A`, `#2A6F6C`, `#C4B07A`, `#E6B35C`. No `jet` rainbow and no unrestricted hue sweep.
- Divergent scale for inversion or a spread: amber against cool blue, meeting at a light neutral rather than black, with a lightness step so both arms survive deuteranopia. Red against green is not the only inversion encoding.
- Materials: matte terrain or a paper-like surface, one warm key light, a weak cool fill, and a soft contact shadow. Specular highlights sit on observed tenor knots, not on interpolated patches.
- Official tenor knots: ivory marks (`#F4F0E6`) or thin iso-contours. Interpolated surface: continuous, slightly lower contrast, with an optional fine hatch or reduced opacity. The two stay distinguishable at a glance.

The prototypes already on `main` use the founding palette in [principles.md](principles.md): Fraunces, Outfit, and IBM Plex Mono, with amber for the synthetic badge and magenta for inversion. This brief does not restyle them. The hex values above are guidance for comparison, not a second shipped theme.

### Type

Open-licensed faces only. No new paid fonts.

- Titles: [Source Serif 4](https://fonts.google.com/specimen/Source+Serif+4) (SIL Open Font License), or the serif the prototype already uses.
- UI and annotations: [IBM Plex Sans](https://fonts.google.com/specimen/IBM+Plex+Sans), with tabular lining numerals for yields and dates.
- Readout: [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono).

Every visible number carries a unit and a date. Colorbar ticks use the same tabular figures as the readout.

### Light

- One directional key, about 30–40° elevation, stable unless the person is explicitly relighting.
- Azimuth and elevation are understandable controls, not a bag of bloom presets.
- Bloom, fog, and tone mapping must not crush low yields or blow out high ridges. If a beauty grade adds bloom, the analysis grade turns it off.

### Camera and time

- Default path: a slow establishing orbit, a readable three-quarter view, then an optional tour of named regimes. Paths are eased. No linear cuts in 3D and no handheld jitter.
- Time is an axis: a scrubber with a date. Autoplay is optional, pauseable, and safe to loop.
- Regime labels are dated annotations.
- Camera, date, and tenor highlight should stay in a serializable object so a later shareable link has something to store.

### Interaction

- Desktop: drag the object to orbit, scroll to dolly, drag the curve or surface to inspect.
- A narrow viewport: one-finger orbit, pinch to dolly, and a large date slider.
- Inspection shows the numeric value, whether it is an official print or an interpolation, and the observation date.
- Synthetic or fixture data is labeled in the viewport.

## Three directions

Each direction shares the type, colorbar, observed-versus-interpolated, and accessibility rules. They differ in spatial metaphor so a later review can compare them on the same card.

### Relief of Rates — Yield Landscape

The yield is a topographic relief over date × maturity, lit like a physical model in a dark instrument room.

- Palette: the sequential teal–amber height coloring, plus a toggle to monochrome height with a single hue so the form can be read without color.
- Material: a matte displacement mesh. Ivory marks only at official tenors. Mesh faces that are interpolated stay quieter.
- Motion: a short establishing orbit the person can grab. Scrubbing time morphs the relief. Playback must not run so fast that an inversion smears.
- A still should be shareable, and the colorbar and date should still be readable in that still.

### Temporal Current — the ribbon

The curve is a ribbon moving through a dark volume. Time is flow, in the sense of a current or a particle trail, not a generated field.

- Palette: an emissive teal-to-gold ribbon. Inversion is a cool underside or a split ribbon, plus a numeric 10-year minus 3-month or 10-year minus 2-year readout. Color is never the only channel.
- Material: a thin luminous membrane with visible thickness, so front and back are unambiguous. No smoke that is not data.
- Motion: a regime tour with fixed world lighting. The camera may follow, then return to a calibrated wide shot so the scale is re-established.
- An inversion should be obvious in motion, and still unambiguous if the colorbar is covered, because shape and the readout carry it.

### Hypsometric Plan — the heatmap

An Imhof-like plan. Maturity runs vertically or radially, date runs horizontally, and yield is a hypsometric tint plus labeled contours.

- Palette: the same sequential family, on a slightly warmer ground (`#12151A`) or a paper ground (`#F4EFE6`) if a light mode is tested. Contour labels use tabular figures.
- Material: essentially flat. Optional hillshading is illumination. It does not re-encode yield. Tint is yield.
- Motion: brushing and a moving date cursor. An animated flood is allowed only if interpolated cells stay distinct from official tenor rows.
- A colorblind-safe, print-like still that a careful reader can take numbers from, without a 3D camera.

## Accessibility

- Test each prototype under deuteranopia and in grayscale. If inversion or height collapses, add a second channel: contour, hatch, shape, or text.
- Text and colorbar labels should meet WCAG 2.2 AA contrast against the canvas.
- Do not rely on hover alone. Keep a persistent readout and keyboard stepping for date and tenor.
- Motion is pauseable. `prefers-reduced-motion` gets a still, legible default.

## How to compare the three prototypes

Score each prototype on the same card, 1–5 plus a one-line note. Do not pick from stills alone. Require the interactive desktop view and a narrow viewport.

1. **Want-to-share stills.** Would someone with little interest in rates post a frame? Are the colorbar and the date still in a shareable crop?
2. **Want-to-stay interaction.** Is manipulation tactile (the object, the curve, the date) rather than a menu?
3. **Mathematical honesty.** Are official tenor prints visually distinct from interpolation? Are synthetic fixtures labeled? Are units, dates, and source visible? Perspective must not be the only way to read a value. Pair it with a 2D readout.
4. **Scale legibility.** Can a newcomer read a yield to about a basis point in the inspection state, and to a reasonable increment from the colorbar alone?
5. **Inversion and regime clarity.** Can inversions and named regimes be seen and checked numerically?
6. **Color-vision and grayscale survival.** Does the meaning hold without hue?
7. **Light and material restraint.** Does light describe form, or is the frame a bloom soup?
8. **Camera and time.** Are the default paths smooth, reversible, and interruptible? Does autoplay smear history?
9. **Narrow viewports.** Can a thumb scrub time and read a number without fighting the camera?
10. **Originality.** Does it look like Macro Dash, or like a clone of one of the four sources, or like a terminal?

Prefer the direction that scores highest on honesty, scale, and color-vision survival (3, 4, and 6) and that also stays in the top two on a shareable still (1). Beauty that fails integrity is out. Integrity that nobody wants to look at is a research tool, not the flagship.

## Sources

- https://ciechanow.ski/moon/
- https://ciechanow.ski/lights-and-shadows/
- https://ciechanow.ski/curves-and-surfaces/
- https://ciechanow.ski/cameras-and-lenses/
- https://ciechanow.ski/color-spaces/
- https://ciechanow.ski/archives/
- https://figuresinthesky.visualcinnamon.com/
- https://royalconstellations.visualcinnamon.com/
- https://www.commarts.com/columns/bremer
- https://www.visualcinnamon.com/
- https://refikanadol.com/works/machine-hallucinations-nature-dreams/
- https://refikanadol.com/works/machine-hallucinations-sphere/
- https://refikanadol.com/works/machinehallucinations-iss/
- https://svs.gsfc.nasa.gov/5425/
- https://svs.gsfc.nasa.gov/5196/
- https://svs.gsfc.nasa.gov/4879/
- https://svs.gsfc.nasa.gov/14656
- https://science.nasa.gov/blogs/earth-matters/2013/08/06/subtleties-of-color-part-2-of-6/
- https://science.nasa.gov/blogs/earth-matters/2013/08/12/subtleties-of-color-part-3-of-6/

No paid services were used. The prototypes may proceed in parallel with this brief.
