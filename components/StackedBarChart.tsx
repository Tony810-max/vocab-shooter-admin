// Biểu đồ cột chồng SVG thuần: hai nhóm mỗi ngày (khách / đã đăng ký).
import type { DaySplit } from "@/lib/admin-data";

const WIDTH = 560;
const HEIGHT = 190;
const PAD_TOP = 18;
const PAD_BOTTOM = 24;
const PAD_SIDE = 8;

export default function StackedBarChart({
  data,
  bottomLabel,
  topLabel,
  bottomColor = "#0a4a7a",
  topColor = "#f7b731",
  unit = "",
}: {
  data: DaySplit[];
  bottomLabel: string;
  topLabel: string;
  bottomColor?: string;
  topColor?: string;
  unit?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.registered + d.guest));
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const slot = (WIDTH - PAD_SIDE * 2) / Math.max(1, data.length);
  const barWidth = Math.max(6, Math.min(26, slot * 0.6));
  const gridValues = [...new Set([max, Math.round(max / 2), 0])];
  const baseY = PAD_TOP + plotHeight;

  return (
    <>
      <svg
        className="bar-chart"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Biểu đồ cột chồng ${bottomLabel} và ${topLabel}, cao nhất ${max} ${unit} một ngày`}
      >
        {gridValues.map((v) => {
          const y = baseY - (v / max) * plotHeight;
          return (
            <g key={v}>
              <line x1={PAD_SIDE} x2={WIDTH - PAD_SIDE} y1={y} y2={y} className="bar-grid" />
              <text x={WIDTH - PAD_SIDE} y={y - 4} className="bar-grid-label" textAnchor="end">
                {v}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const total = d.registered + d.guest;
          const hBottom = (d.registered / max) * plotHeight;
          const hTop = (d.guest / max) * plotHeight;
          const x = PAD_SIDE + slot * i + (slot - barWidth) / 2;
          return (
            <g key={d.date}>
              <title>
                {d.label}: {bottomLabel} {d.registered} · {topLabel} {d.guest} {unit}
              </title>
              <rect
                x={x}
                y={baseY - hBottom}
                width={barWidth}
                height={Math.max(hBottom, d.registered > 0 ? 3 : 0)}
                rx={3}
                fill={bottomColor}
              />
              <rect
                x={x}
                y={baseY - hBottom - hTop}
                width={barWidth}
                height={Math.max(hTop, d.guest > 0 ? 3 : 0)}
                rx={3}
                fill={topColor}
              />
              {total > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={baseY - hBottom - hTop - 5}
                  className="bar-value"
                  textAnchor="middle"
                >
                  {total}
                </text>
              )}
              <text x={x + barWidth / 2} y={HEIGHT - 8} className="bar-label" textAnchor="middle">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="chart-legend">
        <li>
          <span className="donut-dot" style={{ background: bottomColor }} aria-hidden="true" />
          {bottomLabel}
        </li>
        <li>
          <span className="donut-dot" style={{ background: topColor }} aria-hidden="true" />
          {topLabel}
        </li>
      </ul>
    </>
  );
}
