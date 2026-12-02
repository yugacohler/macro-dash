import type { DatasetMode } from "../data/datasetMode";
import { landscapeTheme, yieldRampGradient, type LandscapeThemeId } from "../scene/landscapeTheme";
import { ProvenanceBadge } from "./ProvenanceBadge";

export function Caption({
  synthetic,
  samplingNote,
  theme,
  onSelectMode,
}: {
  synthetic: boolean;
  samplingNote: string | null;
  theme: LandscapeThemeId;
  onSelectMode: (mode: DatasetMode) => void;
}) {
  const spec = landscapeTheme(theme);
  return (
    <div className="max-w-md">
      <p className="font-mono text-[10px] tracking-[0.28em] text-[var(--land-muted)]">
        {spec.kicker}
      </p>
      <h1 className="mt-1 font-serif text-[2rem] leading-none text-[var(--land-ink)] md:text-5xl">
        Yield Landscape
      </h1>
      <p className="mt-2 hidden max-w-sm text-sm leading-snug text-[var(--land-ink-soft)] md:block">
        {synthetic
          ? "An illustrative terrain of the US Treasury curve. Time runs the length, maturity the width, yield the height."
          : "Daily US Treasury par yields. Time runs the length, maturity the width, yield the height."}
      </p>
      <ProvenanceBadge
        dataset={{ isSynthetic: synthetic }}
        onSelectMode={onSelectMode}
        appearance="study"
        className="mt-3"
      />
      {samplingNote ? (
        <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-[var(--land-ink-soft)]">
          {samplingNote}
        </p>
      ) : null}
      <figure className="mt-3 max-w-[14rem]">
        <div
          className="h-3 w-full border border-[var(--land-line)]"
          style={{ background: yieldRampGradient(theme) }}
          role="img"
          aria-label="Yield color ramp, 0 to 16 percent per annum"
        />
        <figcaption className="mt-1 flex justify-between font-mono text-[9px] tracking-wide text-[var(--land-muted)] tabular">
          <span>0</span>
          <span>8</span>
          <span>16% per annum</span>
        </figcaption>
      </figure>
      <p className="mt-2 hidden max-w-sm font-mono text-[10px] leading-relaxed text-[var(--land-muted)] md:block">
        Height and color both encode yield, linear in % per annum, on a fixed 0–16% ramp.{" "}
        {spec.contourNote} The {spec.accentName} filament is only the part of a curve that sits
        above the 10-year while the 2-year is higher. Maturity is logarithmic. The {spec.threadName}{" "}
        is the selected {synthetic ? "month" : "day"}. {spec.extraNote ? `${spec.extraNote} ` : ""}
        {synthetic
          ? ""
          : "A missing segment was not published. Color between adjacent published tenors is a picture, not a Treasury print."}
      </p>
    </div>
  );
}
