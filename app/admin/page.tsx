// Bảng điều khiển: thẻ thống kê + biểu đồ 14 ngày + top người chơi
// + phân bố level/chế độ + thống kê người dùng + 10 phiên gần nhất.
//
// Số liệu đọc ở phía client qua useQuery (DashboardSection) để vào lại
// trang trong 30s thì lấy từ cache thay vì gọi Supabase + hiện skeleton
// như trước. Trang này chỉ còn giữ metadata + khung.
import DashboardSection from "@/components/DashboardSection";

export const metadata = {
  title: "Bảng điều khiển — Vocab Shooter Quản trị",
  description: "Tổng quan người chơi và phiên chơi Vocab Shooter.",
};

export default function DashboardPage() {
  return <DashboardSection />;
}
