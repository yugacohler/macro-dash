import { isInverted2s10s, requireYield } from "../data/curveMath";
import type { YieldCurveSnapshot } from "../data/types";
import { formatLongDate, formatTenor } from "../lib/format";

const WIDTH = 320;
const HEIGHT = 168;
const PAD = { left: 30, right: 8, top: 12, bottom: 22 };
const Y_MAX = 18;

function xOf(maturityMonths: number): number {
  const t = (Math.log(maturityMonths) - Math.log(3)) / (Math.log(360) - Math.log(3));
  return PAD.left + t * (WIDTH - PAD.left - PAD.right);
}

function yOf(yieldPct: number): number {
  const t = Math.min(Y_MAX, Math.max(0, yieldPct)) / Y_MAX;
  return PAD.top + (1 - t) * (HEIGHT - PAD.top - PAD.bottom);
}

export function CrossSection({ snapshot }: { snapshot: YieldCurveSnapshot }) {
  const tenYear = requireYield(snapshot, 120);
  const inverted = isInverted2s10s(snapshot);
  const grid = [0, 5, 10, 15];

  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Illustrative yield curve on ${formatLongDate(snapshot.date)}`}
        className="h-28 w-full md:h-40"
      >
        {grid.map((level) => (
          <g key={level}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={yOf(level)}
              y2={yOf(level)}
              stroke="#e7e2d8"
              strokeOpacity={level === 0 ? 0.35 : 0.12}
            />
            <text
              x={PAD.left - 6}
              y={yOf(level) + 3}
              textAnchor="end"
              fill="#8f8a80"
              fontSize="9"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              {level}
            </text>
          </g>
        ))}
        <line
          x1={xOf(3)}
          x2={xOf(120)}
          y1={yOf(tenYear)}
          y2={yOf(tenYear)}
          stroke="#ff4d8d"
          strokeOpacity={inverted ? 0.85 : 0.28}
          strokeDasharray="3 3"
        />
        {snapshot.observations.slice(0, -1).map((observation, index) => {
          const next = snapshot.observations[index + 1];
          if (!next) return null;
          const midYield = (observation.yieldPct + next.yieldPct) / 2;
          const midMaturity = Math.exp(
            (Math.log(observation.maturityMonths) + Math.log(next.maturityMonths)) / 2,
          );
          const hot = inverted && midMaturity <= 120 && midYield > tenYear;
          return (
            <line
              key={observation.maturityMonths}
              x1={xOf(observation.maturityMonths)}
              y1={yOf(observation.yieldPct)}
              x2={xOf(next.maturityMonths)}
              y2={yOf(next.yieldPct)}
              stroke={hot ? "#ff4d8d" : "#e7e2d8"}
              strokeWidth={hot ? 2.2 : 1.6}
            />
          );
        })}
        {snapshot.observations.map((observation) => {
          const marked = observation.maturityMonths === 24 || observation.maturityMonths === 120;
          return (
            <circle
              key={observation.maturityMonths}
              cx={xOf(observation.maturityMonths)}
              cy={yOf(observation.yieldPct)}
              r={marked ? 2.6 : 1.7}
              fill={marked && inverted && observation.maturityMonths === 24 ? "#ff4d8d" : "#f4f0e6"}
            />
          );
        })}
        {[3, 24, 120, 360].map((months) => (
          <text
            key={months}
            x={xOf(months)}
            y={HEIGHT - 6}
            textAnchor="middle"
            fill="#8f8a80"
            fontSize="9"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {formatTenor(months)}
          </text>
        ))}
      </svg>
      <figcaption className="mt-1 font-mono text-[9px] tracking-wide text-[#7d786e]">
        Log maturity, yield in percent. Dashed mark is the 10-year.
      </figcaption>
    </figure>
  );
}
