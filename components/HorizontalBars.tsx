// Danh sách thanh ngang: top người chơi, ván theo level, ...
// Mỗi hàng: nhãn + thanh tỉ lệ theo giá trị lớn nhất + con số.
export interface BarItem {
  label: string;
  value: number;
  sub?: string;
  /** Huy chương / thứ hạng hiển thị trước nhãn (vd: 🥇, 1). */
  rank?: string;
}

export default function HorizontalBars({
  items,
  color = "#0a4a7a",
  unit = "",
}: {
  items: BarItem[];
  color?: string;
  unit?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="hbar-list">
      {items.map((item) => (
        <li key={item.label} className="hbar-row">
          <span className="hbar-label">
            {item.rank ? <span className="hbar-rank">{item.rank}</span> : null}
            <span className="hbar-name">{item.label}</span>
            {item.sub ? <span className="hbar-sub">{item.sub}</span> : null}
          </span>
          <span className="hbar-track">
            <span
              className="hbar-fill"
              style={{
                width: `${Math.max((item.value / max) * 100, item.value > 0 ? 4 : 0)}%`,
                background: color,
              }}
            />
          </span>
          <b className="hbar-value">
            {item.value}
            {unit ? ` ${unit}` : ""}
          </b>
        </li>
      ))}
    </ul>
  );
}
