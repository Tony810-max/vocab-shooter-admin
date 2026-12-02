// Bảng điều khiển: 4 thẻ thống kê + top 10 người chơi + 20 phiên gần nhất.
import Link from "next/link";
import AdminError from "@/components/AdminError";
import { adminErrorMessage, getDashboardData } from "@/lib/admin-data";
import { formatDateTime } from "@/lib/format";

export const metadata = {
  title: "Bảng điều khiển — Vocab Shooter Quản trị",
  description: "Tổng quan người chơi và phiên chơi Vocab Shooter.",
};

export default async function DashboardPage() {
  let data;
  try {
    data = await getDashboardData();
  } catch (e) {
    const err = adminErrorMessage(e);
    return (
      <div className="page-head">
        <h1>Bảng điều khiển</h1>
        <AdminError title={err.title} message={err.message} />
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1>Bảng điều khiển</h1>
        <p>Tổng quan người chơi và phiên chơi của game Vocab Shooter.</p>
      </div>

      <section className="stat-grid" aria-label="Thống kê tổng quan">
        <div className="stat-card">
          <span>Người chơi</span>
          <b>{data.usersCount}</b>
        </div>
        <div className="stat-card">
          <span>Tổng số ván đã chơi</span>
          <b>{data.gamesCount}</b>
        </div>
        <div className="stat-card">
          <span>Tổng từ bắt đúng</span>
          <b>{data.totalCorrect}</b>
        </div>
        <div className="stat-card">
          <span>Độ chính xác trung bình</span>
          <b>{data.avgAccuracy}%</b>
        </div>
      </section>

      <section className="admin-section">
        <h2>Top 10 người chơi (điểm cao nhất)</h2>
        {data.topPlayers.length === 0 ? (
          <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Người chơi</th>
                  <th>Điểm cao nhất</th>
                  <th>Số ván</th>
                </tr>
              </thead>
              <tbody>
                {data.topPlayers.map((p, i) => (
                  <tr key={p.userId}>
                    <td>{i + 1}</td>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>{p.bestScore}</td>
                    <td>{p.games}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          <Link href="/admin/nguoi-choi">Xem tất cả người chơi</Link>
        </p>
      </section>

      <section className="admin-section">
        <h2>20 phiên chơi gần nhất</h2>
        {data.recent.length === 0 ? (
          <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Người chơi</th>
                  <th>Điểm</th>
                  <th>Level</th>
                  <th>WPM</th>
                  <th>Chính xác</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.playerName}</strong>
                    </td>
                    <td>{s.score}</td>
                    <td>{s.level}</td>
                    <td>{s.wpm}</td>
                    <td>{s.accuracy}%</td>
                    <td>{formatDateTime(s.playedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          <Link href="/admin/phien-choi">Xem tất cả phiên chơi</Link>
        </p>
      </section>
    </>
  );
}
