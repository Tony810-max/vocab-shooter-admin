// Bộ lọc phiên chơi dùng chung: tab Phiên chơi của Bảng điều khiển và
// trang riêng /admin/phien-choi (2026-12-24, trước đây trang riêng thiếu
// thanh lọc nên người dùng tưởng tính năng chưa có).
"use client";

import { modeLabel } from "@/lib/format";
import type { SessionRow } from "@/lib/types";

export interface SessionFilters {
  mode: string; // "" = mọi chế độ
  level: string; // "" = mọi level
  who: string; // "" | "guest" | "registered"
  status: string; // "" | "finished" | "playing"
  device: string; // "" | "mobile" | "desktop"
  range: string; // "all" | "7" | "14" | "30"
  q: string; // tìm theo tên người chơi
}

export const EMPTY_SESSION_FILTERS: SessionFilters = {
  mode: "", level: "", who: "", status: "", device: "", range: "all", q: "",
};

export function sessionFiltersFromParams(params: URLSearchParams): SessionFilters {
  const pick = (key: keyof SessionFilters) =>
    params.get(key) ?? EMPTY_SESSION_FILTERS[key];
  return {
    mode: pick("mode"), level: pick("level"), who: pick("who"),
    status: pick("status"), device: pick("device"),
    range: ["7", "14", "30"].includes(pick("range")) ? pick("range") : "all",
    q: pick("q"),
  };
}

export function sessionFilterParams(f: SessionFilters): URLSearchParams {
  const params = new URLSearchParams();
  (Object.keys(EMPTY_SESSION_FILTERS) as (keyof SessionFilters)[]).forEach((k) => {
    if (f[k] !== EMPTY_SESSION_FILTERS[k]) params.set(k, f[k]);
  });
  return params;
}

export function hasSessionFilters(f: SessionFilters): boolean {
  return (Object.keys(EMPTY_SESSION_FILTERS) as (keyof SessionFilters)[]).some(
    (k) => f[k] !== EMPTY_SESSION_FILTERS[k],
  );
}

/** Mốc bắt đầu cửa sổ N ngày gồm hôm nay, 00:00 giờ VN (giống phía server). */
function vnWindowStartMs(days: number): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
  const todayStartUtc = Date.UTC(get("year"), get("month") - 1, get("day")) - 7 * 3600000;
  return todayStartUtc - (days - 1) * 86400000;
}

/** Phiên có khớp bộ lọc không; `ignore` = bỏ qua một chiều lọc (cross-filter). */
export function sessionMatches(
  s: SessionRow,
  f: SessionFilters,
  ignore?: keyof SessionFilters,
): boolean {
  if (ignore !== "mode" && f.mode && s.mode !== f.mode) return false;
  if (ignore !== "level" && f.level && String(s.level) !== f.level) return false;
  if (f.who === "guest" && !s.isGuest) return false;
  if (f.who === "registered" && s.isGuest) return false;
  if (f.status && (s.status ?? "finished") !== f.status) return false;
  if (f.device && s.device?.type !== f.device) return false;
  if (f.range !== "all" && +new Date(s.playedAt) < vnWindowStartMs(Number(f.range))) return false;
  if (f.q && !s.playerName.toLowerCase().includes(f.q.trim().toLowerCase())) return false;
  return true;
}

export default function SessionFilterBar({
  filters,
  onChange,
  modes,
  levels,
  filteredCount,
  totalCount,
  className,
}: {
  filters: SessionFilters;
  onChange: (next: SessionFilters) => void;
  modes: string[];
  levels: number[];
  filteredCount: number;
  totalCount: number;
  className?: string;
}) {
  const set = (key: keyof SessionFilters, value: string) =>
    onChange({ ...filters, [key]: value });
  return (
    <div
      className={`session-filters${className ? ` ${className}` : ""}`}
      role="search"
      aria-label="Lọc phiên chơi"
    >
      <input
        className="search-input session-filter-search"
        type="search"
        placeholder="Tìm theo tên người chơi…"
        aria-label="Tìm theo tên người chơi"
        value={filters.q}
        onChange={(e) => set("q", e.target.value)}
      />
      <select
        className="filter-select"
        aria-label="Lọc theo chế độ chơi"
        value={filters.mode}
        onChange={(e) => set("mode", e.target.value)}
      >
        <option value="">Mọi chế độ</option>
        {modes.map((m) => (
          <option key={m} value={m}>
            {modeLabel(m)}
          </option>
        ))}
      </select>
      <select
        className="filter-select"
        aria-label="Lọc theo level"
        value={filters.level}
        onChange={(e) => set("level", e.target.value)}
      >
        <option value="">Mọi level</option>
        {levels.map((l) => (
          <option key={l} value={String(l)}>
            Level {l}
          </option>
        ))}
      </select>
      <select
        className="filter-select"
        aria-label="Lọc khách hay đã đăng ký"
        value={filters.who}
        onChange={(e) => set("who", e.target.value)}
      >
        <option value="">Khách + đã đăng ký</option>
        <option value="guest">Chỉ khách</option>
        <option value="registered">Chỉ đã đăng ký</option>
      </select>
      <select
        className="filter-select"
        aria-label="Lọc theo trạng thái phiên"
        value={filters.status}
        onChange={(e) => set("status", e.target.value)}
      >
        <option value="">Mọi trạng thái</option>
        <option value="finished">Đã xong</option>
        <option value="playing">Đang chơi</option>
      </select>
      <select
        className="filter-select"
        aria-label="Lọc theo thiết bị"
        value={filters.device}
        onChange={(e) => set("device", e.target.value)}
      >
        <option value="">Mọi thiết bị</option>
        <option value="mobile">📱 Mobile</option>
        <option value="desktop">💻 Desktop</option>
      </select>
      <select
        className="filter-select"
        aria-label="Lọc theo khoảng ngày"
        value={filters.range}
        onChange={(e) => set("range", e.target.value)}
      >
        <option value="all">Tất cả thời gian</option>
        <option value="7">7 ngày qua</option>
        <option value="14">14 ngày qua</option>
        <option value="30">30 ngày qua</option>
      </select>
      <span className="toolbar-count" role="status">
        {filteredCount} / {totalCount} phiên
      </span>
      <button
        type="button"
        className="btn btn-ghost session-filter-clear"
        disabled={!hasSessionFilters(filters)}
        onClick={() => onChange(EMPTY_SESSION_FILTERS)}
      >
        Xóa lọc
      </button>
    </div>
  );
}
