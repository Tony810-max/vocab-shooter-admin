"use client";
// Lịch sử hoạt động khách đã đăng nhập: lọc hành động/khoảng ngày, tìm
// theo tên/email/chi tiết, phân trang, tự làm mới 30 giây.
import { useCallback, useEffect, useState } from "react";

interface Row { id: number; user_email: string | null; display_name: string | null;
  action: string; detail: string | null; created_at: string; }
const LABELS: Record<string, string> = {
  login: "Đăng nhập", logout: "Đăng xuất", register: "Đăng ký",
  game_start: "Bắt đầu chơi", game_finish: "Kết thúc ván",
  profile_update: "Cập nhật hồ sơ", account_delete: "Yêu cầu xóa tài khoản",
};
const fmt = (iso: string) => new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
}).format(new Date(iso));

export default function ActivitySection() {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [days, setDays] = useState("0");
  const [migrationNeeded, setMigrationNeeded] = useState(false);
  const [error, setError] = useState("");
  const pageSize = 30;

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page) });
    if (q) p.set("q", q);
    if (action) p.set("action", action);
    if (days !== "0") p.set("days", days);
    try {
      const res = await fetch(`/api/admin/activity?${p}`, { cache: "no-store" });
      const data = await res.json();
      if (!data.ok) { setError(data.message ?? "Không tải được lịch sử hoạt động."); return; }
      setError(""); setRows(data.rows); setTotal(data.total);
      setMigrationNeeded(Boolean(data.migrationNeeded));
    } catch { setError("Không tải được lịch sử hoạt động."); }
  }, [page, q, action, days]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { void load(); }, 30000);
    return () => clearInterval(t);
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <section>
      <h1>Lịch sử hoạt động</h1>
      <p>Chỉ ghi khách đã đăng nhập (đăng nhập, đăng xuất, chơi game, hồ sơ). Khách chưa đăng nhập không ghi. Tự làm mới mỗi 30 giây.</p>
      {migrationNeeded ? (
        <p role="alert">Chưa có bảng lịch sử hoạt động. Chạy migration <strong>016_user_activity.sql</strong> (repo game) trong Supabase Dashboard → SQL Editor rồi tải lại trang.</p>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <input aria-label="Tìm người dùng" placeholder="Tìm tên, email, chi tiết…"
          value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select aria-label="Hành động" value={action}
          onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          <option value="">Mọi hành động</option>
          {Object.entries(LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select aria-label="Khoảng ngày" value={days}
          onChange={(e) => { setDays(e.target.value); setPage(1); }}>
          <option value="0">Mọi thời gian</option><option value="1">Hôm nay (24 giờ)</option>
          <option value="7">7 ngày</option><option value="30">30 ngày</option>
        </select>
        <button type="button" onClick={() => void load()}>Làm mới</button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Thời gian (VN)</th><th>Người dùng</th><th>Hành động</th><th>Chi tiết</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{fmt(r.created_at)}</td>
                <td>{r.display_name ?? "—"}{r.user_email ? <><br /><small>{r.user_email}</small></> : null}</td>
                <td>{LABELS[r.action] ?? r.action}</td>
                <td>{r.detail ?? "—"}</td>
              </tr>
            ))}
            {!rows.length && !migrationNeeded ? (
              <tr><td colSpan={4}>Chưa có hoạt động nào khớp bộ lọc.</td></tr>) : null}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Trước</button>
        <span>Trang {page}/{pages} · {total} hoạt động</span>
        <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau →</button>
      </div>
    </section>
  );
}
