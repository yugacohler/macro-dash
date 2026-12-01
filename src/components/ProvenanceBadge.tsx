import type { DatasetMode } from "../data/datasetMode";
import { provenanceBadge } from "../data/provenanceBadge";

export function ProvenanceBadge({
  dataset,
  onSelectMode,
  className = "",
}: {
  dataset: { isSynthetic: boolean };
  onSelectMode: (mode: DatasetMode) => void;
  className?: string;
}) {
  const badge = provenanceBadge(dataset);
  const tone = badge.synthetic
    ? "border-[#e6b15a]/90 text-[#e6b15a]"
    : "border-[#f4f0e6]/80 text-[#f4f0e6]";
  return (
    <div className={className}>
      <p
        data-testid={badge.testId}
        className={`inline-block border px-2 py-1 font-mono text-[10px] tracking-[0.18em] ${tone}`}
      >
        {badge.label}
      </p>
      <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-[#8f8a80]">{badge.detail}</p>
      <button
        type="button"
        onClick={() => onSelectMode(badge.synthetic ? "treasury" : "synthetic")}
        className="pointer-events-auto mt-2 block font-mono text-[10px] tracking-[0.14em] text-[#a39e93] uppercase underline-offset-2 hover:text-[#f4f0e6] hover:underline"
      >
        {badge.synthetic ? "Official Treasury series" : "Illustrative scenario"}
      </button>
    </div>
  );
}
