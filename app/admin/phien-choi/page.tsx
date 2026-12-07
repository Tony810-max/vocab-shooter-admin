// Phiên chơi: bảng game_sessions mới nhất trước, phân trang 20 phiên/trang
// (?page=1, 2, ...).
import Link from "next/link";
import AdminError from "@/components/AdminError";
import RefreshButton from "@/components/RefreshButton";
import { adminErrorMessage, getSessionsPage } from "@/lib/admin-data";
import { formatDateTime } from "@/lib/format";
import clsx from "clsx";

export const metadata = {
  title: "Phiên chơi — Vocab Shooter Quản trị",
  description: "Lịch sử các phiên chơi game Vocab Shooter.",
};

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  let data;
  try {
    data = await getSessionsPage(page);
  } catch (e) {
    const err = adminErrorMessage(e);
    return (
      <div className="page-head">
        <h1>Phiên chơi</h1>
        <AdminError title={err.title} message={err.message} />
      </div>
    );
  }

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>Phiên chơi</h1>
          <p>
            {data.total} phiên chơi đã lưu — mới nhất trước. Trang {data.page} / {data.totalPages}.
          </p>
        </div>
        <RefreshButton />
      </div>
      <section className="admin-section">
        {data.rows.length === 0 ? (
          <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Người chơi</th>
                    <th>Điểm</th>
                    <th>Level</th>
                    <th>WPM</th>
                    <th>Chính xác</th>
                    <th>Từ đúng</th>
                    <th>Từ bị lỡ</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.playerName}</strong>
                      </td>
                      <td>{s.score}</td>
                      <td>{s.level}</td>
                      <td>{s.wpm}</td>
                      <td>{s.accuracy}%</td>
                      <td>{s.correctCount}</td>
                      <td>{s.missedCount}</td>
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
