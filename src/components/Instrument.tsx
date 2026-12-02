import { useMemo } from "react";
import { observationAt, read2s10s, read3m10y } from "../data/curveMath";
import { regimeById } from "../data/syntheticYieldCurve";
import type { YieldCurveDataset } from "../data/types";
import {
  formatLongDate,
  formatSpreadOrBlank,
  formatTenor,
  formatYieldOrBlank,
} from "../lib/format";
import { landscapeTheme, type LandscapeThemeId } from "../scene/landscapeTheme";
import type { SurfacePointer } from "../scene/YieldLandscape";
import { CrossSection } from "./CrossSection";

function ribbonPaths(spreads: readonly (number | null)[]): {
  zero: number;
  series: string;
  negative: string;
} {
  const width = 1000;
  const height = 48;
  const finite = spreads.filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
  const min = Math.min(0, ...(finite.length > 0 ? finite : [0]));
  const max = Math.max(0, ...(finite.length > 0 ? finite : [0]));
  const span = max - min || 1;
  const yOf = (value: number) => 4 + (1 - (value - min) / span) * (height - 8);
  const xOf = (index: number) =>
    spreads.length === 1 ? 0 : (index / (spreads.length - 1)) * width;
  let series = "";
  let negative = "";
  let seriesOpen = false;
  let negativeOpen = false;
  spreads.forEach((spread, index) => {
    if (spread === null || !Number.isFinite(spread)) {
      seriesOpen = false;
      negativeOpen = false;
      return;
    }
    const x = xOf(index);
    series += `${seriesOpen ? "L" : "M"}${x.toFixed(1)} ${yOf(spread).toFixed(1)}`;
    seriesOpen = true;
    if (spread < 0) {
      negative += `${negativeOpen ? "L" : "M"}${x.toFixed(1)} ${yOf(spread).toFixed(1)}`;
      negativeOpen = true;
    } else {
      negativeOpen = false;
    }
  });
  return { zero: yOf(0), series, negative };
}

