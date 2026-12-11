import { comparisonStroke } from "../data/comparison";
import { adjacentPublishedPairs } from "../data/curveGaps";
import { observationAt, read2s10s } from "../data/curveMath";
import type { YieldCurveSnapshot } from "../data/types";
import { formatLongDate, formatTenor } from "../lib/format";
import { curveYieldDomain, curveYieldY } from "./curveScale";

const WIDTH = 480;
const HEIGHT = 280;
const PAD = { left: 52, right: 18, top: 18, bottom: 40 };
const PLOT = { top: PAD.top, height: HEIGHT - PAD.top - PAD.bottom };

function xOf(maturityMonths: number, minMonths: number, maxMonths: number): number {
  const t =
    (Math.log(maturityMonths) - Math.log(minMonths)) / (Math.log(maxMonths) - Math.log(minMonths));
  return PAD.left + t * (WIDTH - PAD.left - PAD.right);
}

function yOf(yieldPct: number, max: number): number {
  return curveYieldY(yieldPct, max, PLOT);
}

function comparisonPath(
  curve: YieldCurveSnapshot,
  maturityMonths: readonly number[],
  minMonths: number,
  maxMonths: number,
  yMax: number,
): string {
  return adjacentPublishedPairs(maturityMonths, curve)
    .map(([left, right]) => {
      const move = `M${xOf(left.maturityMonths, minMonths, maxMonths).toFixed(2)} ${yOf(left.yieldPct, yMax).toFixed(2)}`;
      const line = `L${xOf(right.maturityMonths, minMonths, maxMonths).toFixed(2)} ${yOf(right.yieldPct, yMax).toFixed(2)}`;
      return `${move} ${line}`;
    })
    .join(" ");
}

export function CrossSection({
  snapshot,
  maturityMonths,
  synthetic,
  ink,
  muted,
  accent,
  comparisons = [],
  svgClassName = "h-full w-full",
}: {
  snapshot: YieldCurveSnapshot;
  maturityMonths: readonly number[];
  synthetic: boolean;
  ink: string;
  muted: string;
  accent: string;
  comparisons?: readonly YieldCurveSnapshot[];
  svgClassName?: string;
}) {
  const minMonths = maturityMonths[0] ?? 3;
  const maxMonths = maturityMonths[maturityMonths.length - 1] ?? 360;
  const tenYear = observationAt(snapshot, 120)?.yieldPct;
  const spread = read2s10s(snapshot);
  const inverted = spread !== null && spread < 0;
  const domain = curveYieldDomain(synthetic);
  const grid = domain.ticks;
  const pairs = adjacentPublishedPairs(maturityMonths, snapshot);
  const axisLabels =
    minMonths === 3 && maxMonths === 360 ? [3, 24, 120, 360] : [minMonths, 24, 120, maxMonths];

  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${synthetic ? "Illustrative yield curve" : "Treasury par yield curve"} on ${formatLongDate(snapshot.date)}${
          comparisons.length > 0
            ? `. Pinned comparison ${comparisons.map((curve) => formatLongDate(curve.date)).join(" and ")}`
            : ""
        }`}
        className={svgClassName}
      >
        {grid.map((level) => (
          <g key={level}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={yOf(level, domain.max)}
              y2={yOf(level, domain.max)}
              stroke={ink}
              strokeOpacity={level === 0 ? 0.4 : 0.16}
            />
            <text
              x={PAD.left - 8}
              y={yOf(level, domain.max) + 4}
              textAnchor="end"
              fill={muted}
              fontSize="13"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              {level}
            </text>
          </g>
        ))}
        {comparisons.map((curve, index) => (
          <path
            key={curve.date}
            d={comparisonPath(curve, maturityMonths, minMonths, maxMonths, domain.max)}
            fill="none"
            stroke={comparisonStroke(index)}
            strokeWidth="1.5"
            strokeDasharray="5 3.5"
            strokeLinecap="round"
          />
        ))}
        {tenYear !== undefined ? (
          <line
            x1={xOf(minMonths, minMonths, maxMonths)}
            x2={xOf(120, minMonths, maxMonths)}
            y1={yOf(tenYear, domain.max)}
            y2={yOf(tenYear, domain.max)}
            stroke={accent}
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
              y1={yOf(observation.yieldPct, domain.max)}
              x2={xOf(next.maturityMonths, minMonths, maxMonths)}
              y2={yOf(next.yieldPct, domain.max)}
              stroke={hot ? accent : ink}
              strokeWidth={hot ? 2.2 : 1.6}
            />
          );
        })}
        {snapshot.observations.map((observation) => {
          const marked = observation.maturityMonths === 24 || observation.maturityMonths === 120;
          return (
            <circle
              key={observation.maturityMonths}
              cx={xOf(observation.maturityMonths, minMonths, maxMonths)}
              cy={yOf(observation.yieldPct, domain.max)}
              r={marked ? 2.6 : 1.7}
              fill={marked && inverted && observation.maturityMonths === 24 ? accent : ink}
            />
          );
        })}
        <text
          transform={`translate(14 ${(PAD.top + HEIGHT - PAD.bottom) / 2}) rotate(-90)`}
          textAnchor="middle"
          fill={muted}
          fontSize="12"
          fontFamily="IBM Plex Mono, ui-monospace, monospace"
        >
          % per annum
        </text>
        <text
          x={(PAD.left + WIDTH - PAD.right) / 2}
          y={HEIGHT - 8}
          textAnchor="middle"
          fill={muted}
          fontSize="12"
          fontFamily="IBM Plex Mono, ui-monospace, monospace"
        >
          Maturity (log scale)
        </text>
        {axisLabels.map((months) => (
          <text
            key={months}
            x={xOf(months, minMonths, maxMonths)}
            y={HEIGHT - 22}
            textAnchor="middle"
            fill={muted}
            fontSize="13"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {formatTenor(months)}
          </text>
        ))}
      </svg>
      <figcaption className="mt-1 font-mono text-[11px] leading-snug tracking-wide text-[var(--land-ink-soft)]">
        Log maturity. % per annum. Solid is the active day
        {comparisons.length > 0 ? "; dashed emerald-slate is a pinned date" : ""}. Burgundy marks
        only the active curve's inverted segment. The dashed horizontal mark is the 10-year.
      </figcaption>
    </figure>
  );
}
