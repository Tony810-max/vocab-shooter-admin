// Thẻ trạng thái lỗi / trống dùng chung cho các trang admin.
// Mọi lỗi Supabase (chưa cấu hình key, chưa chạy migration, lỗi mạng) đều
// được bắt ở Server Component và hiển thị qua thẻ này — không bao giờ crash.
export default function AdminError({
  title,
  message,
  tone = "error",
}: {
  title: string;
  message: string;
  tone?: "error" | "info";
}) {
  return (
    <div className={tone === "error" ? "admin-error" : "admin-note"} role="status">
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}
