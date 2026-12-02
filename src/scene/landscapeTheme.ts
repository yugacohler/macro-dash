/**
 * Three founder-directed studies for Yield Landscape.
 * Color repeats yield on a fixed 0–16% per annum ramp. It does not encode
 * inversion. The inversion filament is a separate accent, named in the UI.
 */

export const LANDSCAPE_THEME_IDS = ["intaglio", "alabaster", "editorial"] as const;

export type LandscapeThemeId = (typeof LANDSCAPE_THEME_IDS)[number];

/** Alabaster & Emerald is the flagship identity. See ADR 0002. */
export const DEFAULT_LANDSCAPE_THEME: LandscapeThemeId = "alabaster";

/** Fixed yield-color domain. Values outside it clamp to the end stops. */
export const YIELD_RAMP_MAX = 16;

export interface ColorStop {
  yieldPct: number;
  rgb: readonly [number, number, number];
}

export interface LandscapeTheme {
  id: LandscapeThemeId;
  label: string;
  kicker: string;
  /** 0 intaglio, 1 alabaster, 2 editorial. The shader branches on this. */
  study: 0 | 1 | 2;
  ramp: "smooth" | "stepped";
  stops: readonly ColorStop[];
  accentName: string;
  threadName: string;
  contourNote: string;
  extraNote: string;
  ground: string;
  groundDeep: string;
  ink: string;
  inkSoft: string;
  muted: string;
  line: string;
  accent: string;
  emerald: string;
  onEmerald: string;
  panel: string;
  card: string;
  shadow: string;
  cardShadow: string;
  pillRadius: string;
  panelRadius: string;
  amber: string;
  amberInk: string;
  thread: string;
  threadHalo: string;
  scaffold: string;
  scaffoldOpacity: number;
  axis: string;
  fog: string;
  clear: string;
  paper: string;
  brass: string;
  slice: string;
  frame: number;
  vignette: string | null;
  track: string;
  focus: string;
  fogNear: number;
  fogFar: number;
  ambient: number;
  key: number;
  fill: number;
  wrap: number;
  relief: number;
  keyDir: readonly [number, number, number];
  fillDir: readonly [number, number, number];
}

export interface LandscapeShaderLook {
  study: number;
  rampMax: number;
  fog: [number, number, number];
  accent: [number, number, number];
  slice: [number, number, number];
  ink: [number, number, number];
  paper: [number, number, number];
  brass: [number, number, number];
  fogNear: number;
  fogFar: number;
  ambient: number;
  key: number;
  fill: number;
  wrap: number;
  relief: number;
  keyDir: [number, number, number];
  fillDir: [number, number, number];
}

