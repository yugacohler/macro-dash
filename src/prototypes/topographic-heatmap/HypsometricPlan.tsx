import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { DatasetStatus } from "../../components/DatasetStatus";
import { ProvenanceBadge } from "../../components/ProvenanceBadge";
import type { DatasetMode } from "../../data/datasetMode";
import { OFFICIAL_PRESETS, indexCovering, initialOfficialIndex } from "../../data/officialCurve";
import { indexOfDate } from "../../data/syntheticYieldCurve";
import type { YieldCurveDataset } from "../../data/types";
import { useYieldDataset } from "../../data/useYieldDataset";
import {
  formatLongDate,
  formatSpreadOrBlank,
  formatTenor,
  formatYieldOrBlank,
} from "../../lib/format";
import { YIELD_COLOR_DOMAIN, hypsometricGradientCss, hypsometricLut, lutStop } from "./colors";
import { ComparisonDelta, CurveFigure, curvesFor } from "./CurveFigures";
import {
  HYPSOMETRIC_PRESETS,
  buildPlanField,
  contourLevels,
  fullTimeWindow,
  hitFromPlotFractions,
  indexToFraction,
  majorContourLabels,
  marchContours,
  maturityToFraction,
  panTimeWindow,
  presetById,
  provenanceLabel,
  sampleCurve,
  sharedYieldCeiling,
  timeAxisTicks,
  windowForRegime,
  type HypsometricPresetId,
  type PlanField,
  type TimeWindow,
} from "./field";
import { HeatmapStage } from "./HeatmapStage";

interface Focus {
  dateIndex: number;
  maturityMonths: number;
}

const SYNTHETIC_MATURITY_LABELS = [3, 12, 24, 60, 120, 360] as const;
const OFFICIAL_MATURITY_LABELS = [1, 3, 12, 24, 60, 120, 360] as const;
const GUTTER = "pl-11";

export function HypsometricPlan() {
  const series = useYieldDataset();
  if (!series.dataset) {
    return <DatasetStatus message={series.error ?? "Loading Treasury par yields"} />;
  }
  return <PlanReady dataset={series.dataset} onSelectMode={series.selectMode} />;
}

