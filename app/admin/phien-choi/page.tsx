// Phiên chơi: bảng game_sessions mới nhất trước, thanh lọc dùng chung với
// tab Phiên chơi của Bảng điều khiển (tên, chế độ, level, khách/đã đăng
// ký, trạng thái, thiết bị, khoảng ngày), phân trang 20 phiên/trang.
// Bộ lọc + trang nằm trên query (?mode=quiz&who=guest&page=2).
import SessionsSection from "@/components/SessionsSection";
import GuestCleanupCard from "@/components/GuestCleanupCard";
import { sessionFiltersFromParams } from "@/components/SessionFilterBar";

export const metadata = {
  title: "Phiên chơi — Vocab Shooter Quản trị",
  description: "Lịch sử các phiên chơi game Vocab Shooter.",
};

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.set(key, value);
  }
  const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1);

  return (
    <>
      <SessionsSection
        initialPage={page}
        initialFilters={sessionFiltersFromParams(query)}
      />
      <GuestCleanupCard />
    </>
  );
}
