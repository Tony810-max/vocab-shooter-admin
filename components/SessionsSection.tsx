// Mục Phiên chơi (client) của trang riêng /admin/phien-choi.
// Đọc toàn bộ phiên qua useDashboardQuery (cache 30s dùng chung với Bảng
// điều khiển) để lọc ngay tại client bằng thanh lọc dùng chung
// (SessionFilterBar) giống tab Phiên chơi của Bảng điều khiển; bộ lọc +
// trang ghi vào query của URL (?mode=quiz&who=guest&page=2) để tải lại
// hoặc gửi link vẫn giữ nguyên. Đổi bộ lọc thì về trang 1.
"use client";

import { useCallback, useMemo, useState } from "react";
import AdminError from "@/components/AdminError";
import RefreshButton from "@/components/RefreshButton";
import DeviceCell from "@/components/DeviceCell";
import SessionFilterBar, {
  EMPTY_SESSION_FILTERS,
  hasSessionFilters,
  sessionFilterParams,
  sessionMatches,
  type SessionFilters,
} from "@/components/SessionFilterBar";
import { formatDateTime, modeLabel, sessionStatusLabel } from "@/lib/format";
import { adminQueryErrorTitle, useDashboardQuery } from "@/lib/admin-queries";
import clsx from "clsx";

const PAGE_SIZE = 20;

export default function SessionsSection({
  initialPage,
  initialFilters,
}: {
  initialPage: number;
  initialFilters: SessionFilters;
}) {
  const { data, isLoading, isError, error } = useDashboardQuery();
  const [filters, setFilters] = useState<SessionFilters>(initialFilters);
  const [page, setPage] = useState(initialPage);

  const syncUrl = useCallback((next: SessionFilters, nextPage: number) => {
    const params = sessionFilterParams(next);
    if (nextPage > 1) params.set("page", String(nextPage));
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      query ? `/admin/phien-choi?${query}` : "/admin/phien-choi",
    );
  }, []);

  const updateFilters = useCallback(
    (next: SessionFilters) => {
      setFilters(next);
      setPage(1); // lọc mới thì về trang đầu, tránh trang trống
      syncUrl(next, 1);
    },
    [syncUrl],
  );

  const filtered = useMemo(
    () => (data ? data.sessions.filter((s) => sessionMatches(s, filters)) : []),
    [data, filters],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const goPage = (next: number) => {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setPage(clamped);
    syncUrl(filters, clamped);
  };

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>Phiên chơi</h1>
          <p>
            {data
              ? hasSessionFilters(filters)
                ? `${filtered.length} / ${data.gamesCount} phiên khớp bộ lọc — mới nhất trước. Trang ${safePage} / ${totalPages}.`
                : `${data.gamesCount} phiên chơi đã lưu — mới nhất trước. Trang ${safePage} / ${totalPages}.`
              : "Phiên chơi đã lưu — mới nhất trước."}
          </p>
        </div>
        <RefreshButton />
      </div>
      {data && (
        <SessionFilterBar
          className="session-filters-page"
          filters={filters}
          onChange={updateFilters}
          modes={data.modeCounts.map((m) => m.mode)}
          levels={data.levelCounts.map((l) => l.level)}
          filteredCount={filtered.length}
          totalCount={data.gamesCount}
        />
      )}
      <section className="admin-section">
        {isLoading ? (
          <p className="empty-note">Đang tải danh sách phiên chơi…</p>
        ) : isError ? (
          <AdminError
            title={adminQueryErrorTitle(error)}
            message={error instanceof Error ? error.message : "Không đọc được dữ liệu."}
          />
        ) : !data || data.sessions.length === 0 ? (
          <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
        ) : rows.length === 0 ? (
          <p className="empty-note">
            Không có phiên chơi nào khớp bộ lọc.{" "}
            <button
              type="button"
              className="link-button"
              onClick={() => updateFilters(EMPTY_SESSION_FILTERS)}
            >
              Xóa bộ lọc
            </button>{" "}
            để xem tất cả.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Người chơi</th>
                    <th>Chế độ</th>
                    <th>Điểm</th>
                    <th>Level</th>
                    <th>WPM</th>
                    <th>Chính xác</th>
                    <th>Từ đúng</th>
                    <th>Từ bị lỡ</th>
                    <th>Thiết bị</th>
                    <th>Trạng thái</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.playerName}</strong>
                      </td>
                      <td>{modeLabel(s.mode)}</td>
                      <td>{s.score}</td>
                      <td>{s.level}</td>
                      <td>{s.wpm}</td>
                      <td>{s.accuracy}%</td>
                      <td>{s.correctCount}</td>
                      <td>{s.missedCount}</td>
                      <td>
                        <DeviceCell device={s.device} context={s.playerName} />
                      </td>
                      <td>{sessionStatusLabel(s.status)}</td>
                      <td>{formatDateTime(s.playedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav className="pagination" aria-label="Phân trang phiên chơi">
              <button
                type="button"
                onClick={() => goPage(safePage - 1)}
                className={clsx("page-link", safePage <= 1 && "disabled")}
                disabled={safePage <= 1}
              >
                ← Trước
              </button>
              <span>
                Trang {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => goPage(safePage + 1)}
                className={clsx("page-link", safePage >= totalPages && "disabled")}
                disabled={safePage >= totalPages}
              >
                Sau →
              </button>
            </nav>
          </>
        )}
      </section>
    </>
  );
}
