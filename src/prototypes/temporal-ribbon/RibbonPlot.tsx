import { useId, useLayoutEffect, useRef, useState } from "react";
import { formatLongDate, formatSpreadBp, formatTenor, formatYield } from "../../lib/format";
import { INVERSION_CORE, INVERSION_SHADOW, yieldRibbonColor } from "./colors";
import {
  inspectionFromVertex,
  maturityToPlotX,
  plotBoxFor,
  polylinePath,
  spansForVertices,
  vertexRuns,
  yieldToPlotY,
  type RibbonCurve,
  type RibbonInspection,
} from "./geometry";

const FONT = "IBM Plex Mono, ui-monospace, monospace";
const YIELD_GRID = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] as const;
const YIELD_LABELS = [0, 4, 8, 12, 16] as const;
const TENOR_LABELS = [3, 12, 24, 60, 120, 360] as const;
const TENOR_LABELS_COMPACT = [3, 24, 120, 360] as const;

export function RibbonPlot({
  curves,
  inspection,
  synthetic,
  onHover,
  onSelect,
}: {
  curves: readonly RibbonCurve[];
  inspection: RibbonInspection | null;
  synthetic: boolean;
  onHover: (inspection: RibbonInspection | null) => void;
  onSelect: (inspection: RibbonInspection) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 480 });
  const rawId = useId();
  const filterId = `ribbon-bloom-${rawId.replace(/:/g, "")}`;

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return undefined;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      setSize((current) =>
        Math.abs(current.width - rect.width) < 0.5 && Math.abs(current.height - rect.height) < 0.5
          ? current
          : { width: rect.width, height: rect.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const box = plotBoxFor(size.width, size.height);
  const maturityMin = synthetic ? 3 : 1;
  const xOf = (months: number) => maturityToPlotX(months, box, maturityMin, 360);
  const hero = curves[curves.length - 1];
  const ghosts = curves.slice(0, -1);
  const tenorLabels = synthetic
    ? box.compact
      ? TENOR_LABELS_COMPACT
      : TENOR_LABELS
    : box.compact
      ? [1, 24, 120, 360]
      : [1, 12, 24, 60, 120, 360];

  const heroPaths = hero
    ? vertexRuns(hero.vertices).map((run) =>
        polylinePath(
          run.map((vertex) => ({
            x: xOf(vertex.maturityMonths),
            y: yieldToPlotY(vertex.yieldPct, box),
          })),
        ),
      )
    : [];

  return (
    <div ref={frame} className="ribbon-plot h-full w-full overflow-hidden">
      {hero ? (
        <svg
          width={size.width}
          height={size.height}
          role="group"
          className="block touch-manipulation"
          aria-label={`${synthetic ? "Synthetic yield curve" : "Treasury par yield curve"} for ${formatLongDate(hero.date)}, ${
            Number.isFinite(hero.spread2s10sPct)
              ? hero.inverted
                ? "inverted"
                : "upward"
              : "spread not published"
          }, 2s10s ${Number.isFinite(hero.spread2s10sPct) ? formatSpreadBp(hero.spread2s10sPct) : "not published"}. Logarithmic maturity, yield in percent per annum.`}
        >
          <defs>
            <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g pointerEvents="none">
            {YIELD_GRID.map((level) => {
              const y = yieldToPlotY(level, box);
              const major = level % 4 === 0;
              return (
                <line
                  key={level}
                  x1={box.padLeft}
                  x2={box.width - box.padRight}
                  y1={y}
                  y2={y}
                  stroke="#f4f0e6"
                  strokeOpacity={level === 0 ? 0.28 : major ? 0.14 : 0.045}
                  strokeWidth={level === 0 ? 1.25 : 1}
                />
              );
            })}
            {hero.vertices
              .filter((vertex) => vertex.inspectable)
              .map((vertex) => (
                <line
                  key={vertex.maturityMonths}
                  x1={xOf(vertex.maturityMonths)}
                  x2={xOf(vertex.maturityMonths)}
                  y1={box.padTop}
                  y2={box.height - box.padBottom}
                  stroke="#f4f0e6"
                  strokeOpacity={0.045}
                />
              ))}

            {YIELD_LABELS.map((level) => (
              <text
                key={level}
                x={box.padLeft - 8}
                y={yieldToPlotY(level, box) + 3}
                textAnchor="end"
                fill="#8f8a80"
                fontSize={box.compact ? 10 : 11}
                fontFamily={FONT}
              >
                {level}
              </text>
            ))}
            {tenorLabels.map((months) => {
              const marked = months === 24 || months === 120;
              return (
                <text
                  key={months}
                  x={xOf(months)}
                  y={box.height - 8}
                  textAnchor="middle"
                  fill={marked ? "#d9d3c8" : "#8f8a80"}
                  fontSize={box.compact ? 10 : 11}
                  fontFamily={FONT}
                >
                  {formatTenor(months)}
                </text>
              );
            })}

            {ghosts.map((curve) => (
              <g key={curve.date} opacity={curve.opacity} style={{ mixBlendMode: "lighten" }}>
                {spansForVertices(curve.vertices, curve.twoYearPct, curve.tenYearPct).map(
                  (span, spanIndex) => {
                    const inverted = span.inversion > 0;
                    return (
                      <line
                        key={spanIndex}
                        x1={xOf(span.maturity0)}
                        y1={yieldToPlotY(span.yield0, box)}
                        x2={xOf(span.maturity1)}
                        y2={yieldToPlotY(span.yield1, box)}
                        stroke={inverted ? INVERSION_CORE : yieldRibbonColor(span.midYield)}
                        strokeWidth={1.35}
                        strokeLinecap="round"
                      />
                    );
                  },
                )}
              </g>
            ))}

            {Number.isFinite(hero.tenYearPct) ? (
              <g>
                <line
                  x1={xOf(maturityMin)}
                  x2={xOf(120)}
                  y1={yieldToPlotY(hero.tenYearPct, box)}
                  y2={yieldToPlotY(hero.tenYearPct, box)}
                  stroke="#f4f0e6"
                  strokeOpacity={0.55}
                  strokeDasharray="3 4"
                  strokeWidth={1}
                />
                <text
                  x={xOf(120) + 6}
                  y={yieldToPlotY(hero.tenYearPct, box) - 6}
                  fill="#d9d3c8"
                  stroke="#090B10"
                  strokeWidth={3}
                  paintOrder="stroke"
                  fontSize={10}
                  fontFamily={FONT}
                >
                  10Y
                </text>
              </g>
            ) : null}

            {heroPaths.map((path, pathIndex) => (
              <path
                key={pathIndex}
                d={path}
                fill="none"
                stroke="#f4f0e6"
                strokeWidth={box.compact ? 4.4 : 5.6}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={0.92}
                filter={`url(#${filterId})`}
              />
            ))}
            {spansForVertices(hero.vertices, hero.twoYearPct, hero.tenYearPct).map(
              (span, spanIndex) => {
                if (span.inversion <= 0) return null;
                return (
                  <line
                    key={`shadow-${spanIndex}`}
                    x1={xOf(span.maturity0)}
                    y1={yieldToPlotY(span.yield0, box)}
                    x2={xOf(span.maturity1)}
                    y2={yieldToPlotY(span.yield1, box)}
                    stroke={INVERSION_SHADOW}
                    strokeOpacity={0.55}
                    strokeWidth={box.compact ? 7 : 8}
                    strokeLinecap="round"
                  />
                );
              },
            )}
            {spansForVertices(hero.vertices, hero.twoYearPct, hero.tenYearPct).map(
              (span, spanIndex) => {
                const inverted = span.inversion > 0;
                return (
                  <line
                    key={`hero-${spanIndex}`}
                    x1={xOf(span.maturity0)}
                    y1={yieldToPlotY(span.yield0, box)}
                    x2={xOf(span.maturity1)}
                    y2={yieldToPlotY(span.yield1, box)}
                    stroke={inverted ? INVERSION_CORE : yieldRibbonColor(span.midYield)}
                    strokeWidth={inverted ? 3.1 : 2.6}
                    strokeLinecap="round"
                  />
                );
              },
            )}

            {ghosts.map((curve) =>
              curve.vertices
                .filter((vertex) => vertex.inspectable)
                .map((vertex) => (
                  <circle
                    key={`${curve.date}-${vertex.maturityMonths}`}
                    cx={xOf(vertex.maturityMonths)}
                    cy={yieldToPlotY(vertex.yieldPct, box)}
                    r={1.6}
                    fill={vertex.inversion > 0 ? INVERSION_CORE : "#f4f0e6"}
                    opacity={curve.opacity}
                    style={{ mixBlendMode: "lighten" }}
                  />
                )),
            )}
            {hero.vertices
              .filter((vertex) => vertex.inspectable)
              .map((vertex) => {
                const marked = vertex.maturityMonths === 24 || vertex.maturityMonths === 120;
                return (
                  <circle
                    key={vertex.maturityMonths}
                    cx={xOf(vertex.maturityMonths)}
                    cy={yieldToPlotY(vertex.yieldPct, box)}
                    r={marked ? 3.6 : 2.6}
                    fill={vertex.inversion > 0 ? INVERSION_CORE : "#f4f0e6"}
                  />
                );
              })}

            {inspection ? (
              <g>
                <line
                  x1={xOf(inspection.maturityMonths)}
                  x2={xOf(inspection.maturityMonths)}
                  y1={box.padTop}
                  y2={box.height - box.padBottom}
                  stroke="#f4f0e6"
                  strokeOpacity={0.35}
                />
                <line
                  x1={box.padLeft}
                  x2={box.width - box.padRight}
                  y1={yieldToPlotY(inspection.yieldPct, box)}
                  y2={yieldToPlotY(inspection.yieldPct, box)}
                  stroke="#f4f0e6"
                  strokeOpacity={0.28}
                />
                <circle
                  cx={xOf(inspection.maturityMonths)}
                  cy={yieldToPlotY(inspection.yieldPct, box)}
                  r={8}
                  fill="none"
                  stroke="#e6b15a"
                  strokeWidth={1}
                />
              </g>
            ) : null}
          </g>

          {curves.map((curve) =>
            curve.vertices
              .filter((vertex) => vertex.inspectable)
              .map((vertex) => {
                const reading = inspectionFromVertex(curve, vertex);
                if (!reading) return null;
                return (
                  <circle
                    key={`${curve.date}-${vertex.maturityMonths}`}
                    className="ribbon-knot"
                    cx={xOf(vertex.maturityMonths)}
                    cy={yieldToPlotY(vertex.yieldPct, box)}
                    r={curve.hero ? 14 : 9}
                    fill="transparent"
                    tabIndex={curve.hero ? 0 : -1}
                    role="button"
                    data-hero-maturity={curve.hero ? vertex.maturityMonths : undefined}
                    aria-label={`${formatLongDate(reading.date)}, ${formatTenor(reading.maturityMonths)}, ${formatYield(reading.yieldPct)} per annum, 2s10s ${Number.isFinite(reading.spread2s10sPct) ? formatSpreadBp(reading.spread2s10sPct) : "not published"}, ${synthetic ? (reading.sourceType === "observed" ? "model anchor" : "interpolated") : "official print"}`}
                    onPointerEnter={() => onHover(reading)}
                    onPointerLeave={() => onHover(null)}
                    onFocus={() => onHover(reading)}
                    onClick={() => onSelect(reading)}
                  />
                );
              }),
          )}
        </svg>
      ) : null}
    </div>
  );
}
