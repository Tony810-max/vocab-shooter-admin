"use client";

// Thẻ điều khiển hiệu ứng 4 mùa trên dashboard: chế độ tự động theo
// tháng Việt Nam (xuân 2–4, hạ 5–7, thu 8–10, đông 11–1) hoặc thủ công
// chọn mùa/tắt. Lưu qua /api/admin/season; game cập nhật trong ~60 giây.
import { useEffect, useState } from "react";

type SeasonChoice = "spring" | "summer" | "autumn" | "winter" | "off";
type SeasonMode = "auto" | "manual";

const SEASONS: Array<{ value: SeasonChoice; label: string; icon: string; color: string; desc: string }> = [
  { value: "spring", label: "Xuân", icon: "🌸", color: "#d94f70", desc: "Cánh hoa rơi, nhấn hồng" },
  { value: "summer", label: "Hạ", icon: "☀️", color: "#d98e00", desc: "Bụi nắng vàng, nhấn hổ phách" },
  { value: "autumn", label: "Thu", icon: "🍂", color: "#c7512c", desc: "Lá rơi, nhấn cam đất" },
  { value: "winter", label: "Đông", icon: "❄️", color: "#2e7fa8", desc: "Tuyết rơi, nhấn xanh băng" },
  { value: "off", label: "Tắt", icon: "🚫", color: "#64748b", desc: "Không hiệu ứng mùa" },
];

function autoSeasonNow(): Exclude<SeasonChoice, "off"> {
  const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const m = vn.getUTCMonth() + 1;
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "autumn";
  return "winter";
}

export default function SeasonControl() {
  const [mode, setMode] = useState<SeasonMode>("auto");
  const [season, setSeason] = useState<SeasonChoice>("spring");
  const [tableReady, setTableReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/season")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) {
          setMode(d.setting.mode);
          setSeason(d.setting.season);
          setTableReady(d.tableReady !== false);
        } else if (d?.error) setErr(d.error);
      })
      .catch(() => setErr("Không đọc được cài đặt mùa."))
      .finally(() => setLoading(false));
  }, []);

  const effective = mode === "auto" ? autoSeasonNow() : season;
  const effectiveMeta = SEASONS.find((s) => s.value === effective);

  async function save(nextMode: SeasonMode, nextSeason: SeasonChoice) {
    setMode(nextMode);
    setSeason(nextSeason);
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/season", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: nextMode, season: nextSeason }),
      });
      const d = await res.json();
      if (d?.ok) {
        setTableReady(true);
        setMsg("Đã lưu. Game cập nhật trong khoảng 60 giây.");
      } else {
        if (d?.tableReady === false) setTableReady(false);
        setErr(d?.error ?? "Không lưu được cài đặt mùa.");
      }
    } catch {
      setErr("Không lưu được cài đặt mùa.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="chart-card season-card" aria-label="Hiệu ứng 4 mùa">
      <h2>🍃 Hiệu ứng 4 mùa</h2>
      <p className="season-current">
        Đang áp dụng:{" "}
        <b style={{ color: effectiveMeta?.color }}>
          {effectiveMeta?.icon} {effectiveMeta?.label}
        </b>{" "}
        ({mode === "auto" ? "tự động theo tháng" : "thủ công"})
        {loading ? " — đang tải cài đặt…" : ""}
      </p>

      <div className="season-mode-row" role="group" aria-label="Chế độ mùa">
        <button
          type="button"
          className={mode === "auto" ? "season-mode active" : "season-mode"}
          disabled={saving}
          onClick={() => save("auto", season)}
        >
          Tự động
          <span>Xuân 2–4 · Hạ 5–7 · Thu 8–10 · Đông 11–1</span>
        </button>
        <button
          type="button"
          className={mode === "manual" ? "season-mode active" : "season-mode"}
          disabled={saving}
          onClick={() => save("manual", season)}
        >
          Thủ công
          <span>Tắt tự động, tự chọn mùa bên dưới</span>
        </button>
      </div>

      <div className="season-grid" role="group" aria-label="Chọn mùa thủ công">
        {SEASONS.map((s) => (
          <button
            key={s.value}
            type="button"
            disabled={saving}
            aria-pressed={mode === "manual" && season === s.value}
            className={
              mode === "manual" && season === s.value ? "season-pick active" : "season-pick"
            }
            style={{ ["--season-pick" as string]: s.color }}
            onClick={() => save("manual", s.value)}
          >
            <span className="season-swatch" aria-hidden="true" />
            <b>
              {s.icon} {s.label}
            </b>
            <span>{s.desc}</span>
          </button>
        ))}
      </div>

      {!tableReady && (
        <p className="season-warn">
          Chưa có bảng <code>site_settings</code>: chạy migration{" "}
          <code>013_site_settings.sql</code> (repo game) trong Supabase SQL Editor.
          Trước đó game chạy mùa tự động và chưa lưu thủ công được.
        </p>
      )}
      {msg && <p className="season-ok">{msg}</p>}
      {err && <p className="season-warn">{err}</p>}
      <p className="season-note">
        Xem trước nhanh trên game: thêm <code>?season=winter</code> vào địa chỉ
        (spring/summer/autumn/winter/off), chỉ xem phiên đó, không lưu.
      </p>
    </section>
  );
}
