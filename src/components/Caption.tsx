import type { DatasetMode } from "../data/datasetMode";
import { ProvenanceBadge } from "./ProvenanceBadge";

export function Caption({
  synthetic,
  samplingNote,
  onSelectMode,
}: {
  synthetic: boolean;
  samplingNote: string | null;
  onSelectMode: (mode: DatasetMode) => void;
}) {
  return (
    <div className="max-w-md">
      <p className="font-mono text-[10px] tracking-[0.32em] text-[#a39e93]">MACRO DASH</p>
      <h1 className="mt-1 font-serif text-[2rem] leading-none text-[#f4f0e6] md:text-5xl">
        Yield Landscape
      </h1>
      <p className="mt-2 hidden max-w-sm text-sm leading-snug text-[#b7b1a6] md:block">
        {synthetic
          ? "An illustrative terrain of the US Treasury curve. Time runs the length, maturity the width, yield the height."
          : "Daily US Treasury par yields. Time runs the length, maturity the width, yield the height."}
      </p>
      <ProvenanceBadge
        dataset={{ isSynthetic: synthetic }}
        onSelectMode={onSelectMode}
        className="mt-3"
      />
      {samplingNote ? (
        <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-[#8f8a80]">{samplingNote}</p>
      ) : null}
      <p className="mt-2 hidden max-w-sm font-mono text-[10px] leading-relaxed text-[#7d786e] md:block">
        Height and color both encode yield, linear in percent. Contours mark each 1%. The magenta
        filament is only the part of a curve that sits above the 10-year while the 2-year is higher.
        Maturity is logarithmic. The bright thread is the selected {synthetic ? "month" : "day"}.
        {synthetic
          ? ""
          : " A missing segment was not published. Color between adjacent published tenors is a picture, not a Treasury print."}
      </p>
    </div>
  );
}
