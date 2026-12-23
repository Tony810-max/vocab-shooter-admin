// Bộ lọc phiên chơi dùng chung: tab Phiên chơi của Bảng điều khiển và
// trang riêng /admin/phien-choi (2026-12-24, trước đây trang riêng thiếu
// thanh lọc nên người dùng tưởng tính năng chưa có).
"use client";

import { modeLabel } from "@/lib/format";
import {
  EMPTY_SESSION_FILTERS,
  hasSessionFilters,
  type SessionFilters,
} from "@/lib/session-filters";

export {
  EMPTY_SESSION_FILTERS,
  hasSessionFilters,
  sessionFilterParams,
  sessionFiltersFromParams,
  sessionMatches,
  type SessionFilters,
} from "@/lib/session-filters";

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
