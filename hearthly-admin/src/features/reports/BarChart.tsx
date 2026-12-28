import { niceMax } from "./logic";

export interface Bar {
  label: string;
  value: number;
  /** Text printed inside the bar. */
  display: string;
}

const W = 640;
const H = 270;
const L = 56;
const R = 620;
const TOP = 20;
const BASE = 220;

/**
 * Lightweight SVG bar chart, no chart dependency. Bars start at zero. An optional
 * dashed target line sits at `target`. Colours come from the design tokens via classes.
 */
export function BarChart({
  data,
  ariaLabel,
  xLabel,
  target,
  targetLabel,
  max: fixedMax,
  tickLabel,
}: {
  data: Bar[];
  ariaLabel: string;
  xLabel: string;
  target?: number;
  targetLabel?: string;
  /** Fixed axis maximum (e.g. 100 for percentages). */
  max?: number;
  tickLabel: (v: number) => string;
}) {
  const peak = Math.max(0, ...data.map((d) => d.value), target ?? 0);
  const { max, step } = fixedMax
    ? { max: fixedMax, step: fixedMax / 4 }
    : niceMax(peak);
  const y = (v: number) => BASE - (v / max) * (BASE - TOP);
  const slot = (R - L) / Math.max(1, data.length);
  const bw = Math.min(40, slot * 0.6);
  const ticks = Array.from(
    { length: Math.round(max / step) + 1 },
    (_, i) => i * step,
  );
  const every = Math.ceil(data.length / 12);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={ariaLabel}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={L}
            x2={R}
            y1={y(t)}
            y2={y(t)}
            className={t === 0 ? "stroke-text-muted" : "stroke-line"}
            strokeWidth={1}
          />
          <text
            x={L - 6}
            y={y(t) + 4}
            textAnchor="end"
            fontSize={12}
            className="fill-text-muted"
          >
            {tickLabel(t)}
          </text>
        </g>
      ))}
      {target !== undefined && (
        <>
          <line
            x1={L}
            x2={R}
            y1={y(target)}
            y2={y(target)}
            className="stroke-leaf"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <text
            x={R - 5}
            y={y(target) - 6}
            textAnchor="end"
            fontSize={11}
            className="fill-leaf-text"
          >
            {targetLabel}
          </text>
        </>
      )}
      {data.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        const top = y(d.value);
        const last = i === data.length - 1;
        return (
          <g key={`${d.label}-${i}`}>
            <rect
              x={cx - bw / 2}
              y={top}
              width={bw}
              height={Math.max(0, BASE - top)}
              rx={3}
              className={last ? "fill-leaf" : "fill-dark-surface"}
            >
              <title>{`${d.label}: ${d.display}`}</title>
            </rect>
            {bw >= 28 && BASE - top > 18 && (
              <text
                x={cx}
                y={top + 14}
                textAnchor="middle"
                fontSize={12}
                fontWeight={700}
                className="fill-white"
              >
                {d.display}
              </text>
            )}
            {i % every === 0 && (
              <text
                x={cx}
                y={238}
                textAnchor="middle"
                fontSize={12}
                className="fill-text-muted"
              >
                {d.label}
              </text>
            )}
          </g>
        );
      })}
      <text
        x={(L + R) / 2}
        y={262}
        textAnchor="middle"
        fontSize={12}
        className="fill-text-muted"
      >
        {xLabel}
      </text>
    </svg>
  );
}
