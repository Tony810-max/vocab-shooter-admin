// Nút "Làm mới" trên các trang quản trị: đánh dấu dữ liệu quản trị là cũ
// (invalidateQueries) để các query đang hiển thị tải lại từ Supabase rồi
// báo toast thành công.
//
// Trước đây nút này gọi router.refresh() để chạy lại Server Component; giờ
// dữ liệu sống trong React Query nên invalidate mới là cách tải lại đúng —
// router.refresh() không còn tác dụng gì vì trang server không fetch dữ
// liệu nữa.
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ToastProvider";
import { invalidateAdminQueries } from "@/lib/admin-queries";

export default function RefreshButton() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-refresh"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        invalidateAdminQueries(queryClient);
        toast("success", "Đã cập nhật dữ liệu mới nhất.");
        // Chống bấm liên tục; dữ liệu mới về sau một nhịp render.
        setTimeout(() => setBusy(false), 1000);
      }}
    >
      ↻ Làm mới
    </button>
  );
}
