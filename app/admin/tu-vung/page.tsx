// Từ vựng: bảng chỉ đọc 120 từ của game (mirror từ repo game chính),
// nhóm theo level, kèm ô tìm kiếm.
//
// LƯU Ý: trang này chỉ để tham khảo. Thêm/sửa/xoá từ thì sửa ở repo game
// chính (vocab-shooter/lib/vocab.ts), rồi copy file lib/vocab.ts sang đây.
import VocabTable from "@/components/VocabTable";

export const metadata = {
  title: "Từ vựng — Vocab Shooter Quản trị",
  description: "Danh sách 120 từ vựng của game Vocab Shooter (chỉ đọc).",
};

export default function VocabPage() {
  return (
    <>
      <div className="page-head">
        <h1>Từ vựng</h1>
        <p>
          120 từ vựng A1–B2 của game, nhóm theo trình độ. Bảng này chỉ để tham khảo — từ vựng được
          quản lý ở repo game chính (vocab-shooter/lib/vocab.ts), sửa ở đó rồi copy file sang đây.
        </p>
      </div>
      <section className="admin-section">
        <VocabTable />
      </section>
    </>
  );
}
