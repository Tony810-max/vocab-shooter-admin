// Thẻ dọn phiên khách (trang Phiên chơi): hiện số phiên khách chưa đăng
// nhập, phiên cũ nhất, số phiên đã quá 30 ngày và nút dọn ngay có popup
// xác nhận ghi rõ số lượng. Tự động hằng ngày do pg_cron lo (migration 015
// repo game); nút này chỉ để dọn ngay khi muốn.
"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";

interface GuestStats {
  retentionDays: number;
  guestTotal: number;
  expiredCount: number;
  oldestGuestAt: string | null;
}

export default function GuestCleanupCard() {
  const [stats, setStats] = useState<GuestStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/guest-cleanup", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Không đọc được phiên khách.");
      setStats(data as GuestStats);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được phiên khách.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function runCleanup() {
    setDeleting(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/guest-cleanup", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Dọn phiên khách thất bại.");
      setStats(data as GuestStats);
      setResult(`Đã xoá ${data.deleted} phiên khách quá 30 ngày.`);
      setConfirmOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dọn phiên khách thất bại.");
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="admin-section" aria-label="Dọn phiên khách">
      <h2>🧹 Phiên khách chưa đăng nhập</h2>
      {error ? (
        <p className="empty-note">Không đọc được số phiên khách: {error}</p>
      ) : !stats ? (
        <p className="empty-note">Đang đếm phiên khách…</p>
      ) : (
        <>
          <p>
            Đang lưu <strong>{stats.guestTotal}</strong> phiên khách
            {stats.oldestGuestAt
              ? `, cũ nhất từ ${formatDateTime(stats.oldestGuestAt)}`
              : ""}
            . Phiên khách quá {stats.retentionDays} ngày tự động bị xoá mỗi ngày cho nhẹ bộ
            nhớ — hiện có <strong>{stats.expiredCount}</strong> phiên đã quá hạn. Phiên của
            người đã đăng nhập không bao giờ bị xoá ở đây.
          </p>
          <button
            type="button"
            className="btn btn-danger"
            disabled={stats.expiredCount === 0 || deleting}
            onClick={() => setConfirmOpen(true)}
          >
            Dọn phiên khách &gt;30 ngày ({stats.expiredCount})
          </button>
          {result ? <p>{result}</p> : null}
        </>
      )}

      {confirmOpen && stats ? (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Xác nhận dọn phiên khách">
          <div className="modal-card">
            <h2>Xoá {stats.expiredCount} phiên khách?</h2>
            <p>
              Sẽ xoá vĩnh viễn {stats.expiredCount} phiên chơi của khách chưa đăng nhập đã quá{" "}
              {stats.retentionDays} ngày. Phiên của người đã đăng nhập, hồ sơ và bảng xếp hạng
              không bị đụng tới. Không khôi phục được.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
              >
                Huỷ
              </button>
              <button
                type="button"
                className="btn btn-danger-confirm"
                disabled={deleting}
                onClick={() => void runCleanup()}
              >
                {deleting ? "Đang xoá…" : `Xoá ${stats.expiredCount} phiên`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