function unit(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

export function hexToRgb(hex: string): [number, number, number] {
  const normal = hex.startsWith("#") ? hex.slice(1) : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(normal)) {
    throw new Error(`Expected a 6-digit hex color, received ${hex}`);
  }
  const value = Number.parseInt(normal, 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function srgbToLinearChannel(channel: number): number {
  if (channel <= 0.04045) return channel / 12.92;
  return ((channel + 0.055) / 1.055) ** 2.4;
}

export function srgbHexToLinear(hex: string): [number, number, number] {
  const [red, green, blue] = hexToRgb(hex);
  return [srgbToLinearChannel(red), srgbToLinearChannel(green), srgbToLinearChannel(blue)];
}

function stop(yieldPct: number, hex: string): ColorStop {
  return { yieldPct, rgb: hexToRgb(hex) };
}

const SHARED_AMBER = {
  amber: "#E6B15A",
  amberInk: "#3A2508",
} as const;

const INTAGLIO: LandscapeTheme = {
  id: "intaglio",
  label: "Banknote Intaglio",
  kicker: "BANKNOTE INTAGLIO",
  study: 0,
  ramp: "smooth",
  stops: [
    stop(0, "#F6F3E8"),
    stop(2, "#D7EBDD"),
    stop(4, "#B7D7C4"),
    stop(7, "#7EAA8C"),
    stop(10, "#1E6B47"),
    stop(13, "#145538"),
    stop(16, "#0B3B28"),
  ],
  accentName: "vermilion",
  threadName: "ink thread",
  contourNote: "Contours are engraved every 100 bp, with finer lines at 50 and 25 bp.",
  extraNote: "",
  ground: "#F6F4EC",
  groundDeep: "#EFECE1",
  ink: "#112A1F",
  inkSoft: "#243E32",
  muted: "#3A5246",
  line: "rgba(17, 42, 31, 0.28)",
  accent: "#B8422A",
  emerald: "#1E6B47",
  onEmerald: "#F6F4EC",
  panel: "rgba(246, 244, 236, 0.94)",
  card: "rgba(255, 252, 246, 0.78)",
  shadow: "0 -1px 0 rgba(17, 42, 31, 0.06)",
  cardShadow: "none",
  pillRadius: "999px",
  panelRadius: "2px",
  ...SHARED_AMBER,
  thread: "#112A1F",
  threadHalo: "#F6F4EC",
  scaffold: "#8A8175",
  scaffoldOpacity: 0.5,
  axis: "#112A1F",
  fog: "#EFECE1",
  clear: "#F6F4EC",
  paper: "#F7FAF6",
  brass: "#B5892E",
  slice: "#112A1F",
  frame: 0,
  vignette: "radial-gradient(ellipse at center, transparent 58%, rgba(196, 184, 160, 0.42) 100%)",
  track: "rgba(17, 42, 31, 0.35)",
  focus: "#1E6B47",
  fogNear: 14,
  fogFar: 38,
  ambient: 0.48,
  key: 0.55,
  fill: 0.12,
  wrap: 0,
  relief: 0.55,
  keyDir: unit(0.46, 0.82, 0.32),
  fillDir: unit(-0.55, 0.48, -0.42),
};

const ALABASTER: LandscapeTheme = {
  id: "alabaster",
  label: "Alabaster & Emerald",
  kicker: "ALABASTER & EMERALD",
  study: 1,
  ramp: "smooth",
  stops: [
    stop(0, "#F7FAF8"),
    stop(4, "#C7E8D4"),
    stop(8, "#4CA678"),
    stop(12, "#115E3B"),
    stop(16, "#062E1D"),
  ],
  accentName: "burgundy",
  threadName: "emerald thread",
  contourNote: "White and emerald bands mark each 1% of yield.",
  extraNote: "",
  ground: "#FAFBF9",
  groundDeep: "#FFFFFF",
  ink: "#062E1D",
  inkSoft: "#1B4633",
  muted: "#3A5648",
  line: "rgba(6, 46, 29, 0.16)",
  accent: "#9E1F47",
  emerald: "#115E3B",
  onEmerald: "#FFFFFF",
  panel: "rgba(255, 255, 255, 0.94)",
  card: "#FFFFFF",
  shadow: "0 -12px 40px rgba(6, 46, 29, 0.06)",
  cardShadow: "0 8px 24px rgba(6, 46, 29, 0.06)",
  pillRadius: "999px",
  panelRadius: "4px",
  ...SHARED_AMBER,
  thread: "#062E1D",
  threadHalo: "#FFFFFF",
  scaffold: "#8AA394",
  scaffoldOpacity: 0.45,
  axis: "#0D3B28",
  fog: "#F7F8F6",
  clear: "#FFFFFF",
  paper: "#F7FAF8",
  brass: "#B5892E",
  slice: "#062E1D",
  frame: 0,
  vignette: "radial-gradient(ellipse at center, transparent 64%, rgba(6, 46, 29, 0.05) 100%)",
  track: "rgba(6, 46, 29, 0.22)",
  focus: "#115E3B",
  fogNear: 22,
  fogFar: 50,
  ambient: 0.42,
  key: 0.72,
  fill: 0.08,
  wrap: 0.55,
  relief: 0.62,
  keyDir: unit(-0.62, 0.74, 0.22),
  fillDir: unit(0.35, 0.25, -0.55),
};

const EDITORIAL_STOPS: ColorStop[] = [
  stop(0, "#FFFFFF"),
  stop(1, "#F2F6F3"),
  stop(2, "#E3EFE8"),
  stop(3, "#D2E5DB"),
  stop(4, "#BCD8C9"),
  stop(5, "#A3C7B3"),
  stop(6, "#87B49A"),
  stop(7, "#6B9E82"),
  stop(8, "#51886B"),
  stop(9, "#3C7458"),
  stop(10, "#2C6148"),
  stop(11, "#21513C"),
  stop(12, "#184232"),
  stop(13, "#123628"),
  stop(14, "#0D2E20"),
  stop(15, "#0A2419"),
  stop(16, "#071911"),
];

const EDITORIAL: LandscapeTheme = {
  id: "editorial",
  label: "Reserve Editorial",
  kicker: "RESERVE EDITORIAL",
  study: 2,
  ramp: "stepped",
  stops: EDITORIAL_STOPS,
  accentName: "crimson",
  threadName: "brass thread",
  contourNote: "Hypsometric bands step every 1% and are ruled in dark pine.",
  extraNote:
    "Brass on the surface, apart from that thread, is a prominent yield crest, not an inversion.",
  ground: "#FFFFFF",
  groundDeep: "#FFFFFF",
  ink: "#0D2E20",
  inkSoft: "#184233",
  muted: "#1E4636",
  line: "#0D2E20",
  accent: "#B42318",
  emerald: "#0D2E20",
  onEmerald: "#FFFFFF",
  panel: "#FFFFFF",
  card: "#FFFFFF",
  shadow: "none",
  cardShadow: "none",
  pillRadius: "2px",
  panelRadius: "0px",
  ...SHARED_AMBER,
  thread: "#0D2E20",
  threadHalo: "#B5892E",
  scaffold: "#0D2E20",
  scaffoldOpacity: 0.92,
  axis: "#0D2E20",
  fog: "#FFFFFF",
  clear: "#FFFFFF",
  paper: "#FFFFFF",
  brass: "#B5892E",
  slice: "#B5892E",
  frame: 6,
  vignette: null,
  track: "rgba(13, 46, 32, 0.55)",
  focus: "#0D2E20",
  fogNear: 28,
  fogFar: 60,
  ambient: 0.78,
  key: 0.2,
  fill: 0.05,
  wrap: 0,
  relief: 0.15,
  keyDir: unit(0.15, 0.97, 0.12),
  fillDir: unit(-0.3, 0.55, -0.2),
};

const THEMES: Record<LandscapeThemeId, LandscapeTheme> = {
  intaglio: INTAGLIO,
  alabaster: ALABASTER,
  editorial: EDITORIAL,
};

export function isLandscapeTheme(value: string | null): value is LandscapeThemeId {
  return value === "intaglio" || value === "alabaster" || value === "editorial";
}

export function landscapeTheme(id: LandscapeThemeId): LandscapeTheme {
  return THEMES[id];
}

function paramsFrom(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

/** Missing or unknown values stay on Alabaster & Emerald, the flagship identity. */
export function themeFromSearch(search: string): LandscapeThemeId {
  const value = paramsFrom(search).get("theme");
  return isLandscapeTheme(value) ? value : DEFAULT_LANDSCAPE_THEME;
}

/** Writes `theme` and preserves every other query parameter. */
export function searchForTheme(search: string, id: LandscapeThemeId): string {
  const params = paramsFrom(search);
  if (isLandscapeTheme(id)) params.set("theme", id);
  else params.delete("theme");
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleSmooth(yieldPct: number, stops: readonly ColorStop[]): [number, number, number] {
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first || !last) throw new Error("Yield color ramp is empty");
  if (yieldPct <= first.yieldPct) return [first.rgb[0], first.rgb[1], first.rgb[2]];
  if (yieldPct >= last.yieldPct) return [last.rgb[0], last.rgb[1], last.rgb[2]];

  for (let index = 0; index < stops.length - 1; index += 1) {
    const left = stops[index];
    const right = stops[index + 1];
    if (!left || !right || yieldPct > right.yieldPct) continue;
    if (yieldPct === right.yieldPct) return [right.rgb[0], right.rgb[1], right.rgb[2]];
    if (yieldPct === left.yieldPct) return [left.rgb[0], left.rgb[1], left.rgb[2]];
    const span = right.yieldPct - left.yieldPct;
    const t = span === 0 ? 0 : (yieldPct - left.yieldPct) / span;
    const smooth = t * t * (3 - 2 * t);
    return [
      lerp(left.rgb[0], right.rgb[0], smooth),
      lerp(left.rgb[1], right.rgb[1], smooth),
      lerp(left.rgb[2], right.rgb[2], smooth),
    ];
  }

  return [last.rgb[0], last.rgb[1], last.rgb[2]];
}

function sampleStepped(yieldPct: number, stops: readonly ColorStop[]): [number, number, number] {
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first || !last) throw new Error("Yield color ramp is empty");
  if (yieldPct <= first.yieldPct) return [first.rgb[0], first.rgb[1], first.rgb[2]];
  if (yieldPct >= last.yieldPct) return [last.rgb[0], last.rgb[1], last.rgb[2]];

  let chosen = first;
  for (const band of stops) {
    if (band.yieldPct <= yieldPct) chosen = band;
    else break;
  }
  return [chosen.rgb[0], chosen.rgb[1], chosen.rgb[2]];
}

/** sRGB 0–1. Inversion is intentionally not an input. */
export function sampleYieldRamp(
  yieldPct: number,
  theme: LandscapeThemeId,
): [number, number, number] {
  const spec = landscapeTheme(theme);
  return spec.ramp === "stepped"
    ? sampleStepped(yieldPct, spec.stops)
    : sampleSmooth(yieldPct, spec.stops);
}

export function yieldRampBytes(theme: LandscapeThemeId, width = 256): Uint8Array {
  if (width < 2) throw new Error("Yield ramp texture needs at least two texels");
  const data = new Uint8Array(width * 4);
  for (let index = 0; index < width; index += 1) {
    const yieldPct = ((index + 0.5) / width) * YIELD_RAMP_MAX;
    const [red, green, blue] = sampleYieldRamp(yieldPct, theme);
    const pixel = index * 4;
    data[pixel] = Math.round(clamp01(red) * 255);
    data[pixel + 1] = Math.round(clamp01(green) * 255);
    data[pixel + 2] = Math.round(clamp01(blue) * 255);
    data[pixel + 3] = 255;
  }
  return data;
}

function rgbCss(rgb: readonly [number, number, number]): string {
  const channel = (value: number) => Math.round(clamp01(value) * 255);
  return `rgb(${channel(rgb[0])} ${channel(rgb[1])} ${channel(rgb[2])})`;
}

export function yieldRampGradient(theme: LandscapeThemeId): string {
  const spec = landscapeTheme(theme);
  if (spec.ramp === "stepped") {
    const parts: string[] = [];
    for (let index = 0; index < spec.stops.length - 1; index += 1) {
      const current = spec.stops[index];
      const next = spec.stops[index + 1];
      if (!current || !next) continue;
      const color = rgbCss(current.rgb);
      const start = (current.yieldPct / YIELD_RAMP_MAX) * 100;
      const end = (next.yieldPct / YIELD_RAMP_MAX) * 100;
      parts.push(`${color} ${start}%`, `${color} ${end}%`);
    }
    return `linear-gradient(90deg, ${parts.join(", ")})`;
  }
  const parts = spec.stops.map(
    (band) => `${rgbCss(band.rgb)} ${(band.yieldPct / YIELD_RAMP_MAX) * 100}%`,
  );
  return `linear-gradient(90deg, ${parts.join(", ")})`;
}

export function landscapeCssVars(theme: LandscapeThemeId): Record<string, string> {
  const spec = landscapeTheme(theme);
  return {
    "--land-ground": spec.ground,
    "--land-ink": spec.ink,
    "--land-ink-soft": spec.inkSoft,
    "--land-muted": spec.muted,
    "--land-line": spec.line,
    "--land-accent": spec.accent,
    "--land-emerald": spec.emerald,
    "--land-on-emerald": spec.onEmerald,
    "--land-panel": spec.panel,
    "--land-card": spec.card,
    "--land-shadow": spec.shadow,
    "--land-card-shadow": spec.cardShadow,
    "--land-pill-radius": spec.pillRadius,
    "--land-panel-radius": spec.panelRadius,
    "--land-amber": spec.amber,
    "--land-amber-ink": spec.amberInk,
    "--land-track": spec.track,
    "--land-focus": spec.focus,
  };
}

export function landscapeShaderLook(theme: LandscapeThemeId): LandscapeShaderLook {
  const spec = landscapeTheme(theme);
  return {
    study: spec.study,
    rampMax: YIELD_RAMP_MAX,
    fog: srgbHexToLinear(spec.fog),
    accent: srgbHexToLinear(spec.accent),
    slice: srgbHexToLinear(spec.slice),
    ink: srgbHexToLinear(spec.ink),
    paper: srgbHexToLinear(spec.paper),
    brass: srgbHexToLinear(spec.brass),
    fogNear: spec.fogNear,
    fogFar: spec.fogFar,
    ambient: spec.ambient,
    key: spec.key,
    fill: spec.fill,
    wrap: spec.wrap,
    relief: spec.relief,
    keyDir: [spec.keyDir[0], spec.keyDir[1], spec.keyDir[2]],
    fillDir: [spec.fillDir[0], spec.fillDir[1], spec.fillDir[2]],
  };
}
