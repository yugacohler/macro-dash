import type { DatasetMode } from "../data/datasetMode";
import { provenanceBadge } from "../data/provenanceBadge";

export function ProvenanceBadge({
  dataset,
  onSelectMode,
  className = "",
  appearance = "observatory",
  detailClassName = "",
}: {
  dataset: { isSynthetic: boolean };
  onSelectMode: (mode: DatasetMode) => void;
  className?: string;
  appearance?: "observatory" | "study";
  detailClassName?: string;
}) {
  const badge = provenanceBadge(dataset);
  const study = appearance === "study";
  const tone = badge.synthetic
    ? study
      ? "border-[var(--land-amber)] bg-[var(--land-amber)] text-[var(--land-amber-ink)]"
      : "border-[#e6b15a]/90 text-[#e6b15a]"
    : study
      ? "border-[var(--land-ink)] text-[var(--land-ink)]"
      : "border-[#f4f0e6]/80 text-[#f4f0e6]";
  return (
    <div className={className}>
      <p
        data-testid={badge.testId}
        className={`inline-block border px-2 py-1 font-mono text-[10px] tracking-[0.18em] ${tone}`}
      >
        {badge.label}
      </p>
      <p
        className={`mt-2 max-w-sm text-[11px] leading-relaxed ${detailClassName} ${
          study ? "text-[var(--land-ink-soft)]" : "text-[#8f8a80]"
        }`}
      >
        {badge.detail}
      </p>
      <button
        type="button"
        onClick={() => onSelectMode(badge.synthetic ? "treasury" : "synthetic")}
        className={`pointer-events-auto mt-2 block font-mono text-[10px] tracking-[0.14em] uppercase underline-offset-2 hover:underline ${
          study
            ? "text-[var(--land-muted)] hover:text-[var(--land-ink)]"
            : "text-[#a39e93] hover:text-[#f4f0e6]"
        }`}
      >
        {badge.synthetic ? "Official Treasury series" : "Illustrative scenario"}
      </button>
    </div>
  );
}
