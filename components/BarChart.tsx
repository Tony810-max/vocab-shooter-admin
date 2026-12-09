// Biểu đồ cột SVG thuần (không thêm dependency): số liệu theo ngày.
// Rê chuột vào cột hiện số liệu qua <title> của SVG.
import type { DayCount } from "@/lib/admin-data";

const WIDTH = 560;
const HEIGHT = 190;
const PAD_TOP = 18;
const PAD_BOTTOM = 24;
const PAD_SIDE = 8;

export default function BarChart({
  data,
  color = "#0a4a7a",
  unit = "",
}: {
  data: DayCount[];
  color?: string;
  unit?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const slot = (WIDTH - PAD_SIDE * 2) / Math.max(1, data.length);
  const barWidth = Math.max(6, Math.min(26, slot * 0.6));
  // gridValues dùng làm key cho <g>: max = 1 thì Math.round(max / 2) cũng
  // bằng 1 nên [1, 1, 0] trùng key (React cảnh báo "two children with the
  // same key" và có thể bỏ một đường lưới). Lọc trùng trước khi render.
  const gridValues = [...new Set([max, Math.round(max / 2), 0])];

  return (
    <svg
      className="bar-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`Biểu đồ cột, cao nhất ${max} ${unit}`}
    >
      {gridValues.map((v) => {
        const y = PAD_TOP + plotHeight - (v / max) * plotHeight;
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
        const h = (d.value / max) * plotHeight;
        const x = PAD_SIDE + slot * i + (slot - barWidth) / 2;
        const y = PAD_TOP + plotHeight - h;
        return (
          <g key={d.date}>
            <title>
              {d.label}: {d.value} {unit}
            </title>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={Math.max(h, d.value > 0 ? 3 : 0)}
              rx={3}
              fill={color}
              opacity={d.value === 0 ? 0.25 : 1}
            />
            {d.value > 0 && (
              <text x={x + barWidth / 2} y={y - 5} className="bar-value" textAnchor="middle">
                {d.value}
              </text>
            )}
            <text x={x + barWidth / 2} y={HEIGHT - 8} className="bar-label" textAnchor="middle">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