export function Instrument({
  dataset,
  index,
  playing,
  preset,
  presets,
  pointer,
  theme,
  onIndex,
  onPlaying,
  onPreset,
}: {
  dataset: YieldCurveDataset;
  index: number;
  playing: boolean;
  preset: string;
  presets: readonly { id: string; label: string }[];
  pointer: SurfacePointer | null;
  theme: LandscapeThemeId;
  onIndex: (index: number) => void;
  onPlaying: (playing: boolean) => void;
  onPreset: (preset: string) => void;
}) {
  const snapshot = dataset.snapshots[index] ?? dataset.snapshots[0];
  const ribbon = useMemo(
    () => ribbonPaths(dataset.snapshots.map((curve) => read2s10s(curve))),
    [dataset],
  );
  if (!snapshot) return null;
  const synthetic = dataset.isSynthetic;
  const regime = regimeById(dataset, snapshot.regimeId);
  const spec = landscapeTheme(theme);
  const spread = read2s10s(snapshot);
  const billSpread = read3m10y(snapshot);
  const inverted = spread !== null && spread < 0;
  const billInverted = billSpread !== null && billSpread < 0;
  const statusClass =
    spread === null
      ? "tracking-[0.16em] text-[var(--land-muted)]"
      : inverted
        ? "tracking-[0.16em] text-[var(--land-accent)]"
        : "tracking-[0.16em] text-[var(--land-emerald)]";
  const anchor = snapshot.observations[0]?.sourceType === "observed";
  const last = dataset.snapshots.length - 1;
  const firstYear = dataset.snapshots[0]?.date.slice(0, 4) ?? "";
  const lastYear = dataset.snapshots[last]?.date.slice(0, 4) ?? "";
  const tenorMonths = synthetic
    ? snapshot.observations.map((observation) => observation.maturityMonths)
    : dataset.maturityMonths;

  const scrub = (clientX: number, bounds: DOMRect) => {
    const t = bounds.width === 0 ? 0 : (clientX - bounds.left) / bounds.width;
    onPlaying(false);
    onIndex(Math.round(Math.min(1, Math.max(0, t)) * last));
  };

  return (
    <div className="max-h-[46dvh] overflow-y-auto border-t border-[var(--land-line)] bg-[var(--land-panel)] text-[var(--land-ink)] shadow-[var(--land-shadow)] backdrop-blur-md md:max-h-none">
      <div className="mx-auto grid max-w-6xl gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_280px] md:px-6 md:py-4">
        <div className="order-2 min-w-0 md:order-1">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-pressed={playing}
                  aria-label={
                    playing
                      ? synthetic
                        ? "Pause the month sequence"
                        : "Pause the business-day sequence"
                      : synthetic
                        ? "Play the month sequence"
                        : "Play the business-day sequence"
                  }
                  onClick={() => onPlaying(!playing)}
                  className="grid h-9 w-9 place-items-center rounded-[var(--land-panel-radius)] border border-[var(--land-line)] text-[var(--land-ink)]"
                >
                  {playing ? (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                      <rect x="3" y="2" width="3.2" height="12" fill="currentColor" />
                      <rect x="9.8" y="2" width="3.2" height="12" fill="currentColor" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                      <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
                    </svg>
                  )}
                </button>
                <div>
                  <p className="font-serif text-2xl leading-none text-[var(--land-ink)] md:text-3xl">
                    {formatLongDate(snapshot.date)}
                  </p>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-[var(--land-muted)]">
                    {regime.label} ·{" "}
                    {synthetic
                      ? anchor
                        ? "MODEL ANCHOR"
                        : "INTERPOLATED MONTH"
                      : snapshot.observations.length === 0
                        ? "NOT PUBLISHED"
                        : "OFFICIAL PRINT"}
                  </p>
                </div>
              </div>
            </div>
            <div className="font-mono text-[11px] leading-relaxed tabular">
              <p>
                <span className="text-[var(--land-muted)]">2s10s </span>
                <span className={inverted ? "text-[var(--land-accent)]" : "text-[var(--land-ink)]"}>
                  {formatSpreadOrBlank(spread)}
                </span>
              </p>
              <p>
                <span className="text-[var(--land-muted)]">3m10y </span>
                <span
                  className={billInverted ? "text-[var(--land-accent)]" : "text-[var(--land-ink)]"}
                >
                  {formatSpreadOrBlank(billSpread)}
                </span>
              </p>
              <p className={statusClass}>
                {spread === null ? "NOT PUBLISHED" : inverted ? "INVERTED" : "UPWARD"}
              </p>
            </div>
          </div>

          <p className="mt-2 max-w-xl text-[12px] leading-snug text-[var(--land-ink-soft)]">
            {regime.summary}
          </p>

          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--land-ink-soft)] tabular">
            {tenorMonths.map((maturityMonths) => {
              const observation = observationAt(snapshot, maturityMonths);
              const keyTenor = maturityMonths === 24 || maturityMonths === 120;
              const hot = inverted && maturityMonths === 24 && observation !== undefined;
              return (
                <li
                  key={maturityMonths}
                  className={
                    hot
                      ? "text-[var(--land-accent)]"
                      : keyTenor
                        ? "text-[var(--land-ink)]"
                        : undefined
                  }
                >
                  <span className="text-[var(--land-muted)]">{formatTenor(maturityMonths)} </span>
                  {formatYieldOrBlank(observation?.yieldPct ?? null)}
                </li>
              );
            })}
          </ul>

          <p className="mt-2 min-h-4 font-mono text-[11px] text-[var(--land-ink)]">
            {pointer
              ? `Pointer ${formatLongDate(pointer.date)} · ${formatTenor(pointer.maturityMonths)} · ${formatYieldOrBlank(pointer.yieldPct)} · ${
                  synthetic
                    ? pointer.sourceType === "observed"
                      ? "model anchor"
                      : "interpolated"
                    : pointer.sourceType === "observed"
                      ? "official print"
                      : "interpolated between published tenors"
                }`
              : synthetic
                ? "Drag to orbit. Point at the surface for a tenor. Click to select that month."
                : "Drag to orbit. Point at the surface for a tenor. Click to select that business day. The terrain is the month-end print."}
          </p>

          <div className="mt-3 flex gap-2 overflow-x-auto">
            {presets.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={preset === item.id}
                onClick={() => onPreset(item.id)}
                className={`shrink-0 rounded-[var(--land-panel-radius)] border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                  preset === item.id
                    ? "border-[var(--land-ink)] text-[var(--land-ink)]"
                    : "border-[var(--land-line)] text-[var(--land-muted)] hover:text-[var(--land-ink)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <div className="mb-1 flex items-baseline justify-between font-mono text-[9px] tracking-[0.14em] text-[var(--land-muted)]">
              <span>2s10s · 10Y minus 2Y · {spec.accentName} is below zero</span>
              <span>
                {firstYear}–{lastYear}
              </span>
            </div>
            <svg
              viewBox="0 0 1000 48"
              className="h-10 w-full touch-none"
              aria-hidden="true"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                scrub(event.clientX, event.currentTarget.getBoundingClientRect());
              }}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  scrub(event.clientX, event.currentTarget.getBoundingClientRect());
                }
              }}
            >
              <line
                x1="0"
                x2="1000"
                y1={ribbon.zero}
                y2={ribbon.zero}
                stroke={spec.ink}
                strokeOpacity="0.35"
              />
              <path d={ribbon.series} fill="none" stroke={spec.emerald} strokeWidth="1.6" />
              <path d={ribbon.negative} fill="none" stroke={spec.accent} strokeWidth="2.2" />
              <line
                x1={(index / last) * 1000}
                x2={(index / last) * 1000}
                y1="0"
                y2="48"
                stroke={spec.ink}
                strokeWidth="1.5"
              />
            </svg>
            <input
              className="yield-scrubber mt-2 w-full"
              type="range"
              min={0}
              max={last}
              value={index}
              aria-label={synthetic ? "Observation month" : "Observation day"}
              aria-valuetext={formatLongDate(snapshot.date)}
              onChange={(event) => {
                onPlaying(false);
                onIndex(Number(event.target.value));
              }}
            />
          </div>
        </div>
        <div className="order-1 rounded-[var(--land-panel-radius)] border border-[var(--land-line)] bg-[var(--land-card)] p-2 shadow-[var(--land-card-shadow)] md:order-2">
          <CrossSection
            snapshot={snapshot}
            maturityMonths={dataset.maturityMonths}
            synthetic={synthetic}
            ink={spec.ink}
            muted={spec.muted}
            accent={spec.accent}
          />
        </div>
      </div>
    </div>
  );
}
