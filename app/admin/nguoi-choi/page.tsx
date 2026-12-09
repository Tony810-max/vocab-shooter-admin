// Người chơi: bảng tất cả profiles + thống kê mỗi người (số ván, điểm cao
// nhất, tổng từ đúng), kèm ô tìm kiếm theo tên/email.
//
// Số liệu đọc ở phía client qua useQuery (PlayersSection) để vào lại trang
// trong 30s thì lấy từ cache thay vì gọi Supabase + hiện skeleton như
// trước. Trang này chỉ còn giữ metadata + khung.
import PlayersSection from "@/components/PlayersSection";

export const metadata = {
  title: "Người chơi — Vocab Shooter Quản trị",
  description: "Danh sách người chơi Vocab Shooter và thống kê từng người.",
};

export default function PlayersPage() {
  return <PlayersSection />;
}
