import { adjacentPublishedPairs } from "../../data/curveGaps";
import { observationAt, read2s10s } from "../../data/curveMath";
import { regimeById } from "../../data/syntheticYieldCurve";
import type { YieldCurveDataset, YieldCurveSnapshot } from "../../data/types";
import { formatLongDate, formatSpreadBp, formatSpreadOrBlank, formatTenor } from "../../lib/format";
import { compareDates, type CurveComparison } from "./field";

const WIDTH = 300;
const HEIGHT = 148;
const PAD = { left: 26, right: 8, top: 12, bottom: 18 };

function scaleTicks(max: number): number[] {
  if (max <= 4) return [0, 2, 4];
  if (max <= 6) return [0, 2, 4, 6];
  if (max <= 8) return [0, 2, 4, 6, 8];
  if (max <= 12) return [0, 4, 8, 12];
  return [0, 6, 12, 18];
}

function xOf(maturityMonths: number, minMonths: number, maxMonths: number): number {
  const t =
    (Math.log(maturityMonths) - Math.log(minMonths)) / (Math.log(maxMonths) - Math.log(minMonths));
  return PAD.left + t * (WIDTH - PAD.left - PAD.right);
}

function yOf(yieldPct: number, yMax: number): number {
  const t = Math.min(yMax, Math.max(0, yieldPct)) / yMax;
  return PAD.top + (1 - t) * (HEIGHT - PAD.top - PAD.bottom);
}

