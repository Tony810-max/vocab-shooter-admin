// Phiên chơi: bảng game_sessions mới nhất trước, phân trang 20 phiên/trang
// (?page=1, 2, ...).
//
// Số liệu đọc ở phía client qua useQuery (SessionsSection) để vào lại trang
// đã xem trong 30s thì lấy từ cache thay vì gọi Supabase + hiện skeleton
// như trước. Trang này chỉ còn giữ metadata + đọc số trang từ URL.
import SessionsSection from "@/components/SessionsSection";
import GuestCleanupCard from "@/components/GuestCleanupCard";

export const metadata = {
  title: "Phiên chơi — Vocab Shooter Quản trị",
  description: "Lịch sử các phiên chơi game Vocab Shooter.",
};

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  return (
    <>
      <SessionsSection page={page} />
      <GuestCleanupCard />
    </>
  );
}
