// Biểu đồ đường + vùng SVG thuần: xu hướng theo ngày (người mới, độ
// chính xác). Điểm value = null (ngày không có dữ liệu) sẽ đứt đoạn đường
// thay vì kéo về 0 gây hiểu nhầm.
export interface LinePoint {
  label: string;
  value: number | null;
  /** Chú thích khi rê chuột; mặc định "label: value unit". */
  tooltip?: string;
}

const WIDTH = 560;
const HEIGHT = 190;
const PAD_TOP = 18;
const PAD_BOTTOM = 24;
const PAD_SIDE = 14;

export default function LineChart({
  data,
  color = "#1dd1a1",
  unit = "",
  maxValue,
}: {
  data: LinePoint[];
  color?: string;
  unit?: string;
  /** Trần trục Y cố định (vd: 100 cho %). Mặc định theo giá trị lớn nhất. */
  maxValue?: number;
}) {
  const values = data.map((d) => d.value).filter((v): v is number => v !== null);
  const max = Math.max(1, maxValue ?? Math.max(0, ...values));
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const stepX = data.length > 1 ? (WIDTH - PAD_SIDE * 2) / (data.length - 1) : 0;
  const x = (i: number) => PAD_SIDE + stepX * i;
  const y = (v: number) => PAD_TOP + plotHeight - (v / max) * plotHeight;
  const gridValues = [...new Set([max, Math.round(max / 2), 0])];

  // Tách thành các đoạn liên tục không có null để vẽ đường + vùng.
  const segments: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  data.forEach((d, i) => {
    if (d.value === null) {
      if (current.length) segments.push(current);
      current = [];
    } else {
      current.push({ x: x(i), y: y(d.value) });
    }
  });
  if (current.length) segments.push(current);
  const baseY = PAD_TOP + plotHeight;

  return (
    <svg
      className="bar-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`Biểu đồ đường, cao nhất ${values.length ? Math.max(...values) : 0} ${unit}`}
    >
      {gridValues.map((v) => (
        <g key={v}>
          <line x1={PAD_SIDE} x2={WIDTH - PAD_SIDE} y1={y(v)} y2={y(v)} className="bar-grid" />
          <text x={WIDTH - PAD_SIDE} y={y(v) - 4} className="bar-grid-label" textAnchor="end">
            {v}
            {unit}
          </text>
        </g>
      ))}
      {segments.map((seg, si) => (
        <g key={si}>
          {seg.length > 1 && (
            <path
              d={`M ${seg.map((p) => `${p.x},${p.y}`).join(" L ")} L ${seg[seg.length - 1].x},${baseY} L ${seg[0].x},${baseY} Z`}
              fill={color}
              opacity={0.16}
            />
          )}
          {seg.length > 1 && (
            <path
              d={`M ${seg.map((p) => `${p.x},${p.y}`).join(" L ")}`}
              fill="none"
              stroke={color}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
        </g>
      ))}
      {data.map((d, i) => (
        <g key={`${d.label}-${i}`}>
          <title>{d.tooltip ?? `${d.label}: ${d.value ?? "—"} ${unit}`}</title>
          {d.value !== null && (
            <>
              <circle
                cx={x(i)}
                cy={y(d.value)}
                r={3.5}
                fill="#fff"
                stroke={color}
                strokeWidth={2}
              />
              {d.value > 0 && (
                <text x={x(i)} y={y(d.value) - 8} className="bar-value" textAnchor="middle">
                  {d.value}
                  {unit}
                </text>
              )}
            </>
          )}
          <text x={x(i)} y={HEIGHT - 8} className="bar-label" textAnchor="middle">
            {d.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
