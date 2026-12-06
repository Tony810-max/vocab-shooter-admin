// Nút "Làm mới" trên bảng điều khiển: tải lại dữ liệu từ Supabase
// (router.refresh) rồi báo toast thành công.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

export default function RefreshButton() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-refresh"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        router.refresh();
        toast("success", "Đã cập nhật dữ liệu mới nhất.");
        // Chống bấm liên tục; dữ liệu mới về sau một nhịp render.
        setTimeout(() => setBusy(false), 1000);
      }}
    >
      ↻ Làm mới
    </button>
  );
}
