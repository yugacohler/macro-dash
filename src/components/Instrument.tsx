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
  const spread = read2s10s(snapshot);
  const billSpread = read3m10y(snapshot);
  const inverted = spread !== null && spread < 0;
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
    <div className="max-h-[46dvh] overflow-y-auto border-t border-white/10 bg-[#07080d]/90 backdrop-blur-md md:max-h-none">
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
                  className="grid h-9 w-9 place-items-center border border-white/20 text-[#f4f0e6] hover:border-white/50"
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
                  <p className="font-serif text-2xl leading-none text-[#f4f0e6] md:text-3xl">
                    {formatLongDate(snapshot.date)}
                  </p>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-[#a39e93]">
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
                <span className="text-[#8f8a80]">2s10s </span>
                <span className={inverted ? "text-[#ff4d8d]" : "text-[#f4f0e6]"}>
                  {formatSpreadOrBlank(spread)}
                </span>
              </p>
              <p>
                <span className="text-[#8f8a80]">3m10y </span>
                <span className="text-[#f4f0e6]">{formatSpreadOrBlank(billSpread)}</span>
              </p>
              <p
                className={
                  inverted ? "tracking-[0.16em] text-[#ff4d8d]" : "tracking-[0.16em] text-[#9fd0c6]"
                }
              >
                {spread === null ? "NOT PUBLISHED" : inverted ? "INVERTED" : "UPWARD"}
              </p>
            </div>
          </div>

          <p className="mt-2 max-w-xl text-[12px] leading-snug text-[#a39e93]">{regime.summary}</p>

          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular text-[#d9d3c8]">
            {tenorMonths.map((maturityMonths) => {
              const observation = observationAt(snapshot, maturityMonths);
              const keyTenor = maturityMonths === 24 || maturityMonths === 120;
              const hot = inverted && maturityMonths === 24 && observation !== undefined;
              return (
                <li
                  key={maturityMonths}
                  className={hot ? "text-[#ff4d8d]" : keyTenor ? "text-[#f4f0e6]" : undefined}
                >
                  <span className="text-[#7d786e]">{formatTenor(maturityMonths)} </span>
                  {formatYieldOrBlank(observation?.yieldPct ?? null)}
                </li>
              );
            })}
          </ul>

          <p className="mt-2 min-h-4 font-mono text-[11px] text-[#f4f0e6]">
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
                className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                  preset === item.id
                    ? "border-[#f4f0e6] text-[#f4f0e6]"
                    : "border-white/15 text-[#a39e93] hover:border-white/40"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <div className="mb-1 flex items-baseline justify-between font-mono text-[9px] tracking-[0.14em] text-[#7d786e]">
              <span>2s10s · 10Y minus 2Y · magenta is below zero</span>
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
                stroke="#e7e2d8"
                strokeOpacity="0.35"
              />
              <path d={ribbon.series} fill="none" stroke="#d9c7a1" strokeWidth="1.6" />
              <path d={ribbon.negative} fill="none" stroke="#ff4d8d" strokeWidth="2.2" />
              <line
                x1={(index / last) * 1000}
                x2={(index / last) * 1000}
                y1="0"
                y2="48"
                stroke="#f4f0e6"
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
        <div className="order-1 md:order-2">
          <CrossSection
            snapshot={snapshot}
            maturityMonths={dataset.maturityMonths}
            synthetic={synthetic}
          />
        </div>
      </div>
    </div>
  );
}
