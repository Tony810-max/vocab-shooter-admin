// Mục Người chơi (client): đọc danh sách qua useQuery để vào lại trang
// trong 30s thì lấy từ cache (không gọi Supabase, không hiện trạng thái
// tải), quá 30s thì tải lại nền trong lúc bảng cũ vẫn hiển thị.
"use client";

import AdminError from "@/components/AdminError";
import PlayersTable from "@/components/PlayersTable";
import RefreshButton from "@/components/RefreshButton";
import { adminQueryErrorTitle, usePlayersQuery } from "@/lib/admin-queries";

export default function PlayersSection() {
  const { data, isLoading, isError, error } = usePlayersQuery();

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>Người chơi</h1>
          <p>
            {data ? `${data.players.length} người chơi đã đăng ký. ` : ""}
            Email lấy từ tài khoản Supabase Auth, tên hiển thị lấy từ hồ sơ (profiles).
          </p>
        </div>
        <RefreshButton />
      </div>
      <section className="admin-section">
        {isLoading ? (
          <p className="empty-note">Đang tải danh sách người chơi…</p>
        ) : isError ? (
          <AdminError
            title={adminQueryErrorTitle(error)}
            message={error instanceof Error ? error.message : "Không đọc được dữ liệu."}
          />
        ) : (
          <PlayersTable players={data?.players ?? []} />
        )}
      </section>
    </>
  );
}
