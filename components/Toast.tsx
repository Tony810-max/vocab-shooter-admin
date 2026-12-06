// Toast thông báo dùng chung cho trang quản trị: hiện cố định ở đầu trang,
// tự tắt sau 6 giây, có nút đóng. Dùng cho đăng nhập (thất bại ở AuthForm,
// thành công ở LoginToast).
"use client";

import { useEffect } from "react";

export default function Toast({
  kind,
  message,
  onClose,
}: {
  kind: "success" | "error" | "info";
  message: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
    // Chỉ đặt hẹn giờ 1 lần khi toast xuất hiện.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`toast toast-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <span>{message}</span>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Đóng thông báo">
        ✕
      </button>
    </div>
  );
}
