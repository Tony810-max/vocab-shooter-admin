// GET /api/admin/players — danh sách người chơi kèm thống kê (cho React Query).
// Yêu cầu tài khoản quản trị (requireAdmin). Dữ liệu lấy bằng service_role
// ở phía server, giống trang Người chơi trước đây (chỉ khác: trả JSON thay
// vì render ở Server Component để client cache được).
import { NextResponse } from "next/server";
import { adminErrorMessage, getPlayersData } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/vocab-admin-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const players = await getPlayersData();
    return NextResponse.json({ ok: true, players });
  } catch (e) {
    const err = adminErrorMessage(e);
    return NextResponse.json(
      { ok: false, title: err.title, message: err.message },
      { status: 500 },
    );
  }
}
