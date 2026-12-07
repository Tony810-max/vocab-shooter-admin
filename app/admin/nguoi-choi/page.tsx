// Người chơi: bảng tất cả profiles + thống kê mỗi người (số ván, điểm cao
// nhất, tổng từ đúng), kèm ô tìm kiếm theo tên/email.
import AdminError from "@/components/AdminError";
import PlayersTable from "@/components/PlayersTable";
import RefreshButton from "@/components/RefreshButton";
import { adminErrorMessage, getPlayersData } from "@/lib/admin-data";

export const metadata = {
  title: "Người chơi — Vocab Shooter Quản trị",
  description: "Danh sách người chơi Vocab Shooter và thống kê từng người.",
};

export default async function PlayersPage() {
  let players;
  try {
    players = await getPlayersData();
  } catch (e) {
    const err = adminErrorMessage(e);
    return (
      <div className="page-head">
        <h1>Người chơi</h1>
        <AdminError title={err.title} message={err.message} />
      </div>
    );
  }

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>Người chơi</h1>
          <p>
            {players.length} người chơi đã đăng ký. Email lấy từ tài khoản Supabase Auth, tên hiển
            thị lấy từ hồ sơ (profiles).
          </p>
        </div>
        <RefreshButton />
      </div>
      <section className="admin-section">
        <PlayersTable players={players} />
      </section>
    </>
  );
}
