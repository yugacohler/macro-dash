import { useMemo } from "react";
import {
  COMPARE_PRESETS,
  MAX_PINNED_CURVES,
  comparisonStroke,
  tenorDeltaBp,
} from "../data/comparison";
import { observationAt, read2s10s, read3m10y } from "../data/curveMath";
import { episodeAt, inversionEpisodes } from "../data/inversionEpisodes";
import { NBER_CONTRACTIONS, NBER_SOURCE, contractionIndexSpan, recessionOn } from "../data/nber";
import { regimeById } from "../data/syntheticYieldCurve";
import type { YieldCurveDataset, YieldCurveSnapshot } from "../data/types";
import {
  formatDeltaBp,
  formatLongDate,
  formatSpreadOrBlank,
  formatTenor,
  formatYieldOrBlank,
} from "../lib/format";
import { LANDSCAPE_PLAYBACK_SPEEDS, type LandscapePlaybackSpeed } from "../data/landscapePlayback";
import { FLAGSHIP_CAMERA_CONTROLS, type FlagshipCameraId } from "../scene/camera";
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
  speed,
  cameraPreset,
  pointer,
  theme,
  pinned,
  showRecessions,
  onIndex,
  onPlaying,
  onSpeed,
  onCamera,
  onPin,
  onUnpin,
  onToggleActive,
  onToggleRecessions,
}: {
  dataset: YieldCurveDataset;
  index: number;
  playing: boolean;
  speed: LandscapePlaybackSpeed;
  cameraPreset: Exclude<FlagshipCameraId, "reset">;
  pointer: SurfacePointer | null;
  theme: LandscapeThemeId;
  pinned: readonly YieldCurveSnapshot[];
  showRecessions: boolean;
  onIndex: (index: number) => void;
  onPlaying: (playing: boolean) => void;
  onSpeed: (speed: LandscapePlaybackSpeed) => void;
  onCamera: (preset: FlagshipCameraId) => void;
  onPin: (date: string) => void;
  onUnpin: (date: string) => void;
  onToggleActive: () => void;
  onToggleRecessions: () => void;
}) {
  const snapshot = dataset.snapshots[index] ?? dataset.snapshots[0];
  const spreads = useMemo(() => dataset.snapshots.map((curve) => read2s10s(curve)), [dataset]);
  const ribbon = useMemo(() => ribbonPaths(spreads), [spreads]);
  const episodes = useMemo(() => inversionEpisodes(dataset.snapshots), [dataset]);
  const dates = useMemo(() => dataset.snapshots.map((curve) => curve.date), [dataset]);
  if (!snapshot) return null;
  const synthetic = dataset.isSynthetic;
  const regime = regimeById(dataset, snapshot.regimeId);
  const spec = landscapeTheme(theme);
  const spread = read2s10s(snapshot);
  const billSpread = read3m10y(snapshot);
  const inverted = spread !== null && spread < 0;
  const billInverted = billSpread !== null && billSpread < 0;
  const status = spread === null ? "NOT PUBLISHED" : inverted ? "INVERTED" : "UPWARD";
  const statusClass =
    spread === null
      ? "text-[var(--land-muted)]"
      : inverted
        ? "text-[var(--land-accent)]"
        : "text-[var(--land-emerald)]";
  const anchor = snapshot.observations[0]?.sourceType === "observed";
  const last = dataset.snapshots.length - 1;
  const firstYear = dataset.snapshots[0]?.date.slice(0, 4) ?? "";
  const lastYear = dataset.snapshots[last]?.date.slice(0, 4) ?? "";
  const tenorMonths = synthetic
    ? snapshot.observations.map((observation) => observation.maturityMonths)
    : dataset.maturityMonths;
  const episode = episodeAt(episodes, index);
  const recession = synthetic ? null : recessionOn(snapshot.date);
  const activePinned = pinned.some((curve) => curve.date === snapshot.date);
  const pinsFull = pinned.length >= MAX_PINNED_CURVES;
  const knownDates = new Set(dates);
  const recessionBands = synthetic
    ? []
    : dataset.snapshots.length === 0
      ? []
      : showRecessions
        ? contractionBands(dates)
        : [];

  const scrub = (clientX: number, bounds: DOMRect) => {
    const t = bounds.width === 0 ? 0 : (clientX - bounds.left) / bounds.width;
    onPlaying(false);
    onIndex(Math.round(Math.min(1, Math.max(0, t)) * last));
  };

  const xOf = (item: number) => (last <= 0 ? 0 : (item / last) * 1000);

  return (
    <div
      data-testid="instrument-panel"
      className="border-t border-[var(--land-line)] bg-[var(--land-ground)] text-[var(--land-ink)] shadow-[var(--land-shadow)] md:bg-[var(--land-panel)] md:backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-6xl gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] md:items-start md:px-6 md:py-3">
        <div className="sticky top-0 z-10 -mx-4 bg-[var(--land-ground)] px-4 pb-2 pt-3 md:static md:col-start-1 md:row-start-1 md:mx-0 md:bg-transparent md:px-0 md:pb-0 md:pt-0">
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <p className="font-serif text-2xl leading-tight text-[var(--land-ink)] md:text-3xl">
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
            <div className="font-mono text-[11px] leading-5 tabular">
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
              <p data-testid="inversion-status" className={`pr-1 tracking-[0.16em] ${statusClass}`}>
                {status}
              </p>
            </div>
          </div>
          <p
            data-testid="context-status"
            className="mt-2 text-[12px] leading-snug text-[var(--land-ink-soft)]"
          >
            {synthetic
              ? "Illustrative series. NBER contractions are annotated on the official Treasury series only."
              : recession
                ? `In the ${recession.label} NBER contraction.`
                : "Not in an NBER recession."}{" "}
            {episode
              ? `In a 2s10s inversion episode, ${formatLongDate(episode.start)} – ${formatLongDate(episode.end)}.`
              : "Not in a 2s10s inversion episode."}
          </p>
        </div>

        <section
          data-testid="curve-stage"
          className="flex min-h-0 flex-col rounded-[var(--land-panel-radius)] border border-[var(--land-line)] bg-[var(--land-card)] p-3 shadow-[var(--land-card-shadow)] md:col-start-2 md:row-span-2 md:row-start-1"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.22em] text-[var(--land-muted)]">
                THIS SLICE
              </p>
              <h2 className="font-serif text-[1.7rem] leading-none text-[var(--land-ink)]">
                Yield curve
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-pressed={playing}
                aria-keyshortcuts="Space"
                aria-label={
                  playing
                    ? "Pause the slice"
                    : synthetic
                      ? "Play the curve through the series"
                      : "Play the curve across the surface"
                }
                onClick={() => onPlaying(!playing)}
                className="grid h-10 w-10 place-items-center rounded-[var(--land-panel-radius)] border border-[var(--land-ink)] text-[var(--land-ink)]"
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
              <div
                role="group"
                aria-label="Playback speed"
                data-testid="playback-speed"
                className="flex"
              >
                {LANDSCAPE_PLAYBACK_SPEEDS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={speed === item}
                    onClick={() => onSpeed(item)}
                    className={`border px-2 py-2 font-mono text-[10px] tracking-[0.12em] uppercase first:rounded-l-[var(--land-panel-radius)] last:rounded-r-[var(--land-panel-radius)] ${
                      speed === item
                        ? "border-[var(--land-ink)] text-[var(--land-ink)]"
                        : "border-[var(--land-line)] text-[var(--land-muted)]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-2">
            <CrossSection
              snapshot={snapshot}
              maturityMonths={dataset.maturityMonths}
              synthetic={synthetic}
              ink={spec.ink}
              muted={spec.muted}
              accent={spec.accent}
              comparisons={pinned}
              svgClassName="h-[11rem] w-full md:h-[10rem]"
            />
          </div>
          <p className="mt-1.5 text-[13px] leading-snug text-[var(--land-ink)]">
            {synthetic
              ? "This line is the dark thread. Play steps one authored month at a time."
              : "This line is the dark thread. Play steps one official print a month."}
          </p>
          <input
            className="yield-scrubber mt-2 w-full"
            type="range"
            min={0}
            max={last}
            value={Math.min(index, last)}
            aria-label={synthetic ? "Observation month" : "Observation day"}
            aria-valuetext={formatLongDate(snapshot.date)}
            onChange={(event) => {
              onPlaying(false);
              onIndex(Number(event.target.value));
            }}
          />
          <p className="mt-1 font-mono text-[10px] leading-snug text-[var(--land-muted)]">
            {synthetic
              ? "Each frame is an authored month. Nothing is drawn between months."
              : "Each frame is that month's official print. Scrub any business day. Unpublished tenors stay open."}
          </p>
        </section>

        <div className="min-w-0 md:col-start-1 md:grid md:grid-cols-2 md:items-start md:gap-x-8">
          <div>
            <p className="mt-2 line-clamp-2 max-w-xl text-[12px] leading-snug text-[var(--land-ink-soft)] md:mt-0 md:line-clamp-2">
              {regime.summary}
            </p>
          </div>

          <div className="md:col-span-2">
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--land-ink-soft)] tabular md:mt-2">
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

            {pinned.map((curve, pinIndex) => (
              <p
                key={curve.date}
                data-testid="comparison-delta"
                className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] leading-5 text-[var(--land-ink)] tabular"
              >
                <span className="inline-flex items-center gap-1 text-[var(--land-muted)]">
                  <span
                    className="inline-block w-4 border-t-2 border-dashed"
                    style={{ borderColor: comparisonStroke(pinIndex) }}
                  />
                  Active − {formatLongDate(curve.date)}
                </span>
                {tenorMonths.map((maturityMonths) => (
                  <span key={maturityMonths}>
                    <span className="text-[var(--land-muted)]">{formatTenor(maturityMonths)} </span>
                    {formatDeltaBp(tenorDeltaBp(snapshot, curve, maturityMonths))}
                  </span>
                ))}
              </p>
            ))}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="pin-date"
                aria-keyshortcuts="C"
                disabled={!activePinned && pinsFull}
                onClick={onToggleActive}
                className="rounded-[var(--land-panel-radius)] border border-[var(--land-ink)] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[var(--land-ink)] uppercase disabled:opacity-40"
              >
                {activePinned ? "Unpin date" : "Pin date"}
              </button>
              {COMPARE_PRESETS.map((preset) => {
                const available = knownDates.has(preset.date);
                const selected = pinned.some((curve) => curve.date === preset.date);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`compare-${preset.id}`}
                    title={preset.date}
                    aria-pressed={selected}
                    disabled={!available || (!selected && pinsFull)}
                    onClick={() => (selected ? onUnpin(preset.date) : onPin(preset.date))}
                    className={`rounded-[var(--land-panel-radius)] border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase disabled:opacity-40 ${
                      selected
                        ? "border-[var(--land-ink)] text-[var(--land-ink)]"
                        : "border-[var(--land-line)] text-[var(--land-muted)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              {pinned.map((curve) => (
                <button
                  key={curve.date}
                  type="button"
                  aria-label={`Remove ${curve.date}`}
                  onClick={() => onUnpin(curve.date)}
                  className="rounded-[var(--land-panel-radius)] border border-[var(--land-line)] px-2 py-1 font-mono text-[10px] tracking-[0.08em] text-[var(--land-ink-soft)]"
                >
                  {formatLongDate(curve.date)} ×
                </button>
              ))}
            </div>

            <p className="mt-2 hidden truncate font-mono text-[11px] text-[var(--land-ink)] md:block">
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
                  : "Drag to orbit. Point at the surface for a tenor. Click a month to select its business day."}
            </p>
          </div>

          <div className="md:col-span-2">
            <div
              className="mt-3 flex gap-2 overflow-x-auto"
              role="group"
              aria-label="Camera preset"
            >
              {FLAGSHIP_CAMERA_CONTROLS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`camera-${item.id}`}
                  aria-pressed={item.id === "reset" ? undefined : cameraPreset === item.id}
                  onClick={() => onCamera(item.id)}
                  className={`shrink-0 rounded-[var(--land-panel-radius)] border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                    item.id !== "reset" && cameraPreset === item.id
                      ? "border-[var(--land-ink)] text-[var(--land-ink)]"
                      : "border-[var(--land-line)] text-[var(--land-muted)] hover:text-[var(--land-ink)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              {synthetic ? null : (
                <button
                  type="button"
                  data-testid="recession-toggle"
                  aria-pressed={showRecessions}
                  onClick={onToggleRecessions}
                  className={`shrink-0 rounded-[var(--land-panel-radius)] border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                    showRecessions
                      ? "border-[var(--land-ink)] text-[var(--land-ink)]"
                      : "border-[var(--land-line)] text-[var(--land-muted)]"
                  }`}
                >
                  Recessions
                </button>
              )}
            </div>

            <div className="mt-3">
              <div className="mb-1 flex items-baseline justify-between gap-3 font-mono text-[9px] tracking-[0.14em] text-[var(--land-muted)]">
                <span>2s10s · 10Y minus 2Y · {spec.accentName} is below zero</span>
                <span>
                  {firstYear}–{lastYear}
                </span>
              </div>
              <svg
                data-testid="spread-timeline"
                viewBox="0 0 1000 48"
                className="h-10 w-full touch-none"
                role="img"
                aria-label="2s10s spread over time. Burgundy is below zero. Shaded bands are NBER contractions."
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
                {recessionBands.map((band) => (
                  <rect
                    key={band.id}
                    data-testid={`recession-band-${band.id}`}
                    x={xOf(band.start)}
                    width={Math.max(xOf(band.end) - xOf(band.start), 2)}
                    y="0"
                    height="48"
                    fill={spec.ink}
                    fillOpacity="0.1"
                  >
                    <title>{`${band.label} NBER contraction`}</title>
                  </rect>
                ))}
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
                  x1={(index / Math.max(last, 1)) * 1000}
                  x2={(index / Math.max(last, 1)) * 1000}
                  y1="0"
                  y2="48"
                  stroke={spec.ink}
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            <p className="mt-2 line-clamp-3 font-mono text-[9px] leading-relaxed text-[var(--land-muted)] md:line-clamp-2">
              An inversion episode is consecutive observations with 2s10s below zero. An unpublished
              2-year or 10-year ends the run.
              {synthetic
                ? " "
                : ` Shaded bands are NBER U.S. business cycle contractions (${NBER_SOURCE}). They are not a claim that the curve caused the recession.`}{" "}
              Month-end terrain. % per annum. A blank tenor was not published. Active − pinned is in
              basis points; — means one of the two dates did not publish that tenor.
            </p>
            <p
              data-testid="keyboard-hint"
              className="mt-1 font-mono text-[10px] tracking-wide text-[var(--land-muted)]"
            >
              {synthetic
                ? "← → month · Shift ← → year · Space play · C pin"
                : "← → business day · Shift ← → month · Space play · C pin"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function contractionBands(
  dates: readonly string[],
): { id: string; label: string; start: number; end: number }[] {
  return NBER_CONTRACTIONS.flatMap((contraction) => {
    const span = contractionIndexSpan(dates, contraction);
    if (!span) return [];
    return [{ id: contraction.id, label: contraction.label, start: span.start, end: span.end }];
  });
}
