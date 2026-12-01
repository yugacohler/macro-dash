import { useEffect, useMemo, useState } from "react";
import { isInverted2s10s, spread2s10sPct, spread3m10yPct } from "../../data/curveMath";
import {
  SYNTHETIC_DATA_BADGE,
  buildSyntheticYieldCurve,
  regimeById,
} from "../../data/syntheticYieldCurve";
import { formatLongDate, formatSpreadBp, formatTenor, formatYield } from "../../lib/format";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { sampleRibbonTrail, type RibbonInspection } from "./geometry";
import {
  DEFAULT_SPEED,
  DEFAULT_TRAIL_MONTHS,
  RIBBON_CHAPTERS,
  TRAIL_CHOICES,
  advancePlayback,
  applyChapter,
  chapterForRegime,
  initialRibbonIndex,
  playbackDelay,
  scrubTo,
  startPlayback,
  type PlaybackSpeed,
  type TrailMonths,
} from "./playback";
import { RibbonPlot } from "./RibbonPlot";

function provenanceWord(sourceType: RibbonInspection["sourceType"]): string {
  return sourceType === "observed" ? "model anchor" : "interpolated";
}

function inspectionLine(inspection: RibbonInspection): string {
  const slope = inspection.inverted ? "inverted" : "upward";
  return `${formatLongDate(inspection.date)} · ${formatTenor(inspection.maturityMonths)} · ${formatYield(inspection.yieldPct)} per annum · 2s10s ${formatSpreadBp(inspection.spread2s10sPct)} · ${slope} · ${provenanceWord(inspection.sourceType)}`;
}

