// Định dạng hiển thị dùng chung cho trang quản trị.
// Ngày/giờ + số dùng @fatdevcon/precisekit (token cố định, không phụ
// thuộc locale của máy chạy); mọi mốc giờ đều theo giờ Việt Nam.
import { formatDate as formatWithTokens } from "@fatdevcon/precisekit/date";
import { formatNumber } from "@fatdevcon/precisekit/formatter";

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

function format(iso: string, pattern: string): string {
  try {
    return formatWithTokens(iso, pattern, { timeZone: VN_TIME_ZONE });
  } catch {
    // Giá trị không phải ngày hợp lệ: hiện nguyên văn như trước đây.
    return iso;
  }
}

/** Ngày giờ theo giờ Việt Nam, vd: 21:30 02/12/2026 (giữ đúng thứ tự
 * giờ-trước-ngày mà toLocaleString("vi-VN") vẫn hiển thị ở admin). */
export function formatDateTime(iso: string): string {
  return format(iso, "HH:mm dd/MM/yyyy");
}

/** Ngày giờ kèm giây theo giờ Việt Nam, vd: 21:30:05 02/12/2026. */
export function formatDateTimeWithSeconds(iso: string): string {
  return format(iso, "HH:mm:ss dd/MM/yyyy");
}

/** Ngày, vd: 02/12/2026. */
export function formatDate(iso: string): string {
  return format(iso, "dd/MM/yyyy");
}

/** Số có dấu chấm phân cách nghìn kiểu Việt Nam, vd: 50.000. */
export function formatCount(n: number): string {
  return formatNumber(n, "vi-VN");
}

/** Khóa ngày yyyy-MM-dd theo giờ VN (gom số liệu theo ngày). */
export function vnDayKey(date: Date): string {
  return formatWithTokens(date, "yyyy-MM-dd", { timeZone: VN_TIME_ZONE });
}

/** Nhãn ngày ngắn dd-MM theo giờ VN (trục biểu đồ, giữ dấu gạch như
 * nhãn vi-VN cũ, vd: 25-12). */
export function vnDayLabel(date: Date): string {
  return formatWithTokens(date, "dd-MM", { timeZone: VN_TIME_ZONE });
}

/** Thứ trong tuần dạng ngắn tiếng Anh (Mon..Sun) theo giờ VN. */
export function vnWeekdayShort(date: Date): string {
  return formatWithTokens(date, "EEE", { timeZone: VN_TIME_ZONE });
}

/**
 * Mốc bắt đầu của cửa sổ N ngày gần nhất gồm hôm nay (giờ VN): 00:00 của
 * ngày cách đây N-1 ngày. VN không có DST nên tính theo mili-giây an toàn.
 */
export function vnWindowStartMs(days: number): number {
  const [year, month, day] = vnDayKey(new Date()).split("-").map(Number);
  // 00:00 giờ VN = 17:00 UTC hôm trước (UTC+7).
  const todayStartUtc = Date.UTC(year, month - 1, day) - 7 * 3600000;
  return todayStartUtc - (days - 1) * 86400000;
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
