/**
 * Yield ramp for Temporal Current.
 *
 * Color repeats yield, in percent per annum. It does not encode inversion,
 * provenance, or time. Inversion is a separate magenta-coral channel applied
 * by the plot, and only on the filament (see `segmentInversion`).
 *
 * The stops are the landscape's cool-to-warm yield story — cobalt, cyan,
 * teal, amber, copper, gold — lifted into a luminous register so a thin
 * stroke stays readable on the obsidian field. Low yield stays blue. High
 * yield stays gold. Nothing here is a second scale.
 */

export const RIBBON_YIELD_STOPS: readonly {
  yieldPct: number;
  rgb: readonly [number, number, number];
}[] = [
  { yieldPct: 0, rgb: [62, 116, 255] },
  { yieldPct: 2, rgb: [53, 208, 232] },
  { yieldPct: 4.5, rgb: [47, 224, 192] },
  { yieldPct: 8, rgb: [230, 177, 90] },
  { yieldPct: 12, rgb: [240, 148, 58] },
  { yieldPct: 18, rgb: [255, 236, 196] },
];

/** Core of the inversion filament. One meaning: the inverted segment. */
export const INVERSION_CORE = "#FF5C8A";

/**
 * Outer bloom of the same filament. Coral and magenta are one channel,
 * not two levels of inversion.
 */
export const INVERSION_SHADOW = "#E05263";

export function yieldRibbonRgb(yieldPct: number): readonly [number, number, number] {
  const first = RIBBON_YIELD_STOPS[0];
  const last = RIBBON_YIELD_STOPS[RIBBON_YIELD_STOPS.length - 1];
  if (!first || !last) throw new Error("Yield ribbon ramp is empty");
  if (yieldPct <= first.yieldPct) return first.rgb;
  if (yieldPct >= last.yieldPct) return last.rgb;

  for (let index = 0; index < RIBBON_YIELD_STOPS.length - 1; index += 1) {
    const left = RIBBON_YIELD_STOPS[index];
    const right = RIBBON_YIELD_STOPS[index + 1];
    if (!left || !right) continue;
    if (yieldPct <= right.yieldPct) {
      const span = right.yieldPct - left.yieldPct;
      const t = span === 0 ? 0 : (yieldPct - left.yieldPct) / span;
      const smooth = t * t * (3 - 2 * t);
      return [
        Math.round(left.rgb[0] + (right.rgb[0] - left.rgb[0]) * smooth),
        Math.round(left.rgb[1] + (right.rgb[1] - left.rgb[1]) * smooth),
        Math.round(left.rgb[2] + (right.rgb[2] - left.rgb[2]) * smooth),
      ];
    }
  }

  return last.rgb;
}

export function yieldRibbonColor(yieldPct: number): string {
  const [red, green, blue] = yieldRibbonRgb(yieldPct);
  return `rgb(${red} ${green} ${blue})`;
}