export function TemporalRibbon() {
  const dataset = useMemo(() => buildSyntheticYieldCurve(), []);
  const [index, setIndex] = useState(() => initialRibbonIndex(dataset, window.location.search));
  const [playing, setPlaying] = useState(false);
  const [trailMonths, setTrailMonths] = useState<TrailMonths>(DEFAULT_TRAIL_MONTHS);
  const [speed, setSpeed] = useState<PlaybackSpeed>(DEFAULT_SPEED);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hover, setHover] = useState<RibbonInspection | null>(null);
  const [pinned, setPinned] = useState<RibbonInspection | null>(null);

  const curves = useMemo(
    () => sampleRibbonTrail(dataset, index, trailMonths),
    [dataset, index, trailMonths],
  );
  const snapshot = dataset.snapshots[index];
  const inspection = hover ?? pinned;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Macro Dash — Temporal Current";
    document.documentElement.dataset.field = "ribbon";
    return () => {
      document.title = previousTitle;
      delete document.documentElement.dataset.field;
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(media.matches);
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    const delay = playbackDelay(speed, reducedMotion);
    const timer = window.setInterval(() => {
      const next = advancePlayback(index, dataset.snapshots.length);
      setHover(null);
      setPinned(null);
      setIndex(next.index);
      if (!next.playing) setPlaying(false);
    }, delay);
    return () => window.clearInterval(timer);
  }, [dataset.snapshots.length, index, playing, reducedMotion, speed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "BUTTON" || tag === "A" || target.isContentEditable) return;
      }
      if (event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
        if (playing) {
          setPlaying(false);
          return;
        }
        const next = startPlayback(index, dataset.snapshots.length);
        setHover(null);
        setPinned(null);
        setIndex(next.index);
        setPlaying(next.playing);
      } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const step = event.shiftKey ? 12 : 1;
        const direction = event.key === "ArrowRight" ? step : -step;
        const next = scrubTo(index + direction, dataset.snapshots.length);
        setHover(null);
        setPinned(null);
        setIndex(next.index);
        setPlaying(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dataset.snapshots.length, index, playing]);

  if (!snapshot) return null;

  const regime = regimeById(dataset, snapshot.regimeId);
  const spread = spread2s10sPct(snapshot);
  const inverted = isInverted2s10s(snapshot);
  const anchor = snapshot.observations[0]?.sourceType === "observed";
  const last = dataset.snapshots.length - 1;
  const oldest = curves[0];
  const activeChapter = chapterForRegime(snapshot.regimeId);

  const play = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const next = startPlayback(index, dataset.snapshots.length);
    setHover(null);
    setPinned(null);
    setIndex(next.index);
    setPlaying(next.playing);
  };

  const onScrub = (value: number) => {
    const next = scrubTo(value, dataset.snapshots.length);
    setHover(null);
    setPinned(null);
    setIndex(next.index);
    setPlaying(false);
  };

  return (
    <div
      data-prototype="ribbon"
      data-date={snapshot.date}
      data-inverted={inverted ? "true" : "false"}
      className="flex h-dvh flex-col overflow-hidden bg-[#090B10] text-[#f4f0e6]"
      style={{
        backgroundImage: "radial-gradient(ellipse 90% 70% at 50% 42%, #0B0F17 0%, #090B10 72%)",
      }}
    >
      <header className="shrink-0 border-b border-white/10 px-4 py-2.5 md:px-6 md:py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] tracking-[0.28em] text-[#a39e93] md:tracking-[0.32em]">
            MACRO DASH
          </p>
          <PrototypeSwitcher current="ribbon" />
        </div>
        <div className="mt-2 flex flex-col gap-2 md:mt-3 md:flex-row md:items-end md:justify-between md:gap-6">
          <div className="min-w-0">
            <h1 className="font-serif text-[1.55rem] leading-none text-[#f4f0e6] md:text-5xl">
              Temporal Current
            </h1>
            <p className="mt-2 hidden max-w-md text-sm leading-snug text-[#b7b1a6] md:block">
              The yield curve as a luminous trail. Time moves. Maturity and yield hold still.
            </p>
            <p className="mt-2 inline-block border border-[#e6b15a]/90 px-2 py-1 font-mono text-[10px] tracking-[0.18em] text-[#e6b15a] md:mt-3">
              {SYNTHETIC_DATA_BADGE}
            </p>
            <p className="mt-2 hidden max-w-md text-[12px] leading-snug text-[#a39e93] md:block">
              {regime.summary}
            </p>
          </div>
          <div className="flex items-end justify-between gap-3 md:block md:text-right">
            <div className="min-w-0">
              <p className="font-serif text-[1.45rem] leading-none text-[#f4f0e6] md:text-4xl">
                {formatLongDate(snapshot.date)}
              </p>
              <p className="mt-1 font-mono text-[10px] tracking-[0.08em] text-[#a39e93] md:tracking-[0.14em]">
                {regime.label}
                <span className="hidden md:inline">
                  {" "}
                  · {anchor ? "MODEL ANCHOR" : "INTERPOLATED MONTH"}
                </span>
              </p>
            </div>
            <div className="shrink-0 text-right md:mt-2">
              <p
                className={`font-mono text-[11px] tracking-[0.16em] ${
                  inverted ? "text-[#FF5C8A]" : "text-[#9fd0c6]"
                }`}
              >
                {inverted ? "INVERTED" : "UPWARD"}
              </p>
              <p className="mt-1 font-mono text-[12px] tabular leading-relaxed">
                <span className="text-[#8f8a80]">2s10s </span>
                <span className={inverted ? "text-[#FF5C8A]" : "text-[#f4f0e6]"}>
                  {formatSpreadBp(spread)}
                </span>
                <span className="text-[#8f8a80]"> · 3m10y </span>
                <span>{formatSpreadBp(spread3m10yPct(snapshot))}</span>
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-2 pt-1 md:px-4">
        <div className="min-h-0 flex-1">
          <RibbonPlot
            curves={curves}
            inspection={inspection}
            onHover={setHover}
            onSelect={(next) => {
              const scrubbed = scrubTo(next.index, dataset.snapshots.length);
              setHover(null);
              setIndex(scrubbed.index);
              setPlaying(false);
              setPinned(next);
            }}
          />
        </div>
        <p className="shrink-0 px-2 pb-1 font-mono text-[9px] tracking-wide text-[#7d786e] md:px-3">
          <span className="md:hidden">
            Log maturity, 3M–30Y. Yield in percent per annum, 0–18. Dashed line is the 10-year.
          </span>
          <span className="hidden md:inline">
            Log maturity, 3M–30Y. Yield in percent per annum, 0–18, linear. Dashed line is this
            month's 10-year.
            {oldest
              ? ` ${curves.length - 1} months on screen, ${formatLongDate(oldest.date)} – ${formatLongDate(snapshot.date)}.`
              : ""}
          </span>
        </p>
      </div>

      <footer className="shrink-0 border-t border-white/10 px-4 py-2 md:px-6 md:py-3">
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={playing}
              aria-label={playing ? "Pause the month sequence" : "Play the month sequence"}
              onClick={play}
              className="grid h-9 w-9 shrink-0 place-items-center border border-white/20 text-[#f4f0e6] hover:border-white/50"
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
            <div role="group" aria-label="Trail length" className="flex shrink-0 gap-1">
              {TRAIL_CHOICES.map((months) => (
                <button
                  key={months}
                  type="button"
                  aria-pressed={trailMonths === months}
                  aria-label={`${months} month trail`}
                  onClick={() => {
                    setTrailMonths(months);
                    setPinned((current) => {
                      if (!current) return null;
                      if (current.index > index || current.index < index - months) return null;
                      return current;
                    });
                  }}
                  className={`shrink-0 border px-2 py-1 font-mono text-[10px] tracking-[0.12em] ${
                    trailMonths === months
                      ? "border-[#f4f0e6] text-[#f4f0e6]"
                      : "border-white/15 text-[#a39e93] hover:border-white/40"
                  }`}
                >
                  {months} mo
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Playback speed" className="flex shrink-0 gap-1">
            {(["slow", "medium", "fast"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={speed === option}
                onClick={() => setSpeed(option)}
                className={`shrink-0 border px-2 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                  speed === option
                    ? "border-[#f4f0e6] text-[#f4f0e6]"
                    : "border-white/15 text-[#a39e93] hover:border-white/40"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[9px] tracking-[0.12em] text-[#7d786e]">
          <span>Jan 1980</span>
          <span>Nov 2026</span>
        </div>
        <input
          className="ribbon-scrubber w-full"
          type="range"
          min={0}
          max={last}
          value={index}
          aria-label="Observation month"
          aria-valuetext={formatLongDate(snapshot.date)}
          onChange={(event) => onScrub(Number(event.target.value))}
        />

        <div
          role="group"
          aria-label="Regime marks"
          className="mt-2 flex gap-2 overflow-x-auto pb-1"
        >
          {RIBBON_CHAPTERS.map((chapter) => {
            const pressed = activeChapter?.id === chapter.id;
            const scenario = regimeById(dataset, chapter.regimeId);
            return (
              <button
                key={chapter.id}
                type="button"
                aria-pressed={pressed}
                title={`${chapter.label} jumps to ${formatLongDate(chapter.date)}. Scenario regime: ${scenario.label}.`}
                onClick={() => {
                  const next = applyChapter(dataset, chapter.id);
                  setHover(null);
                  setPinned(null);
                  setIndex(next.index);
                  setPlaying(false);
                }}
                className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                  pressed
                    ? "border-[#f4f0e6] text-[#f4f0e6]"
                    : "border-white/15 text-[#a39e93] hover:border-white/40"
                }`}
              >
                {chapter.label}
              </button>
            );
          })}
        </div>
        <p className="hidden font-mono text-[9px] tracking-wide text-[#7d786e] md:block">
          Marks jump to a month. The regime beside the date is this scenario's label.
        </p>

        <p
          className="mt-2 min-h-8 font-mono text-[11px] leading-snug text-[#f4f0e6]"
          aria-live="polite"
          data-inspection={inspection ? inspectionLine(inspection) : ""}
        >
          {inspection
            ? inspectionLine(inspection)
            : "Point at a tenor on the active curve or its trail."}
        </p>

        <ul className="mt-1 flex gap-x-3 gap-y-1 overflow-x-auto font-mono text-[11px] tabular text-[#d9d3c8]">
          {snapshot.observations.map((observation) => {
            const keyTenor =
              observation.maturityMonths === 24 || observation.maturityMonths === 120;
            const hot = inverted && observation.maturityMonths === 24;
            return (
              <li
                key={observation.maturityMonths}
                className={`shrink-0 ${hot ? "text-[#FF5C8A]" : keyTenor ? "text-[#f4f0e6]" : ""}`}
              >
                <span className="text-[#7d786e]">{formatTenor(observation.maturityMonths)} </span>
                {formatYield(observation.yieldPct)}
              </li>
            );
          })}
        </ul>

        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-[#7d786e]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-px w-8"
              style={{ background: "linear-gradient(90deg, #3E74FF, #2FE0C0, #E6B15A, #FFE3B0)" }}
            />
            yield
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-px w-8 bg-[#FF5C8A]" />
            inverted segment
          </span>
          <span>bright thread = selected month</span>
        </p>
        <p className="mt-1 text-[10px] leading-snug text-[#7d786e] md:hidden">
          Height and color are yield, in percent per annum. Magenta-coral is only the part at or
          inside the 10-year above the 10-year while the 2-year is higher. The bright thread is this
          month. Fainter lines are earlier months. Observed means a model anchor, not a market
          print.
        </p>
        <p className="mt-1 hidden max-w-4xl text-[10px] leading-relaxed text-[#7d786e] md:block">
          Height and color encode yield, linear in percent per annum. Magenta-coral replaces color
          only on tenors at or inside the 10-year that sit above the 10-year while the 2-year is
          higher. Longer maturities keep the yield color. Where lines overlap, the brightest month
          shows, so a still curve does not become a band. Stroke weight marks the selected month,
          not a range. Observed means an authored anchor of this model, not a market print. 2s10s is
          the 10-year minus the 2-year.
        </p>
      </footer>
    </div>
  );
}
