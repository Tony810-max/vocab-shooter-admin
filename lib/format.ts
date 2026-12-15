// Định dạng hiển thị dùng chung cho trang quản trị.

/** Ngày giờ theo giờ Việt Nam, vd: 02/12/2026 21:30. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Ngày, vd: 02/12/2026. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Nhãn chế độ chơi của một phiên (migration 008 thêm 'flashcards'). */
export function modeLabel(mode: string): string {
  switch (mode) {
    case "quiz":
      return "Trắc nghiệm";
    case "matching":
      return "Ghép cặp";
    case "flashcards":
      return "Lật thẻ";
    case "grammar":
      return "Ngữ pháp";
    case "reading":
      return "Đọc hiểu";
    case "writing":
      return "Luyện viết";
    default:
      return "Bắn cá";
  }
}

/** Nhãn trạng thái phiên (migration 008: 'playing' | 'finished'). */
export function sessionStatusLabel(status: string): string {
  return status === "playing" ? "Đang chơi" : "Đã xong";
}
