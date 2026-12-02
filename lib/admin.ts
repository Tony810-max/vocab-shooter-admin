// Danh sách email quản trị (ADMIN_EMAILS) — kiểm tra ở phía server.
// ADMIN_EMAILS là biến môi trường KHÔNG có tiền tố NEXT_PUBLIC_ nên trình
// duyệt không bao giờ thấy được danh sách này.

/** Danh sách email quản trị đã chuẩn hoá (chữ thường, bỏ khoảng trắng). */
export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Đã cấu hình danh sách quản trị hay chưa? */
export function isAdminConfigured(): boolean {
  return getAdminEmails().length > 0;
}

/** Email này có nằm trong danh sách quản trị không? */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
