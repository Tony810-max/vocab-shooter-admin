// Từ vựng: quản lý toàn bộ từ trong bảng public.vocabulary (migration 003).
// Thêm / sửa / xoá từng từ, tải xuống toàn bộ dưới dạng JSON, tải lên file
// JSON (từ trùng sẽ được cập nhật thay vì tạo trùng). Game đọc bảng này ở
// runtime (GET /api/vocab) nên sửa ở đây là game đổi theo.
import VocabManager from "@/components/VocabManager";

export const metadata = {
  title: "Từ vựng — Vocab Shooter Quản trị",
  description: "Quản lý từ vựng Vocab Shooter: thêm, sửa, xoá, nhập/xuất JSON.",
};

export default function VocabPage() {
  return (
    <>
      <div className="page-head">
        <h1>Từ vựng</h1>
        <p>
          Toàn bộ từ vựng của game, lưu trong bảng <code>vocabulary</code>. Thêm, sửa hoặc xoá bất
          kỳ từ nào; tải xuống toàn bộ dưới dạng JSON để sao lưu, hoặc tải lên file JSON để nhập
          hàng loạt (từ đã có sẽ được cập nhật).
        </p>
      </div>
      <section className="admin-section">
        <VocabManager />
      </section>
    </>
  );
}
