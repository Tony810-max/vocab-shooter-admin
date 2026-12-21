// Biểu đồ tròn khuyết (donut) SVG thuần: tỉ lệ theo nhóm (chế độ chơi,
// đúng/sai). Nhóm 0 vẫn hiện trong chú thích (mờ) để thấy nhóm chưa có dữ liệu.
export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

const SIZE = 190;
const R = 74;
const STROKE = 30;
const CIRC = 2 * Math.PI * R;

export default function DonutChart({
  slices,
  centerLabel,
  unit = "",
}: {
  slices: DonutSlice[];
  /** Nhãn nhỏ dưới con số tổng ở giữa vòng tròn. */
  centerLabel: string;
  unit?: string;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  let offset = 0;
  const arcs = slices.map((s) => {
    const frac = total > 0 ? s.value / total : 0;
    const arc = { ...s, frac, start: offset };
    offset += frac;
    return arc;
  });

  return (
    <div className="donut-wrap">
      <svg
        className="donut-chart"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`Biểu đồ tròn, tổng ${total} ${unit}`}
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke="#eef2f7"
          strokeWidth={STROKE}
        />
        {arcs
          .filter((a) => a.value > 0)
          .map((a) => (
            <circle
              key={a.label}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={a.color}
              strokeWidth={STROKE}
              strokeDasharray={`${Math.max(a.frac * CIRC - 2, 0.5)} ${CIRC}`}
              strokeDashoffset={-a.start * CIRC}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            >
              <title>
                {a.label}: {a.value} {unit} ({Math.round(a.frac * 100)}%)
              </title>
            </circle>
          ))}
        <text x={SIZE / 2} y={SIZE / 2 - 2} className="donut-total" textAnchor="middle">
          {total}
        </text>
        <text x={SIZE / 2} y={SIZE / 2 + 18} className="donut-center-label" textAnchor="middle">
          {centerLabel}
        </text>
      </svg>
      <ul className="donut-legend">
        {arcs.map((a) => (
          <li key={a.label} className={a.value === 0 ? "donut-legend-zero" : undefined}>
            <span className="donut-dot" style={{ background: a.color }} aria-hidden="true" />
            <span className="donut-legend-label">{a.label}</span>
            <b>
              {a.value}
              {unit ? ` ${unit}` : ""}
            </b>
            <span className="donut-legend-pct">
              {total > 0 ? `${Math.round(a.frac * 100)}%` : "—"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
