// Mục Phiên chơi (client): đọc một trang qua useQuery để vào lại trang đã
// xem trong 30s thì lấy từ cache (không gọi Supabase, không hiện trạng thái
// tải); đổi trang thì key đổi nên fetch trang mới, còn bảng cũ vẫn hiển thị
// trong lúc trang mới đang tải (keepPreviousData).
"use client";

import Link from "next/link";
import AdminError from "@/components/AdminError";
import RefreshButton from "@/components/RefreshButton";
import DeviceCell from "@/components/DeviceCell";
import { formatDateTime, modeLabel, sessionStatusLabel } from "@/lib/format";
import { adminQueryErrorTitle, useSessionsQuery } from "@/lib/admin-queries";
import clsx from "clsx";

export default function SessionsSection({ page }: { page: number }) {
  const { data, isLoading, isError, error } = useSessionsQuery(page);

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>Phiên chơi</h1>
          <p>
            {data
              ? `${data.total} phiên chơi đã lưu — mới nhất trước. Trang ${data.page} / ${data.totalPages}.`
              : "Phiên chơi đã lưu — mới nhất trước."}
          </p>
        </div>
        <RefreshButton />
      </div>
      <section className="admin-section">
        {isLoading ? (
          <p className="empty-note">Đang tải danh sách phiên chơi…</p>
        ) : isError ? (
          <AdminError
            title={adminQueryErrorTitle(error)}
            message={error instanceof Error ? error.message : "Không đọc được dữ liệu."}
          />
        ) : !data || data.rows.length === 0 ? (
          <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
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
                  {data.rows.map((s) => (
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
              <Link
                href={`/admin/phien-choi?page=${data.page - 1}`}
                className={clsx("page-link", data.page <= 1 && "disabled")}
                aria-disabled={data.page <= 1}
              >
                ← Trước
              </Link>
              <span>
                Trang {data.page} / {data.totalPages}
              </span>
              <Link
                href={`/admin/phien-choi?page=${data.page + 1}`}
                className={clsx("page-link", data.page >= data.totalPages && "disabled")}
                aria-disabled={data.page >= data.totalPages}
              >
                Sau →
              </Link>
            </nav>
          </>
        )}
      </section>
    </>
  );
}