function PlanReady({
  dataset,
  onSelectMode,
}: {
  dataset: YieldCurveDataset;
  onSelectMode: (mode: DatasetMode) => void;
}) {
  const synthetic = dataset.isSynthetic;
  const field = useMemo(() => buildPlanField(dataset), [dataset]);
  const contours = useMemo(
    () => marchContours(field.yields, field.timeCount, field.maturityCount, contourLevels()),
    [field],
  );
  const length = dataset.snapshots.length;
  const opening = synthetic
    ? indexOfDate(dataset, "2023-07-01")
    : initialOfficialIndex(dataset, window.location.search);
  const maturityLabels = synthetic ? SYNTHETIC_MATURITY_LABELS : OFFICIAL_MATURITY_LABELS;
  const presets = synthetic ? HYPSOMETRIC_PRESETS : OFFICIAL_PRESETS;
  const [timeWindow, setTimeWindow] = useState<TimeWindow>(() => fullTimeWindow(length));
  const [pinned, setPinned] = useState<Focus>({ dateIndex: opening, maturityMonths: 24 });
  const [hover, setHover] = useState<Focus | null>(null);
  const [compareIndex, setCompareIndex] = useState<number | null>(null);

  const commitWindow = (next: TimeWindow) => {
    setHover(null);
    setTimeWindow(next);
    setPinned((current) => {
      if (current.dateIndex >= next.start && current.dateIndex <= next.end) return current;
      return {
        ...current,
        dateIndex: Math.min(next.end, Math.max(next.start, current.dateIndex)),
      };
    });
  };

  const labels = useMemo(
    () => majorContourLabels(contours, timeWindow, field.maturityCount),
    [contours, field.maturityCount, timeWindow],
  );
  const focus = hover ?? pinned;
  const sample = sampleCurve(dataset, focus.dateIndex, focus.maturityMonths);
  const curves = curvesFor(dataset, focus.dateIndex, compareIndex);
  const ticks = timeAxisTicks(field.dates, timeWindow);
  const pinnedDate = dataset.snapshots[pinned.dateIndex]?.date;
  const activePreset = presets.find((preset) => preset.date === pinnedDate)?.id ?? null;

  const hit = (xFraction: number, yFraction: number): Focus | null => {
    if (!Number.isFinite(xFraction) || !Number.isFinite(yFraction)) return null;
    return hitFromPlotFractions(field, timeWindow, xFraction, yFraction, dataset.maturityMonths);
  };

  const applyPreset = (id: string) => {
    if (synthetic) {
      const preset = presetById(id as HypsometricPresetId);
      setHover(null);
      setTimeWindow(windowForRegime(dataset, preset.regimeId));
      setPinned({ dateIndex: indexOfDate(dataset, preset.date), maturityMonths: 24 });
      return;
    }
    const preset = OFFICIAL_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    setHover(null);
    setTimeWindow(indexCovering(dataset, preset.start, preset.end));
    setPinned({ dateIndex: indexOfDate(dataset, preset.date), maturityMonths: 24 });
  };

  const movePinned = (delta: number) => {
    setHover(null);
    setPinned((current) => ({
      ...current,
      dateIndex: Math.min(timeWindow.end, Math.max(timeWindow.start, current.dateIndex + delta)),
    }));
  };
  const curvePeaks = curves.primary.observations.map((observation) => observation.yieldPct);
  if (curves.comparison) {
    for (const observation of curves.comparison.observations) curvePeaks.push(observation.yieldPct);
  }
  const curveCeiling = sharedYieldCeiling(curvePeaks);

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#07080d] lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[minmax(0,1fr)_auto] lg:overflow-hidden"
      data-testid="hypsometric-plan"
    >
      <section className="flex w-full min-w-0 flex-col px-3 pt-3 lg:col-start-1 lg:row-start-1 lg:h-full lg:min-h-0 lg:overflow-hidden lg:px-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="max-w-xl">
            <h1 className="font-serif text-[1.7rem] leading-none text-[#f4f0e6] md:text-4xl">
              Hypsometric Plan
            </h1>
            <p className="mt-1.5 max-w-lg text-[12px] leading-snug text-[#b7b1a6]">
              Observation date by logarithmic maturity. Color is yield only, fixed at{" "}
              {YIELD_COLOR_DOMAIN.min}–{YIELD_COLOR_DOMAIN.max}% per annum. Contours every 100 bp,
              labeled every 200 bp.
              {synthetic
                ? ""
                : " Blank cells were not published. Color between adjacent published tenors is a log-linear picture, not an official print."}
            </p>
          </div>
          <div className="max-w-sm">
            <ProvenanceBadge dataset={dataset} onSelectMode={onSelectMode} />
          </div>
        </div>

        <div className="mt-2 flex items-center gap-3">
          <div
            className="h-2.5 min-w-0 flex-1"
            style={{ background: hypsometricGradientCss() }}
            aria-hidden="true"
          />
          <span
            className="h-2.5 w-8 shrink-0 border border-[#ff4d8d]/70"
            style={{
              backgroundImage:
                "repeating-linear-gradient(135deg, transparent, transparent 2px, rgba(255,77,141,0.9) 2px, rgba(255,77,141,0.9) 3px)",
            }}
            aria-hidden="true"
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[9px] tracking-wide text-[#8f8a80] tabular">
          <span>0%</span>
          <span>4</span>
          <span>8</span>
          <span>12</span>
          <span className="pr-11">16% yield</span>
        </div>
        <p className="font-mono text-[9px] leading-relaxed tracking-wide text-[#7d786e] lg:hidden">
          Lightness rises with yield. Magenta is the inversion, not the yield.
        </p>
        <p className="hidden font-mono text-[9px] leading-relaxed tracking-wide text-[#7d786e] lg:block">
          Lightness rises with yield. Magenta hatch is the inverted segment only: tenors at or
          inside 10Y that sit above the 10-year while 2Y is higher. The strip is 10Y minus 2Y.
          Neither mark changes the yield.
        </p>

        <div className="mt-2 min-h-[2.6rem]" data-testid="readout">
          <p className="font-serif text-[1.45rem] leading-none text-[#f4f0e6]">
            {formatLongDate(sample.date)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#f4f0e6] tabular">
            <span className="text-[#8f8a80]">{formatTenor(sample.maturityMonths)} </span>
            {formatYieldOrBlank(Number.isFinite(sample.yieldPct) ? sample.yieldPct : null)}
            <span className="text-[#8f8a80]"> · 2s10s </span>
            <span className={sample.inverted ? "text-[#ff4d8d]" : "text-[#f4f0e6]"}>
              {formatSpreadOrBlank(
                Number.isFinite(sample.spread2s10sPct) ? sample.spread2s10sPct : null,
              )}
            </span>
            <span
              className={
                sample.inverted
                  ? " tracking-[0.14em] text-[#ff4d8d]"
                  : " tracking-[0.14em] text-[#9fd0c6]"
              }
            >
              {" "}
              {Number.isFinite(sample.spread2s10sPct)
                ? sample.inverted
                  ? "INVERTED"
                  : "UPWARD"
                : "NOT PUBLISHED"}
            </span>
            <span className="text-[#a39e93]"> · {provenanceLabel(sample.provenance)}</span>
          </p>
        </div>

        <div className="mt-2 flex h-[210px] w-full min-w-0 shrink-0 lg:h-auto lg:min-h-0 lg:flex-1">
          <div className="relative w-11 shrink-0">
            {maturityLabels.map((months) => {
              const top =
                (1 -
                  maturityToFraction(
                    months,
                    field.maturityMonths[0] ?? 3,
                    field.maturityMonths[field.maturityCount - 1] ?? 360,
                  )) *
                100;
              return (
                <span
                  key={months}
                  className="absolute right-1.5 font-mono text-[9px] text-[#8f8a80] tabular"
                  style={{
                    top: `${top}%`,
                    transform:
                      top < 4 ? "none" : top > 96 ? "translateY(-100%)" : "translateY(-50%)",
                  }}
                >
                  {formatTenor(months)}
                </span>
              );
            })}
          </div>
          <div
            className="min-w-0 flex-1"
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              const step = event.shiftKey ? 12 : 1;
              movePinned(event.key === "ArrowLeft" ? -step : step);
            }}
          >
            <HeatmapStage
              field={field}
              window={timeWindow}
              contours={contours}
              labels={labels}
              focus={focus}
              compareIndex={compareIndex}
              onScrub={(xFraction, yFraction) => setHover(hit(xFraction, yFraction))}
              onPin={(xFraction, yFraction) => {
                const next = hit(xFraction, yFraction);
                if (!next) return;
                setHover(null);
                setPinned(next);
              }}
            />
          </div>
        </div>

        <div className={`mt-1 ${GUTTER}`}>
          <div className="relative h-4">
            {ticks.map((tick, index) => {
              const fraction = indexToFraction(tick.index, timeWindow);
              const align =
                index === 0
                  ? "translate-x-0"
                  : index === ticks.length - 1
                    ? "-translate-x-full"
                    : "-translate-x-1/2";
              return (
                <span
                  key={tick.index}
                  className={`absolute top-0 font-mono text-[9px] text-[#8f8a80] tabular ${align}`}
                  style={{ left: `${fraction * 100}%` }}
                >
                  {tick.label}
                </span>
              );
            })}
          </div>
          <p className="mt-1 font-mono text-[9px] tracking-[0.14em] text-[#7d786e]">
            2s10s · 10Y minus 2Y · magenta is below zero
            {compareIndex !== null ? " · amber mark is the comparison date" : ""}
          </p>
          <SpreadStrip
            field={field}
            window={timeWindow}
            activeIndex={focus.dateIndex}
            compareIndex={compareIndex}
          />
        </div>
      </section>

      <aside className="w-full shrink-0 border-t border-white/10 px-3 py-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:px-4">
        <p className="font-mono text-[10px] tracking-[0.18em] text-[#a39e93]">YIELD CURVE</p>
        <div className={curves.comparison ? "mt-2 grid grid-cols-2 gap-3" : "mt-2"}>
          <CurveFigure
            dataset={dataset}
            snapshot={curves.primary}
            tone="primary"
            yMax={curveCeiling}
          />
          {curves.comparison ? (
            <CurveFigure
              dataset={dataset}
              snapshot={curves.comparison}
              tone="comparison"
              yMax={curveCeiling}
            />
          ) : (
            <p className="mt-2 max-w-xs text-[12px] leading-snug text-[#8f8a80]">
              Pin a comparison date, then move the crosshair. Both panels share one yield scale and
              a logarithmic maturity axis.
            </p>
          )}
        </div>
        {curves.delta ? (
          <div className="mt-2">
            <ComparisonDelta comparison={curves.delta} />
          </div>
        ) : null}
        <p className="mt-2 font-mono text-[9px] leading-relaxed text-[#7d786e]">
          Shared scale, 0–{curveCeiling}% per annum. Dashed magenta is that date&apos;s 10-year
          yield. The curve turns magenta only where a tenor at or inside 10Y sits above it during an
          inversion.
        </p>
      </aside>

      <div className="px-3 pt-1 pb-3 md:px-5 lg:col-start-1 lg:row-start-2 lg:px-5">
        <div className={GUTTER}>
          <p className="font-mono text-[9px] tracking-[0.14em] text-[#7d786e]">
            Brush the time window · drag an edge to resize
          </p>
          <OverviewBrush
            field={field}
            length={length}
            window={timeWindow}
            onWindow={commitWindow}
          />
          <input
            className="plan-scrubber mt-2 w-full"
            type="range"
            min={timeWindow.start}
            max={timeWindow.end}
            value={Math.min(timeWindow.end, Math.max(timeWindow.start, pinned.dateIndex))}
            aria-label={synthetic ? "Observation month" : "Observation day"}
            aria-valuetext={formatLongDate(
              dataset.snapshots[pinned.dateIndex]?.date ?? sample.date,
            )}
            data-testid="month-scrubber"
            onChange={(event) => {
              setHover(null);
              setPinned((current) => ({ ...current, dateIndex: Number(event.target.value) }));
            }}
          />
          <div className="mt-2 flex flex-wrap gap-1.5 pb-1">
            <button
              type="button"
              data-testid="full-record"
              onClick={() => commitWindow(fullTimeWindow(length))}
              className="shrink-0 border border-white/15 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-[#a39e93] uppercase hover:border-white/40"
            >
              Full record
            </button>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`preset-${preset.id}`}
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset.id)}
                className={`shrink-0 border px-2 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                  activePreset === preset.id
                    ? "border-[#f4f0e6] text-[#f4f0e6]"
                    : "border-white/15 text-[#a39e93] hover:border-white/40"
                }`}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              data-testid="pin-comparison"
              onClick={() => setCompareIndex(focus.dateIndex)}
              className="shrink-0 border border-[#e6b15a]/70 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-[#e6b15a] uppercase hover:border-[#e6b15a]"
            >
              Pin comparison
            </button>
            {compareIndex !== null ? (
              <button
                type="button"
                data-testid="clear-comparison"
                onClick={() => setCompareIndex(null)}
                className="shrink-0 border border-white/15 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-[#a39e93] uppercase hover:border-white/40"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function SpreadStrip({
  field,
  window,
  activeIndex,
  compareIndex,
}: {
  field: PlanField;
  window: TimeWindow;
  activeIndex: number;
  compareIndex: number | null;
}) {
  const spreads: (number | null)[] = [];
  for (let index = window.start; index <= window.end; index += 1) {
    const value = field.spreads[index];
    spreads.push(value !== undefined && Number.isFinite(value) ? value : null);
  }
  const geometry = spreadGeometry(spreads);
  const xOf = (index: number) => indexToFraction(index, window) * 1000;
  return (
    <svg
      viewBox="0 0 1000 36"
      preserveAspectRatio="none"
      className="mt-1 h-9 w-full"
      role="img"
      aria-label="2s10s spread across the visible dates"
    >
      <line
        x1="0"
        x2="1000"
        y1={geometry.zero}
        y2={geometry.zero}
        stroke="#e7e2d8"
        strokeOpacity="0.35"
      />
      <path
        d={geometry.series}
        fill="none"
        stroke="#d9c7a1"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={geometry.negative}
        fill="none"
        stroke="#ff4d8d"
        strokeWidth="2.2"
        vectorEffect="non-scaling-stroke"
      />
      {compareIndex !== null && compareIndex >= window.start && compareIndex <= window.end ? (
        <line
          x1={xOf(compareIndex)}
          x2={xOf(compareIndex)}
          y1="0"
          y2="36"
          stroke="#e6b15a"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      <line
        x1={xOf(activeIndex)}
        x2={xOf(activeIndex)}
        y1="0"
        y2="36"
        stroke="#f4f0e6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function spreadGeometry(spreads: readonly (number | null)[]): {
  series: string;
  negative: string;
  zero: number;
} {
  const width = 1000;
  const height = 36;
  const finite = spreads.filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
  const min = Math.min(0, ...(finite.length > 0 ? finite : [0]));
  const max = Math.max(0, ...(finite.length > 0 ? finite : [0]));
  const span = max - min || 1;
  const yOf = (value: number) => 3 + (1 - (value - min) / span) * (height - 6);
  const xOf = (index: number) =>
    spreads.length <= 1 ? width / 2 : (index / (spreads.length - 1)) * width;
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
    series += `${seriesOpen ? "L" : "M"}${xOf(index).toFixed(1)} ${yOf(spread).toFixed(1)}`;
    seriesOpen = true;
    if (spread < 0) {
      negative += `${negativeOpen ? "L" : "M"}${xOf(index).toFixed(1)} ${yOf(spread).toFixed(1)}`;
      negativeOpen = true;
    } else {
      negativeOpen = false;
    }
  });
  return { series, negative, zero: yOf(0) };
}

function OverviewBrush({
  field,
  length,
  window,
  onWindow,
}: {
  field: PlanField;
  length: number;
  window: TimeWindow;
  onWindow: (window: TimeWindow) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{
    mode: "start" | "end" | "body";
    origin: number;
    start: number;
    end: number;
  } | null>(null);
  const full = useMemo(() => fullTimeWindow(length), [length]);

  useEffect(() => {
    const surface = canvas.current;
    const host = frame.current;
    if (!surface || !host) return undefined;
    const paint = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width < 2 || height < 2) return;
      paintOverview(surface, field, width, height);
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(host);
    return () => observer.disconnect();
  }, [field]);

  const indexAt = (clientX: number, rect: DOMRect) => {
    const fraction = rect.width === 0 ? 0 : (clientX - rect.left) / rect.width;
    return Math.round(Math.min(1, Math.max(0, fraction)) * (length - 1));
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const index = indexAt(event.clientX, event.currentTarget.getBoundingClientRect());
    if (current.mode === "start") {
      onWindow({
        start: Math.max(0, Math.min(index, current.end - 1)),
        end: current.end,
      });
      return;
    }
    if (current.mode === "end") {
      onWindow({
        start: current.start,
        end: Math.min(length - 1, Math.max(index, current.start + 1)),
      });
      return;
    }
    onWindow(
      panTimeWindow({ start: current.start, end: current.end }, index - current.origin, length),
    );
  };

  const left = indexToFraction(window.start, full) * 100;
  const right = indexToFraction(window.end, full) * 100;

  return (
    <div
      ref={frame}
      data-testid="time-brush"
      className="relative mt-1 h-7 cursor-ew-resize touch-none"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const index = indexAt(event.clientX, event.currentTarget.getBoundingClientRect());
        const span = Math.max(1, window.end - window.start);
        const edge = Math.max(2, Math.round(span * 0.06));
        let mode: "start" | "end" | "body" = "body";
        if (index < window.start || index > window.end) {
          const next = panTimeWindow(window, index - Math.round(span / 2), length);
          onWindow(next);
          drag.current = {
            mode: "body",
            origin: Math.round(span / 2),
            start: next.start,
            end: next.end,
          };
          return;
        }
        if (index <= window.start + edge) mode = "start";
        else if (index >= window.end - edge) mode = "end";
        drag.current = { mode, origin: index - window.start, start: window.start, end: window.end };
      }}
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = null;
      }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div
        className="pointer-events-none absolute inset-y-0 border border-[#f4f0e6]/80 bg-[#f4f0e6]/10"
        style={{ left: `${left}%`, width: `${Math.max(0.4, right - left)}%` }}
      />
    </div>
  );
}

