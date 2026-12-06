// Bảng điều khiển: thẻ thống kê + biểu đồ 14 ngày + top người chơi
// + phân bố level + 20 phiên gần nhất.
import Link from "next/link";
import AdminError from "@/components/AdminError";
import BarChart from "@/components/BarChart";
import HorizontalBars from "@/components/HorizontalBars";
import RefreshButton from "@/components/RefreshButton";
import { adminErrorMessage, getDashboardData } from "@/lib/admin-data";
import { formatDateTime } from "@/lib/format";

export const metadata = {
  title: "Bảng điều khiển — Vocab Shooter Quản trị",
  description: "Tổng quan người chơi và phiên chơi Vocab Shooter.",
};

const MEDALS = ["🥇", "🥈", "🥉"];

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
      <div className="page-head page-head-row">
        <div>
          <h1>Bảng điều khiển</h1>
          <p>Tổng quan người chơi và phiên chơi của game Vocab Shooter.</p>
        </div>
        <RefreshButton />
      </div>

      <section className="stat-grid" aria-label="Thống kê tổng quan">
        <div className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            👥
          </span>
          <span className="stat-label">Người chơi</span>
          <b>{data.usersCount}</b>
          <span className="stat-sub">+{data.newUsersToday} hôm nay</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            🎮
          </span>
          <span className="stat-label">Tổng số ván đã chơi</span>
          <b>{data.gamesCount}</b>
          <span className="stat-sub">+{data.gamesToday} hôm nay</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            🎯
          </span>
          <span className="stat-label">Tổng từ bắt đúng</span>
          <b>{data.totalCorrect}</b>
          <span className="stat-sub">mọi người chơi</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon" aria-hidden="true">
            ✅
          </span>
          <span className="stat-label">Độ chính xác trung bình</span>
          <b>{data.avgAccuracy}%</b>
          <span className="stat-sub">mọi phiên chơi</span>
        </div>
      </section>

      <div className="chart-grid">
        <section className="chart-card" aria-label="Ván chơi 14 ngày qua">
          <h2>Ván chơi — 14 ngày qua</h2>
          {data.gamesCount === 0 ? (
            <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
          ) : (
            <BarChart data={data.dailyGames} color="#0a4a7a" unit="ván" />
          )}
        </section>
        <section className="chart-card" aria-label="Người chơi mới 14 ngày qua">
          <h2>Người chơi mới — 14 ngày qua</h2>
          {data.usersCount === 0 ? (
            <p className="empty-note">Chưa có người chơi nào đăng ký.</p>
          ) : (
            <BarChart data={data.dailyUsers} color="#1dd1a1" unit="người" />
          )}
        </section>
      </div>

      <div className="chart-grid">
        <section className="chart-card" aria-label="Top 10 người chơi">
          <h2>Top 10 người chơi</h2>
          {data.topPlayers.length === 0 ? (
            <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
          ) : (
            <>
              <HorizontalBars
                items={data.topPlayers.map((p, i) => ({
                  label: p.name,
                  value: p.bestScore,
                  sub: `${p.games} ván`,
                  rank: MEDALS[i] ?? String(i + 1),
                }))}
                color="#ff6b57"
                unit="điểm"
              />
              <p className="card-link">
                <Link href="/admin/nguoi-choi">Xem tất cả người chơi →</Link>
              </p>
            </>
          )}
        </section>
        <section className="chart-card" aria-label="Ván chơi theo level">
          <h2>Ván chơi theo level</h2>
          {data.levelCounts.length === 0 ? (
            <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
          ) : (
            <HorizontalBars
              items={data.levelCounts.map((l) => ({
                label: `Level ${l.level}`,
                value: l.games,
              }))}
              color="#0a4a7a"
              unit="ván"
            />
          )}
        </section>
      </div>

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
