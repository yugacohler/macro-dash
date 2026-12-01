/**
 * Hypsometric yield ramp for the plan view.
 *
 * Color encodes yield in percent per annum and nothing else. Inversion, provenance,
 * and the selected date are separate marks. The domain is fixed at 0–16% so a zoom
 * does not repaint the same yield as a different color.
 *
 * Stops are spaced in OKLab. Lightness rises with yield, which keeps the scale
 * readable if hue is hard to separate. Hue runs abyssal blue → teal → hypsometric
 * olive → copper → warm paper, in the observatory palette.
 */

export const YIELD_COLOR_DOMAIN = { min: 0, max: 16 } as const;

interface LabStop {
  yieldPct: number;
  lab: readonly [number, number, number];
}

const LAB_STOPS: readonly LabStop[] = [
  { yieldPct: 0, lab: [0.22, -0.01, -0.048] },
  { yieldPct: 4, lab: [0.4, -0.046, -0.038] },
  { yieldPct: 8, lab: [0.55, -0.048, 0.02] },
  { yieldPct: 11, lab: [0.67, 0.035, 0.095] },
  { yieldPct: 14, lab: [0.8, 0.018, 0.062] },
  { yieldPct: 16, lab: [0.91, 0.008, 0.026] },
];

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function linearToSrgb(channel: number): number {
  const clamped = Math.min(1, Math.max(0, channel));
  if (clamped <= 0.0031308) return 12.92 * clamped;
  return 1.055 * clamped ** (1 / 2.4) - 0.055;
}

/** OKLab to sRGB, each channel in 0–1. Out-of-gamut linear values are clamped. */
export function oklabToSrgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [linearToSrgb(red), linearToSrgb(green), linearToSrgb(blue)];
}

export function srgbToOklab(red: number, green: number, blue: number): [number, number, number] {
  const r = red <= 0.04045 ? red / 12.92 : ((red + 0.055) / 1.055) ** 2.4;
  const g = green <= 0.04045 ? green / 12.92 : ((green + 0.055) / 1.055) ** 2.4;
  const b = blue <= 0.04045 ? blue / 12.92 : ((blue + 0.055) / 1.055) ** 2.4;
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

function lerp(left: number, right: number, t: number): number {
  return left + (right - left) * t;
}

/** sRGB 0–1 for a yield. Values outside 0–16% clamp to the end stops. */
export function yieldToHypsometricRgb(yieldPct: number): [number, number, number] {
  const first = LAB_STOPS[0];
  const last = LAB_STOPS[LAB_STOPS.length - 1];
  if (!first || !last) throw new Error("Hypsometric ramp is empty");
  if (yieldPct <= first.yieldPct) return oklabToSrgb(first.lab[0], first.lab[1], first.lab[2]);
  if (yieldPct >= last.yieldPct) return oklabToSrgb(last.lab[0], last.lab[1], last.lab[2]);

  for (let index = 0; index < LAB_STOPS.length - 1; index += 1) {
    const left = LAB_STOPS[index];
    const right = LAB_STOPS[index + 1];
    if (!left || !right) continue;
    if (yieldPct <= right.yieldPct) {
      const span = right.yieldPct - left.yieldPct;
      const t = span === 0 ? 0 : (yieldPct - left.yieldPct) / span;
      return oklabToSrgb(
        lerp(left.lab[0], right.lab[0], t),
        lerp(left.lab[1], right.lab[1], t),
        lerp(left.lab[2], right.lab[2], t),
      );
    }
  }

  return oklabToSrgb(last.lab[0], last.lab[1], last.lab[2]);
}

export function yieldLightness(yieldPct: number): number {
  const [red, green, blue] = yieldToHypsometricRgb(yieldPct);
  return srgbToOklab(red, green, blue)[0];
}

/** Byte LUT, length `steps * 3`, covering the fixed 0–16% domain inclusive. */
export function hypsometricLut(steps: number): Uint8ClampedArray {
  if (steps < 2) throw new Error("Color LUT needs at least two steps");
  const bytes = new Uint8ClampedArray(steps * 3);
  const span = YIELD_COLOR_DOMAIN.max - YIELD_COLOR_DOMAIN.min;
  for (let index = 0; index < steps; index += 1) {
    const yieldPct = YIELD_COLOR_DOMAIN.min + (span * index) / (steps - 1);
    const [red, green, blue] = yieldToHypsometricRgb(yieldPct);
    bytes[index * 3] = Math.round(clamp01(red) * 255);
    bytes[index * 3 + 1] = Math.round(clamp01(green) * 255);
    bytes[index * 3 + 2] = Math.round(clamp01(blue) * 255);
  }
  return bytes;
}

export function lutStop(yieldPct: number, steps: number): number {
  const span = YIELD_COLOR_DOMAIN.max - YIELD_COLOR_DOMAIN.min;
  const t = (yieldPct - YIELD_COLOR_DOMAIN.min) / span;
  return Math.min(steps - 1, Math.max(0, Math.round(t * (steps - 1))));
}

export function hypsometricGradientCss(): string {
  const stops = [0, 4, 8, 11, 14, 16];
  const parts = stops.map((yieldPct) => {
    const [red, green, blue] = yieldToHypsometricRgb(yieldPct);
    const rgb = `rgb(${Math.round(red * 255)} ${Math.round(green * 255)} ${Math.round(blue * 255)})`;
    const at =
      ((yieldPct - YIELD_COLOR_DOMAIN.min) / (YIELD_COLOR_DOMAIN.max - YIELD_COLOR_DOMAIN.min)) *
      100;
    return `${rgb} ${at}%`;
  });
  return `linear-gradient(to right, ${parts.join(", ")})`;
}
