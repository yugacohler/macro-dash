import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { hypsometricLut, lutStop } from "./colors";
import {
  indexToFraction,
  maturityToFraction,
  type ContourLine,
  type ContourLabel,
  type PlanField,
  type TimeWindow,
} from "./field";

const LUT = hypsometricLut(512);

interface PlotPoint {
  dateIndex: number;
  maturityMonths: number;
}

export function HeatmapStage({
  field,
  window,
  contours,
  labels,
  focus,
  compareIndex,
  onScrub,
  onPin,
}: {
  field: PlanField;
  window: TimeWindow;
  contours: readonly ContourLine[];
  labels: readonly ContourLabel[];
  focus: PlotPoint | null;
  compareIndex: number | null;
  onScrub: (xFraction: number, yFraction: number) => void;
  onPin: (xFraction: number, yFraction: number) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = frame.current;
    if (!element) return undefined;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) return;
      setSize({
        width: Math.max(0, Math.round(box.width)),
        height: Math.max(0, Math.round(box.height)),
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || size.width < 2 || size.height < 2) return;
    paintField(surface, field, window, size.width, size.height);
  }, [field, size.height, size.width, window]);

  const fractions = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.width === 0 ? 0 : (event.clientX - rect.left) / rect.width;
    const y = rect.height === 0 ? 0 : (event.clientY - rect.top) / rect.height;
    return {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    };
  };

  const minMonths = field.maturityMonths[0] ?? 3;
  const maxMonths = field.maturityMonths[field.maturityCount - 1] ?? 360;
  const xOf = (index: number) => indexToFraction(index, window) * size.width;
  const yOfMonths = (months: number) =>
    (1 - maturityToFraction(months, minMonths, maxMonths)) * size.height;
  const yOfSample = (maturityIndex: number) =>
    (1 - maturityIndex / Math.max(1, field.maturityCount - 1)) * size.height;
  const contourPaths = useMemo(() => {
    if (size.width < 2 || size.height < 2) return [];
    const xAt = (index: number) => indexToFraction(index, window) * size.width;
    const yAt = (maturityIndex: number) =>
      (1 - maturityIndex / Math.max(1, field.maturityCount - 1)) * size.height;
    return contours.flatMap((line, index) => {
      const visible = line.points.some(
        (point) => point.t >= window.start - 0.5 && point.t <= window.end + 0.5,
      );
      if (!visible) return [];
      const major = Math.abs(line.level / 2 - Math.round(line.level / 2)) < 1e-6;
      const d = line.points
        .map((point, pointIndex) => {
          const command = pointIndex === 0 ? "M" : "L";
          return `${command}${xAt(point.t).toFixed(1)} ${yAt(point.m).toFixed(1)}`;
        })
        .join("");
      return [{ key: `${line.level}-${index}`, d, major }];
    });
  }, [contours, field.maturityCount, size.height, size.width, window]);

  return (
    <div
      ref={frame}
      data-testid="heatmap-plot"
      role="application"
      tabIndex={0}
      aria-label="Hypsometric yield plan. Arrow keys move the selected month within the time window."
      className="relative h-full w-full touch-none overflow-hidden border border-white/15 outline-none select-none"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const point = fractions(event);
        onPin(point.x, point.y);
      }}
      onPointerMove={(event) => {
        const point = fractions(event);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) onPin(point.x, point.y);
        else onScrub(point.x, point.y);
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      onPointerLeave={() => onScrub(Number.NaN, Number.NaN)}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {size.width > 0 && size.height > 0 ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${size.width} ${size.height}`}
          aria-hidden="true"
        >
          {[3, 24, 120, 360].map((months) => (
            <line
              key={months}
              x1={0}
              x2={size.width}
              y1={yOfMonths(months)}
              y2={yOfMonths(months)}
              stroke="#f4f0e6"
              strokeOpacity={months === 120 ? 0.2 : 0.08}
            />
          ))}
          {contourPaths.map((line) => (
            <path
              key={line.key}
              d={line.d}
              fill="none"
              stroke="#f4f0e6"
              strokeOpacity={line.major ? 0.92 : 0.38}
              strokeWidth={line.major ? 1.15 : 0.7}
            />
          ))}
          {placeLabels(labels, xOf, yOfSample, size.width, size.height).map((label) => (
            <text
              key={label.level}
              x={label.x}
              y={label.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#f4f0e6"
              stroke="#07080d"
              strokeWidth="3.5"
              paintOrder="stroke"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
              fontSize="10"
            >
              {`${Math.round(label.level)}%`}
            </text>
          ))}
          {compareIndex !== null && compareIndex >= window.start && compareIndex <= window.end ? (
            <line
              x1={xOf(compareIndex)}
              x2={xOf(compareIndex)}
              y1={0}
              y2={size.height}
              stroke="#e6b15a"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ) : null}
          {focus ? (
            <g>
              <line
                x1={xOf(focus.dateIndex)}
                x2={xOf(focus.dateIndex)}
                y1={0}
                y2={size.height}
                stroke="#f4f0e6"
                strokeWidth="1"
              />
              <line
                x1={0}
                x2={size.width}
                y1={yOfMonths(focus.maturityMonths)}
                y2={yOfMonths(focus.maturityMonths)}
                stroke="#f4f0e6"
                strokeWidth="1"
              />
              <circle
                cx={xOf(focus.dateIndex)}
                cy={yOfMonths(focus.maturityMonths)}
                r="3.5"
                fill="none"
                stroke="#f4f0e6"
              />
            </g>
          ) : null}
        </svg>
      ) : null}
    </div>
  );
}

function placeLabels(
  labels: readonly ContourLabel[],
  xOf: (index: number) => number,
  yOfSample: (maturityIndex: number) => number,
  width: number,
  height: number,
): { level: number; x: number; y: number }[] {
  const placed: { level: number; x: number; y: number }[] = [];
  for (const label of labels) {
    let x = xOf(label.point.t);
    let y = yOfSample(label.point.m);
    y = Math.min(height - 14, Math.max(12, y));
    x = Math.min(width - 18, Math.max(18, x));
    for (const other of placed) {
      if (Math.hypot(other.x - x, other.y - y) < 34) {
        y = Math.max(12, other.y - 16);
        x = Math.min(width - 18, x + 22);
      }
    }
    placed.push({ level: label.level, x, y });
  }
  return placed;
}

function paintField(
  canvas: HTMLCanvasElement,
  field: PlanField,
  window: TimeWindow,
  cssWidth: number,
  cssHeight: number,
) {
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2.5);
  const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;

  const image = context.createImageData(pixelWidth, pixelHeight);
  const { data } = image;
  const { yields, maturityCount, timeCount } = field;
  const span = window.end - window.start;
  for (let py = 0; py < pixelHeight; py += 1) {
    const m = (1 - (py + 0.5) / pixelHeight) * (maturityCount - 1);
    const m0 = Math.max(0, Math.min(maturityCount - 1, Math.floor(m)));
    const m1 = Math.min(maturityCount - 1, m0 + 1);
    const mf = m - m0;
    for (let px = 0; px < pixelWidth; px += 1) {
      const t = span === 0 ? window.start : window.start + ((px + 0.5) / pixelWidth) * span;
      const t0 = Math.max(0, Math.min(timeCount - 1, Math.floor(t)));
      const t1 = Math.max(0, Math.min(timeCount - 1, t0 + 1));
      const tf = t - Math.floor(t);
      const y00 = yields[t0 * maturityCount + m0] ?? 0;
      const y10 = yields[t1 * maturityCount + m0] ?? 0;
      const y01 = yields[t0 * maturityCount + m1] ?? 0;
      const y11 = yields[t1 * maturityCount + m1] ?? 0;
      const offset = (py * pixelWidth + px) * 4;
      if (
        !Number.isFinite(y00) ||
        !Number.isFinite(y10) ||
        !Number.isFinite(y01) ||
        !Number.isFinite(y11)
      ) {
        data[offset] = 7;
        data[offset + 1] = 8;
        data[offset + 2] = 13;
        data[offset + 3] = 255;
        continue;
      }
      const yieldPct = (y00 + (y10 - y00) * tf) * (1 - mf) + (y01 + (y11 - y01) * tf) * mf;
      const stop = lutStop(yieldPct, 512);
      data[offset] = LUT[stop * 3] ?? 0;
      data[offset + 1] = LUT[stop * 3 + 1] ?? 0;
      data[offset + 2] = LUT[stop * 3 + 2] ?? 0;
      data[offset + 3] = 255;
    }
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.putImageData(image, 0, 0);

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.beginPath();
  for (const column of field.hatch) {
    if (column.dateIndex < window.start || column.dateIndex > window.end) continue;
    const x0 = indexToFraction(column.dateIndex - 0.5, window) * cssWidth;
    const x1 = indexToFraction(column.dateIndex + 0.5, window) * cssWidth;
    for (const spanItem of column.spans) {
      const yTop = (1 - spanItem.m1 / (maturityCount - 1)) * cssHeight;
      const yBottom = (1 - spanItem.m0 / (maturityCount - 1)) * cssHeight;
      context.rect(x0, Math.min(yTop, yBottom), Math.max(1, x1 - x0), Math.abs(yBottom - yTop));
    }
  }
  context.save();
  context.clip();
  context.strokeStyle = "rgba(255, 77, 141, 0.8)";
  context.lineWidth = 1;
  context.beginPath();
  for (let offset = -cssHeight; offset < cssWidth + cssHeight; offset += 5) {
    context.moveTo(offset, cssHeight);
    context.lineTo(offset + cssHeight, 0);
  }
  context.stroke();
  context.restore();
}
