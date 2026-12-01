import { SYNTHETIC_DATA_BADGE } from "../data/syntheticYieldCurve";

export function Caption() {
  return (
    <div className="max-w-md">
      <p className="font-mono text-[10px] tracking-[0.32em] text-[#a39e93]">MACRO DASH</p>
      <h1 className="mt-1 font-serif text-[2rem] leading-none text-[#f4f0e6] md:text-5xl">
        Yield Landscape
      </h1>
      <p className="mt-2 hidden max-w-sm text-sm leading-snug text-[#b7b1a6] md:block">
        An illustrative terrain of the US Treasury curve. Time runs the length, maturity the width,
        yield the height.
      </p>
      <p className="mt-3 inline-block border border-[#e6b15a]/90 px-2 py-1 font-mono text-[10px] tracking-[0.18em] text-[#e6b15a]">
        {SYNTHETIC_DATA_BADGE}
      </p>
      <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-[#8f8a80]">
        Deterministic scenario for this prototype. Not an official Treasury observation.
      </p>
      <p className="mt-2 hidden max-w-sm font-mono text-[10px] leading-relaxed text-[#7d786e] md:block">
        Height and color both encode yield, linear in percent. Contours mark each 1%. The magenta
        filament is only the part of a curve that sits above the 10-year while the 2-year is higher.
        Maturity is logarithmic. The bright thread is the selected month.
      </p>
    </div>
  );
}