function paintOverview(
  canvas: HTMLCanvasElement,
  field: PlanField,
  cssWidth: number,
  cssHeight: number,
) {
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2.5);
  const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;
  const image = context.createImageData(pixelWidth, pixelHeight);
  const { data } = image;
  const { yields, maturityCount, timeCount } = field;
  const span = Math.max(1, timeCount - 1);
  for (let py = 0; py < pixelHeight; py += 1) {
    const m = (1 - (py + 0.5) / pixelHeight) * (maturityCount - 1);
    const m0 = Math.max(0, Math.min(maturityCount - 1, Math.floor(m)));
    const m1 = Math.min(maturityCount - 1, m0 + 1);
    const mf = m - m0;
    for (let px = 0; px < pixelWidth; px += 1) {
      const t = ((px + 0.5) / pixelWidth) * span;
      const t0 = Math.max(0, Math.min(timeCount - 1, Math.floor(t)));
      const t1 = Math.min(timeCount - 1, t0 + 1);
      const tf = t - Math.floor(t);
      const y00 = yields[t0 * maturityCount + m0] ?? 0;
      const y10 = yields[t1 * maturityCount + m0] ?? 0;
      const y01 = yields[t0 * maturityCount + m1] ?? 0;
      const y11 = yields[t1 * maturityCount + m1] ?? 0;
      const offset = (py * pixelWidth + px) * 4;
      if (
        !Number.isFinite(y00) ||
        !Number.isFinite(y10) ||
        !Number.isFinite(y01) ||
        !Number.isFinite(y11)
      ) {
        data[offset] = 7;
        data[offset + 1] = 8;
        data[offset + 2] = 13;
        data[offset + 3] = 255;
        continue;
      }
      const yieldPct = (y00 * (1 - tf) + y10 * tf) * (1 - mf) + (y01 * (1 - tf) + y11 * tf) * mf;
      const stop = lutStop(yieldPct, 512);
      data[offset] = LUT_OVERVIEW[stop * 3] ?? 0;
      data[offset + 1] = LUT_OVERVIEW[stop * 3 + 1] ?? 0;
      data[offset + 2] = LUT_OVERVIEW[stop * 3 + 2] ?? 0;
      data[offset + 3] = 255;
    }
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.putImageData(image, 0, 0);
}

const LUT_OVERVIEW = hypsometricLut(512);