export function CurveFigure({
  dataset,
  snapshot,
  tone,
  yMax,
}: {
  dataset: YieldCurveDataset;
  snapshot: YieldCurveSnapshot;
  tone: "primary" | "comparison";
  yMax: number;
}) {
  const minMonths = dataset.maturityMonths[0] ?? 3;
  const maxMonths = dataset.maturityMonths[dataset.maturityMonths.length - 1] ?? 360;
  const tenYear = observationAt(snapshot, 120)?.yieldPct;
  const spread = read2s10s(snapshot);
  const inverted = spread !== null && spread < 0;
  const regime = regimeById(dataset, snapshot.regimeId);
  const stroke = tone === "primary" ? "#f4f0e6" : "#e6b15a";
  const anchor = snapshot.observations[0]?.sourceType === "observed";
  const pairs = adjacentPublishedPairs(dataset.maturityMonths, snapshot);
  const axisLabels =
    minMonths === 3 && maxMonths === 360 ? [3, 24, 120, 360] : [minMonths, 24, 120, maxMonths];

  return (
    <figure className="min-w-0">
      <figcaption>
        <p className="font-serif text-lg leading-none text-[#f4f0e6]">
          {formatLongDate(snapshot.date)}
        </p>
        <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-[#a39e93]">
          {tone === "primary" ? "PRIMARY" : "COMPARISON"} · {regime.label}
        </p>
        <p className="mt-1 font-mono text-[11px] tabular">
          <span className="text-[#8f8a80]">2s10s </span>
          <span className={inverted ? "text-[#ff4d8d]" : "text-[#f4f0e6]"}>
            {formatSpreadOrBlank(spread)}
          </span>
          <span className={inverted ? "text-[#ff4d8d]" : "text-[#9fd0c6]"}>
            {" "}
            {inverted ? "INVERTED" : "UPWARD"}
          </span>
        </p>
        <p className="mt-0.5 font-mono text-[10px] text-[#8f8a80]">
          {dataset.isSynthetic
            ? anchor
              ? "Model anchor"
              : "Interpolated month"
            : snapshot.observations.length === 0
              ? "Not published"
              : "Official print"}
        </p>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${dataset.isSynthetic ? "Illustrative yield curve" : "Treasury par yield curve"} on ${formatLongDate(snapshot.date)}`}
        className="mt-1 h-24 w-full lg:h-52"
      >
        {scaleTicks(yMax).map((level) => (
          <g key={level}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={yOf(level, yMax)}
              y2={yOf(level, yMax)}
              stroke="#e7e2d8"
              strokeOpacity={level === 0 ? 0.35 : 0.12}
            />
            <text
              x={PAD.left - 4}
              y={yOf(level, yMax) + 3}
              textAnchor="end"
              fill="#8f8a80"
              fontSize="8"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              {level}
            </text>
          </g>
        ))}
        {tenYear !== undefined ? (
          <line
            x1={xOf(minMonths, minMonths, maxMonths)}
            x2={xOf(120, minMonths, maxMonths)}
            y1={yOf(tenYear, yMax)}
            y2={yOf(tenYear, yMax)}
            stroke="#ff4d8d"
            strokeOpacity={inverted ? 0.85 : 0.28}
            strokeDasharray="3 3"
          />
        ) : null}
        {pairs.map(([observation, next]) => {
          const midYield = (observation.yieldPct + next.yieldPct) / 2;
          const midMaturity = Math.exp(
            (Math.log(observation.maturityMonths) + Math.log(next.maturityMonths)) / 2,
          );
          const hot = inverted && tenYear !== undefined && midMaturity <= 120 && midYield > tenYear;
          return (
            <line
              key={observation.maturityMonths}
              x1={xOf(observation.maturityMonths, minMonths, maxMonths)}
              y1={yOf(observation.yieldPct, yMax)}
              x2={xOf(next.maturityMonths, minMonths, maxMonths)}
              y2={yOf(next.yieldPct, yMax)}
              stroke={hot ? "#ff4d8d" : stroke}
              strokeWidth={hot ? 2.2 : 1.6}
            />
          );
        })}
        {snapshot.observations.map((observation) => {
          const marked = observation.maturityMonths === 24 || observation.maturityMonths === 120;
          const hot = inverted && observation.maturityMonths === 24;
          return (
            <circle
              key={observation.maturityMonths}
              cx={xOf(observation.maturityMonths, minMonths, maxMonths)}
              cy={yOf(observation.yieldPct, yMax)}
              r={marked ? 2.4 : 1.5}
              fill={hot ? "#ff4d8d" : stroke}
            />
          );
        })}
        {axisLabels.map((months) => (
          <text
            key={months}
            x={xOf(months, minMonths, maxMonths)}
            y={HEIGHT - 5}
            textAnchor="middle"
            fill="#8f8a80"
            fontSize="8"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {formatTenor(months)}
          </text>
        ))}
      </svg>
    </figure>
  );
}

export function ComparisonDelta({ comparison }: { comparison: CurveComparison }) {
  const at = (months: number) => comparison.tenors.find((tenor) => tenor.maturityMonths === months);
  const parts = [
    ["2Y", at(24)?.deltaPct],
    ["10Y", at(120)?.deltaPct],
    ["30Y", at(360)?.deltaPct],
  ] as const;
  return (
    <p
      className="font-mono text-[10px] leading-relaxed text-[#d9d3c8] tabular"
      data-testid="comparison-delta"
    >
      <span className="text-[#8f8a80]">Primary minus comparison · </span>
      {parts.map(([label, delta]) => (
        <span key={label}>
          {label} {delta === undefined ? "Not published" : formatSpreadBp(delta)} ·{" "}
        </span>
      ))}
      <span className={comparison.spreadDeltaPct < 0 ? "text-[#ff4d8d]" : "text-[#f4f0e6]"}>
        2s10s{" "}
        {Number.isFinite(comparison.spreadDeltaPct)
          ? formatSpreadBp(comparison.spreadDeltaPct)
          : "Not published"}
      </span>
    </p>
  );
}

export function curvesFor(
  dataset: YieldCurveDataset,
  primaryIndex: number,
  comparisonIndex: number | null,
): {
  primary: YieldCurveSnapshot;
  comparison: YieldCurveSnapshot | null;
  delta: CurveComparison | null;
} {
  const primary = dataset.snapshots[primaryIndex] ?? dataset.snapshots[0];
  if (!primary) throw new Error("Dataset has no curves");
  if (comparisonIndex === null) return { primary, comparison: null, delta: null };
  const comparison = dataset.snapshots[comparisonIndex] ?? null;
  if (!comparison) return { primary, comparison: null, delta: null };
  return {
    primary,
    comparison,
    delta: compareDates(dataset, primaryIndex, comparisonIndex),
  };
}
